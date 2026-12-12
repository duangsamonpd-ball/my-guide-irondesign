/**
 * Iron Software Design System — `@width page` declarations, read once
 *
 * A component whose width is the page's by ruling says so in its own header:
 *
 *   @width page
 *     select .cex
 *
 * Two scripts read it, so it is parsed here and nowhere else (the rule
 * `sources.mjs` exists for: a list restated in two scripts drifts):
 *
 *   check-wide.mjs              inside that root, asks "does it stay in its slot"
 *                               instead of "is it capped" — the full story is there
 *   check-component-parity.mjs  a class named by `select` is a HOOK a tool looks
 *                               for, allowed to resolve to no CSS — Input's and
 *                               Textarea's `fld` (2026-12-12) is exactly that
 *
 * A block that cannot be read is an ERROR, never a skip.
 */
import { readFileSync } from 'node:fs';
import { componentSources } from './sources.mjs';

const WIDTH_KEYS = ['select'];

export function parseWidthDecls(src, file) {
  const lines = src.split('\n');
  const decls = [];
  const errors = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/@width\b(.*)$/);
    if (!m) continue;
    const where = `${file}:${i + 1}`;
    const value = m[1].replace(/\*\/.*$/, '').trim();
    if (value !== 'page') {
      errors.push(`${where}  @width takes one value, \`page\` — got \`${value || '(nothing)'}\``);
      continue;
    }
    const fields = {};
    let closed = false;
    for (let j = i + 1; j < lines.length; j++) {
      const body = lines[j].replace(/^\s*\*(?!\/)\s?/, '').trimEnd();
      if (/\*\//.test(lines[j]) || !body.trim()) { closed = true; break; }
      const f = body.match(/^\s*([a-z]+)\s+(.+?)\s*$/);
      if (!f) { errors.push(`${where}  cannot read \`${body.trim()}\` — every line is \`key value\``); closed = true; break; }
      const [, key, val] = f;
      if (!WIDTH_KEYS.includes(key)) errors.push(`${where}  \`${key}\` is not a field — try ${WIDTH_KEYS.join(', ')}`);
      else if (key in fields) errors.push(`${where}  \`${key}\` is given twice`);
      else fields[key] = val;
      i = j;
    }
    if (!closed) errors.push(`${where}  the block never ends`);
    else if (!fields.select) errors.push(`${where}  @width page needs \`select <root selector>\``);
    else decls.push({ file, select: fields.select });
  }
  return { decls, errors };
}

export function readWidthDecls() {
  const decls = [];
  const errors = [];
  for (const c of componentSources()) {
    const r = parseWidthDecls(readFileSync(c.file, 'utf8'), c.rel ?? c.name);
    decls.push(...r.decls.map((d) => ({ ...d, component: c.name })));
    errors.push(...r.errors);
  }
  return { decls, errors };
}


/** Every class a declaration's selector names — `.group\/vt` comes back `group/vt`. */
export function widthHookClasses() {
  const out = new Set();
  for (const d of readWidthDecls().decls) {
    for (const m of d.select.matchAll(/\.((?:[\w-]|\\.)+)/g)) out.add(m[1].replace(/\\(.)/g, '$1'));
  }
  return out;
}
