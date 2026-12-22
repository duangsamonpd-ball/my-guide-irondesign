#!/usr/bin/env node
/**
 * check:icon-overflow — no icon is cut off by its own viewBox.
 *
 * Why this exists. On 2026-12-22 Ball asked whether the License Pricing icon
 * in TopNav's Buying panel was "แหว่ง" (cut off). It was: the ribbon and the
 * top of `awardSimple` were missing. Font Awesome 7 draws some glyphs PAST the
 * box they are authored in — `awardSimple`'s path runs from y −26 to 542 inside
 * a `0 0 448 512` viewBox — and an inline `<svg>` that is not the document root
 * clips to its viewBox by default (the UA stylesheet's `svg:not(:root)
 * { overflow: hidden }`). Font Awesome's own CSS sets `overflow: visible` for
 * exactly this; ours never did. In Figma the same icons are font glyphs, which
 * nothing clips, so the two disagreed with every gate green.
 *
 * Measured that day by rendering each of the 80 icons in icons.ts at 256px
 * clipped and unclipped and counting the painted pixels that differ (a fixture
 * half outside its box lost ink, one inside lost none): six lose ink —
 * awardSimple 6.3%, plug 3.6%, messageLines 1.6%, rocketLaunch 1.0%,
 * bookOpenCover 0.2%, locationDot a few pixels. Two more (AI Agents,
 * Troubleshooting) have GEOMETRY past the box but paint nothing there, which is
 * why geometry bounds alone are the wrong instrument for "is it cut".
 *
 * The rule is structural, not per-icon, so it does not need a browser and it
 * holds for icons not yet added: every `<svg>` in a component whose viewBox is
 * an EXPRESSION (`viewBox={icons.x.viewBox}`, `viewBox={glyph.viewBox}`, …) —
 * i.e. every svg drawing an icon from data — carries `overflow="visible"`. The
 * attribute is a presentation attribute, so it beats the UA rule; a component
 * stylesheet that sets `overflow` on the svg would beat it in turn, which is
 * also reported. Literal-viewBox svgs (logos, one-off vectors) are left alone:
 * they are drawn for their box, and some rely on it.
 *
 *   node scripts/check-icon-overflow.mjs
 *   node scripts/check-icon-overflow.mjs --write       add the attribute where missing
 *   node scripts/check-icon-overflow.mjs --self-test   prove it can fail
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { componentSources } from './lib/sources.mjs';

const SELF_TEST = process.argv.includes('--self-test');
const WRITE = process.argv.includes('--write');
const red = (s) => `\x1b[31m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const dim = (s) => `\x1b[90m${s}\x1b[0m`;

/**
 * Every `<svg …>` opening tag, read the way JSX reads it: a `>` inside `{…}` or
 * a quoted value does not end the tag (`class:list={[a, b => c]}` is legal).
 */
export function svgTags(text) {
  const out = [];
  for (let i = text.indexOf('<svg'); i >= 0; i = text.indexOf('<svg', i + 4)) {
    if (!/[\s>/]/.test(text[i + 4] ?? '')) continue;
    let depth = 0, q = null, j = i + 4;
    for (; j < text.length; j++) {
      const c = text[j];
      if (q) { if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    out.push({ start: i, end: j + 1, tag: text.slice(i, j + 1), line: 1 + (text.slice(0, i).match(/\n/g)?.length ?? 0) });
  }
  return out;
}

const fromData = (tag) => /\sviewBox=\{/.test(tag);
const hasVisible = (tag) => /\soverflow="visible"/.test(tag);

/** CSS in the file's <style> that sets `overflow` on an svg (`svg {`, `.x svg`, `.icon-class`) can undo the attribute. */
function styleOverrides(text, tags) {
  const css = [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = new Set();
  for (const t of tags) for (const m of t.tag.matchAll(/class(?::list)?=(?:"([^"]*)"|\{([^}]*)\})/g)) for (const w of (m[1] ?? m[2]).match(/[a-z][\w-]*/gi) ?? []) classes.add(w);
  const found = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decl = m[2].match(/(?:^|;)\s*overflow\s*:\s*([^;]+)/);
    if (!decl || /^\s*visible\b/.test(decl[1])) continue;
    const sel = m[1].trim();
    const hitsSvg = /(^|[\s>+~,(])svg\b/.test(sel) || [...classes].some((c) => new RegExp(`\\.${c.replace(/[-]/g, '\\-')}(?![\\w-])\\s*(,|$|:)`).test(sel.split(',').map((s) => s.trim()).join(',')));
    if (hitsSvg) found.push(`${sel} { overflow: ${decl[1].trim()} }`);
  }
  return found;
}

export function check(text) {
  const tags = svgTags(text).filter((t) => fromData(t.tag));
  return {
    tags,
    missing: tags.filter((t) => !hasVisible(t.tag)),
    overrides: styleOverrides(text, tags),
  };
}

export function fix(text) {
  const tags = svgTags(text).filter((t) => fromData(t.tag) && !hasVisible(t.tag));
  for (const t of tags.reverse()) text = text.slice(0, t.start) + '<svg overflow="visible"' + text.slice(t.start + 4);
  return text;
}

if (SELF_TEST) {
  const cases = [
    ['an icon svg without the attribute', `<svg viewBox={icons.plug.viewBox} fill="currentColor"><path d={icons.plug.path} /></svg>`, 1, 0],
    ['an icon svg with it', `<svg overflow="visible" viewBox={icons.plug.viewBox}><path /></svg>`, 0, 0],
    ['a literal-viewBox logo is not an icon from data', `<svg viewBox="0 0 120 24"><path d="M0 0h1"/></svg>`, 0, 0],
    ['a `>` inside an expression does not end the tag early',
      `<svg class:list={[a, { b: n > 2 }]} viewBox={g.viewBox}><path /></svg>`, 1, 0],
    ['a multi-line tag', `<svg\n  class="pfm-icon"\n  viewBox={icons[GLYPH[k]].viewBox}\n  aria-hidden="true">`, 1, 0],
    ['an <svgfoo> is not an svg', `<svgfoo viewBox={x}>`, 0, 0],
    ['component CSS that clips the icon class undoes the attribute',
      `<svg overflow="visible" class="nvlp-glyph" viewBox={i.viewBox}></svg><style>.nvlp-glyph { width: 16px; overflow: hidden; }</style>`, 0, 1],
    ['a bare svg rule clipping', `<svg overflow="visible" viewBox={i.viewBox}></svg><style>.row svg { overflow: clip }</style>`, 0, 1],
    ['CSS clipping something else is fine', `<svg overflow="visible" class="a" viewBox={i.viewBox}></svg><style>.panel { overflow: hidden }</style>`, 0, 0],
  ];
  let bad = 0;
  for (const [name, text, wantMissing, wantOverride] of cases) {
    const r = check(text);
    const ok = r.missing.length === wantMissing && r.overrides.length === wantOverride;
    if (!ok) bad++;
    console.log(`${ok ? green('ok') : red('FAIL')}  ${name} ${dim(`(missing ${r.missing.length}/${wantMissing}, overrides ${r.overrides.length}/${wantOverride})`)}`);
  }
  const fixed = fix(cases[0][1]);
  const fixOk = check(fixed).missing.length === 0 && fix(fixed) === fixed;
  if (!fixOk) bad++;
  console.log(`${fixOk ? green('ok') : red('FAIL')}  --write adds the attribute once and is idempotent`);
  if (bad) { console.log(red(`\n✖ self-test: ${bad} case(s) wrong — the checker is not trustworthy`)); process.exit(1); }
  console.log(green(`\n✔ self-test: the icon-overflow checker can fail`));
  process.exit(0);
}

let total = 0, problems = 0, written = 0;
for (const c of componentSources()) {
  let text = readFileSync(c.file, 'utf8');
  if (WRITE) { const next = fix(text); if (next !== text) { writeFileSync(c.file, next); written += check(text).missing.length; text = next; } }
  const r = check(text);
  total += r.tags.length;
  for (const t of r.missing) { problems++; console.log(red(`✖ ${c.rel}:${t.line}`) + `  icon <svg> without overflow="visible" — glyphs drawn past their viewBox get cut`); }
  for (const o of r.overrides) { problems++; console.log(red(`✖ ${c.rel}`) + `  ${o} — clips the icon the attribute un-clipped`); }
}
if (WRITE) console.log(dim(`--write: added overflow="visible" to ${written} svg(s)`));
if (problems) { console.log(red(`\n✖ ${problems} icon(s) can be cut off by their own box. Run with --write, or remove the clipping rule.`)); process.exit(1); }
console.log(green(`✔ ${total} icon svg(s) in components, every one draws past its viewBox uncut`));
