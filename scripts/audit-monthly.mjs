#!/usr/bin/env node
/**
 * audit:monthly — what has DECAYED across the whole system, not what one commit
 * broke.
 *
 * The per-commit gates ask "did this change break something". Nothing asked the
 * other question until Ball's first monthly audit, 2026-11-05, which was done by
 * hand and found, among others: a critical advisory in a lockfile three gates
 * had passed over; `node_modules` holding astro 7.2.3 while the lock said 7.1.6;
 * `wide` red since the day VideoThumbnail shipped, because nothing runs it; a
 * harness sending 122 requests off the machine; and, in the skills room, a radar
 * that would have answered "move to nothing" in a year. This is the repeatable
 * half of that pass. The half that is not repeatable — reading what a finding
 * means, ruling on it — stays with a person.
 *
 * What it runs, in order:
 *   gates      npm run check
 *   harnesses  every browser instrument, its --self-test FIRST: overflow,
 *              audit (preview), wide, layout, figma-size; state-diff's
 *              self-test only — `--ref` compares against a ref and is
 *              vacuous on a direct-to-main repo (see CLAUDE.md)
 *   deps       npm audit; in-range updates the lockfile has not taken;
 *              node_modules disagreeing with the lockfile; majors (noted)
 *   skills     the skills room's radar (--gates --versions --audit
 *              --fail-on-drift), the same radar a year ahead (DRIFT_TODAY),
 *              and the ~/.claude/skills wiring
 *   github     open issues, open PRs (with their age) and the last CI
 *              conclusion per workflow on main — both repos above and every
 *              project in PROJECTS that has a GitHub repo
 *   projects   every other repo that runs or deploys something (PROJECTS):
 *              npm audit in its clone, its Dependabot alerts, node_modules
 *              against its lockfile, and commits not pushed
 *   mirror     the org mirror named by origin's second push URL: every
 *              branch and tag matching the primary's, its push-only
 *              settings (private; issues, wiki, discussions, Pages, forking
 *              and Actions off), and everything that reaches it and
 *              not the primary — open PRs, Dependabot alerts, commit comments
 *              of the last 35 days, ball-phornphot's unread notifications
 *
 * Every row is decided by EXIT CODE, never by grepping output (CLAUDE.md, "Verify
 * with the exit code"). A row is `ok`, a `finding` (the instrument ran and said
 * no), or an `error` (the instrument did not answer: timeout, signal, missing
 * binary, output that would not parse). `error` is never folded into `ok` — an
 * instrument that has stopped answering reads exactly like good news otherwise.
 *
 * Each run writes .audit/monthly-<date>.json (gitignored: it is this machine's
 * record) and compares itself with the newest earlier one: NEW, RESOLVED, STILL
 * OPEN. Finding ids are stable keys (`deps:advisory:astro`, `harness:wide`), so
 * that comparison is a set difference and not a reading of prose.
 *
 *   node scripts/audit-monthly.mjs                  the full pass (tens of minutes)
 *   node scripts/audit-monthly.mjs --skip-browser   everything but the harnesses
 *   node scripts/audit-monthly.mjs --self-test      prove the classifier can fail
 *
 * Exits 1 when anything is a finding or an error, 0 only on a clean pass.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, lstatSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir, tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS_REPO = join(homedir(), 'Projects/test-build-skills');
const LIVE_SKILLS = join(homedir(), '.claude/skills');
const REPOS = { ds: 'duangsamonpd-ball/my-guide-irondesign', skills: 'duangsamonpd-ball/full-stack-design-skills-iron' };

/**
 * The other repos that run or deploy something. Until 2026-12-17 this pass read
 * the DS and the skills room only, and that day's sweep found by hand what it
 * never asked about: 2 critical advisories in the page room (which deploys on
 * every push), 3 in dashboard-command-room (a live Worker with Slack and
 * Supabase behind it, and no git at all), 1 in internal-pdf-document-editor.
 *
 * `server` is whether outsiders can reach running code — it decides how soon a
 * critical or high has to be fixed (Ball, 2026-12-17: within days on a server,
 * this round otherwise), not whether it is reported. `repo` is null for a
 * project with no GitHub repo; it is then audited locally and its missing
 * Dependabot is a note. Not here: md-article-converter (never deployed,
 * archived 2026-12-17) and iron-websites / hq-monorepo, the company's repos,
 * read with an account this pass does not use.
 */
export const PROJECTS = [
  { key: 'page', repo: 'duangsamonpd-ball/page-experiments', dir: join(homedir(), 'Projects/test-build-page/page-experiments'), server: false },
  { key: 'dashboard', repo: 'duangsamonpd-ball/dashboard-command-room', dir: join(homedir(), 'Projects/dashboard-command-room'), server: true },
  { key: 'pdf-editor', repo: 'duangsamonpd-ball/internal-pdf-document-editor', dir: join(homedir(), 'Projects/internal-pdf-document-editor'), server: true },
  { key: 'token-audit', repo: null, dir: join(homedir(), 'Projects/figma-ds-token-audit'), server: false },
];
const OUT_DIR = join(ROOT, '.audit');

const red = (s) => `\x1b[31m${s}\x1b[0m`, green = (s) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`, dim = (s) => `\x1b[90m${s}\x1b[0m`;
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
const tail = (s, n = 3) => strip(s).split('\n').map((l) => l.trim()).filter(Boolean).slice(-n).join(' ⏎ ');

/* ── running a command ────────────────────────────────────────────────────── */

/** Runs a command and classifies it by how it ENDED. Pure function of the result. */
export function classify(r, { timeoutMs } = {}) {
  if (r.error?.code === 'ENOENT') return { status: 'error', why: `not found: ${r.error.path ?? 'command'}` };
  if (r.error?.code === 'ETIMEDOUT' || (r.signal === 'SIGTERM' && timeoutMs)) return { status: 'error', why: `no answer within ${Math.round(timeoutMs / 1000)}s` };
  if (r.error) return { status: 'error', why: r.error.message };
  if (r.signal) return { status: 'error', why: `killed by ${r.signal}` };
  if (r.status === 0) return { status: 'ok', why: '' };
  return { status: 'finding', why: `exit ${r.status}` };
}

let watching = false;
function run(cmd, args, { cwd = ROOT, timeoutMs = 20 * 60_000, env = {} } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 1 << 28, env: { ...process.env, ...env } });
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  if (watching) lookForOthers();
  return { ...classify(r, { timeoutMs }), out, stdout: r.stdout ?? '', code: r.status };
}

/* ── nothing else may run beside it ───────────────────────────────────────── */

/**
 * On 2026-12-12 the pass ran while a separate `npm run check` ran in another
 * shell. Both build the playground and write the same generated files, so the
 * audit's own `npm run check` (a class-collisions self-test, six rows) and
 * `overflow` (a page that could not arm) went red — and both were green the
 * moment they ran alone. The red rows were written to that day's
 * .audit/monthly-*.json, the file next month compares itself with, so two
 * faults that never existed would have read as RESOLVED a month later.
 *
 * A lock file would not have stopped it: the other run was a plain
 * `npm run check`, which takes no lock. So the process table is asked. A run
 * refuses to START beside another harness, and every command it runs is
 * followed by another look; anything foreign seen mid-run makes the pass an
 * error row and it writes NO baseline. Its own process tree — the npm that
 * started it above, every child below — is not foreign.
 */
/* ANCHORED: the process must BE the harness — `node …scripts/x.mjs`, `npm run x`
   (npm shows as `node …/npm run x` or as `npm run x`), `node …astro build` — and
   not a shell whose -c script merely MENTIONS one. Unanchored, the first live
   run refused because the terminal's own `zsh -c '… audit-monthly.mjs | sed'`
   read as a harness beside it. */
const HARNESS = /^(?:\S*\/)?(?:node\s+(?:\S*\/)?scripts\/(?:check-[\w-]+|preview|style-diff|state-diff|build-[\w-]+|audit-monthly)\.mjs\b|(?:node\s+\S*\/)?npm(?:-cli\.js)?\s+run\s+(?:check|audit|overflow|wide|layout|figma-size|demo-styles|open-panels|preview|style-diff|build)[\w:-]*|node\s+\S*astro(?:\.m?js)?\s+(?:build|check)\b)/;

/** Foreign harness processes in `ps -Ao pid=,ppid=,command=` text. Pure. */
export function foreignHarnesses(psText, selfPid) {
  const procs = [];
  for (const line of psText.split('\n')) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
    if (m) procs.push({ pid: Number(m[1]), ppid: Number(m[2]), cmd: m[3] });
  }
  const parent = new Map(procs.map((p) => [p.pid, p.ppid]));
  const chain = (pid) => { const out = []; for (let q = parent.get(pid); q && !out.includes(q); q = parent.get(q)) out.push(q); return out; };
  const mine = new Set([selfPid, ...chain(selfPid)]);                     // self and the npm/shell above it
  for (const p of procs) if (chain(p.pid).includes(selfPid)) mine.add(p.pid); // everything it started
  return procs.filter((p) => !mine.has(p.pid) && HARNESS.test(p.cmd));
}

const overlap = new Map();
function lookForOthers() {
  const r = spawnSync('ps', ['-Ao', 'pid=,ppid=,command='], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  const found = foreignHarnesses(r.stdout, process.pid);
  for (const p of found) if (!overlap.has(p.pid)) overlap.set(p.pid, p.cmd.slice(0, 120));
  return found;
}

/* ── the report ───────────────────────────────────────────────────────────── */

const rows = [];
function row(group, id, status, label, detail = '') {
  rows.push({ group, id, status, label, detail });
  const mark = status === 'ok' ? green('✔') : status === 'finding' ? red('✖') : status === 'note' ? dim('·') : yellow('?');
  console.log(`  ${mark} ${label}${detail ? dim(`  ${detail}`) : ''}`);
}

/** A command as one row: ok / finding / error, with the tail of its output on anything but ok. */
function commandRow(group, id, label, cmd, args, opts, why = tail) {
  const r = run(cmd, args, opts);
  row(group, id, r.status, label, r.status === 'ok' ? '' : `${r.why} — ${why(r.out)}`);
  return r;
}

/** The radar's own warning lines, for the DETAIL only — the verdict is still its exit code. */
const warnings = (out) => strip(out).split('\n').filter((l) => /[⚠✗]/.test(l)).map((l) => l.trim()).slice(0, 3).join(' ⏎ ') || tail(out);

/* ── parsers, exported for the self-test ──────────────────────────────────── */

/** `npm audit --json` → one finding per vulnerable package. Throws on output that is not an audit. */
export function auditFindings(json) {
  const j = JSON.parse(json);
  if (!j || typeof j !== 'object' || !('vulnerabilities' in j)) throw new Error('not npm audit output');
  return Object.entries(j.vulnerabilities).map(([name, v]) => ({
    id: `deps:advisory:${name}`,
    name,
    severity: v.severity,
    label: `${name} — ${v.severity}${v.isDirect ? ' (direct)' : ''}`,
    detail: v.fixAvailable === false ? 'no fix available' : v.fixAvailable === true ? 'npm audit fix' : `fix needs ${v.fixAvailable?.name}@${v.fixAvailable?.version}`,
  }));
}

/**
 * `npm outdated --json` → in-range updates (findings) and new majors (notes).
 * Empty output means nothing outdated. A package several workspaces depend on
 * comes back once PER DEPENDENT (astro: astro-components and playground, one
 * install) — so rows are keyed by id and listed once; 2026-11-06 printed astro
 * twice under the same id.
 */
export function outdatedRows(json) {
  const j = json.trim() ? JSON.parse(json) : {};
  const out = new Map();
  for (const [name, v0] of Object.entries(j)) {
    for (const v of Array.isArray(v0) ? v0 : [v0]) {
      if (!v.current) continue;
      if (v.wanted && v.wanted !== v.current) out.set(`deps:in-range:${name}`, { status: 'finding', id: `deps:in-range:${name}`, name, wanted: v.wanted, label: `${name} ${v.current} → ${v.wanted} is in range and not taken` });
      const maj = (s) => +String(s).split('.')[0];
      if (v.latest && maj(v.latest) > maj(v.current)) out.set(`deps:major:${name}`, { status: 'note', id: `deps:major:${name}`, label: `${name} ${v.current} — major ${v.latest} exists (a decision, not a defect)` });
    }
  }
  return [...out.values()];
}

/**
 * A release younger than this is reported, not recommended. On 2026-11-06 the
 * pass flagged astro 7.4.7 and playwright-core 1.65.0 about six hours after
 * they were published — and a day-old release is where a .0 bug or a
 * hijacked publish lives. The jsdom 31 deferral of 2026-11-05 was this rule
 * applied by hand; it is written down here so it is applied the same way twice.
 */
export const MIN_AGE_DAYS = 7;
export function tooNew(publishedIso, now) {
  if (!publishedIso) return null;
  const ageDays = (now - new Date(publishedIso)) / 864e5;
  if (!(ageDays >= 0)) return null;
  return ageDays < MIN_AGE_DAYS
    ? { ageDays, revisit: revisitLabel(new Date(publishedIso).getTime() + MIN_AGE_DAYS * 864e5) }
    : null;
}

/**
 * The moment a release becomes takeable, to the minute, in UTC and in Bangkok
 * (UTC+7 all year, no DST — Ball works there). It used to be the UTC DATE
 * alone, which rounds DOWN: astro 7.4.13 (published 2026-11-18 17:35 UTC)
 * read "take it from 2026-11-25", and on the morning of the 25th in Bangkok it
 * was still 16 hours short — the date was the 26th, 00:35. A date without the
 * hour is early by up to a day, in the one direction the rule exists to stop.
 */
export function revisitLabel(ms) {
  // Rounded UP to the minute: cutting the seconds off named 17:35 for a
  // release that turns seven days old at 17:35:55 — the same early error at
  // a smaller scale. Every rounding in this rule goes the late way.
  const up = Math.ceil(ms / 6e4) * 6e4;
  const fmt = (d) => d.toISOString().slice(0, 16).replace('T', ' ');
  return `${fmt(new Date(up))} UTC (${fmt(new Date(up + 7 * 36e5))} Bangkok)`;
}

/**
 * How old a release is, in whole hours, rounded DOWN — 167.6h must not print
 * as "168h old" on a row that says it is too new.
 */
export const ageHours = (ageDays) => Math.floor(ageDays * 24);

/** Direct dependencies whose installed version is not the one the lockfile pins. */
export function installedDrift(pkg, lock, installedVersion) {
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const out = [];
  for (const name of names) {
    const locked = lock.packages?.[`node_modules/${name}`]?.version;
    if (!locked) continue;                       // workspace link or not hoisted
    const have = installedVersion(name);
    if (have !== locked) out.push({ id: `deps:installed:${name}`, label: `${name}: node_modules has ${have ?? 'nothing'}, the lockfile pins ${locked}` });
  }
  return out;
}

/**
 * How an advisory in another project is reported. Critical and high are
 * findings; moderate and low are notes. Not the DS's rule (every advisory a
 * finding there): these repos carry upstream residue nobody can fix this
 * month — css-what under svgo, terser under @opennextjs/aws — and a row that
 * is red every month for a reason nobody can act on teaches the reader to skip
 * red rows. `server` only changes the deadline the row names.
 */
export function advisoryStatus(severity, server) {
  if (severity === 'critical' || severity === 'high') return { status: 'finding', due: server ? 'a server outsiders reach — fix within days' : 'fix this round' };
  if (['moderate', 'low', 'info'].includes(severity)) return { status: 'note', due: '' };
  return { status: 'finding', due: `unknown severity "${severity}" — read it by hand` };
}

/**
 * `gh api …/dependabot/alerts` failing, read for the one failure that is an
 * answer: alerts switched off. That is a finding (nothing would warn), never
 * an instrument error; any other failure is an error.
 */
export function dependabotOff(out) {
  return /Dependabot alerts are disabled/i.test(out);
}

/** `git rev-list --left-right --count @{u}...HEAD` → { behind, ahead }, or null. */
export function aheadBehind(stdout) {
  const m = stdout.trim().match(/^(\d+)\s+(\d+)$/);
  return m ? { behind: Number(m[1]), ahead: Number(m[2]) } : null;
}

/** New / resolved / still open, by finding id. */
export function compare(prevIds, nowIds) {
  const p = new Set(prevIds), n = new Set(nowIds);
  return { added: [...n].filter((x) => !p.has(x)), resolved: [...p].filter((x) => !n.has(x)), still: [...n].filter((x) => p.has(x)) };
}

/**
 * Relative paths at which two skill folders disagree — a file only one has, or
 * one whose bytes differ. Empty means the copy IS the repo's skill.
 *
 * The copies row used to ask only whether a copy EXISTED, and its advice was to
 * remove it on claude.ai. That advice was wrong for this machine: the copies
 * under `synced/` are how the claude.ai app has these skills at all — the
 * symlinks reach Claude Code only — and Ball uses them there (2026-11-17). So
 * a copy is not the fault; a copy that has fallen behind the repo is. On that
 * day all 15 differed, uploaded 2026-07-20.
 */
export function treeDiff(a, b) {
  const files = (root) => {
    const out = new Map();
    const walk = (d, rel) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.name === '.DS_Store') continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(join(d, e.name), r); else out.set(r, readFileSync(join(d, e.name))); } };
    walk(root, '');
    return out;
  };
  const fa = files(a), fb = files(b);
  return [...new Set([...fa.keys(), ...fb.keys()])].filter((k) => !fa.has(k) || !fb.has(k) || !fa.get(k).equals(fb.get(k))).sort();
}

/**
 * The org mirror's `owner/repo`, read off `origin`'s push URLs — the one that is
 * not the primary. Read, not restated: the mirror was renamed once already
 * (2026-11-20), and a constant here would have kept auditing the old name.
 * Null when there is no second push URL, which the pass reports as an error.
 */
export function mirrorFromPushUrls(text, primary) {
  return pushTargets(text).find((t) => t.slug !== primary)?.slug ?? null;
}

/** Each push URL with the `owner/repo` it names. */
export function pushTargets(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean)
    .map((url) => ({ url, slug: url.match(/[:/]([^/:\s]+\/[^/\s]+?)(?:\.git)?$/)?.[1] ?? null }));
}

/**
 * What makes the mirror a push-only mirror, as findings. Each property is one
 * that would quietly change what a push does: Actions on runs every workflow and
 * the Pages deploy a second time, issues on opens a channel nothing reads, and a
 * public mirror publishes the repo.
 */
export function mirrorSettingsDrift(repo, actions) {
  const out = [];
  // `visibility`, not `private`: an INTERNAL repo answers private: true and is
  // readable by every member of the enterprise.
  if (repo.visibility !== 'private') out.push({ id: 'public', text: `the mirror is ${repo.visibility ?? 'of unknown visibility'}, not private` });
  if (repo.has_issues !== false) out.push({ id: 'issues', text: 'issues are on' });
  // The other ways in, all off since 2026-11-20 — a wiki page or a discussion
  // reaches nobody, as an issue would.
  if (repo.has_wiki !== false) out.push({ id: 'wiki', text: 'the wiki is on' });
  if (repo.has_discussions !== false) out.push({ id: 'discussions', text: 'discussions are on' });
  // And the ways out: Pages would publish a second site from the same push,
  // and a fork of a private repo is a copy this audit cannot see.
  if (repo.has_pages !== false) out.push({ id: 'pages', text: 'Pages is on — a second site would deploy' });
  if (repo.allow_forking !== false) out.push({ id: 'forking', text: 'forking is allowed' });
  if (repo.archived === true) out.push({ id: 'archived', text: 'the mirror is archived — pushes to it fail' });
  if (actions.enabled !== false) out.push({ id: 'actions', text: 'Actions are on — every workflow would run twice' });
  return out;
}

/**
 * `git ls-remote --heads --tags <url>` stdout as ref → SHA, or null when it is
 * not a remote with a main. Every ref, not main alone: a tag pushed to one
 * remote only (the release tags the package plan adds) and a branch someone
 * else pushed to the mirror both leave main equal. Null — never an empty map —
 * on output with no main or a line that is not `<40 hex>\t<ref>`, because an
 * ssh warning or an empty answer must not compare as "no refs, both equal".
 */
export function lsRemoteRefs(stdout) {
  const refs = new Map();
  for (const line of stdout.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^([0-9a-f]{40})\s+(refs\/\S+)$/);
    if (!m) return null;
    refs.set(m[2], m[1]);
  }
  return refs.has('refs/heads/main') ? refs : null;
}

/** Refs whose SHA differs, or that only one side has, as { ref, a, b }. */
export function refsDiff(a, b) {
  return [...new Set([...a.keys(), ...b.keys()])].sort()
    .filter((r) => a.get(r) !== b.get(r))
    .map((ref) => ({ ref, a: a.get(ref) ?? null, b: b.get(ref) ?? null }));
}

/**
 * `gh api --paginate --slurp` wraps every page in an outer array. A list
 * endpoint returns one array per page; flatten them. Anything else is not a
 * list this pass knows how to read, so it throws rather than reading as empty.
 */
export function slurpedList(json) {
  if (!Array.isArray(json) || !json.every(Array.isArray)) throw new Error('not a slurped list of pages');
  return json.flat();
}

/**
 * Commit comments are permanent, so "any comment" would stay a finding forever.
 * A month's audit asks about the last month: the window is 35 days so a pass
 * run a few days late still overlaps the one before it.
 */
export function recentComments(list, now, days = 35) {
  // A date that will not parse counts as recent: NaN compares false, and a
  // comment dropped for that reason would read exactly like no comment.
  return list.filter((c) => { const t = new Date(c.created_at).getTime(); return Number.isNaN(t) || now - t <= days * 864e5; });
}

/* ── self-test ────────────────────────────────────────────────────────────── */

if (process.argv.includes('--self-test')) {
  let bad = 0;
  const expect = (label, got, want) => {
    const ok = got === want;
    if (!ok) bad++;
    console.log(`  ${ok ? green('✔') : red('✖')} ${label}${ok ? '' : red(`  got ${got}, want ${want}`)}`);
  };
  console.log('\naudit:monthly self-test — every way an instrument can end must be told apart\n');
  const node = process.execPath;
  expect('a clean exit is ok', run(node, ['-e', 'process.exit(0)']).status, 'ok');
  expect('exit 1 is a finding', run(node, ['-e', 'process.exit(1)']).status, 'finding');
  expect('a CRASH (uncaught throw, no marker printed) is never ok', run(node, ['-e', 'throw new Error("boom")']).status, 'finding');
  expect('a hang is an error, not a pass', run(node, ['-e', 'setTimeout(()=>{}, 60000)'], { timeoutMs: 800 }).status, 'error');
  expect('a missing binary is an error', run('definitely-not-a-binary-xyz', []).status, 'error');
  expect('a signal is an error', run(node, ['-e', 'process.kill(process.pid, "SIGKILL")']).status, 'error');

  const planted = JSON.stringify({ vulnerabilities: { astro: { severity: 'critical', isDirect: true, fixAvailable: true } } });
  expect('an advisory becomes a finding row', auditFindings(planted).length, 1);
  expect('a clean audit yields no rows', auditFindings('{"vulnerabilities":{}}').length, 0);
  let threw = false; try { auditFindings('{"error":{"code":"ENOTFOUND"}}'); } catch { threw = true; }
  expect('npm audit failing to reach the registry is NOT read as clean', threw, true);

  const twice = outdatedRows(JSON.stringify({ astro: [{ current: '7.4.5', wanted: '7.4.7', latest: '7.4.7', dependent: 'astro-components' }, { current: '7.4.5', wanted: '7.4.7', latest: '7.4.7', dependent: 'playground' }] }));
  expect('a package two workspaces depend on is one row, not two (astro, 2026-11-06)', twice.length, 1);
  const now = new Date('2026-11-06T03:00:00Z');
  expect('a release 7 hours old is too new to recommend', !!tooNew('2026-11-05T20:00:00Z', now), true);
  expect('a release 8 days old is not', tooNew('2026-10-29T00:00:00Z', now), null);
  expect('the revisit is publish + 7 days, to the minute', tooNew('2026-11-05T20:00:00Z', now)?.revisit, '2026-11-12 20:00 UTC (2026-11-13 03:00 Bangkok)');
  // The case that misled on 2026-11-25: the UTC date alone said the 25th.
  expect('a late-UTC release names the NEXT Bangkok day, seconds rounded UP (astro 7.4.13)', tooNew('2026-11-18T17:35:55Z', new Date('2026-11-25T01:45:00Z'))?.revisit, '2026-11-25 17:36 UTC (2026-11-26 00:36 Bangkok)');
  expect('a release on the exact minute is not pushed a minute later', tooNew('2026-11-18T17:35:00Z', new Date('2026-11-25T01:45:00Z'))?.revisit, '2026-11-25 17:35 UTC (2026-11-26 00:35 Bangkok)');
  expect('167.6h old prints as 167h, never 168h on a too-new row', ageHours(167.6 / 24), 167);
  const od = outdatedRows(JSON.stringify({ tailwindcss: { current: '4.3.3', wanted: '4.3.4', latest: '4.3.4' }, typescript: { current: '6.0.3', wanted: '6.0.3', latest: '7.0.2' } }));
  expect('an in-range update is a finding', od.filter((r) => r.status === 'finding').length, 1);
  expect('a new major is a note, not a finding', od.filter((r) => r.status === 'note').length, 1);
  expect('nothing outdated (empty output) yields no rows', outdatedRows('').length, 0);

  const drift = installedDrift({ devDependencies: { astro: '^7', x: '^1' } }, { packages: { 'node_modules/astro': { version: '7.1.6' }, 'node_modules/x': { version: '1.0.0' } } }, (n) => ({ astro: '7.2.3', x: '1.0.0' })[n]);
  expect('node_modules disagreeing with the lockfile is caught (astro 7.2.3 vs 7.1.6, round 1)', drift.map((d) => d.id).join(), 'deps:installed:astro');

  const td = mkdtempSync(join(tmpdir(), 'audit-tree-'));
  try {
    for (const side of ['repo', 'copy']) { mkdirSync(join(td, side, 'references'), { recursive: true }); writeFileSync(join(td, side, 'SKILL.md'), 'same'); writeFileSync(join(td, side, 'references/a.md'), 'same'); }
    expect('a copy identical to the repo skill differs nowhere', treeDiff(join(td, 'copy'), join(td, 'repo')).length, 0);
    writeFileSync(join(td, 'copy', 'SKILL.md'), 'older');
    expect('a copy whose SKILL.md fell behind is named', treeDiff(join(td, 'copy'), join(td, 'repo')).join(), 'SKILL.md');
    rmSync(join(td, 'copy', 'references'), { recursive: true });
    expect('a copy missing a reference file the repo has is named too (design-to-code-workflow, 2026-11-17)', treeDiff(join(td, 'copy'), join(td, 'repo')).join(), 'SKILL.md,references/a.md');
  } finally { rmSync(td, { recursive: true, force: true }); }

  const urls = 'git@github.com:duangsamonpd-ball/my-guide-irondesign.git\ngit@github-iron:iron-software/irondesign-system.git\n';
  expect('the mirror is read off the push URLs, by SSH alias too', mirrorFromPushUrls(urls, REPOS.ds), 'iron-software/irondesign-system');
  expect('an https push URL parses the same way', mirrorFromPushUrls('https://github.com/a/b.git\nhttps://github.com/org/mirror', 'a/b'), 'org/mirror');
  expect('one push URL means no mirror, not the primary audited twice', mirrorFromPushUrls(urls.split('\n')[0], REPOS.ds), null);
  const good = { visibility: 'private', private: true, has_issues: false, archived: false, has_wiki: false, has_discussions: false, has_pages: false, allow_forking: false };
  expect('the mirror as set up 2026-11-20 has no drift', mirrorSettingsDrift(good, { enabled: false }).length, 0);
  expect('Actions switched back on is caught', mirrorSettingsDrift(good, { enabled: true }).map((d) => d.id).join(), 'actions');
  expect('a mirror made public is caught', mirrorSettingsDrift({ ...good, visibility: 'public', private: false }, { enabled: false }).map((d) => d.id).join(), 'public');
  expect('an INTERNAL mirror is caught though it answers private: true', mirrorSettingsDrift({ ...good, visibility: 'internal' }, { enabled: false }).map((d) => d.id).join(), 'public');
  expect('a wiki or discussions switched on is caught', mirrorSettingsDrift({ ...good, has_wiki: true, has_discussions: true }, { enabled: false }).length, 2);
  expect('a missing field is drift, not a pass', mirrorSettingsDrift({}, {}).length, 7);
  const allBad = mirrorSettingsDrift({ visibility: 'public', has_issues: true, archived: true, has_wiki: true, has_discussions: true, has_pages: true, allow_forking: true }, { enabled: true }).map((d) => d.id);
  expect('every drift has its own finding id, so none hides another', new Set(allBad).size, 8);
  const h = (c) => c.repeat(40);
  const both = `${h('a')}\trefs/heads/main\n${h('b')}\trefs/tags/v0.2.0\n`;
  expect('ls-remote: every ref is read', lsRemoteRefs(both)?.size, 2);
  expect('ls-remote: no answer (exit 0, empty) is null, not an empty match', lsRemoteRefs(''), null);
  expect('ls-remote: a warning line is not a ref', lsRemoteRefs(`Warning: Permanently added github.com\n${h('a')}\trefs/heads/main`), null);
  expect('ls-remote: a remote with no main is null', lsRemoteRefs(`${h('b')}\trefs/tags/v0.2.0`), null);
  expect('refs: identical remotes differ nowhere', refsDiff(lsRemoteRefs(both), lsRemoteRefs(both)).length, 0);
  expect('refs: a tag pushed to one remote only is caught though main matches', refsDiff(lsRemoteRefs(both), lsRemoteRefs(`${h('a')}\trefs/heads/main`)).map((d) => d.ref).join(), 'refs/tags/v0.2.0');
  expect('refs: a branch someone pushed to the mirror only is caught', refsDiff(lsRemoteRefs(both), lsRemoteRefs(`${both}${h('c')}\trefs/heads/theirs`)).map((d) => d.ref).join(), 'refs/heads/theirs');
  expect('a comment whose date will not parse counts, not drops', recentComments([{ created_at: 'garbage' }], new Date()).length, 1);
  expect('slurped pages are flattened — page 2 is not dropped', slurpedList([[1, 2], [3]]).length, 3);
  let threw2 = false; try { slurpedList({ message: 'Not Found' }); } catch { threw2 = true; }
  expect('an object where pages were expected is refused, not read as empty', threw2, true);
  const cm = [{ created_at: '2026-11-20T00:00:00Z' }, { created_at: '2026-09-01T00:00:00Z' }];
  expect('a comment from this month counts, one from September does not', recentComments(cm, new Date('2026-11-24T00:00:00Z')).length, 1);

  expect('an advisory row carries its severity', auditFindings(planted)[0].severity, 'critical');
  expect('a critical in another project is a finding', advisoryStatus('critical', false).status, 'finding');
  expect('a high on a server names the days deadline', /within days/.test(advisoryStatus('high', true).due), true);
  expect('REFUSAL: a moderate (upstream residue) is a note, not a red row every month', advisoryStatus('moderate', true).status, 'note');
  expect('a severity this pass has never seen is a finding, not a note', advisoryStatus('urgent', false).status, 'finding');
  expect('Dependabot switched off is recognised', dependabotOff('gh: Dependabot alerts are disabled for this repository. (HTTP 403)'), true);
  expect('REFUSAL: any other gh failure is not read as "off"', dependabotOff('gh: Not Found (HTTP 404)'), false);
  expect('ahead/behind parses', JSON.stringify(aheadBehind('2\t3\n')), '{"behind":2,"ahead":3}');
  expect('REFUSAL: no upstream is null, not zero', aheadBehind("fatal: no upstream configured for branch 'main'"), null);

  const c = compare(['a', 'b'], ['b', 'c']);
  expect('compare: new / resolved / still', `${c.added}|${c.resolved}|${c.still}`, 'c|a|b');

  /* Running beside another harness: the process table, read as text. 500 is
     this pass, 400 the npm above it, 300 the shell above that. */
  const ps = [
    '  1     0 /sbin/launchd',
    '300     1 -zsh',
    '400   300 node /usr/local/bin/npm run audit:monthly',
    '500   400 node scripts/audit-monthly.mjs',
    '510   500 npm run check',
    '511   510 node scripts/check-wide.mjs --self-test',
    '600   300 npm run check',
    '601   600 node scripts/build-demos.mjs --check',
    '700     1 node /x/scripts/check-overflow.mjs',
    '800   300 node server.js',
    '900   300 grep -E scripts/check-wide.mjs',
    '950   300 sh -c (cd /x && node scripts/check-wide.mjs &)',
    '960   300 /bin/zsh -c source snap.sh && node scripts/audit-monthly.mjs | sed s/x/y/',
  ].join('\n');
  const others = foreignHarnesses(ps, 500).map((p) => p.pid).join(',');
  expect('a harness in another shell is foreign, with its child', others.split(',').filter((x) => ['600', '601'].includes(x)).length, 2);
  expect('an orphaned harness (parent 1) is foreign', others.includes('700'), true);
  expect('REFUSAL: its own children are not foreign', /\b51[01]\b/.test(others), false);
  expect('REFUSAL: the npm that started it is not foreign', others.includes('400'), false);
  expect('REFUSAL: a node server and a grep for a harness are not harnesses', /\b[89]00\b/.test(others), false);
  expect('REFUSAL: a shell whose script only MENTIONS a harness is not one', /\b9[56]0\b/.test(others), false);
  expect('exactly those three', others, '600,601,700');

  /* PLUMBING, live: a real harness-shaped process this pass did NOT start —
     double-forked so its parent is launchd, as a second terminal's would be. */
  {
    const td = mkdtempSync(join(tmpdir(), 'audit-overlap-'));
    mkdirSync(join(td, 'scripts'));
    const fake = join(td, 'scripts', 'check-fake.mjs');
    writeFileSync(fake, 'setTimeout(() => {}, 20000);\n');
    spawnSync('sh', ['-c', `(cd ${td} && ${JSON.stringify(node)} scripts/check-fake.mjs &)`], { stdio: 'ignore' });
    spawnSync('sleep', ['0.5']);
    const seen = lookForOthers() ?? [];
    const hit = seen.find((p) => p.cmd.includes('scripts/check-fake.mjs'));
    expect('LIVE: a harness started elsewhere is seen in the real process table', !!hit, true);
    if (hit) process.kill(hit.pid);
    rmSync(td, { recursive: true, force: true });
  }

  console.log(bad ? red(`\nSELF-TEST FAILED (${bad})\n`) : green(`\nSELF-TEST PASSED — ok, finding and error are told apart, and every parser refuses what it cannot read\n`));
  process.exit(bad ? 1 : 0);
}

/* ── the pass ─────────────────────────────────────────────────────────────── */

const SKIP_BROWSER = process.argv.includes('--skip-browser');
const started = new Date();
const today = started.toISOString().slice(0, 10);
console.log(`\naudit:monthly — ${today}${SKIP_BROWSER ? dim('  (--skip-browser)') : ''}\n`);

{
  const already = lookForOthers();
  if (already === null) { console.error(red('✖  could not read the process table (ps) — refusing rather than auditing blind\n')); process.exit(2); }
  if (already.length) {
    console.error(red(`✖  ${already.length} harness(es) already running beside this pass — refusing to start:`));
    for (const p of already) console.error(red(`     ${p.pid}  ${p.cmd.slice(0, 120)}`));
    console.error(dim('\n   Both would build the playground and write the same generated files, and the rows\n   this pass wrote would become the baseline next month compares with. Let them finish.\n'));
    process.exit(2);
  }
  overlap.clear();
  watching = true;
}

console.log('gates');
commandRow('gates', 'gates:check', 'npm run check', 'npm', ['run', 'check']);

console.log('\nharnesses — each self-test first; a red self-test voids its run');
if (SKIP_BROWSER) {
  row('harnesses', 'harness:skipped', 'note', 'skipped by --skip-browser');
} else {
  const HARNESSES = [
    ['overflow', 'overflow:self-test', 'overflow'],
    ['audit', 'preview:self-test', 'audit'],
    ['wide', 'wide:self-test', 'wide'],
    ['layout', 'layout:self-test', 'layout'],
    ['figma-size', 'figma-size:self-test', 'figma-size'],
    ['demo-styles', 'demo-styles:self-test', 'demo-styles'],
    ['open-panels', 'open-panels:self-test', 'open-panels'],
    ['state-diff', 'state-diff:self-test', null],
  ];
  for (const [name, selfTest, real] of HARNESSES) {
    const st = commandRow('harnesses', `harness:${name}:self-test`, `${name} --self-test`, 'npm', ['run', selfTest]);
    if (!real) continue;
    if (st.status !== 'ok') { row('harnesses', `harness:${name}`, 'error', name, 'not run — its self-test did not pass, so its answer would mean nothing'); continue; }
    commandRow('harnesses', `harness:${name}`, `npm run ${real}`, 'npm', ['run', real]);
  }
}

console.log('\ndeps');
{
  const a = run('npm', ['audit', '--json'], { timeoutMs: 120_000 });
  try {
    const f = auditFindings(a.out.slice(a.out.indexOf('{')));
    if (!f.length) row('deps', 'deps:advisory', 'ok', 'npm audit: no advisories');
    for (const x of f) row('deps', x.id, 'finding', `advisory: ${x.label}`, x.detail);
  } catch (e) { row('deps', 'deps:advisory', 'error', 'npm audit did not answer', `${e.message} — ${tail(a.out)}`); }

  const o = run('npm', ['outdated', '--json'], { timeoutMs: 120_000 });
  try {
    const rs = outdatedRows(o.out.includes('{') ? o.out.slice(o.out.indexOf('{')) : '');
    if (!rs.some((r) => r.status === 'finding')) row('deps', 'deps:in-range', 'ok', 'every in-range update is taken');
    for (const r of rs) {
      if (r.status !== 'finding') { row('deps', r.id, r.status, r.label); continue; }
      const t = run('npm', ['view', `${r.name}@${r.wanted}`, 'time', '--json'], { timeoutMs: 60_000 });
      let published = null;
      try { published = JSON.parse(t.out)[r.wanted]; } catch {}
      if (!published) { row('deps', r.id, 'finding', r.label, 'publish date unknown — check its age by hand before taking it'); continue; }
      const young = tooNew(published, started);
      if (young) row('deps', `deps:too-new:${r.name}`, 'note', `${r.label} — but ${r.wanted} is ${ageHours(young.ageDays)}h old; take it from ${young.revisit}`);
      else row('deps', r.id, 'finding', r.label);
    }
  } catch (e) { row('deps', 'deps:outdated', 'error', 'npm outdated did not answer', `${e.message} — ${tail(o.out)}`); }

  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
  const installed = (n) => { try { return JSON.parse(readFileSync(join(ROOT, 'node_modules', n, 'package.json'), 'utf8')).version; } catch { return null; } };
  const d = installedDrift(pkg, lock, installed);
  if (!d.length) row('deps', 'deps:installed', 'ok', 'node_modules matches the lockfile for every direct dependency');
  for (const x of d) row('deps', x.id, 'finding', x.label, 'npm ci');
}

console.log('\nskills room');
if (!existsSync(join(SKILLS_REPO, 'scripts/check-drift.mjs'))) {
  row('skills', 'skills:repo', 'error', `no skills repo at ${SKILLS_REPO}`);
} else {
  commandRow('skills', 'skills:radar', 'check-drift --gates --versions --audit --fail-on-drift', 'node', ['scripts/check-drift.mjs', '--gates', '--versions', '--audit', '--fail-on-drift'], { cwd: SKILLS_REPO }, warnings);
  // The radar a year from now. Round 1 found it would answer "move to nothing"
  // once Node 27 became LTS — a date-dependent bug only a future date shows.
  const ahead = new Date(started.getTime() + 365 * 864e5).toISOString().slice(0, 10);
  const f = run('node', ['scripts/check-drift.mjs', '--versions'], { cwd: SKILLS_REPO, env: { DRIFT_TODAY: ahead }, timeoutMs: 120_000 });
  const nodeBlock = strip(f.out).split('\n\n').find((b) => b.startsWith('node')) ?? '';
  if (f.status === 'error' || !nodeBlock) row('skills', 'skills:radar-ahead', 'error', `radar at ${ahead} did not answer`, tail(f.out));
  else if (/move to nothing —/.test(nodeBlock)) row('skills', 'skills:radar-ahead', 'finding', `radar at ${ahead} has no Node to name`, tail(nodeBlock, 2));
  else row('skills', 'skills:radar-ahead', 'ok', `radar at ${ahead} still names a target`, dim(tail(nodeBlock, 1)));

  // Wiring: every repo skill is a symlink into the repo, any copy of one
  // elsewhere under ~/.claude/skills is byte-identical to it (see treeDiff),
  // and the plugin is not loading a third.
  const repoSkills = readdirSync(join(SKILLS_REPO, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name);
  const bad = [];
  for (const n of repoSkills) {
    const p = join(LIVE_SKILLS, n);
    let ok = false;
    try { ok = lstatSync(p).isSymbolicLink() && realpathSync(p).startsWith(realpathSync(join(SKILLS_REPO, 'skills'))); } catch {}
    if (!ok) bad.push(n);
  }
  row('skills', 'skills:wiring', bad.length ? 'finding' : 'ok', bad.length ? `${bad.length} repo skill(s) not linked from ~/.claude/skills` : `all ${repoSkills.length} repo skills are symlinks into the repo`, bad.join(', '));

  const copies = [];
  for (const e of existsSync(LIVE_SKILLS) ? readdirSync(LIVE_SKILLS, { withFileTypes: true }) : []) {
    if (!e.isDirectory() || e.isSymbolicLink()) continue;
    const walk = (d, depth) => { for (const c of readdirSync(d, { withFileTypes: true })) { if (!c.isDirectory()) continue; if (repoSkills.includes(c.name)) copies.push(join(d, c.name).replace(homedir(), '~')); else if (depth < 2) walk(join(d, c.name), depth + 1); } };
    walk(join(LIVE_SKILLS, e.name), 0);
  }
  const behind = copies.filter((c) => { try { return treeDiff(c.replace('~', homedir()), join(SKILLS_REPO, 'skills', c.split('/').pop())).length > 0; } catch { return true; } });
  row('skills', 'skills:copies', behind.length ? 'finding' : 'ok',
    behind.length ? `${behind.length} of ${copies.length} cop${copies.length > 1 ? 'ies' : 'y'} of repo skills differ from the repo` : copies.length ? `${copies.length} copies of repo skills outside the repo, each identical to it` : 'no copy of a repo skill outside the repo',
    behind.length ? `${behind.map((c) => c.split('/').pop()).join(', ')} — re-upload dist/per-skill/<name>.zip on claude.ai (Customize → Skills); do not delete, the app has them no other way` : '');

  let pluginOn = false;
  try { pluginOn = JSON.parse(readFileSync(join(homedir(), '.claude/settings.json'), 'utf8')).enabledPlugins?.['figma-astro@figma-astro'] === true; } catch {}
  row('skills', 'skills:plugin', pluginOn ? 'finding' : 'ok', pluginOn ? 'figma-astro plugin is enabled — its cached skills load beside the symlinks' : 'figma-astro plugin is off (the symlinks are the one copy)');
}

console.log('\nprojects — every other repo that runs or deploys something');
for (const p of PROJECTS) {
  const name = p.repo ?? `${p.dir.replace(homedir(), '~')} (no GitHub repo)`;
  if (!existsSync(join(p.dir, 'package-lock.json'))) { row('projects', `proj:${p.key}:clone`, 'error', `${name}: no clone with a lockfile at ${p.dir.replace(homedir(), '~')}`); continue; }

  const a = run('npm', ['audit', '--json'], { cwd: p.dir, timeoutMs: 120_000 });
  try {
    const f = auditFindings(a.out.slice(a.out.indexOf('{')));
    const loud = f.filter((x) => advisoryStatus(x.severity, p.server).status === 'finding');
    if (!loud.length) row('projects', `proj:${p.key}:advisory`, 'ok', `${name}: npm audit — no critical or high`, f.length ? `${f.length} lower (${[...new Set(f.map((x) => x.severity))].join(', ')})` : '');
    for (const x of loud) row('projects', `proj:${p.key}:advisory:${x.name}`, 'finding', `${name}: ${x.label}`, `${x.detail} · ${advisoryStatus(x.severity, p.server).due}`);
  } catch (e) { row('projects', `proj:${p.key}:advisory`, 'error', `${name}: npm audit did not answer`, `${e.message} — ${tail(a.out)}`); }

  if (!p.repo) row('projects', `proj:${p.key}:dependabot`, 'note', `${name}: no GitHub repo, so no Dependabot — this pass is its only alarm`);
  else {
    const d = run('gh', ['api', `repos/${p.repo}/dependabot/alerts?state=open&per_page=100`], { timeoutMs: 60_000 });
    if (d.status !== 'ok') {
      if (dependabotOff(d.out)) row('projects', `proj:${p.key}:dependabot:off`, 'finding', `${name}: Dependabot alerts are OFF — nothing warns between passes`, `gh api -X PUT repos/${p.repo}/vulnerability-alerts`);
      else row('projects', `proj:${p.key}:dependabot`, 'error', `${name}: Dependabot did not answer`, tail(d.out));
    } else {
      let list = null; try { list = JSON.parse(d.stdout); } catch {}
      if (!Array.isArray(list)) row('projects', `proj:${p.key}:dependabot`, 'error', `${name}: Dependabot answer would not parse`, tail(d.out));
      else {
        const loud = list.filter((x) => advisoryStatus(x.security_advisory?.severity === 'medium' ? 'moderate' : x.security_advisory?.severity, p.server).status === 'finding');
        if (!loud.length) row('projects', `proj:${p.key}:dependabot`, 'ok', `${name}: Dependabot — on, no open critical or high`, list.length ? `${list.length} lower open` : '');
        for (const x of loud) row('projects', `proj:${p.key}:dependabot#${x.number}`, 'finding', `${name}: Dependabot #${x.number} ${x.security_advisory?.severity} — ${x.dependency?.package?.name}`, x.security_advisory?.summary ?? '');
      }
    }
  }

  try {
    const pkg = JSON.parse(readFileSync(join(p.dir, 'package.json'), 'utf8'));
    const lock = JSON.parse(readFileSync(join(p.dir, 'package-lock.json'), 'utf8'));
    const installed = (n) => { try { return JSON.parse(readFileSync(join(p.dir, 'node_modules', n, 'package.json'), 'utf8')).version; } catch { return null; } };
    const drift = installedDrift(pkg, lock, installed);
    if (!drift.length) row('projects', `proj:${p.key}:installed`, 'ok', `${name}: node_modules matches the lockfile`);
    for (const x of drift) row('projects', `proj:${p.key}:${x.id}`, 'finding', `${name}: ${x.label}`, 'npm ci');
  } catch (e) { row('projects', `proj:${p.key}:installed`, 'error', `${name}: package.json or lockfile would not parse`, e.message); }

  // `git init` with nothing committed is as unrecorded as no git at all —
  // figma-ds-token-audit sat that way, and the first version of this row,
  // asking only for `.git`, passed it in silence.
  const head = existsSync(join(p.dir, '.git')) ? run('git', ['rev-parse', '--verify', '-q', 'HEAD'], { cwd: p.dir, timeoutMs: 30_000 }) : null;
  if (!head || head.status !== 'ok') row('projects', `proj:${p.key}:git`, 'finding', `${name}: ${head ? 'a git repository with no commit' : 'not a git repository'} — nothing records it and nothing backs it up`);
  else if (!p.repo) row('projects', `proj:${p.key}:git`, 'note', `${name}: committed, but with no remote nothing backs it up`);
  else {
    // fetch only moves remote-tracking refs; nothing in the working tree changes.
    const f = run('git', ['fetch', '--quiet'], { cwd: p.dir, timeoutMs: 60_000 });
    const ab = aheadBehind(run('git', ['rev-list', '--left-right', '--count', '@{u}...HEAD'], { cwd: p.dir, timeoutMs: 30_000 }).stdout);
    if (f.status !== 'ok' || !ab) row('projects', `proj:${p.key}:git`, 'error', `${name}: could not compare with its remote`, tail(f.out));
    else if (ab.ahead) row('projects', `proj:${p.key}:git:unpushed`, 'finding', `${name}: ${ab.ahead} commit(s) on ${p.dir.replace(homedir(), '~')} not pushed`, 'in a deploying repo, not pushed is not live');
    else row('projects', `proj:${p.key}:git`, 'ok', `${name}: nothing unpushed`, ab.behind ? `${ab.behind} behind its remote` : '');
  }
}

console.log('\ngithub');
for (const [key, repo] of [...Object.entries(REPOS), ...PROJECTS.filter((p) => p.repo).map((p) => [p.key, p.repo])]) {
  const i = run('gh', ['issue', 'list', '-R', repo, '--state', 'open', '--json', 'number,title'], { timeoutMs: 60_000 });
  if (i.status !== 'ok') row('github', `gh:${key}:issues`, 'error', `${repo}: issues did not answer`, tail(i.out));
  else {
    const list = JSON.parse(i.out || '[]');
    if (!list.length) row('github', `gh:${key}:issues`, 'ok', `${repo}: no open issues`);
    for (const x of list) row('github', `gh:${key}#${x.number}`, 'finding', `${repo}#${x.number} open — ${x.title}`);
  }
  // A PR waits on a person and nothing reminds anyone: #11 sat six weeks
  // unreviewed before round 1 found it.
  const pr = run('gh', ['pr', 'list', '-R', repo, '--state', 'open', '--json', 'number,title,author,createdAt'], { timeoutMs: 60_000 });
  if (pr.status !== 'ok') row('github', `gh:${key}:prs`, 'error', `${repo}: PRs did not answer`, tail(pr.out));
  else {
    const list = JSON.parse(pr.out || '[]');
    if (!list.length) row('github', `gh:${key}:prs`, 'ok', `${repo}: no open PRs`);
    for (const x of list) {
      const days = Math.floor((started - new Date(x.createdAt)) / 864e5);
      row('github', `gh:${key}:pr#${x.number}`, 'finding', `${repo} PR #${x.number} open ${days} days (${x.author?.login}) — ${x.title}`);
    }
  }
  // A repo with no workflow has no CI to read — dashboard-command-room deploys
  // from a laptop. Asked live, so a workflow added later starts being read.
  const wf = run('gh', ['api', `repos/${repo}/actions/workflows`, '-q', '.total_count'], { timeoutMs: 60_000 });
  if (wf.status === 'ok' && wf.stdout.trim() === '0') { row('github', `gh:${key}:ci`, 'note', `${repo}: no CI workflows — every check is local`); continue; }
  const r = run('gh', ['run', 'list', '-R', repo, '--branch', 'main', '--limit', '30', '--json', 'workflowName,conclusion,status,headSha'], { timeoutMs: 60_000 });
  if (r.status !== 'ok') { row('github', `gh:${key}:ci`, 'error', `${repo}: CI did not answer`, tail(r.out)); continue; }
  const latest = new Map();
  for (const x of JSON.parse(r.out || '[]')) if (x.status === 'completed' && !latest.has(x.workflowName)) latest.set(x.workflowName, x);
  if (!latest.size) row('github', `gh:${key}:ci`, 'error', `${repo}: no completed run on main to read`);
  for (const [wf, x] of latest) row('github', `gh:${key}:ci:${wf}`, x.conclusion === 'success' ? 'ok' : 'finding', `${repo} · ${wf}: ${x.conclusion}`, x.headSha.slice(0, 7));
}

/* The org mirror (CLAUDE.md, Git). Its issues and Actions are off, so nobody in
   the org can reach this repo except through what is read here — and after
   every push only PRs, comments, alerts and notifications are read, so a
   month without pushes would otherwise go unread. Read as ball-phornphot, the
   account with org access, without switching the active gh account. */
console.log('\nmirror');
mirror: {
  const urls = run('git', ['remote', 'get-url', '--push', '--all', 'origin'], { timeoutMs: 30_000 });
  const M = urls.status === 'ok' ? mirrorFromPushUrls(urls.out, REPOS.ds) : null;
  if (!M) { row('mirror', 'mirror:none', 'error', 'origin has no second push URL — no mirror to read', tail(urls.out)); break mirror; }

  // Every branch and tag on the two remotes, compared with each other rather
  // than with local HEAD: local may be ahead with unpushed work, which is not
  // the mirror's fault. refs/pull/* is GitHub's, not pushed, so --heads --tags.
  const sides = pushTargets(urls.out).filter((t) => t.slug === REPOS.ds || t.slug === M).map((t) => {
    const r = run('git', ['ls-remote', '--heads', '--tags', t.url], { timeoutMs: 60_000 });
    return { ...t, refs: r.status === 'ok' ? lsRemoteRefs(r.stdout) : null, out: r.out || 'printed nothing' };
  });
  const primary = sides.find((x) => x.slug === REPOS.ds), mir = sides.find((x) => x.slug === M);
  const dead = sides.find((x) => !x.refs);
  if (!primary) row('mirror', 'mirror:sync', 'error', `origin has no push URL for the primary ${REPOS.ds}`);
  else if (dead) row('mirror', 'mirror:sync', 'error', `ls-remote did not answer for ${dead.url}`, tail(dead.out));
  else {
    const diff = refsDiff(primary.refs, mir.refs);
    if (!diff.length) row('mirror', 'mirror:sync', 'ok', `${M}: all ${primary.refs.size} branches and tags match the primary`, dim(primary.refs.get('refs/heads/main').slice(0, 7)));
    const short = (x) => x?.slice(0, 7) ?? 'absent';
    for (const d of diff) row('mirror', `mirror:ref:${d.ref}`, 'finding', `${M}: ${d.ref} is not the same on both — ${!d.b ? 'missing on the mirror' : !d.a ? 'only on the mirror' : 'at different commits'}`, `primary ${short(d.a)} · mirror ${short(d.b)}`);
  }

  const tok = run('gh', ['auth', 'token', '-u', 'ball-phornphot'], { timeoutMs: 30_000 });
  if (tok.status !== 'ok') { row('mirror', 'mirror:token', 'error', 'no gh token for ball-phornphot — the mirror cannot be read', tail(tok.out)); break mirror; }
  // stdout only: anything gh prints to stderr would otherwise become part of
  // the token, or of the JSON.
  const token = tok.stdout.trim();
  // A list endpoint is read to its last page. Without that, one page of 30 (50
  // for notifications) is all there is — and commit comments come OLDEST first,
  // so the recent ones would be the ones cut.
  const api = (path, { list = false } = {}) => {
    const r = run('gh', ['api', ...(list ? ['--paginate', '--slurp'] : []), path], { timeoutMs: 120_000, env: { GH_TOKEN: token } });
    if (r.status !== 'ok') return { err: tail(r.out) };
    try { const j = JSON.parse(r.stdout); return { json: list ? slurpedList(j) : j }; } catch (e) { return { err: `${e.message}: ${tail(r.out)}` }; }
  };

  const repo = api(`repos/${M}`), act = api(`repos/${M}/actions/permissions`);
  if (repo.err || act.err) row('mirror', 'mirror:settings', 'error', `${M}: settings did not answer`, repo.err ?? act.err);
  else {
    const drift = mirrorSettingsDrift(repo.json, act.json);
    if (!drift.length) row('mirror', 'mirror:settings', 'ok', `${M}: still push-only — private; issues, wiki, discussions, Pages, forking and Actions off`);
    for (const d of drift) row('mirror', `mirror:settings:${d.id}`, 'finding', `${M}: ${d.text}`);
  }

  const pulls = api(`repos/${M}/pulls?state=open&per_page=100`, { list: true });
  if (pulls.err) row('mirror', 'mirror:prs', 'error', `${M}: PRs did not answer`, pulls.err);
  else if (!pulls.json.length) row('mirror', 'mirror:prs', 'ok', `${M}: no open PRs`);
  else for (const x of pulls.json) row('mirror', `mirror:pr#${x.number}`, 'finding', `${M} PR #${x.number} (${x.user?.login}) — ${x.title}`, 'the primary never sees it');

  const alerts = api(`repos/${M}/dependabot/alerts?state=open&per_page=100`, { list: true });
  if (alerts.err) row('mirror', 'mirror:dependabot', 'error', `${M}: Dependabot did not answer`, alerts.err);
  else if (!alerts.json.length) row('mirror', 'mirror:dependabot', 'ok', `${M}: no open Dependabot alerts`);
  else for (const x of alerts.json) row('mirror', `mirror:dependabot#${x.number}`, 'finding', `${M} Dependabot #${x.number}: ${x.dependency?.package?.name} — ${x.security_advisory?.summary}`);

  const comments = api(`repos/${M}/comments?per_page=100`, { list: true });
  if (comments.err) row('mirror', 'mirror:comments', 'error', `${M}: commit comments did not answer`, comments.err);
  else {
    const recent = recentComments(comments.json, started);
    if (!recent.length) row('mirror', 'mirror:comments', 'ok', `${M}: no commit comments in the last 35 days`);
    for (const x of recent) row('mirror', `mirror:comment:${x.id}`, 'finding', `${M}: ${x.user?.login} commented on ${x.commit_id?.slice(0, 7)}`, x.html_url);
  }

  // The repo's own endpoint, not the account's inbox filtered here: the inbox
  // is every repo ball-phornphot watches, so this one's could sit past page 1.
  const notes = api(`repos/${M}/notifications?per_page=100`, { list: true });
  if (notes.err) row('mirror', 'mirror:notifications', 'error', `${M}: ball-phornphot's notifications did not answer`, notes.err);
  else {
    const mine = notes.json;
    if (!mine.length) row('mirror', 'mirror:notifications', 'ok', `${M}: no unread notifications`);
    for (const n of mine) row('mirror', `mirror:notification:${n.id}`, 'finding', `${M}: ${n.subject?.type} — ${n.subject?.title}`, n.reason);
  }
}

/* ── record, compare, exit ────────────────────────────────────────────────── */

watching = false;
lookForOthers();
if (overlap.size) {
  console.log('\naudit');
  row('audit', 'audit:overlap', 'error', `${overlap.size} other harness(es) ran during this pass — its rows are not evidence`,
    [...overlap].map(([pid, cmd]) => `${pid} ${cmd}`).join(' ⏎ '));
}

const open = rows.filter((r) => r.status === 'finding' || r.status === 'error');
mkdirSync(OUT_DIR, { recursive: true });
const earlier = readdirSync(OUT_DIR).filter((f) => /^monthly-\d{4}-\d{2}-\d{2}\.json$/.test(f) && f < `monthly-${today}.json`).sort();
if (!overlap.size) writeFileSync(join(OUT_DIR, `monthly-${today}.json`), JSON.stringify({ date: today, at: started.toISOString(), skipBrowser: SKIP_BROWSER, rows }, null, 2) + '\n');

console.log('');
if (earlier.length) {
  const prev = JSON.parse(readFileSync(join(OUT_DIR, earlier.at(-1)), 'utf8'));
  const prevOpen = prev.rows.filter((r) => r.status === 'finding' || r.status === 'error').map((r) => r.id);
  const c = compare(prevOpen, open.map((r) => r.id));
  console.log(`since ${prev.date}: ${red(`${c.added.length} new`)} · ${green(`${c.resolved.length} resolved`)} · ${c.still.length} still open`);
  for (const id of c.added) console.log(`  ${red('+')} ${id}`);
  for (const id of c.resolved) console.log(`  ${green('-')} ${id}`);
} else {
  console.log(dim('no earlier .audit/monthly-*.json — this run is the baseline next month compares with'));
}

const findings = rows.filter((r) => r.status === 'finding').length, errors = rows.filter((r) => r.status === 'error').length;
const mins = ((Date.now() - started) / 60000).toFixed(1);
console.log(open.length
  ? red(`\n✖  ${findings} finding(s), ${errors} instrument(s) that did not answer — ${rows.length} rows in ${mins} min\n`)
  : green(`\n✔  nothing has decayed — ${rows.length} rows in ${mins} min\n`));
console.log(overlap.size
  ? red(`   NOT written — an overlapped pass must not become the baseline. Run it again alone.\n`)
  : dim(`   written to .audit/monthly-${today}.json\n`));
process.exit(open.length ? 1 : 0);
