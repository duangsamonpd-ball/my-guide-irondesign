#!/usr/bin/env node
/**
 * Iron Software Design System — generate tailwind/theme.css from tailwind/tokens.css
 *
 *   tokens.w3c.json  →  tailwind/tokens.css  →  tailwind/theme.css
 *   (source of truth)   (hand-authored)         (generated — do not edit)
 *
 * tokens.css stays plain CSS so non-Tailwind projects can `@import` it as-is.
 * theme.css is the Tailwind v4 entry point: same values, registered with `@theme`
 * so utilities generate, plus a `.dark` block wired from the dark tokens.
 *
 * Run:    node scripts/build-theme.mjs
 * Verify: node scripts/build-theme.mjs --check   (fails if either output is stale)
 *
 * Two outputs. tailwind/theme.css is the Tailwind v4 entry, built below.
 * docs/tokens.css is a verbatim copy of tokens.css: GitHub Pages publishes
 * /docs as the site root, so the docs pages cannot link anything outside it.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'tailwind/tokens.css');
const OUT = join(ROOT, 'tailwind/theme.css');
const CHECK = process.argv.includes('--check');

/* ── parse tokens.css ────────────────────────────────────────────────────── */

/**
 * Only the `:root` block defines tokens. tokens.css also carries a `.dark` block
 * that re-points light names at dark values — reading those as declarations would
 * overwrite half the palette with its dark counterpart.
 */
export function rootBlock(css) {
  const start = css.indexOf(':root {');
  if (start === -1) throw new Error('tokens.css has no :root block');
  const end = css.indexOf('\n}', start);
  return css.slice(start, end);
}

/**
 * The RESPONSIVE block — the only rules in tokens.css that change a token with
 * the viewport — copied into theme.css as written. It must sit after `.dark`:
 * every token parser here stops at `.dark`, which is what keeps an override in
 * a media query from being read as the token's definition. A block above it
 * would be, so that is a build error rather than a quiet wrong value.
 */
export function responsiveBlock(css) {
  const at = css.search(/^\/\* ═+\n {3}RESPONSIVE\n/m);
  if (at === -1) throw new Error('tokens.css has no RESPONSIVE block');
  const dark = css.search(/^\.dark\s*\{/m);
  if (dark === -1 || at < dark) throw new Error('tokens.css: the RESPONSIVE block must come after `.dark`');
  return css.slice(at).trimEnd();
}

/** @type {{name: string, value: string, comment: string}[]} */
const tokens = [];
for (const line of rootBlock(readFileSync(SRC, 'utf8')).split('\n')) {
  const m = line.match(/^\s*--([\w-]+):\s*([^;]+);\s*(?:\/\*(.*?)\*\/)?/);
  if (m) tokens.push({ name: m[1], value: m[2].trim(), comment: (m[3] ?? '').trim() });
}
const byName = new Map(tokens.map((t) => [t.name, t]));

/* ── routing ─────────────────────────────────────────────────────────────── */

const isPrimitive = (n) => /^(iron-(pink|blue|orange|green|sky|purple|violet|red)|neutral|slate)-\d+$/.test(n);

/**
 * Where each token goes. Tailwind v4 only generates utilities for its own
 * namespaces, and several of ours are named for the role instead. Each is
 * registered under Tailwind's namespace and aliased back to its original name,
 * so components and docs reading `var(--line-height-caption)` keep working
 * untouched while `leading-caption` becomes a real utility.
 *
 * `line-height` and `fw` joined this map on 2026-08-12. Without them a
 * converted component could name its font SIZE by role (`text-caption`, via
 * `font-size` below) but had no way to name that role's line-height or weight,
 * so it fell back to the nearest raw number — `leading-4` means 1rem, it does
 * not mean caption. The gate that refuses to let a role token go unreachable is
 * the `type namespace` family in check-token-drift.mjs; adding a prefix here is
 * what makes it green.
 */
const RENAME = {
  rounded: 'radius',
  'font-size': 'text',
  'letter-spacing': 'tracking',
  'line-height': 'leading',
  fw: 'font-weight',
};

/** Namespaces Tailwind understands, passed through unchanged. */
/* `ease` is a Tailwind v4 theme namespace, so --ease-* belongs in @theme and a
   consumer gets `ease-emphasized` from it. `duration` is NOT one — v4's
   duration utilities are a fixed set — so --duration-* stays a plain :root
   variable, which is all the components need. Neither claim could be verified
   here: this repo's own Tailwind invocation emits no utilities at all, only
   variables, so it cannot tell you what a consumer's build would produce. */
const PASSTHROUGH = ['color', 'spacing', 'leading', 'font-weight', 'shadow', 'blur', 'breakpoint', 'ease'];

/** Everything else stays a plain `:root` variable — no utility, but still readable by components. */
function route(name) {
  if (isPrimitive(name)) return { kind: 'primitive' };
  if (['font-sans', 'font-body', 'font-mono'].includes(name)) return { kind: 'theme', themeName: name };

  for (const [from, to] of Object.entries(RENAME)) {
    if (name.startsWith(`${from}-`)) {
      return { kind: 'renamed', themeName: `${to}-${name.slice(from.length + 1)}` };
    }
  }
  for (const ns of PASSTHROUGH) {
    if (name.startsWith(`${ns}-`)) return { kind: 'theme', themeName: name };
  }
  return { kind: 'plain' };
}

/* ── role companions — `text-h2` alone is the whole role (#5) ─────────────── */

/**
 * Tailwind v4 emits `text-<x>` as font-size plus three companions, each behind
 * the matching `--tw-*` so an explicit utility still wins:
 *
 *   line-height:    var(--tw-leading,     var(--text-<x>--line-height))
 *   letter-spacing: var(--tw-tracking,    var(--text-<x>--letter-spacing))
 *   font-weight:    var(--tw-font-weight, var(--text-<x>--font-weight))
 *
 * The numeric RAMP has carried its line-height pair since 2026-08-18. The ROLES
 * did not: `--text-h2: var(--text-3xl)` aliased the size and nothing else, so
 * `text-h2` emitted font-size alone and every consumer restated the role by
 * hand — page-experiments counted 105 complete `text-h2 leading-h2 font-h2
 * tracking-h2` stacks across five pages, and 31 partial ones where a slip and a
 * deliberate override read the same.
 *
 * DERIVED, not written into tokens.css: a role is a `--font-size-*` whose value
 * is another `--font-size-*`, and each companion is emitted only where the
 * role's own `--line-height-*`, `--letter-spacing-*` or `--fw-*` exists, pointing
 * at it. Ninety hand-written lines would be a copy of the role table in the one
 * file whose job is to be that table. Theme-only, because tokens.css is also the
 * plain-CSS entry point and a companion means nothing outside Tailwind.
 *
 * Nothing that spells the stack out today changes: the explicit utility sets
 * the `--tw-*` variable and wins whatever order the rules come out in.
 */
const COMPANIONS = [
  ['line-height', 'line-height', 'leading'],
  ['letter-spacing', 'letter-spacing', 'tracking'],
  ['font-weight', 'fw', 'font-weight'],
];
function roleCompanions(t) {
  if (!t.name.startsWith('font-size-') || t.name.includes('--')) return [];
  if (!/^var\(--font-size-[\w-]+\)$/.test(t.value)) return [];
  const role = t.name.slice('font-size-'.length);
  return COMPANIONS
    .filter(([, src]) => byName.has(`${src}-${role}`))
    .map(([prop, , ns]) => `  --text-${role}--${prop}: var(--${ns}-${role});`);
}

/* ── dark mode — map each dark token onto the light token it replaces ─────── */

const DARK_PREFIX = [
  ['color-text-dark-', 'color-text-'],
  ['color-bg-dark-', 'color-bg-'],
  ['color-border-dark-', 'color-border-'],
  ['color-button-dark-', 'color-button-'],
];
/** Bare dark tokens whose light counterpart isn't a simple prefix swap. */
const DARK_EXACT = { 'color-bg-dark': 'color-bg-base', 'color-border-dark': 'color-border' };

function darkTarget(name) {
  if (DARK_EXACT[name]) return DARK_EXACT[name];
  for (const [from, to] of DARK_PREFIX) {
    if (name.startsWith(from)) return to + name.slice(from.length);
  }
  // Suffix form, e.g. --color-success-subtle-dark → --color-success-subtle.
  // Used by the semantic subtle/strong dark tokens, whose family sits before the
  // -dark marker instead of after it. The caller guards on byName.has(target).
  if (name.endsWith('-dark')) return name.slice(0, -'-dark'.length);
  return null;
}

/* ── scale aliases — keep `bg-primary-500`, `bg-danger-100`, … working ────── */

const SCALES = {
  primary: 'iron-pink', secondary: 'iron-blue', success: 'iron-green',
  warning: 'iron-orange', danger: 'iron-red', info: 'iron-blue',
};
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/* ── emit ────────────────────────────────────────────────────────────────── */

const pad = (s, n) => s + ' '.repeat(Math.max(1, n - s.length));
const withComment = (decl, comment) => (comment ? `${pad(decl, 46)}/* ${comment} */` : decl);

const primitives = [];
const themed = [];
const aliases = [];
const plain = [];
const darks = [];

for (const t of tokens) {
  const r = route(t.name);
  const dark = darkTarget(t.name);

  // Dark tokens re-theme their light counterpart; they are not separate utilities.
  if (dark && byName.has(dark)) {
    darks.push(withComment(`  --${dark}: var(--${t.name});`, t.comment));
  }

  if (r.kind === 'primitive') {
    primitives.push(withComment(`  --${t.name}: ${t.value};`, t.comment));
    themed.push(`  --color-${t.name}: var(--${t.name});`);
  } else if (r.kind === 'theme') {
    themed.push(withComment(`  --${r.themeName}: ${t.value};`, t.comment));
  } else if (r.kind === 'renamed') {
    // Rewrite intra-family references so the value resolves inside @theme.
    const value = t.value.replace(/var\(--([\w-]+)\)/g, (whole, ref) => {
      const rr = route(ref);
      return rr.kind === 'renamed' ? `var(--${rr.themeName})` : whole;
    });
    themed.push(withComment(`  --${r.themeName}: ${value};`, t.comment));
    aliases.push(`  --${t.name}: var(--${r.themeName});`);
    themed.push(...roleCompanions(t));
  } else {
    plain.push(withComment(`  --${t.name}: ${t.value};`, t.comment));
  }
}

/* ── one mode — `.ds-onemode` pins every token `.dark` swaps ──────────────
 *
 * Some surfaces have ONE mode (Ball, 2026-09-30: the product menu and the
 * flyout menus). Pinning them by hand — writing each colour as the primitive
 * its light value resolves to — works for one component and fails for anything
 * nested in it: a Button or TextLink inside the panel still reads tokens that
 * flip. So the pin is a class that re-declares, on its own element, every token
 * the dark block swaps, at its `:root` value. A subtree under it reads light in
 * both themes, whatever component drew it.
 *
 * GENERATED from the same list the `.dark` block is, so a token added to one is
 * in the other; a hand-kept copy is what page-experiments had before this, and
 * its own gate existed only to catch the copy drifting. `color` is set too,
 * because it INHERITS as a computed value: re-declaring `--color-text-body`
 * cannot reach a colour that already resolved on <html>. `color-scheme` keeps
 * Chrome's own parts (autofill, native controls) light under a dark OS. */
/* tokens.css's own `.dark` is the source of truth for what flips. The prefix
   mapping above derives most of it; a declaration it cannot derive (Notice's
   fills and accents point at `-subtle-dark` tokens, not at a `-dark` twin) was
   simply missing from theme.css until 2026-12-04, so every Tailwind consumer
   painted Notice light under `.dark` while the docs pages, which link tokens.css,
   painted it dark. Now each hand-written declaration the mapping did not produce
   is carried over as written. */
const handDark = readFileSync(SRC, 'utf8').match(/^\.dark\s*\{([\s\S]*?)^\}/m);
if (!handDark) throw new Error('tokens.css has no .dark block');
const derived = new Set(darks.map((l) => l.match(/--[\w-]+/)[0]));
for (const m of handDark[1].matchAll(/^\s*(--[\w-]+)\s*:\s*([^;]+);/gm)) {
  if (!derived.has(m[1])) darks.push(`  ${m[1]}: ${m[2].trim()};`);
}
const handNames = new Set([...handDark[1].matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]));
const extra = [...derived].filter((n) => !handNames.has(n));
if (extra.length) throw new Error(`theme.css would swap tokens tokens.css .dark does not: ${extra.join(', ')}`);

const onemode = [...handNames].map((n) => {
  const light = byName.get(n.slice(2));
  if (!light) throw new Error(`${n} is in .dark but has no :root value`);
  return `  ${n}: ${light.value};`;
});
/* ── Midnight — `.dark.midnight` re-points a SUBSET of the `.dark` list ────
 *
 * Copied from tokens.css as written, the way the hand-written half of `.dark`
 * is. Two things are refused rather than trusted, because each fails silently
 * in a browser: a name `.dark` does not swap (`.ds-onemode` pins exactly the
 * `.dark` list, so a Midnight-only name would leak through the pin and paint a
 * one-mode panel slate), and a value that is not a `-midnight` token tokens.css
 * defines (an unresolved var() reads back as the browser default, not an error). */
const handMidnight = readFileSync(SRC, 'utf8').match(/^\.dark\.midnight\s*\{([\s\S]*?)^\}/m);
if (!handMidnight) throw new Error('tokens.css has no .dark.midnight block');
const midnight = [];
for (const m of handMidnight[1].matchAll(/^\s*(--[\w-]+)\s*:\s*([^;]+);/gm)) {
  const [, name, value] = m;
  const ref = value.trim().match(/^var\(--([\w-]+)\)$/);
  /* The one exception: a fixed-dark band reads a `-dark` token directly
     (NugetDownload's hero, --color-bg-dark), and in Midnight it follows. Only
     a `-dark` token re-pointed at its OWN `-midnight` twin — the same name with
     `dark` swapped — so this cannot become a way round the rule above. */
  const twin = name.slice(2).replace(/(^|-)dark(?=-|$)/, '$1midnight');
  const darkTwin = byName.has(name.slice(2)) && /(^|-)dark(-|$)/.test(name) && ref?.[1] === twin;
  if (!handNames.has(name) && !darkTwin) {
    throw new Error(`.dark.midnight swaps ${name}, which .dark does not — .ds-onemode could not pin it (a -dark token may only point at its own -midnight twin, ${twin})`);
  }
  if (!ref || !ref[1].includes('midnight') || !byName.has(ref[1])) {
    throw new Error(`.dark.midnight sets ${name} to ${value.trim()} — expected var() of a -midnight token defined in :root`);
  }
  midnight.push(`  ${name}: ${value.trim()};`);
}
if (!midnight.length) throw new Error('tokens.css .dark.midnight block is empty');

const onemodeBlock = `.ds-onemode {
  color: var(--color-text-body);
  color-scheme: light;
${onemode.join('\n')}
}`;

for (const [alias, scale] of Object.entries(SCALES)) {
  for (const step of STEPS) themed.push(`  --color-${alias}-${step}: var(--${scale}-${step});`);
}

const section = (n, title) =>
  `/* ═══════════════════════════════════════════════════════════════════════════\n   ${n}. ${title}\n   ═══════════════════════════════════════════════════════════════════════════ */`;

const out = `/**
 * Iron Software Design System — Tailwind v4 theme
 *
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║  GENERATED FILE — DO NOT EDIT                                            ║
 * ║  Edit tailwind/tokens.css, then run: node scripts/build-theme.mjs        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 *
 * Tailwind v4 is CSS-first — this file replaces tailwind.config.js entirely.
 *
 *   import "@iron-software/design-system/tailwind/theme.css";
 *
 * Not using Tailwind? Import tailwind/tokens.css instead — same values, plain CSS.
 *
 * Two deliberate choices, both because our components read tokens as plain CSS
 * variables inside their own <style> blocks rather than as utility classes:
 *
 *   \`@theme\` (not \`@theme inline\`)  — inline never emits --color-* to :root,
 *      which would leave every component resolving to nothing.
 *   \`static\`  — without it Tailwind tree-shakes any token no utility references,
 *      and it cannot see var(--color-text-body) inside an .astro <style> block.
 *
 * Together: utilities generate, var(--color-*) resolves, and dark mode is a swap.
 */

@import "tailwindcss";

/* Class-based dark mode: <html class="dark"> */
@custom-variant dark (&:where(.dark, .dark *));


${section(1, 'PRIMITIVES — raw palette, never consume directly in components')}

:root {
${primitives.join('\n')}
}


${section(2, 'THEME — registered with Tailwind, so utilities generate')}

/* \`static\` emits every token even when no utility references it. Our components
   read them as plain CSS variables, which Tailwind's scanner cannot see. */
@theme static {
${themed.join('\n')}
}


${section(3, 'ALIASES — original token names, kept so nothing has to change')}

/* Tailwind owns the --radius-*, --text-* and --tracking-* namespaces, so those
   families are registered under its names above and mirrored back here. */
:root {
${aliases.join('\n')}
}


${section(4, 'PLAIN TOKENS — no Tailwind namespace, read directly by components')}

:root {
${plain.join('\n')}
}


${section(5, 'DARK THEME — a swap at the semantic layer, nothing else changes')}

/* Values come from the dark tokens already defined in tokens.css. Components
   are untouched: they read the same --color-* names in both themes. */
.dark {
${darks.join('\n')}
}


/* Midnight — the second dark theme, on top of .dark: <html class="dark midnight">.
   Copied from tokens.css; only the surfaces, borders and greys move. */
.dark.midnight {
${midnight.join('\n')}
}


${section(6, 'ONE MODE — .ds-onemode keeps a subtree light under .dark (generated)')}

/* For surfaces with one mode: the product menu and every nav flyout. */
${onemodeBlock}


${section(7, 'RESPONSIVE — copied from tokens.css as written')}

${responsiveBlock(readFileSync(SRC, 'utf8'))}
`;

const DOCS_TOKENS = join(ROOT, 'docs/tokens.css');
const docsCopy =
  `/* GENERATED — a verbatim copy of tailwind/tokens.css, plus the generated\n` +
  ` * .ds-onemode pin at the end (theme.css section 6).\n` +
  ` * GitHub Pages serves /docs as the site root, so the pages cannot link out of it.\n` +
  ` * Do not edit: run \`npm run build:theme\` after changing tokens.css.\n` +
  ` */\n` + readFileSync(SRC, 'utf8').trimEnd() +
  `\n\n/* ONE MODE — generated by build-theme from the .dark list; see theme.css. */\n${onemodeBlock}\n`;

if (CHECK) {
  const current = readFileSync(OUT, 'utf8');
  if (current !== out) {
    console.error('\n\x1b[31m✖  tailwind/theme.css is stale\x1b[0m');
    console.error('   tokens.css changed without regenerating. Run:\n');
    console.error('     node scripts/build-theme.mjs\n');
    process.exit(1);
  }
  let docsCurrent = null;
  try { docsCurrent = readFileSync(DOCS_TOKENS, 'utf8'); } catch { /* missing */ }
  if (docsCurrent !== docsCopy) {
    console.error('\n\x1b[31m✖  docs/tokens.css is stale\x1b[0m');
    console.error('   The docs pages link this copy; tokens.css changed without regenerating. Run:\n');
    console.error('     node scripts/build-theme.mjs\n');
    process.exit(1);
  }
  console.log('\x1b[32m✔  tailwind/theme.css and docs/tokens.css are up to date with tokens.css\x1b[0m');
} else {
  writeFileSync(OUT, out);
  writeFileSync(DOCS_TOKENS, docsCopy);
  const n = primitives.length + themed.length + aliases.length + plain.length;
  console.log(`\x1b[32m✔  Wrote tailwind/theme.css\x1b[0m — ${n} declarations, ${darks.length} dark overrides`);
  console.log(`\x1b[32m✔  Wrote docs/tokens.css\x1b[0m — verbatim copy for the docs pages`);
}
