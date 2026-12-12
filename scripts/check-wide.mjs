#!/usr/bin/env node
/**
 * Iron Software Design System — what keeps growing past the canvas
 *
 * Every instrument in this repo stops at 1440. `check-overflow.mjs` sweeps to
 * 1440, `check-layout.mjs` to 1440, `preview.mjs --all` runs at 1440 and only
 * 1440, and every Figma frame is drawn at 1440. So a fault that exists only
 * above the canvas cannot be found here, and the first one was not: on
 * 2026-08-15 the page-experiments room reported FooterBar's review badges
 * sitting left of the partner logos beneath them on a wide monitor — 24 against
 * 240 at 1920, 24 against 560 at 2560 — because `.fb-mid-inner` had no
 * `max-width` while the bands above and below it did.
 *
 * WIDENING THE OVERFLOW SWEEP WOULD NOT HAVE FOUND IT. Nothing overflowed:
 * `.fb-mid-inner` was 1872 wide inside a 1920 parent, comfortably in its box at
 * every width. The fault was two bands that should line up stopping in
 * different places, which no per-element overflow question can ask.
 *
 * What this asks instead: an element wider than `--size-container-max` that
 * PAINTS NOTHING. A full-bleed band with a background is a deliberate thing —
 * the footer bars, the violet rainbow band. A full-bleed wrapper with nothing
 * painted is content that forgot its cap, which is exactly what `.fb-mid-inner`
 * and `.fb-tools-inner` were. Paint also ends the search down a branch, which is
 * what keeps the report to causes: an uncapped wrapper makes every 100%-wide
 * child wide too, and listing all of them buries the one that is wrong.
 *
 *   node scripts/check-wide.mjs                       every component
 *   node scripts/check-wide.mjs footerbar footer      just these
 *   node scripts/check-wide.mjs --widths 1920,3840
 *   node scripts/check-wide.mjs --json
 *   node scripts/check-wide.mjs --self-test           prove the detector
 *
 * A GATE SINCE 2026-12-12, in CI's render job. It was not one from its first
 * day, deliberately — Ball's call, 2026-08-15: exemptions written before a real
 * fault exists have hidden live bugs here before (`transform`, X-axis-only and
 * "absolute overlaps by design" each swallowed one on the same afternoon), so it
 * was to earn a gate by catching a SECOND real fault, on evidence. It did: the
 * ProductMenu phone layers, measured unframed at full width because their
 * frame was styled in the docs page only (ba3c0db). Unrun in between, it sat
 * red for VideoThumbnail's whole life and again for CodeExample's.
 *
 * Exit code is non-zero when anything is found that is not in ACCEPTED, when an
 * ACCEPTED entry or an @width declaration goes stale, when an @width block cannot
 * be read, or when a page cannot arm the detector.
 */

import { serveStatic } from './lib/serve.mjs';
import { readFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, basename } from 'node:path';

import { LOCAL_FONT_LINK, installOfflineGuard } from './lib/local-fonts.mjs';
import { parseWidthDecls, readWidthDecls } from './lib/width-decls.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const DIST = join(ROOT, 'playground/dist');

const red = (s) => `\x1b[31m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
const dim = (s) => `\x1b[90m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;

/* ── 0. the three that are not faults ─────────────────────────────────────────
 *
 * Keyed `<page>|<tag><classes>`. Same anti-rot rule as `check-overflow.mjs` and
 * `preview.mjs`: an entry that never fires on a full run is reported stale and
 * exits non-zero, so an excuse cannot outlive the thing it excuses.
 *
 * Each was measured before it was written down. None is "this looked fine".
 */
const ACCEPTED = new Map([
  [
    'select|div.lbl',
    'Playground demo scaffolding, not the component: the caption in each `.cell` of the states ' +
      'grid. The grid is docs-shell layout (docs.css `.spec-grid`), which the playground does not ' +
      'load, so above 1440 a cell and its caption span the viewport. Same call as `button|div.lbl`.',
  ],
  [
    'input|div.lbl',
    'Demo scaffolding, the caption in each `.cell` of the states grids — same call as `select|div.lbl`.',
  ],
  [
    'textarea|div.lbl',
    'Demo scaffolding, the caption in each `.cell` of the states grid — same call as `select|div.lbl`.',
  ],
  [
    'input|div.demo-field',
    'Demo scaffolding: the hand-built composition in each password-states cell (an Input above a ' +
      'PasswordChecklist), written in the demo page as a consuming page would. Not a component root — ' +
      'every Input root opens with `fld`, so this key cannot excuse one.',
  ],
  [
    'siteheader|div.shd-page',
    'Playground demo scaffolding: the stand-in page under the header in each SiteHeader stage, ' +
      'there so the scrim and the sticky strip have something to sit over. Not part of the component.',
  ],
  [
    'gallery|div.gcard-meta',
    'The Components overview card\'s caption (name, description), written in the gallery demo page. ' +
      'Wide cards span the grid; above 1440 the grid spans the viewport because the docs column ' +
      'that caps it is docs-shell layout the playground does not load.',
  ],
  [
    'footerbar|div.fb-tools-clip',
    'The Free-tools reveal clipper. `.fb-tools` above it paints the band background and is meant ' +
      'to be full-bleed; this element exists only to be `overflow: hidden` for the 0fr→1fr ' +
      'disclosure, and the content inside it — `.fb-tools-inner` — carries the cap as of 8ac7610. ' +
      'Capping the clipper instead would stop the gradient at 1440.',
  ],
  [
    'table|table.w-full',
    'Table fills its container by design — `w-full`, as Flowbite\'s reference does — and ships no ' +
      'width of its own, the same call as Select above: the page decides how wide a table is. The ' +
      'demo sits in a full-width docs cell, so above 1440 it grows with the viewport (2558px at ' +
      '2560). Accepted 2026-09-18, the day the component shipped.',
  ],
  [
    'table|tr',
    'Table fills its container by design — `w-full`, as Flowbite\'s reference does — and ships no ' +
      'width of its own, the same call as Select above: the page decides how wide a table is. The ' +
      'demo sits in a full-width docs cell, so above 1440 it grows with the viewport (2558px at ' +
      '2560). Accepted 2026-09-18, the day the component shipped.',
  ],
  [
    'gallery|table.w-full',
    'Table fills its container by design — `w-full`, as Flowbite\'s reference does — and ships no ' +
      'width of its own, the same call as Select above: the page decides how wide a table is. The ' +
      'demo sits in a full-width docs cell, so above 1440 it grows with the viewport (2558px at ' +
      '2560). Accepted 2026-09-18, the day the component shipped.',
  ],
  [
    'gallery|tr',
    'Table fills its container by design — `w-full`, as Flowbite\'s reference does — and ships no ' +
      'width of its own, the same call as Select above: the page decides how wide a table is. The ' +
      'demo sits in a full-width docs cell, so above 1440 it grows with the viewport (2558px at ' +
      '2560). Accepted 2026-09-18, the day the component shipped.',
  ],
]);

/* ── 0b. components whose width is the page's ────────────────────────────────
 *
 * Some components ship no width of their own on purpose — the page decides how
 * wide a thumbnail or a code card is (Ball's rulings 2026-11-05 and 2026-12-12).
 * In a full-width demo cell they grow with the viewport, which is correct, and
 * excusing them here one element at a time had two faults: a converted
 * component's key is a utility (`span.absolute` excused EVERY absolute span on
 * the page), and every new component of the kind arrived as a red run waiting
 * for an entry.
 *
 * So the component says it, in its own header, the way `@figma-size` does:
 *
 *   @width page
 *     select .cex
 *
 * and inside a root that `select` matches, this sweep asks the two questions
 * that ARE still faults for such a component, instead of "is it capped":
 *
 *   - is the root no wider than the slot it was given (its parent), and
 *   - is nothing inside it wider than the root.
 *
 * Both hold → the element fills its slot as declared, and is listed as such.
 * Either fails → it is a finding like any other. A declaration that excuses
 * nothing on a full run is STALE and fails the run, and a block that cannot be
 * read is an error, never a skip.
 */
/* ── 1. arguments ─────────────────────────────────────────────────────────── */

const DEFAULT_WIDTHS = [1920, 2560];

function fail(msg) {
  console.error(red(`\n✖  ${msg}\n`));
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { pages: [], widths: DEFAULT_WIDTHS };
  const takesValue = new Set(['--widths', '--pages']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (takesValue.has(a)) {
      const v = argv[++i];
      if (v === undefined) fail(`${a} needs a value`);
      if (a === '--widths') opts.widths = v.split(',').map((n) => Number(n.trim()));
      else opts.pages.push(...v.split(',').map((s) => s.trim()));
    } else if (a.startsWith('--') && a.includes('=')) {
      const [k, ...rest] = a.split('=');
      argv.splice(i--, 1, k, rest.join('='));
    } else if (a.startsWith('--')) {
      opts[a.slice(2)] = true;
    } else {
      opts.pages.push(a);
    }
  }
  if (opts.widths.some((w) => !Number.isFinite(w) || w < 240)) {
    fail(`--widths must be viewport widths, got ${opts.widths.join(',')}`);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const fullRun = opts.pages.length === 0 && opts.widths === DEFAULT_WIDTHS;

if (!opts.selfTest && !opts['self-test'] && !existsSync(join(DIST, 'demos'))) {
  fail('playground/dist/demos is missing — run `npm --prefix playground run build` first.');
}

/* ── 2. the page the harness serves ───────────────────────────────────────── */

/* Identical to the overflow sweep's: a demo page carries only Astro's scoped
   CSS, so without the tokens every var() collapses and `--size-container-max`
   resolves to nothing — which would make EVERY wrapper look uncapped and the
   report all noise. capOf() below refuses rather than guessing when that
   happens. */
const INJECT =
  LOCAL_FONT_LINK +
  '<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/utilities.css">' +
  '<style>* { margin: 0; padding: 0; box-sizing: border-box; }</style>' +
  "<style>body { font-family: 'Montserrat', sans-serif; }</style>";


/**
 * The fixture behind --self-test. Every row has an answer known before the
 * browser starts, and the two REFUSAL rows are the point: a detector that
 * reports the uncapped wrapper is only worth something if it stays quiet about
 * the capped one beside it and about the painted band around both.
 */
const SELF_TEST_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>check-wide.mjs self-test</title>
<style>
  :root { --size-container-max: 90rem; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  /* The demo root PAINTS on purpose. Without that, a wide painted band is
     skipped for being inside a wide unpainted ancestor, and the fixture cannot
     tell "paint stops the walk" from "paint is ignored" — measured 2026-08-15,
     when disabling the paint test left all ten checks green. */
  [data-demo] { background: #0B0B0B; }
  .band { background: #222; display: flex; justify-content: center; padding: 0 24px; }
  .art  { background-image: linear-gradient(#000, #111); display: flex; justify-content: center; }
  .capped   { width: 100%; max-width: var(--size-container-max); }
  .spacer   { width: 100%; }
  .uncapped { width: 100%; }
</style></head><body>
<div data-demo="boxed" style="max-width:420px"><div class="band">a demo in a docs box</div></div>
<div data-demo="self-test">
  <div class="band"><div class="capped" id="capped">capped, must stay quiet</div></div>
  <div class="band"><div class="uncapped" id="uncapped">uncapped, must be reported</div></div>
  <div class="art"><div class="uncapped" id="under-image">uncapped under a background IMAGE band</div></div>
  <div class="band"><div class="uncapped" id="outer"><div class="uncapped" id="inner">nested, only the outer is the cause</div></div></div>
  <div class="band"><div class="spacer" id="empty"></div></div>
  <div class="band"><div class="capped" id="narrow" style="max-width:200px">narrow</div></div>
  <div class="stack" style="position:relative"><div style="position:absolute;inset:0">an overlay, not a band</div><div style="position:relative"></div><div class="band"><div class="capped">a capped bar</div></div><div class="band"><div class="stacked-uncapped" style="width:100%">an uncapped bar's content</div></div></div>
</div>
</body></html>`;

/* The page-width fixture, a page of its own so its deliberately wide elements
   cannot move the readings the rows above are about. Roots: .pw, .pw2, .pw3. */
const SELF_TEST_PW_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>check-wide.mjs self-test — @width page</title>
<style>
  :root { --size-container-max: 90rem; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  [data-demo] { background: #0B0B0B; }
  .slot { overflow: hidden; }
  .pw, .pw2, .pw3 { display: block; width: 100%; background: #1E293B; }
</style></head><body>
<div data-demo="self-test">
  <div class="slot"><section class="pw"><div class="pw-inner">fills its slot, must be excused</div></section></div>
  <div class="slot"><section class="pw2"><div class="pw-over" style="width:3000px">wider than its root, must be reported</div></section></div>
  <div class="slot" style="width:1600px"><section class="pw3" style="width:1800px"><div>root wider than its slot</div></section></div>
</div>
</body></html>`;

async function startServer() {
  /* Same arrangement as check-overflow: `/demos/*` is the playground render
     with the docs styling injected, everything else is a file from docs/ or
     the build, and a demo's `assets/x` resolves from either root. */
  return serveStatic({
    roots: [DOCS, DIST],
    fixtures: { '/__self-test.html': SELF_TEST_HTML, '/__self-test-pw.html': SELF_TEST_PW_HTML },
    handle: async (path) => {
      if (!path.startsWith('/demos/')) return null;
      try { return { body: (await readFile(join(DIST, normalize(path)), 'utf8')).replace('<body>', `${INJECT}<body>`) }; }
      catch { return null; }
    },
  });
}

/* ── 3. the detector, as it runs inside the page ──────────────────────────── */

const IN_PAGE = `
function classesOf(el) {
  return (el.getAttribute('class') || '').split(/\\s+/).filter(Boolean);
}

/* Display name: the first three classes and a count. A converted component
   wears a dozen Tailwind utilities and printing all of them hides the finding
   inside its own label. */
function elName(el) {
  const cls = classesOf(el);
  const head = cls.slice(0, 3).map((c) => '.' + c).join('');
  return el.tagName.toLowerCase() + head + (cls.length > 3 ? ' +' + (cls.length - 3) : '');
}

/* Key: the tag and its FIRST class only. In this repo that is the semantic name
   — sel-opt, fb-tools-clip, lbl — and everything after it is a Tailwind
   (no backticks in here: this whole probe is a template literal)
   utility. Keying on the full list would invalidate an ACCEPTED entry the day
   someone changes a colour, which is anti-rot firing on the wrong thing. */
function keyOf(el) {
  const cls = classesOf(el);
  return el.tagName.toLowerCase() + (cls.length ? '.' + cls[0] : '');
}

/* Resolved in the page, never hardcoded here: the cap is a token, and a run
   that cannot resolve it must refuse rather than measure against a number this
   file believes. Returns 0 when the tokens did not load. */
function capOf() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--size-container-max)';
  document.body.appendChild(probe);
  const w = probe.getBoundingClientRect().width;
  probe.remove();
  return Math.round(w);
}

/* Paint is what separates a deliberate full-bleed band from a wrapper that
   forgot its cap — and it is what stops the walk going deeper, so the report
   names causes and not their consequences. */
function paints(el) {
  const s = getComputedStyle(el);
  const bg = s.backgroundColor;
  const transparent = bg === 'transparent' || /rgba\\(0, 0, 0, 0\\)/.test(bg);
  return !transparent || s.backgroundImage !== 'none';
}

/* A wrapper that paints nothing but whose every visible child paints is a
   STACK OF BANDS — SiteHeader's TopNav over ProductMenu, a footer's bars —
   not content that forgot its cap. It is not reported, and it does not hide its
   children from the walk: each band's own contents are still asked. Found
   2026-12-12, when demo stages first painted and SiteHeader's <header> — two
   capped bars and nothing else — read as a finding. */
function isBandStack(el) {
  /* Children that take up room in the flow only: an absolutely placed overlay
     sits over the bands, and a zero-height one — SiteHeader's scrim at rest,
     transparent and 0 tall until a panel opens — is not a band either. */
  const kids = [...el.children].filter((k) => {
    const r = k.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !['absolute', 'fixed'].includes(getComputedStyle(k).position);
  });
  return kids.length > 0 && kids.every((k) => paints(k) || isBandStack(k));
}

function demoOf(el) {
  const root = el.closest('[data-demo]');
  return root ? root.getAttribute('data-demo') : '?';
}

/* The nearest ancestor-or-self that a component declared page-width
   (\@width page). Returns the root and the selector that matched it. */
function pageWidthRoot(el, roots) {
  let best = null;
  for (const sel of roots) {
    const r = el.closest(sel);
    if (r && (!best || best.root.contains(r))) best = { root: r, sel };
  }
  return best;
}

/* Returns findings; an element inside a declared page-width root that fills
   its slot comes back with fills set, so a caller can list it apart. */
function wide(cap, roots = []) {
  const out = [];
  for (const el of document.querySelectorAll('[data-demo] *')) {
    const w = el.getBoundingClientRect().width;
    if (w <= cap + 0.5) continue;
    /* Inside a page-width component the question is not "is it capped" but
       "does it stay inside the slot it was given". Asked of every element in
       the root, painted or not and outermost or not, because the root itself
       usually paints and would otherwise end the walk unasked. */
    const pw = roots.length ? pageWidthRoot(el, roots) : null;
    if (pw) {
      const rootW = pw.root.getBoundingClientRect().width;
      const slot = pw.root.parentElement ? pw.root.parentElement.getBoundingClientRect().width : rootW;
      const ok = rootW <= slot + 0.5 && w <= rootW + 0.5;
      {
        out.push({ key: keyOf(el), name: elName(el), elWidth: Math.round(w * 10) / 10,
                   parent: el.parentElement ? elName(el.parentElement) : '—', demo: demoOf(el),
                   fills: ok ? pw.sel : null,
                   why: ok ? '' : rootW > slot + 0.5
                     ? 'declared @width page, but the root (' + Math.round(rootW) + ') is wider than its slot (' + Math.round(slot) + ')'
                     : 'declared @width page, but this is wider than its root (' + Math.round(rootW) + ')' });
      }
      continue;
    }
    if (paints(el)) continue;
    if (isBandStack(el)) continue;
    /* An empty spacer that happens to be full width is not content. */
    if (el.children.length === 0 && !el.textContent.trim()) continue;
    /* Outermost per branch. A wrapper with no cap makes every 100%-wide
       descendant wide as well; the one to fix is the ancestor. */
    const p = el.parentElement;
    if (p && p.closest('[data-demo]') && p.getBoundingClientRect().width > cap + 0.5 && !paints(p) && !isBandStack(p)) continue;
    out.push({ key: keyOf(el), name: elName(el), elWidth: Math.round(w * 10) / 10,
               parent: p ? elName(p) : '—', demo: demoOf(el), fills: null, why: '' });
  }
  return out;
}

/* The arming check, and it is falsifiable on any machine: plant a painted band
   holding an uncapped wrapper, assert the detector SEES it and names it, then
   remove it and assert the reading returns to what it was. A detector that
   cannot see a fault it was just handed is not evidence about the page. */
function armCheck(cap, roots = []) {
  const live = () => wide(cap, roots).filter((f) => !f.fills);
  if (!document.querySelector('[data-demo]')) return { ok: false, why: 'no [data-demo] root' };
  const before = live().length;
  /* The plant goes in a demo root OF ITS OWN at the end of the body. It used
     to go in the first [data-demo], which since 2026-12-12 carries its docs
     box — a 420px canvas, say — so the planted band could never be wide and 8
     pages refused to arm. */
  const root = document.createElement('div');
  root.setAttribute('data-demo', '__arm');
  document.body.appendChild(root);

  const band = document.createElement('div');
  band.style.cssText = 'background:#123456;display:flex;justify-content:center';
  const child = document.createElement('div');
  child.style.cssText = 'width:100%';
  child.textContent = 'armed';
  child.className = '__arm';
  band.appendChild(child);
  root.appendChild(band);

  const during = live();
  const saw = during.some((f) => f.key.includes('__arm'));

  root.remove();
  const after = live().length;

  return { ok: saw && after === before, saw, before, during: during.length, after,
           why: !saw ? 'planted fault not seen' : after !== before ? 'reading did not return to baseline' : '' };
}
`;

/* ── 4. browser ───────────────────────────────────────────────────────────── */

let chromium;
try { ({ chromium } = await import('playwright-core')); }
catch { fail('playwright-core is not installed — run `npm ci`.'); }

const { server, origin } = await startServer();
let browser;
try { browser = await chromium.launch({ channel: 'chrome' }); }
catch (e) { server.close(); fail(`could not launch Google Chrome (channel: 'chrome')\n   ${e.message}`); }

/* ── 4a. self-test ────────────────────────────────────────────────────────── */

if (opts['self-test'] || opts.selfTest) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1000 } });
  const escaped = await installOfflineGuard(context, origin);
  const page = await context.newPage();
  await page.goto(`${origin}/__self-test.html`, { waitUntil: 'networkidle' });
  await page.addScriptTag({ content: IN_PAGE });

  const cap = await page.evaluate(() => capOf());
  const at = async (w) => {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
    return page.evaluate((c) => wide(c), cap);
  };
  const wide1920 = await at(1920);
  const keys1920 = wide1920.map((f) => f.key).join(' ');
  const wide1280 = await at(1280);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  const armed = await page.evaluate((c) => armCheck(c), cap);

  let checks = [
    ['the cap is read from the page, not from this file', cap === 1440, `${cap}px`],
    ['the uncapped wrapper is reported', keys1920.includes('uncapped'), keys1920 || '(nothing)'],
    ['REFUSAL: the capped wrapper beside it is not', !wide1920.some((f) => f.key === 'div.capped'), ''],
    ['REFUSAL: the painted band around them is not', !wide1920.some((f) => f.key === 'div.band'), ''],
    ['a background IMAGE counts as paint too', !wide1920.some((f) => f.key === 'div.art'), ''],
    ['nesting reports the cause once, not every descendant',
      wide1920.filter((f) => f.key === 'div.uncapped').length === 3, `${wide1920.filter((f) => f.key === 'div.uncapped').length} of 3 expected`],
    ['REFUSAL: an empty full-width spacer is not content',
      !wide1920.some((f) => f.key === 'div.spacer') && wide1920.every((f) => f.elWidth > 0), ''],
    ['REFUSAL: nothing at all below the cap', wide1280.length === 0, `${wide1280.length} at 1280`],
    ['REFUSAL: a stack of painted bands is not reported', !wide1920.some((f) => f.key === 'div.stack'), ''],
    ['…and does not hide an uncapped bar\'s content', wide1920.some((f) => f.key === 'div.stacked-uncapped'), ''],
    ['the arming plants a fault and sees it', armed.ok, armed.why || `${armed.before}/${armed.during}/${armed.after}`],
  ];

  /* @width page — on its own page, then the parser on strings. */
  await page.goto(`${origin}/__self-test-pw.html`, { waitUntil: 'networkidle' });
  await page.addScriptTag({ content: IN_PAGE });
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
  const PW = ['.pw', '.pw2', '.pw3'];
  const pw = await page.evaluate(([c, rs]) => wide(c, rs), [cap, PW]);
  const pwBare = await page.evaluate((c) => wide(c), cap);
  const pwLive = (k) => pw.some((f) => f.key === k && !f.fills);
  const pwFill = (k) => pw.some((f) => f.key === k && f.fills);
  checks.push(
    ['@width: an element filling its slot is excused', pwFill('div.pw-inner') && !pwLive('div.pw-inner'), ''],
    ['CONTROL: undeclared, the same element is reported', pwBare.some((f) => f.key === 'div.pw-inner'), ''],
    ['REFUSAL @width: wider than its root is reported', pwLive('div.pw-over'), pw.find((f) => f.key === 'div.pw-over')?.why ?? '(not seen)'],
    ['REFUSAL @width: a root wider than its slot is reported', pwLive('section.pw3'), pw.find((f) => f.key === 'section.pw3')?.why ?? '(not seen)'],
  );
  const goodDecl = `/**\n * A thing.\n *\n * @width page\n *   select .cex\n *\n * More prose.\n */`;
  const parse = (src) => parseWidthDecls(src, 'X.astro');
  checks.push(
    ['CONTROL: a well-formed @width block parses', (() => { const r = parse(goodDecl); return r.decls.length === 1 && r.decls[0].select === '.cex' && !r.errors.length; })(), ''],
    ['@width with a value other than page is an error', parse(goodDecl.replace('@width page', '@width 1180')).errors.length > 0, ''],
    ['@width page with no select is an error', (() => { const r = parse(goodDecl.replace(' *   select .cex\n', '')); return r.errors.length > 0 && !r.decls.length; })(), ''],
    ['@width with an unknown field is an error', parse(goodDecl.replace('select .cex', 'selector .cex')).errors.length > 0, ''],
    ['@width given select twice is an error', parse(goodDecl.replace(' *   select .cex\n', ' *   select .cex\n *   select .x\n')).errors.length > 0, ''],
    ['a file with no @width is no declaration and no error', (() => { const r = parse('const x = 1;\n'); return !r.decls.length && !r.errors.length; })(), ''],
    ['nothing left the local origin', escaped.length === 0, escaped.join(', ')],
  );

  console.log(bold('\n  check-wide.mjs self-test\n'));
  for (const [label, ok, detail] of checks) {
    console.log(`   ${ok ? green('✔') : red('✖')} ${label.padEnd(52)} ${dim(detail)}`);
  }
  await browser.close();
  server.close();
  const bad = checks.filter(([, ok]) => !ok).length;
  console.log(bad ? red(bold(`\n✖  ${bad} of ${checks.length} self-test checks failed\n`))
                  : green(bold(`\n✔  ${checks.length} self-test checks pass\n`)));
  process.exit(bad ? 1 : 0);
}

/* ── 4b. the sweep ────────────────────────────────────────────────────────── */

const widthDecls = readWidthDecls();
if (widthDecls.errors.length) {
  await browser.close(); server.close();
  fail(`an @width block cannot be read — that is not a component that is fine:\n   ${widthDecls.errors.join('\n   ')}`);
}
const ROOTS = widthDecls.decls.map((d) => d.select);

let pages = readdirSync(join(DIST, 'demos')).filter((f) => f.endsWith('.html')).sort();
if (opts.pages.length) {
  const want = new Set(opts.pages.map((p) => p.replace(/\.html$/, '')));
  const missing = [...want].filter((w) => !pages.includes(`${w}.html`));
  if (missing.length) fail(`no demo for: ${missing.join(', ')}`);
  pages = pages.filter((f) => want.has(basename(f, '.html')));
}

const WIDTHS = opts.widths;
const findings = [];
const filled = [];
const rows = [];
let unarmed = 0;

if (!opts.json) {
  console.log(bold(`\n  Wide sweep — ${pages.length} component(s) × ${WIDTHS.join(', ')}\n`));
  console.log(dim(`    ${'component'.padEnd(15)}${WIDTHS.map((w) => String(w).padStart(7)).join('')}   armed`));
}

/* One context for the whole sweep, so the vendored font is fetched once. */
const context = await browser.newContext({ viewport: { width: WIDTHS[WIDTHS.length - 1], height: 1200 } });
const escapes = await installOfflineGuard(context, origin);

for (const file of pages) {
  const name = basename(file, '.html');
  const page = await context.newPage();
  await page.setViewportSize({ width: WIDTHS[WIDTHS.length - 1], height: 1200 });
  await page.goto(`${origin}/demos/${file}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.addScriptTag({ content: IN_PAGE });
  await page.evaluate(() => document.fonts.ready);

  const cap = await page.evaluate(() => capOf());
  /* A selector the browser will not parse would throw inside closest() for
     every element; ask once, up front, and refuse. */
  const badSel = await page.evaluate((rs) => rs.filter((r) => { try { document.querySelector(r); return false; } catch { return true; } }), ROOTS);
  if (badSel.length) { await browser.close(); server.close(); fail(`@width select is not a selector: ${badSel.join(', ')}`); }
  const armed = cap > 0 ? await page.evaluate(([c, rs]) => armCheck(c, rs), [cap, ROOTS]) : { ok: false, why: '' };
  const ready = cap > 0 && armed.ok;

  const cells = [];
  for (const w of WIDTHS) {
    if (!ready) { cells.push(null); continue; }
    await page.setViewportSize({ width: w, height: 1200 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
    const all = await page.evaluate(([c, rs]) => wide(c, rs), [cap, ROOTS]);
    const found = all.filter((f) => !f.fills);
    for (const f of all) (f.fills ? filled : findings).push({ page: name, width: w, ...f });
    cells.push(found.length);
  }
  await page.close();

  if (!ready) unarmed++;
  const why = cap === 0 ? 'tokens did not apply — --size-container-max resolves to nothing' : armed.why;
  rows.push({ name, cells, ready, why, cap });

  if (!opts.json) {
    const cellText = cells.map((n) => (n === null ? dim('      —') : n === 0 ? green('      ·') : yellow(String(n).padStart(7)))).join('');
    console.log(`    ${name.padEnd(15)}${cellText}   ${ready ? green('yes') : red('NO — ' + why)}`);
  }
}

await browser.close();
server.close();

/* ── 5. report ────────────────────────────────────────────────────────────── */

/* One row per distinct element: the same wrapper at two widths is one problem. */
const grouped = new Map();
for (const f of findings) {
  const id = `${f.page}|${f.demo}|${f.key}`;
  if (!grouped.has(id)) grouped.set(id, { ...f, widths: [], widest: 0 });
  const g = grouped.get(id);
  g.widths.push(f.width);            // the VIEWPORT it was seen at
  if (f.elWidth > g.widest) g.widest = f.elWidth;
}

const seen = new Set();
const live = [];
for (const g of grouped.values()) {
  const k = `${g.page}|${g.key}`;
  if (ACCEPTED.has(k)) { seen.add(k); g.accepted = ACCEPTED.get(k); }
  else live.push(g);
}

const stale = fullRun ? [...ACCEPTED.keys()].filter((k) => !seen.has(k)) : [];
/* The same anti-rot rule for declarations: one that excused nothing on a full
   run is either aimed at a root that no longer exists or no longer needed. */
const usedSel = new Set(filled.map((f) => f.fills));
const staleDecls = fullRun ? widthDecls.decls.filter((d) => !usedSel.has(d.select)) : [];
for (const d of staleDecls) stale.push(`@width page in ${d.file} (select ${d.select}) excused nothing`);

if (opts.json) {
  console.log(JSON.stringify({ widths: WIDTHS, fullRun, rows, live, accepted: [...seen], pageWidth: widthDecls.decls, filled: filled.length, stale, escapes }, null, 2));
} else {
  if (live.length) {
    console.log(red(bold(`\n  ${live.length} element(s) still growing past the canvas:\n`)));
    for (const g of live) {
      console.log(`    ${bold(g.page)} ${dim('· ' + g.demo)}  ${g.name}`);
      console.log(dim(`      ${g.widest}px wide inside ${g.parent} — at viewport ${[...new Set(g.widths)].join(', ')}`));
      if (g.why) console.log(red(`      ${g.why}`));
    }
  }
  if (widthDecls.decls.length) {
    console.log(dim(`\n  ${widthDecls.decls.length} component(s) declare @width page — the page decides their width:`));
    for (const d of widthDecls.decls) {
      const n = new Set(filled.filter((f) => f.fills === d.select).map((f) => `${f.page}|${f.demo}|${f.key}`)).size;
      console.log(dim(`    ${d.component.padEnd(16)} ${d.select.padEnd(18)} ${n} element(s) filled their slot`));
    }
  }
  if (seen.size) {
    console.log(dim(`\n  ${seen.size} accepted and re-confirmed this run:`));
    for (const k of seen) console.log(dim(`    ${k}\n      ${ACCEPTED.get(k)}`));
  }
  if (stale.length) {
    console.log(red(bold(`\n  ${stale.length} excuse(s) never fired — ACCEPTED entries or @width declarations that outlived the thing:\n`)));
    for (const k of stale) console.log(red(`    ${k}`));
  }
  if (escapes.length) console.log(red(`\n  requests left the local origin: ${escapes.join(', ')}`));
  if (unarmed) console.log(red(`\n  ${unarmed} page(s) could not arm the detector — their columns say nothing.`));

  const bad = live.length || stale.length || unarmed || escapes.length;
  console.log(bad
    ? red(bold(`\n✖  ${live.length} finding(s), ${stale.length} stale, ${unarmed} unarmed\n`))
    : green(bold(`\n✔  nothing grows past ${rows[0]?.cap ?? 1440}px that does not paint — ${pages.length} component(s) × ${WIDTHS.length} widths\n`)));
}

process.exit(live.length || stale.length || unarmed || escapes.length ? 1 : 0);
