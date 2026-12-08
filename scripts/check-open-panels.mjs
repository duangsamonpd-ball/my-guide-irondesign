#!/usr/bin/env node
/**
 * Iron Software Design System — the menus measured OPEN
 *
 * WHY THIS EXISTS. On 2026-12-08 Ball asked whether the mobile menus worked
 * on every page of the live site. A browser run through every page found
 * TopNav's panels broken between 768 and ~935, with every gate here green:
 *   - Enterprise ran 156px off the right edge;
 *   - Licensing's columns squashed until their names painted over each other;
 *   - About Us cut its last column;
 *   - the page could be scrolled sideways the moment the burger opened, because
 *     a CLOSED panel is only `visibility: hidden`, still laid out, and it hung
 *     to x=924.
 *
 * Nothing saw it because nothing opens anything. `overflow` and `layout` read
 * every demo AT REST, and a TopNav at rest is a 40px bar. The docs' flyout
 * demos ARE open, but pinned 1440 wide, where every panel fits.
 *
 * So this renders TopNav's own `default` demo region in a page of its own, at
 * every width from the burger's breakpoint to the canvas. NOT through
 * `?frame=`, which is what figma-size uses below the canvas: frame mode cuts
 * the body to the region's height and sets `overflow: hidden` on it. With
 * the region a 40px bar, every panel hanging below it was clipped away and
 * no fault could widen the page. The first version of this gate went through
 * the frame and reported the broken widths clean (2026-12-08). The fixture
 * here is the docs page's own <head> (the same stylesheets), the region's
 * markup, and the page's own module scripts, served the ordinary way. If the
 * burger shows, it is clicked. Then each
 * trigger is clicked in turn and three questions are asked of the panel it
 * opens:
 *
 *   H-SCROLL  the document is wider than the viewport (asked with the burger
 *             open and nothing else, too: that is the closed-panel fault)
 *   OFFSCREEN a painted box in the panel leaves the viewport or the panel's
 *             own box, clipped or not; a clipped one is still lost to a reader
 *   OVERLAP   two text runs or icons in the panel paint over each other
 *
 * ARMED before believed: on the first panel of every load, each fault is
 * planted in the live panel, must be SEEN, and must be gone once removed.
 * A load that will not arm fails rather than reporting a pass.
 *
 * Run:        node scripts/check-open-panels.mjs [--widths 768,900]
 * Self-test:  node scripts/check-open-panels.mjs --self-test
 */
import { serveStatic } from './lib/serve.mjs';
import { installOfflineGuard, useLocalFonts } from './lib/local-fonts.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const C = { r: '\x1b[31m', g: '\x1b[32m', y: '\x1b[33m', b: '\x1b[1m', dim: '\x1b[90m', x: '\x1b[0m' };

/* From the burger's breakpoint (TopNav shows it below 975 and hides the whole
   menu below 768) up through the inline range to the canvas. The burger band
   is sampled densely because that is where the panels broke. */
const DEFAULT_WIDTHS = [768, 820, 880, 935, 974, 975, 1024, 1180, 1280, 1440];
const args = process.argv.slice(2);
const SELF_TEST = args.includes('--self-test');
const SHOW = args.includes('--all') ? Infinity : 12;
const wi = args.indexOf('--widths');
const WIDTHS = wi >= 0 ? args[wi + 1].split(',').map(Number) : SELF_TEST ? [768, 1440] : DEFAULT_WIDTHS;
const PAGE = 'component-topnav.html';
const REGION = 'default';
const FIXTURE = '/__open-panels.html';

/* The docs page's head, one demo region, and every module script on the page
   (TopNav's and FlyoutMenu's own, as the build emitted them). */
function buildFixture() {
  const src = readFileSync(join(DOCS, PAGE), 'utf8');
  const head = src.slice(0, src.indexOf('</head>')).replace(/<script src="preview-frame\.js"><\/script>/, '');
  const open = `<!-- demo:${REGION} -->`, close = `<!-- /demo:${REGION} -->`;
  const a = src.indexOf(open), b = src.indexOf(close);
  if (a < 0 || b < a) throw new Error(`docs/${PAGE} has no ${open} region`);
  const region = src.slice(a + open.length, b);
  const scripts = [...new Set(src.match(/<script type="module">[\s\S]*?<\/script>/g) ?? [])];
  if (!scripts.some((s) => s.includes('tn-menu-open'))) throw new Error(`docs/${PAGE} carries no TopNav script — the burger could not open`);
  return useLocalFonts(`${head}</head><body style="margin:0">${region}<div style="height:1600px"></div>${scripts.join('')}</body></html>`);
}

/* Runs in the page. Returns the faults of the panel currently open. */
const MEASURE = () => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > vw + 0.5)
    out.push(`H-SCROLL document ${document.documentElement.scrollWidth} wide in a ${vw} viewport`);
  /* The OPEN one: FlyoutMenu marks it `.is-open`. `[data-part="flyout"]` is
     the wrapper of trigger AND panel, visible whether open or not, and the
     first version of this gate measured the Products panel seven times by
     asking for that (2026-12-08). Exactly one may be open. */
  const opened = [...document.querySelectorAll('.tn [data-fm].is-open')];
  if (opened.length > 1) out.push(`${opened.length} panels open at once`);
  const fly = opened[0]?.querySelector('.fm-panel');
  if (!fly) return { faults: out, open: false };
  /* The panel = the flyout's largest painted descendant with a background:
     the white card the reader sees, not its zero-height wrapper. */
  let panel = fly, best = 0;
  for (const el of fly.querySelectorAll('*')) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    const painted = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none';
    if (painted && r.width * r.height > best && cs.visibility === 'visible') { best = r.width * r.height; panel = el; }
  }
  window.__openPanel = panel; /* PLANT puts its faults in the box measured here */
  const P = panel.getBoundingClientRect();
  const label = (el) => (el.textContent || el.getAttribute?.('alt') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30) || el.tagName.toLowerCase();
  /* A box as painted: trimmed to every clipping container BETWEEN it and the
     panel. A face photo cropped to a circle is its circle, not its square —
     the four Enterprise faces read as overlapping each other until this
     (2026-12-08). The panel's own edge is deliberately NOT a crop here: text
     cut off there is lost to the reader, which is the fault being looked for. */
  const crop = (el, r) => {
    let { left, top, right, bottom } = r;
    for (let a = el.parentElement; a && a !== panel && panel.contains(a); a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible' && cs.clipPath === 'none') continue;
      const q = a.getBoundingClientRect();
      left = Math.max(left, q.left); top = Math.max(top, q.top); right = Math.min(right, q.right); bottom = Math.min(bottom, q.bottom);
    }
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  };
  /* Leaves: text runs (one rect per line, via Range) and images/icons. */
  const leaves = [];
  const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement; const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || el.closest('.sr-only, [hidden]')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const raw of range.getClientRects()) { const r = crop(el, raw); if (r.width > 0.5 && r.height > 0.5) leaves.push({ r, owner: el, what: `"${n.nodeValue.trim().slice(0, 24)}"` }); }
  }
  for (const el of panel.querySelectorAll('img, svg')) {
    if (el.closest('svg') !== el && el.tagName.toLowerCase() !== 'img') continue;
    const cs = getComputedStyle(el); const r = crop(el, el.getBoundingClientRect());
    if (cs.visibility !== 'visible' || r.width < 1 || r.height < 1) continue;
    leaves.push({ r, owner: el, what: `<${el.tagName.toLowerCase()}> by ${label(el.parentElement)}` });
  }
  for (const l of leaves) {
    const { r } = l;
    if (r.right > vw + 0.5 || r.left < -0.5) out.push(`OFFSCREEN ${l.what} spans x ${Math.round(r.left)}–${Math.round(r.right)} in a ${vw} viewport`);
    else if (r.right > P.right + 0.5 || r.left < P.left - 0.5 || r.bottom > P.bottom + 0.5)
      out.push(`OFFSCREEN ${l.what} leaves the panel (${Math.round(r.left)}–${Math.round(r.right)} in ${Math.round(P.left)}–${Math.round(P.right)})`);
  }
  /* Overlap: pairs whose intersection is more than a sliver. Two runs of the
     same element (one per line) cannot overlap each other, and an icon inside
     a text run's own element is its glyph, so owner-related pairs are skipped. */
  /* A DELIBERATE stack: two boxes under adjacent siblings, the later pulled
     over the earlier by a negative margin — Enterprise's four faces, each
     -6px onto the last. Anything else that overlaps is a fault. */
  const stacked = (x, y) => {
    const chain = (e) => { const c = []; for (let n = e; n && n !== panel; n = n.parentElement) c.push(n); return c; };
    const cx = chain(x), cy = chain(y);
    for (const p of cx) for (const q of cy) {
      if (p.parentElement !== q.parentElement) continue;
      const [first, second] = p.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING ? [p, q] : [q, p];
      if (first.nextElementSibling === second && parseFloat(getComputedStyle(second).marginLeft) < 0) return true;
    }
    return false;
  };
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i], b = leaves[j];
    if (a.owner === b.owner || a.owner.contains(b.owner) || b.owner.contains(a.owner)) continue;
    if (stacked(a.owner, b.owner)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 2 && h > 2) out.push(`OVERLAP ${a.what} and ${b.what} share ${Math.round(w)}×${Math.round(h)}`);
  }
  return { faults: [...new Set(out)], open: true, panel: [Math.round(P.left), Math.round(P.right)] };
};

/* Plant one fault in the open panel; return its id so it can be removed. */
const PLANT = (kind) => {
  const panel = window.__openPanel;
  /* A visible text-bearing element in the measured panel, to sit on. */
  const host = [...panel.querySelectorAll('a, p, li, span')].find((e) => e.textContent.trim() && e.getBoundingClientRect().width > 0) ?? panel;
  const el = document.createElement('span');
  el.dataset.planted = kind;
  if (kind === 'offscreen') { el.textContent = 'planted-wide'; el.style.cssText = 'position:absolute;left:3000px;top:0'; panel.appendChild(el); return; }
  if (kind === 'overlap') {
    el.textContent = 'planted-overlap';
    /* Absolute in whatever containing block it lands in, then moved by the
       measured difference, so it sits on the host whatever is transformed. */
    el.style.cssText = 'position:absolute;left:0;top:0;z-index:99;white-space:nowrap';
    panel.appendChild(el);
    const r = host.getBoundingClientRect(), e = el.getBoundingClientRect();
    el.style.left = `${r.left - e.left}px`; el.style.top = `${r.top - e.top}px`;
    return;
  }
  if (kind === 'hscroll') { el.style.cssText = 'position:absolute;left:0;top:0;width:4000px;height:1px'; document.body.appendChild(el); return; }
  host.appendChild(el);
};
const UNPLANT = () => document.querySelectorAll('[data-planted]').forEach((e) => e.remove());

const { chromium } = await import('playwright-core');
const { server, origin } = await serveStatic({ roots: [DOCS], fixtures: { [FIXTURE]: buildFixture } });
const browser = await chromium.launch({ channel: 'chrome' });
let failed = false, armedLoads = 0, panelsMeasured = 0;
const report = [];

console.log(`\n${C.b}Open panels${C.x} ${C.dim}${PAGE} region ${REGION}, on a page of its own · widths ${WIDTHS.join(', ')}${C.x}\n`);

for (const width of WIDTHS) {
  /* Reduced motion: the panels animate in (Enterprise's faces slide 6px each),
     and a box read mid-transition is a box that does not exist. The settled
     state is what is measured; reduced motion is how the components say "skip
     to it", so nothing is injected. */
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  const escaped = await installOfflineGuard(context, origin);
  const page = await context.newPage();
  await page.goto(`${origin}${FIXTURE}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);

  const burger = await page.evaluate(() => { const b = document.querySelector('.tn-burger'); return !!b && getComputedStyle(b).display !== 'none'; });
  const openBurger = async () => {
    if (!burger) return;
    const open = await page.evaluate(() => document.querySelector('.tn').classList.contains('tn-menu-open'));
    if (!open) { await page.click('.tn-burger'); await page.waitForTimeout(250); }
  };
  await openBurger();
  const triggers = await page.evaluate(() => [...document.querySelectorAll('.tn [data-part="trigger"]')]
    .filter((t) => t.getBoundingClientRect().width > 0 && getComputedStyle(t).visibility === 'visible')
    .map((t, i) => { t.dataset.opt = String(i); return { i: String(i), label: t.textContent.trim() || t.getAttribute('aria-label') }; }));

  const faults = [];
  if (burger) {
    const rest = await page.evaluate(MEASURE);
    for (const f of rest.faults) faults.push(`burger open, no panel: ${f}`);
  }
  if (!triggers.length) { faults.push('no trigger found — the demo or its selector moved'); }

  let armed = false;
  for (const t of triggers) {
    await openBurger();
    await page.click(`[data-opt="${t.i}"]`);
    await page.waitForTimeout(400);
    const m = await page.evaluate(MEASURE);
    if (!m.open) { faults.push(`${t.label}: clicking it opened no panel`); continue; }
    panelsMeasured++;
    for (const f of m.faults) faults.push(`${t.label}: ${f}`);

    if (!armed) {
      /* ARMING on the live panel: each planted fault must be seen, then gone. */
      const rows = [];
      for (const [kind, tag] of [['offscreen', 'OFFSCREEN'], ['overlap', 'OVERLAP'], ['hscroll', 'H-SCROLL']]) {
        await page.evaluate(PLANT, kind);
        const seen = (await page.evaluate(MEASURE)).faults.some((f) => f.startsWith(tag) && (kind === 'hscroll' || f.includes('planted')));
        await page.evaluate(UNPLANT);
        const gone = (await page.evaluate(MEASURE)).faults.length === m.faults.length;
        rows.push([kind, seen && gone]);
      }
      armed = rows.every(([, ok]) => ok);
      if (!armed) faults.push(`UNARMED: ${rows.filter(([, ok]) => !ok).map(([k]) => k).join(', ')} not seen when planted`);
      else armedLoads++;
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
  if (escaped.length) faults.push(`network: ${escaped.join(', ')}`);
  await context.close();

  const tag = `${String(width).padStart(5)}  ${burger ? 'burger' : 'inline'}  ${triggers.length} panels`;
  if (faults.length) {
    failed = true;
    console.log(`  ${C.r}✖${C.x} ${tag}`);
    for (const f of faults.slice(0, SHOW)) console.log(`      ${C.r}${f}${C.x}`);
    if (faults.length > SHOW) console.log(`      ${C.dim}… ${faults.length - SHOW} more (--all)${C.x}`);
  } else console.log(`  ${C.g}✔${C.x} ${tag} ${C.dim}armed${C.x}`);
  report.push({ width, faults });
}

await browser.close();
server.close();

if (SELF_TEST) {
  /* The self-test asks one thing: did every load arm. Whatever the panels
     measured is the gate's business, not the instrument's. */
  const ok = armedLoads === WIDTHS.length;
  console.log(ok ? `\n${C.g}✔  armed at ${armedLoads}/${WIDTHS.length} widths — each planted fault was seen and then gone${C.x}\n`
    : `\n${C.r}✖  armed at only ${armedLoads}/${WIDTHS.length} widths${C.x}\n`);
  process.exit(ok ? 0 : 1);
}
console.log(failed
  ? `\n${C.r}${C.b}✖  ${report.filter((r) => r.faults.length).length} width(s) with a panel that does not fit — ${panelsMeasured} panels measured${C.x}\n`
  : `\n${C.g}${C.b}✔  every panel fits at every width — ${panelsMeasured} panels measured, each load armed${C.x}\n`);
process.exit(failed ? 1 : 0);
