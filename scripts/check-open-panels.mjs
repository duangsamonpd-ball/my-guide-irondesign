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
 * So this renders TopNav (since #14, inside Site Header's `preview` region) in a page of its own, at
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
 *             — or leaves the CARD it sits in: the nearest box between it and
 *             the panel that paints a fill or a border (added 2026-12-09, when
 *             "Enterprise" ran 5px out of Licensing's white card at 320 and
 *             the panel-edge question passed it)
 *   OVERLAP   two text runs or icons in the panel paint over each other
 *
 * And, since #14 (2026-12-09), the SCRIM. The bar is rendered the way a page
 * uses it, inside SiteHeader with ProductMenu under it (Site Header's own
 * `preview` region, TopNav at its defaults), and with every panel open, with
 * none open at rest, and after each close, five more questions are asked:
 *
 *   SCRIM ON/OFF        the dim is 1 exactly while a panel is open, else 0
 *   SCRIM TOP           it starts where TopNav ends, to the half pixel
 *   SCRIM FILL          it is `--transparent-black-30` (Ball, 2026-12-09)
 *   SCRIM POINTER       it takes no pointer, so a press on the dimmed page
 *                       reaches the page and FlyoutMenu closes the panel
 *   SCRIM OVER PANEL    the open panel paints above it
 *   SCRIM UNDER PRODUCT BAR  it paints above the product bar
 *
 * The two layering rows are hit tests with the scrim's pointer-events turned on
 * for the instant of the test, because a `pointer-events: none` box is
 * invisible to elementFromPoint. Under the burger the opened menu covers the
 * product bar at every x, so that row is asked only where a point of the bar is
 * clear of the strip and the panel; the run fails if no width could ask it.
 *
 * ARMED before believed: on the first panel of every load, each fault is
 * planted in the live panel, must be SEEN, and must be gone once removed.
 * The scrim's six are planted as a stylesheet each. A load that will not arm
 * fails rather than reporting a pass.
 *
 * And, since #21 (2026-12-22), the PHONE MENU. At 768 and below TopNav's
 * burger opens ProductSiteMenu's full-screen drill menu (`.tn-site`) instead
 * of the dropdown, so there the burger's panel is that sheet: its root and
 * every level it drills into are measured as a panel is (OFFSCREEN, OVERLAP,
 * H-SCROLL, armed the same way), and the dialog itself is asked six things:
 *
 *   SHEET COVER    it covers the viewport exactly (planted: shrunk to 100px)
 *   SHEET FOCUS    focus moved into it, and Escape hands it back to the burger
 *   SHEET EXPANDED the burger says aria-expanded true while open, false after
 *   SHEET LOCK     the page behind does not scroll while open, and does after
 *   SHEET RETURN   no "Back to IRON…" row: a site page has no drawer
 *   SHEET CURRENT  no product is marked as this page
 *
 * A level counts as a panel reached, by its title, so the "every width
 * reaches every panel" rule below holds across the change of shell.
 *
 * And, since 2026-12-24, DOCSBAR's two sheets, at every width up to 768 (a
 * phone bar). Its docs demo draws them inside a phone frame (`contained`);
 * here that region is rendered as a page uses it, the sheets fixed to the
 * viewport, and each sheet is asked:
 *
 *   DOCS COVER     it runs from the bar's bottom edge to the viewport's, full
 *                  width (planted: shrunk to 100px)
 *   DOCS OVERLAP   two text runs in it paint over each other (planted: the
 *                  current row pulled up over the one above)
 *   DOCS EXPANDED  its button says true and the other false, while open
 *   DOCS ONE       opening the other sheet closes this one
 *   DOCS LOCK      the page behind does not scroll while open, and does after
 *   DOCS FOCUS     Escape closes it and hands focus to its button
 *   DOCS OUTSIDE   a press outside the bar closes it, so the product bar's
 *                  drawer never opens over it
 *   DOCS CURRENT   the Docs sheet opens with the current page on screen
 *   DOCS TAB-OUT   Tab past the sheet's last link closes it: the sheet covers
 *                  the page, so focus left behind it is focus nobody can see
 *   DOCS WIDEN     a tablet turned with a sheet open: past 768 the bar steps
 *                  out, so the sheet closes and the page scrolls again. It
 *                  stayed locked, with nothing on screen to unlock it, until
 *                  2026-12-26
 *   H-SCROLL       the document is wider than the viewport
 *
 * And, since 2026-12-26, the STICKY HEADER with a page under it: `SiteHeader
 * sticky` over an article with a DocsSidebar beside it, scrolled for real.
 *
 *   STICKY LINK    an in-page link lands its heading clear of the header, going
 *                  down (the strip tucks) and going UP (the strip comes back).
 *                  Up, it covered 40px of the heading until 2026-12-26
 *   STICKY SIDE    above 768, the sidebar starts where the header ends: at
 *                  rest, tucked, and returned
 *   STICKY LIST    the sidebar's list opens with the current page on screen and
 *                  has not moved the page to do it
 *
 * And, since 2026-12-25, PRODUCTMENU's six dropdowns (its `dropdowns` region:
 * the platform switcher, four menu items, the CTA). They had a docs frame each,
 * drawn open for the sweeps to read; Ball asked for one bar, and a closed sheet
 * is hidden from every sweep, so they are opened here instead, at every width.
 * Below 769 the four items are reached through the burger. Each sheet is asked
 * H-SCROLL, OFFSCREEN and OVERLAP as above, and what the frames were asked by
 * `audit`:
 *
 *   PM CONTRAST    a text run under 4.5:1 on the fill behind it
 *   PM IMAGE       an <img> that did not load
 *   PM ONE         exactly the sheet of the trigger pressed is open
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

/* From the narrowest phone up through the burger band and the inline range to
   the canvas. The burger shows below 1080 and, since 2026-12-09, all the way
   down (Ball chose it over a phone-only bar); below 460 the strip's contact,
   login and language fold into the burger panel, so 459/460 straddle that
   rule. The burger band is sampled densely because that is where the panels
   broke. */
const DEFAULT_WIDTHS = [320, 375, 390, 414, 459, 460, 564, 565, 600, 767, 768, 820, 880, 935, 974, 975, 1024, 1079, 1080, 1180, 1280, 1440];
const args = process.argv.slice(2);
const SELF_TEST = args.includes('--self-test');
const SHOW = args.includes('--all') ? Infinity : 12;
const wi = args.indexOf('--widths');
const WIDTHS = wi >= 0 ? args[wi + 1].split(',').map(Number) : SELF_TEST ? [768, 1440] : DEFAULT_WIDTHS;
const PAGE = 'component-siteheader.html';
const REGION = 'preview';
const FIXTURE = '/__open-panels.html';

/* The docs page's head, one demo region, and every module script on the page
   (TopNav's and FlyoutMenu's own, as the build emitted them). */
function buildFixture() {
  const src = readFileSync(join(DOCS, PAGE), 'utf8');
  const head = src.slice(0, src.indexOf('</head>')).replace(/<script src="preview-frame\.js"><\/script>/, '');
  const open = `<!-- demo:${REGION} -->`, close = `<!-- /demo:${REGION} -->`;
  const a = src.indexOf(open), b = src.indexOf(close);
  if (a < 0 || b < a) throw new Error(`docs/${PAGE} has no ${open} region`);
  /* The docs stage clips, because on the docs page the scrim is a viewport
     tall; here the page is the viewport, and a clip would cut the burger's
     panels as well. */
  const region = src.slice(a + open.length, b).replace('class="shd-stage"', 'class="shd-stage" style="overflow:visible"');
  if (!region.includes('class="sh"')) throw new Error(`docs/${PAGE} ${open} holds no SiteHeader — the scrim could not be asked about`);
  const scripts = [...new Set(src.match(/<script type="module">[\s\S]*?<\/script>/g) ?? [])];
  if (!scripts.some((s) => s.includes('tn-menu-open'))) throw new Error(`docs/${PAGE} carries no TopNav script — the burger could not open`);
  return useLocalFonts(`${head}</head><body style="margin:0">${region}<div style="height:1600px"></div>${scripts.join('')}</body></html>`);
}

/* Runs in the page. Returns the faults of the panel currently open, under TopNav
   unless the page names another bar in `__openRoot`. */
const MEASURE = () => {
  const root = window.__openRoot ?? '.tn';
  const vw = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > vw + 0.5)
    out.push(`H-SCROLL document ${document.documentElement.scrollWidth} wide in a ${vw} viewport`);
  /* The phone menu, when it is what is open: the sheet is the panel. */
  const sheet = document.querySelector('.tn-site:not([hidden])');
  if (sheet) {
    const S = sheet.getBoundingClientRect();
    if (Math.abs(S.left) > 0.5 || Math.abs(S.top) > 0.5 || Math.abs(S.width - vw) > 0.5 || Math.abs(S.height - innerHeight) > 0.5)
      out.push(`SHEET COVER the phone menu is ${Math.round(S.left)},${Math.round(S.top)} ${Math.round(S.width)}×${Math.round(S.height)} in a ${vw}×${innerHeight} viewport`);
    if (document.querySelector('.tn [data-fm].is-open')) out.push('a flyout is open under the phone menu');
  }
  /* The OPEN one: FlyoutMenu marks it `.is-open`. `[data-part="flyout"]` is
     the wrapper of trigger AND panel, visible whether open or not, and the
     first version of this gate measured the Products panel seven times by
     asking for that (2026-12-08). Exactly one may be open. */
  const opened = [...document.querySelectorAll(`${root} [data-fm].is-open`)];
  if (!sheet && opened.length > 1) out.push(`${opened.length} panels open at once`);
  const fly = sheet ? null : opened[0]?.querySelector('.fm-panel');
  if (!sheet && !fly) return { faults: out, open: false };
  /* The panel = the flyout's largest painted descendant with a background:
     the white card the reader sees, not its zero-height wrapper. The sheet's
     is ProductSiteMenu's root, which paints the whole screen. */
  let panel = sheet ? (sheet.querySelector('.psm') ?? sheet) : fly, best = 0;
  if (fly) for (const el of fly.querySelectorAll('*')) {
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
    /* At opacity 0 it paints nothing: the platform switcher keeps each icon's
       hover drawing stacked on its muted one that way. */
    if (cs.visibility !== 'visible' || cs.opacity === '0' || r.width < 1 || r.height < 1) continue;
    leaves.push({ r, owner: el, what: `<${el.tagName.toLowerCase()}> by ${label(el.parentElement)}` });
  }
  /* The card a leaf sits in: its nearest ancestor inside the panel that paints
     a fill or a border. A link's hover fill is transparent at rest, so it is not
     one; the current language's fill is, and its text must stay inside it. */
  const cardOf = (el) => {
    for (let a = el.parentElement; a && a !== panel && panel.contains(a); a = a.parentElement) {
      const cs = getComputedStyle(a);
      const fill = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none';
      const border = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs[`border${k}Width`]) > 0 && cs[`border${k}Style`] !== 'none');
      if (fill || border) return a;
    }
    return null;
  };
  /* No text and no image is a panel that was not showing, never a clean one. */
  if (!leaves.length) out.push('NOTHING READ the open panel has no visible text or image');
  for (const l of leaves) {
    const { r } = l;
    if (r.right > vw + 0.5 || r.left < -0.5) { out.push(`OFFSCREEN ${l.what} spans x ${Math.round(r.left)}–${Math.round(r.right)} in a ${vw} viewport`); continue; }
    if (r.right > P.right + 0.5 || r.left < P.left - 0.5 || r.bottom > P.bottom + 0.5) {
      out.push(`OFFSCREEN ${l.what} leaves the panel (${Math.round(r.left)}–${Math.round(r.right)} in ${Math.round(P.left)}–${Math.round(P.right)})`); continue;
    }
    const card = cardOf(l.owner);
    if (card) {
      const q = card.getBoundingClientRect();
      if (r.right > q.right + 0.5 || r.left < q.left - 0.5)
        out.push(`OFFSCREEN ${l.what} leaves its card ${label(card)} (${Math.round(r.left)}–${Math.round(r.right)} in ${Math.round(q.left)}–${Math.round(q.right)})`);
    }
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
  if (kind === 'card') {
    /* Its own card: a 60px bordered box at the panel's top left, holding text
       that runs 20px past it — inside the panel and the screen at every width,
       so only the card question can see it. (Planting into a card the panel
       already had found none at 320, where every card spans the panel.) */
    const card = document.createElement('div'); card.dataset.planted = kind;
    card.style.cssText = 'position:absolute;left:8px;top:8px;width:60px;height:20px;border:1px solid red;z-index:99';
    el.textContent = 'planted-card'; el.style.cssText = 'white-space:nowrap';
    card.appendChild(el); panel.appendChild(card);
    return;
  }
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
/* Runs in the page. The BAR at rest: every item the strip shows (the lockup,
   contact, login, language, the burger) must sit on screen and clear of its
   neighbours. Added 2026-12-09 when the burger went below 768: a phone bar
   that has to fit four things in 320 is the layout most likely to break, and
   it breaks quietly — `.tn-right` is `min-width: 0`, so flex squashes rather
   than overflows. Planted faults (`stripPlant`) must be seen first. */
const STRIP = () => {
  const vw = document.documentElement.clientWidth;
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility === 'visible' && cs.display !== 'none'; };
  const items = [...document.querySelectorAll('.tn-inner > .tn-left > :not(.tn-menu), .tn-inner > .tn-right > *')].filter(vis);
  const name = (e) => (e.dataset.planted ? 'planted ' : '') + ((e.getAttribute('aria-label') || e.textContent || e.className).toString().trim().replace(/\s+/g, ' ').slice(0, 24) || e.className);
  const out = [];
  /* An item's painted extent is its own box, or the union of its children's
     if they spill past it (a squashed flex item's text overflows its box). */
  const box = (e) => { let { left: l, right: rr, top: t, bottom: b } = e.getBoundingClientRect(); for (const k of e.querySelectorAll('*')) { if (!vis(k) || k.closest('[data-part="panel"]')) continue; const q = k.getBoundingClientRect(); l = Math.min(l, q.left); rr = Math.max(rr, q.right); } return { l, r: rr, t, b }; };
  const boxes = items.map((e) => [e, box(e)]);
  for (const [e, q] of boxes) {
    if (q.l < -0.5 || q.r > vw + 0.5) { out.push(`STRIP "${name(e)}" spans x ${Math.round(q.l)}–${Math.round(q.r)} in a ${vw} viewport`); continue; }
    /* Out of its own group: the lockup out of `.tn-left`, the burger out of
       `.tn-right`. On screen and clear of its neighbours is not enough — at 320
       both spilled ~10px into the bar's padding and gaps, which the two
       questions above passed and check-overflow did not (2026-12-09). */
    const g = e.parentElement.getBoundingClientRect();
    if (q.l < g.left - 0.5 || q.r > g.right + 0.5) out.push(`STRIP "${name(e)}" leaves its group (${Math.round(q.l)}–${Math.round(q.r)} in ${Math.round(g.left)}–${Math.round(g.right)})`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, A] = boxes[i], [b, B] = boxes[j];
    const w = Math.min(A.r, B.r) - Math.max(A.l, B.l), h = Math.min(A.b, B.b) - Math.max(A.t, B.t);
    if (w > 1 && h > 1) out.push(`STRIP "${name(a)}" overlaps "${name(b)}" by ${Math.round(w)}px`);
  }
  return out;
};
const stripPlant = (kind) => {
  const el = document.createElement('span'); el.dataset.planted = '1'; el.setAttribute('aria-label', kind);
  el.style.cssText = kind === 'offscreen'
    ? 'display:block;flex:none;width:10px;height:10px;position:relative;left:4000px'
    : 'display:block;flex:none;width:40px;height:10px;margin-right:-40px';
  const right = document.querySelector('.tn-inner > .tn-right');
  right.insertBefore(el, right.firstElementChild);
};

/* Runs in the page. The scrim's faults, open or not. */
const SCRIM = async () => {
  /* Settle first. Removing a planted `opacity: 0` starts a transition back to
     1, and a value read in the same task is the transition's START: the first
     arming of this row read every later row as "SCRIM OFF" for that reason.
     Waiting on the running animations (finite ones only) reads the state the
     page actually rests in, without guessing a timeout. */
  await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})));
  await new Promise(requestAnimationFrame);
  const out = [];
  const sh = document.querySelector('.sh');
  const s = sh?.querySelector(':scope > .sh-scrim');
  if (!s) return { faults: ['no .sh-scrim under SiteHeader'], pmTested: false };
  const open = !!document.querySelector('.tn [data-fm].is-open');
  const cs = getComputedStyle(s), before = getComputedStyle(s, '::before');
  if (cs.pointerEvents !== 'none' || before.pointerEvents !== 'none') out.push(`SCRIM POINTER pointer-events ${cs.pointerEvents} / ::before ${before.pointerEvents}, not none`);
  const op = +before.opacity;
  if (open && op !== 1) out.push(`SCRIM OFF opacity ${op} with a panel open`);
  if (!open && op !== 0) out.push(`SCRIM ON opacity ${op} with no panel open`);
  const tn = sh.querySelector(':scope > .tn').getBoundingClientRect();
  const top = s.getBoundingClientRect().top;
  if (Math.abs(tn.bottom - top) > 0.5) out.push(`SCRIM TOP starts at ${top}, TopNav ends at ${tn.bottom}`);
  /* The token resolved on an element of our own: an unresolved var() reads
     back as transparent, which would otherwise compare equal to nothing. */
  const probe = document.createElement('div');
  probe.style.background = 'var(--transparent-black-30)';
  document.body.appendChild(probe);
  const want = getComputedStyle(probe).backgroundColor; probe.remove();
  if (want === 'rgba(0, 0, 0, 0)') out.push('SCRIM FILL --transparent-black-30 does not resolve on this page');
  else if (before.backgroundColor !== want) out.push(`SCRIM FILL ${before.backgroundColor}, not --transparent-black-30 (${want})`);
  let pmTested = false;
  if (open) {
    const panel = window.__openPanel ?? document.querySelector('.tn [data-fm].is-open .fm-panel');
    const P = panel.getBoundingClientRect();
    const inP = (x, y) => x >= P.left && x <= P.right && y >= P.top && y <= P.bottom;
    const name = (el) => el ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''}` : 'nothing';
    s.style.pointerEvents = 'auto';
    try {
      const px = P.left + P.width / 2, py = P.top + Math.min(20, P.height / 2);
      if (py > 0 && py < innerHeight && px > 0 && px < innerWidth) {
        const hit = document.elementFromPoint(px, py);
        if (!hit?.closest('.fm-panel')) out.push(`SCRIM OVER PANEL the panel's top centre hits ${name(hit)}`);
      }
      const pm = sh.querySelector(':scope > .pm').getBoundingClientRect();
      const y = pm.top + pm.height / 2;
      for (const x of [2, innerWidth - 3, innerWidth / 2]) {
        if (y <= 0 || y >= innerHeight || inP(x, y)) continue;
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest('.tn')) continue; /* the strip's own menu covers it here */
        pmTested = true;
        if (hit !== s) out.push(`SCRIM UNDER PRODUCT BAR the bar at x=${Math.round(x)} hits ${name(hit)}, not the scrim`);
        break;
      }
    } finally { s.style.pointerEvents = ''; }
  }
  return { faults: out, pmTested };
};
const SCRIM_PLANTS = [
  ['pointer', 'SCRIM POINTER', '.sh > .sh-scrim { pointer-events: auto !important }'],
  ['off', 'SCRIM OFF', '.sh > .sh-scrim::before { opacity: 0 !important; transition: none !important }'],
  ['top', 'SCRIM TOP', '.sh > .sh-scrim { margin-top: 7px !important }'],
  ['fill', 'SCRIM FILL', '.sh > .sh-scrim::before { background: rgba(0, 0, 0, 0.25) !important }'],
  ['over', 'SCRIM OVER PANEL', '.sh > .tn { z-index: 1 !important }'],
  ['under', 'SCRIM UNDER PRODUCT BAR', '.sh > .pm { position: relative !important; z-index: 16 !important }'],
];
const plantStyle = (css) => { const el = document.createElement('style'); el.dataset.planted = '1'; el.textContent = css; document.head.appendChild(el); };

/* Runs in the page. The phone menu's dialog contract; `phase` is 'open' or 'closed'. */
const SHEET = (phase) => {
  const out = [];
  const sheet = document.querySelector('.tn-site');
  const burger = document.querySelector('.tn-burger');
  const open = !!sheet && !sheet.hidden;
  const locked = document.documentElement.style.overflow === 'hidden';
  const expanded = burger.getAttribute('aria-expanded');
  if (phase === 'open') {
    if (!open) return ['SHEET the burger opened no phone menu'];
    if (!sheet.contains(document.activeElement)) out.push(`SHEET FOCUS focus is on ${document.activeElement?.tagName.toLowerCase()}, outside the phone menu`);
    if (expanded !== 'true') out.push(`SHEET EXPANDED the burger says aria-expanded=${expanded} with the menu open`);
    if (!locked) out.push('SHEET LOCK the page behind still scrolls');
    if (burger.getAttribute('aria-controls') !== sheet.id) out.push(`SHEET the burger controls #${burger.getAttribute('aria-controls')}, not the phone menu`);
    const ret = [...sheet.querySelectorAll('.psm-return')].filter((e) => e.checkVisibility());
    if (ret.length) out.push(`SHEET RETURN "${ret[0].textContent.trim().replace(/\s+/g, ' ')}" — a site page has no drawer to go back to`);
    const cur = sheet.querySelectorAll('[aria-current="page"], .is-current');
    if (cur.length) out.push(`SHEET CURRENT ${cur.length} product(s) marked as this page`);
  } else {
    if (open) out.push('SHEET Escape left the phone menu open');
    if (document.activeElement !== burger) out.push(`SHEET FOCUS after Escape focus is on ${document.activeElement?.tagName.toLowerCase()}, not the burger`);
    if (expanded !== 'false') out.push(`SHEET EXPANDED the burger says aria-expanded=${expanded} after closing`);
    if (locked) out.push('SHEET LOCK the page is still locked after closing');
  }
  return out;
};

const UNPLANT = () => document.querySelectorAll('[data-planted]').forEach((e) => e.remove());

/* ── DocsBar ─────────────────────────────────────────────────────────────── */
const DKB_PAGE = 'component-docsbar.html';
const DKB_FIXTURE = '/__open-panels-docsbar.html';
function buildDocsFixture() {
  const src = readFileSync(join(DOCS, DKB_PAGE), 'utf8');
  const head = src.slice(0, src.indexOf('</head>')).replace(/<script src="preview-frame\.js"><\/script>/, '');
  const open = '<!-- demo:preview -->', close = '<!-- /demo:preview -->';
  const a = src.indexOf(open), b = src.indexOf(close);
  if (a < 0 || b < a) throw new Error(`docs/${DKB_PAGE} has no ${open} region`);
  /* As a page uses it: not contained, so the sheets are fixed to the viewport,
     and the phone frame is the page, so nothing clips them. */
  const region = src.slice(a + open.length, b);
  if (!region.includes(' dkb--contained')) throw new Error(`docs/${DKB_PAGE} ${open} holds no contained DocsBar — the fixture could not un-contain it`);
  const scripts = [...new Set(src.match(/<script type="module">[\s\S]*?<\/script>/g) ?? [])];
  if (!scripts.some((s) => s.includes('data-dkb'))) throw new Error(`docs/${DKB_PAGE} carries no DocsBar script — the sheets could not open`);
  const unframe = '<style>.dkbp-phones{display:block!important;padding:0!important}.dkbp-phone{width:auto!important;height:auto!important;overflow:visible!important;border-radius:0!important;box-shadow:none!important}.dkbp-article{overflow:visible!important}</style>';
  return useLocalFonts(`${head}${unframe}</head><body style="margin:0"><div style="height:200px"></div>${region.replace(' dkb--contained', '')}<a id="dkb-after" href="#dkb-after">after the bar</a><div style="height:1600px"></div>${scripts.join('')}</body></html>`);
}

/* ── The sticky header over a page ───────────────────────────────────────── */
const SIDE_PAGE = 'component-docssidebar.html';
const STICKY_FIXTURE = '/__open-panels-sticky.html';
function buildStickyFixture() {
  const src = readFileSync(join(DOCS, PAGE), 'utf8');
  const side = readFileSync(join(DOCS, SIDE_PAGE), 'utf8');
  const cut = (text, from, to, what) => {
    const a = text.indexOf(from), b = text.indexOf(to, a);
    if (a < 0 || b < a) throw new Error(`no ${what} to build the sticky fixture from`);
    return text.slice(a, b + to.length);
  };
  const region = cut(src, `<!-- demo:${REGION} -->`, `<!-- /demo:${REGION} -->`, 'SiteHeader region');
  const header = region.slice(region.indexOf('<header class="sh"'), region.lastIndexOf('</header>') + 9).replace('class="sh"', 'class="sh sh--sticky"');
  if (!header.includes('sh--sticky')) throw new Error(`docs/${PAGE} holds no plain SiteHeader to make sticky`);
  /* The how-to sidebar: its current page is deep enough that the list must scroll. */
  const areas = cut(side, '<!-- demo:areas -->', '<!-- /demo:areas -->', 'DocsSidebar areas region');
  const aside = (areas.match(/<aside class="dks[\s\S]*?<\/aside>/g) ?? []).find((x) => x.includes('a how-to'));
  if (!aside) throw new Error(`docs/${SIDE_PAGE} has no how-to sidebar`);
  const scripts = [...new Set([src, side].flatMap((t) => t.match(/<script type="module">[\s\S]*?<\/script>/g) ?? []))];
  const head = src.slice(0, src.indexOf('</head>')).replace(/<script src="preview-frame\.js"><\/script>/, '');
  const article = ['one', 'two', 'three', 'four'].map((id) => `<h2 id="sk-${id}" style="margin:0">Heading ${id}</h2><div style="height:900px"></div>`).join('');
  return useLocalFonts(`${head}</head><body style="margin:0">${header}<div style="display:flex">${aside}<main style="flex:1 1 auto;min-width:0">${article}</main></div><div style="height:900px"></div>${scripts.join('')}</body></html>`);
}
const STICKY = (side) => {
  const out = [];
  const foot = document.querySelector('.sh').getBoundingClientRect().bottom;
  const pin = document.querySelector('.dks-pin').getBoundingClientRect();
  if (side && Math.abs(pin.top - foot) > 0.5) out.push(`STICKY SIDE the sidebar starts at ${Math.round(pin.top)}, the header ends at ${Math.round(foot)}`);
  const at = location.hash && document.getElementById(location.hash.slice(1));
  if (at && at.getBoundingClientRect().top < foot - 0.5) out.push(`STICKY LINK the header covers ${Math.round(foot - at.getBoundingClientRect().top)}px of the heading linked to`);
  return out;
};
const STICKY_PLANTS = [
  ['link', 'STICKY LINK', '.sh { padding-bottom: 300px !important }'],
  ['side', 'STICKY SIDE', '.dks-pin { top: 300px !important }'],
];

/* Runs in the page. `which` is the sheet that should be open, or null. */
const DOCSBAR = (which) => {
  const out = [];
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 0.5) out.push(`H-SCROLL document ${document.documentElement.scrollWidth} wide in a ${vw} viewport`);
  const root = document.querySelector('[data-dkb]');
  const bar = root.querySelector('.dkb-bar').getBoundingClientRect();
  const sheets = Object.fromEntries([...root.querySelectorAll('[data-dkb-sheet]')].map((s) => [s.dataset.dkbSheet, s]));
  const btns = Object.fromEntries([...root.querySelectorAll('[data-dkb-open]')].map((b) => [b.dataset.dkbOpen, b]));
  const locked = document.documentElement.style.overflow === 'hidden';
  for (const [name, sheet] of Object.entries(sheets)) {
    const open = !sheet.hidden;
    const exp = btns[name].getAttribute('aria-expanded');
    if (name !== which) {
      if (open) out.push(`DOCS ONE the ${name} sheet is open while ${which ?? 'nothing'} should be`);
      if (exp !== 'false') out.push(`DOCS EXPANDED the ${name} button says ${exp} with its sheet closed`);
      continue;
    }
    if (!open) { out.push(`DOCS the ${name} button opened nothing`); continue; }
    if (exp !== 'true') out.push(`DOCS EXPANDED the ${name} button says ${exp} with its sheet open`);
    const S = sheet.getBoundingClientRect();
    if (Math.abs(S.top - bar.bottom) > 0.5 || Math.abs(S.bottom - innerHeight) > 0.5 || Math.abs(S.left) > 0.5 || Math.abs(S.width - vw) > 0.5)
      out.push(`DOCS COVER the ${name} sheet is ${Math.round(S.left)},${Math.round(S.top)} ${Math.round(S.width)}×${Math.round(S.height)}; the bar ends at ${Math.round(bar.bottom)} in a ${vw}×${innerHeight} viewport`);
    if (name === 'nav') {
      const cur = sheet.querySelector('[aria-current="page"]');
      const r = cur?.getBoundingClientRect();
      if (!cur) out.push('DOCS CURRENT no page is marked current');
      else if (r.top < S.top - 0.5 || r.bottom > S.bottom + 0.5) out.push(`DOCS CURRENT "${cur.textContent.trim()}" is off screen (${Math.round(r.top)}–${Math.round(r.bottom)} in a sheet ${Math.round(S.top)}–${Math.round(S.bottom)})`);
    }
    /* Text runs, each trimmed to the sheet (it scrolls), must not overlap. */
    const runs = [];
    const w = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.nodeValue.trim() || n.parentElement.closest('.dkb-sr, [hidden]') || !n.parentElement.checkVisibility()) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        const t = Math.max(q.top, S.top), btm = Math.min(q.bottom, S.bottom);
        if (btm - t > 0.5 && q.width > 0.5) runs.push({ l: q.left, r: q.right, t, b: btm, what: n.nodeValue.trim().slice(0, 24) });
      }
    }
    for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
      const a = runs[i], c = runs[j];
      const x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t);
      if (x > 1 && y > 1) { out.push(`DOCS OVERLAP "${a.what}" over "${c.what}" by ${Math.round(x)}×${Math.round(y)}`); i = runs.length; break; }
    }
  }
  if (which && !locked) out.push('DOCS LOCK the page behind still scrolls');
  if (!which && locked) out.push('DOCS LOCK the page is still locked after closing');
  return out;
};
const DOCS_PLANTS = [
  ['cover', 'DOCS COVER', '.dkb-sheet { height: 100px !important; bottom: auto !important }'],
  ['overlap', 'DOCS OVERLAP', '.dkb-sheet [aria-current="page"] { margin-top: -30px !important }'],
];

/* ── ProductMenu's dropdowns ─────────────────────────────────────────────── */
const PM_PAGE = 'component-productmenu.html';
const PM_FIXTURE = '/__open-panels-productmenu.html';
const PM_SHEETS = 6;
function buildProductFixture() {
  const src = readFileSync(join(DOCS, PM_PAGE), 'utf8');
  const head = src.slice(0, src.indexOf('</head>')).replace(/<script src="preview-frame\.js"><\/script>/, '');
  const open = '<!-- demo:dropdowns -->', close = '<!-- /demo:dropdowns -->';
  const a = src.indexOf(open), b = src.indexOf(close);
  if (a < 0 || b < a) throw new Error(`docs/${PM_PAGE} has no ${open} region`);
  const scripts = [...new Set(src.match(/<script type="module">[\s\S]*?<\/script>/g) ?? [])];
  if (!scripts.some((s) => s.includes('pm-menu-open'))) throw new Error(`docs/${PM_PAGE} carries no ProductMenu script — the burger could not open`);
  return useLocalFonts(`${head}</head><body style="margin:0"><script>window.__openRoot = '.pm'</script>${src.slice(a + open.length, b)}<div style="height:1600px"></div>${scripts.join('')}</body></html>`);
}

/* Runs in the page, after MEASURE has found the open sheet. */
const PM_ASK = (want) => {
  const out = [];
  const open = [...document.querySelectorAll('.pm [data-fm].is-open')];
  const t = open[0]?.querySelector('.fm-trigger');
  if (open.length !== 1 || t?.dataset.opt !== want || t.getAttribute('aria-expanded') !== 'true')
    out.push(`PM ONE ${open.length} sheet(s) open, the first from "${t?.textContent.trim()}" (aria-expanded ${t?.getAttribute('aria-expanded')})`);
  const panel = window.__openPanel;
  /* Every fill in these sheets is flat, so the nearest painted ancestor IS the
     backdrop. Colours go through a canvas, which reads any syntax as RGB. */
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data]; };
  const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.nodeValue.trim() || !n.parentElement.checkVisibility({ visibilityProperty: true })) continue;
    let bg = null;
    for (let e = n.parentElement; e && !bg; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] === 255) bg = c; }
    const what = n.nodeValue.trim().slice(0, 24);
    if (!bg) { out.push(`PM CONTRAST "${what}" has no opaque fill behind it — not measurable here`); continue; }
    const [a, b] = [lum(rgba(getComputedStyle(n.parentElement).color)), lum(bg)];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) out.push(`PM CONTRAST "${what}" ${ratio.toFixed(2)}:1`);
  }
  for (const img of panel.querySelectorAll('img')) if (!img.complete || !img.naturalWidth) out.push(`PM IMAGE ${img.getAttribute('src')} did not load`);
  return out;
};
/* The sheet of trigger `i` is open, painted, and has stopped moving. */
const SHOWN = (i) => {
  const fly = document.querySelector(`[data-opt="${i}"]`)?.closest('[data-fm]');
  const p = fly?.querySelector('.fm-panel');
  if (!fly?.classList.contains('is-open') || !p) return false;
  const cs = getComputedStyle(p);
  return cs.visibility === 'visible' && cs.opacity === '1' && !fly.getAnimations({ subtree: true }).some((a) => a.playState === 'running');
};
const PM_PLANT = async (kind) => {
  const el = document.createElement(kind === 'image' ? 'img' : 'span');
  el.dataset.planted = kind;
  if (kind === 'contrast') { el.textContent = 'planted'; el.style.color = '#cccccc'; }
  if (kind === 'image') { await new Promise((r) => { el.onerror = r; el.src = 'data:image/png;base64,AAAA'; }); }
  window.__openPanel.appendChild(el);
};

const { chromium } = await import('playwright-core');
const { server, origin } = await serveStatic({ roots: [DOCS], fixtures: { [FIXTURE]: buildFixture, [DKB_FIXTURE]: buildDocsFixture, [STICKY_FIXTURE]: buildStickyFixture, [PM_FIXTURE]: buildProductFixture } });
const browser = await chromium.launch({ channel: 'chrome' });
let failed = false, armedLoads = 0, panelsMeasured = 0, pmWidths = 0;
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
  /* ≤768 the burger opens the phone menu, not the dropdown (#21). */
  const sheet = burger && (await page.evaluate(() => !!document.querySelector('.tn-site') && matchMedia('(max-width: 768px)').matches));
  const openBurger = async () => {
    if (!burger || sheet) return;
    const open = await page.evaluate(() => document.querySelector('.tn').classList.contains('tn-menu-open'));
    if (!open) { await page.click('.tn-burger'); await page.waitForTimeout(250); }
  };
  await openBurger();
  const triggers = await page.evaluate(() => [...document.querySelectorAll('.tn [data-part="trigger"]')]
    .filter((t) => t.getBoundingClientRect().width > 0 && getComputedStyle(t).visibility === 'visible')
    .map((t, i) => { t.dataset.opt = String(i); return { i: String(i), label: t.textContent.trim() || t.getAttribute('aria-label') }; }));

  const faults = [];
  /* The bar first, at rest, burger closed. */
  for (const f of await page.evaluate(STRIP)) faults.push(f);
  for (const f of (await page.evaluate(SCRIM)).faults) faults.push(`at rest: ${f}`);
  let pmHere = false;
  {
    const rows = [];
    for (const kind of ['offscreen', 'overlap']) {
      await page.evaluate(stripPlant, kind);
      const seen = (await page.evaluate(STRIP)).some((f) => f.includes('planted'));
      await page.evaluate(UNPLANT);
      rows.push([kind, seen]);
    }
    if (!rows.every(([, ok]) => ok)) faults.push(`UNARMED strip: ${rows.filter(([, ok]) => !ok).map(([k]) => k).join(', ')} not seen when planted`);
  }
  if (burger) {
    const rest = await page.evaluate(MEASURE);
    for (const f of rest.faults) faults.push(`burger open, no panel: ${f}`);
  }
  if (!triggers.length) { faults.push('no trigger found — the demo or its selector moved'); }

  let armed = false, sheetArmed = false;
  /* ARMING on the live panel: each planted fault must be seen, then gone. */
  /* `sheet`: the phone menu, armed on its own — the scrim's plants need an
     open flyout, which the sheet is not, so the load still arms on the first
     flyout after it (login and language stay on a phone's bar). */
  const arm = async (m, sc, extra = [], sheetOnly = false) => {
    const rows = [];
    for (const [kind, tag] of [['offscreen', 'OFFSCREEN'], ['card', 'leaves its card'], ['overlap', 'OVERLAP'], ['hscroll', 'H-SCROLL']]) {
      await page.evaluate(PLANT, kind);
      const seen = (await page.evaluate(MEASURE)).faults.some((f) => f.includes(tag) && (kind === 'hscroll' || f.includes('planted')));
      await page.evaluate(UNPLANT);
      const gone = (await page.evaluate(MEASURE)).faults.length === m.faults.length;
      rows.push([kind, seen && gone]);
    }
    for (const [kind, tag, css] of [...(sheetOnly ? [] : SCRIM_PLANTS), ...extra]) {
      if (kind === 'under' && !sc.pmTested) continue; /* not askable at this width; counted below */
      const ask = kind.startsWith('sheet') ? async () => (await page.evaluate(MEASURE)).faults : async () => (await page.evaluate(SCRIM)).faults;
      const before = (await ask()).length;
      await page.evaluate(plantStyle, css);
      const seen = (await ask()).some((f) => f.includes(tag));
      await page.evaluate(UNPLANT);
      const gone = (await ask()).length === before;
      rows.push([`${kind.startsWith('sheet') ? '' : 'scrim-'}${kind}`, seen && gone]);
    }
    const ok = rows.every(([, r]) => r);
    if (!ok) faults.push(`UNARMED${sheetOnly ? ' phone menu' : ''}: ${rows.filter(([, r]) => !r).map(([k]) => k).join(', ')} not seen when planted`);
    if (sheetOnly) { sheetArmed = ok; return; }
    armed = ok;
    if (ok) armedLoads++;
  };

  /* The phone menu: open it, measure the root and every level, close it. */
  const reached = [];
  if (sheet) {
    await page.click('.tn-burger');
    await page.waitForTimeout(300);
    for (const f of await page.evaluate(SHEET, 'open')) faults.push(`phone menu: ${f}`);
    const m = await page.evaluate(MEASURE);
    if (m.open) {
      panelsMeasured++;
      for (const f of m.faults) faults.push(`phone menu: ${f}`);
      const sc = await page.evaluate(SCRIM);
      for (const f of sc.faults) faults.push(`phone menu: ${f}`);
      await arm(m, sc, [['sheet-cover', 'SHEET COVER', '.tn-site { inset: auto 0 0 auto !important; width: 100px !important; height: 100px !important }']], true);
      const levels = await page.evaluate(() => [...document.querySelectorAll('.tn-site .psm-row[data-go]')].map((b) => b.dataset.go));
      if (!levels.length) faults.push('phone menu: no level to drill into');
      for (const id of levels) {
        await page.click(`.tn-site .psm-row[data-go="${id}"]`);
        await page.waitForTimeout(250);
        const title = await page.evaluate(() => document.querySelector('.tn-site .psm-title')?.textContent.trim() ?? '');
        const lv = await page.evaluate(MEASURE);
        if (!title) faults.push(`phone menu › ${id}: the level opened with no title`);
        else reached.push(title);
        panelsMeasured++;
        for (const f of lv.faults) faults.push(`phone menu › ${title || id}: ${f}`);
        await page.click('.tn-site .psm-back');
        await page.waitForTimeout(200);
      }
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    for (const f of await page.evaluate(SHEET, 'closed')) faults.push(`phone menu: ${f}`);
  }

  for (const t of triggers) {
    await openBurger();
    await page.click(`[data-opt="${t.i}"]`);
    await page.waitForTimeout(400);
    const m = await page.evaluate(MEASURE);
    if (!m.open) { faults.push(`${t.label}: clicking it opened no panel`); continue; }
    panelsMeasured++;
    for (const f of m.faults) faults.push(`${t.label}: ${f}`);
    const sc = await page.evaluate(SCRIM);
    for (const f of sc.faults) faults.push(`${t.label}: ${f}`);
    if (sc.pmTested) pmHere = true;

    if (!armed) await arm(m, sc);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    if (!(await page.evaluate(() => document.querySelector('.tn [data-fm].is-open')))) {
      for (const f of (await page.evaluate(SCRIM)).faults) faults.push(`${t.label}, closed: ${f}`);
    }
  }
  if (pmHere) pmWidths++;
  if (escaped.length) faults.push(`network: ${escaped.join(', ')}`);
  await context.close();

  if (sheet && !sheetArmed && !faults.some((f) => f.startsWith('UNARMED phone menu'))) faults.push('UNARMED phone menu: it never opened, so nothing was planted in it');
  const labels = [...triggers.map((t) => t.label), ...reached];
  const tag = `${String(width).padStart(5)}  ${sheet ? 'phone menu' : burger ? 'burger' : 'inline'}  ${labels.length} panels`;
  if (faults.length) {
    failed = true;
    console.log(`  ${C.r}✖${C.x} ${tag}`);
    for (const f of faults.slice(0, SHOW)) console.log(`      ${C.r}${f}${C.x}`);
    if (faults.length > SHOW) console.log(`      ${C.dim}… ${faults.length - SHOW} more (--all)${C.x}`);
  } else console.log(`  ${C.g}✔${C.x} ${tag} ${C.dim}armed${C.x}`);
  report.push({ width, faults, labels: labels.map((l) => l.toLowerCase()), tag });
}

/* DocsBar: a phone bar, so only the widths a phone has. */
let docsArmed = 0;
const DKB_WIDTHS = WIDTHS.filter((w) => w <= 768);
for (const width of DKB_WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
  const escaped = await installOfflineGuard(context, origin);
  const page = await context.newPage();
  await page.goto(`${origin}${DKB_FIXTURE}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  /* The bar sits 200 down the page; scrolled 120, it is at 80, so COVER asks
     the bar's edge rather than a constant 0 or 52. */
  await page.evaluate(() => scrollTo(0, 120));
  const faults = [];
  for (const f of await page.evaluate(DOCSBAR, null)) faults.push(`at rest: ${f}`);
  await page.click('[data-dkb-open="nav"]'); await page.waitForTimeout(200);
  const navFaults = await page.evaluate(DOCSBAR, 'nav');
  for (const f of navFaults) faults.push(`Docs: ${f}`);
  /* ARMED on the open Docs sheet: each planted fault seen, then gone. */
  const rows = [];
  for (const [kind, tag, css] of DOCS_PLANTS) {
    await page.evaluate(plantStyle, css);
    const seen = (await page.evaluate(DOCSBAR, 'nav')).some((f) => f.includes(tag));
    await page.evaluate(UNPLANT);
    const gone = (await page.evaluate(DOCSBAR, 'nav')).length === navFaults.length;
    rows.push([kind, seen && gone]);
  }
  if (rows.every(([, ok]) => ok)) docsArmed++;
  else faults.push(`UNARMED docs bar: ${rows.filter(([, ok]) => !ok).map(([k]) => k).join(', ')} not seen when planted`);
  await page.click('[data-dkb-open="toc"]'); await page.waitForTimeout(200);
  for (const f of await page.evaluate(DOCSBAR, 'toc')) faults.push(`On This Page: ${f}`);
  /* A press outside closes it (the page above the bar: the fixture's first
     200px, 80 of them on screen), so a product-bar layer never opens over it. */
  await page.mouse.click(4, 8); await page.waitForTimeout(150);
  if (await page.evaluate(() => !document.querySelector('[data-dkb-sheet="toc"]').hidden)) faults.push('On This Page: DOCS OUTSIDE a press outside the bar left the sheet open');
  /* Tab past the last link. The fixture puts a link after the bar, so focus
     has somewhere OUTSIDE to go — with nothing there it would leave for the
     browser chrome, relatedTarget would be null, and the row could not fail. */
  await page.click('[data-dkb-open="nav"]'); await page.waitForTimeout(200);
  const last = await page.evaluate(() => { const f = [...document.querySelectorAll('[data-dkb-sheet="nav"] a, [data-dkb-sheet="nav"] summary')].filter((e) => e.offsetParent); f.at(-1)?.focus(); return !!f.length && document.activeElement === f.at(-1); });
  if (!last) faults.push('Docs: no link in the sheet to focus — DOCS TAB-OUT could not be asked');
  await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  const tabbed = await page.evaluate(() => ({ to: document.activeElement?.id, open: !document.querySelector('[data-dkb-sheet="nav"]').hidden }));
  if (tabbed.to !== 'dkb-after') faults.push(`Docs: DOCS TAB-OUT Tab went to ${tabbed.to || 'nothing'}, not the link after the bar — the row asked nothing`);
  else if (tabbed.open) faults.push('Docs: DOCS TAB-OUT focus left the sheet and it stayed open over the page');
  await page.click('[data-dkb-open="toc"]'); await page.waitForTimeout(200);
  /* Focus INTO the sheet first: the click left it on the button, where a
     focus-return that does nothing would still pass (it did, 2026-12-24). */
  const inside = await page.evaluate(() => { const l = document.querySelector('[data-dkb-sheet="toc"] a'); l?.focus(); return document.activeElement === l && !!l; });
  if (!inside) faults.push('On This Page: no link in the sheet to focus — DOCS FOCUS could not be asked');
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  for (const f of await page.evaluate(DOCSBAR, null)) faults.push(`after Escape: ${f}`);
  const focus = await page.evaluate(() => document.activeElement?.dataset.dkbOpen ?? document.activeElement?.tagName.toLowerCase());
  if (focus !== 'toc') faults.push(`after Escape: DOCS FOCUS focus is on ${focus}, not the On This Page button`);
  /* The tablet turns. A real wheel, because a locked page still obeys scrollTo. */
  await page.click('[data-dkb-open="nav"]'); await page.waitForTimeout(150);
  await page.setViewportSize({ width: 1133, height: 744 }); await page.waitForTimeout(200);
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(600, 600); await page.mouse.wheel(0, 300); await page.waitForTimeout(300);
  const turned = await page.evaluate(() => ({ y: scrollY, sheet: [...document.querySelectorAll('[data-dkb-sheet]')].some((s) => !s.hidden), bar: document.querySelector('[data-dkb]').checkVisibility() }));
  if (turned.sheet) faults.push('Docs: DOCS WIDEN turned to 1133 with the sheet open, and it is still open');
  if (turned.bar) faults.push('Docs: DOCS WIDEN the phone bar shows at 1133');
  if (turned.y <= before) faults.push('Docs: DOCS WIDEN turned to 1133 and the page no longer scrolls');
  if (escaped.length) faults.push(`network: ${escaped.join(', ')}`);
  await context.close();
  const tag = `${String(width).padStart(5)}  docs bar  2 sheets`;
  if (faults.length) {
    failed = true;
    report.push({ width, faults, labels: [], tag, own: true });
    console.log(`  ${C.r}✖${C.x} ${tag}`);
    for (const f of faults.slice(0, SHOW)) console.log(`      ${C.r}${f}${C.x}`);
  } else console.log(`  ${C.g}✔${C.x} ${tag} ${C.dim}armed${C.x}`);
  panelsMeasured += 2;
}
if (!DKB_WIDTHS.length) console.log(`  ${C.dim}docs bar: no width at or under 768 asked${C.x}`);

/* The sticky header over a page, at every width, four at a time. */
let stickyArmed = 0;
const stickyWidth = async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
  const escaped = await installOfflineGuard(context, origin);
  const page = await context.newPage();
  await page.goto(`${origin}${STICKY_FIXTURE}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const faults = [];
  const side = width > 768;
  const ask = async (when) => { for (const f of await page.evaluate(STICKY, side)) faults.push(`${when}: ${f}`); };
  const tucked = () => page.evaluate(() => document.querySelector('.sh').classList.contains('is-tucked'));
  await ask('at rest');
  if (side) {
    const list = await page.evaluate(() => { const l = document.querySelector('[data-dks-scroll]'), a = l.querySelector('[aria-current="page"]').getBoundingClientRect(), b = l.getBoundingClientRect(); return { seen: a.top >= b.top && a.bottom <= b.bottom, moved: l.scrollTop > 0, y: scrollY }; });
    if (!list.moved) faults.push('at rest: STICKY LIST the list did not have to scroll — the row asked nothing');
    if (!list.seen) faults.push('at rest: STICKY LIST the current page is not on screen in the list');
    if (list.y) faults.push(`at rest: STICKY LIST the page moved to ${list.y}`);
  }
  /* Down the page over the article, then a little back up. */
  await page.mouse.move(width - 40, 600);
  await page.mouse.wheel(0, 900); await page.waitForTimeout(250);
  if (side && !(await tucked())) faults.push('scrolled down: the strip did not tuck — the row asked nothing');
  await ask('scrolled down');
  await page.mouse.wheel(0, -200); await page.waitForTimeout(250);
  if (await tucked()) faults.push('scrolled up: the strip did not come back');
  await ask('scrolled up');
  /* A link down the page, then one up it. */
  for (const [id, way] of [['sk-four', 'link down'], ['sk-two', 'link up']]) {
    await page.evaluate((h) => { location.hash = h; }, id); await page.waitForTimeout(300);
    await ask(way);
  }
  const base = (await page.evaluate(STICKY, side)).length;
  const rows = [];
  for (const [kind, tag, css] of STICKY_PLANTS) {
    if (kind === 'side' && !side) continue;
    await page.evaluate(plantStyle, css); await page.waitForTimeout(50);
    const seen = (await page.evaluate(STICKY, side)).some((f) => f.includes(tag));
    await page.evaluate(UNPLANT); await page.waitForTimeout(50);
    rows.push([kind, seen && (await page.evaluate(STICKY, side)).length === base]);
  }
  if (rows.every(([, ok]) => ok)) stickyArmed++;
  else faults.push(`UNARMED sticky header: ${rows.filter(([, ok]) => !ok).map(([k]) => k).join(', ')} not seen when planted`);
  if (escaped.length) faults.push(`network: ${escaped.join(', ')}`);
  await context.close();
  return { width, faults };
};
{
  const results = [];
  const queue = [...WIDTHS];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let w; (w = queue.shift()) !== undefined;) results.push(await stickyWidth(w)); }));
  for (const { width, faults } of results.sort((a, b) => a.width - b.width)) {
    const tag = `${String(width).padStart(5)}  sticky header${width > 768 ? ' + sidebar' : ''}`;
    if (faults.length) {
      failed = true;
      report.push({ width, faults, labels: [], tag, own: true });
      console.log(`  ${C.r}✖${C.x} ${tag}`);
      for (const f of faults.slice(0, SHOW)) console.log(`      ${C.r}${f}${C.x}`);
    } else console.log(`  ${C.g}✔${C.x} ${tag} ${C.dim}armed${C.x}`);
  }
}

/* ProductMenu. Four widths at a time: each has a context of its own, and nothing
   here reads the clock. */
let pmArmed = 0;
const productWidth = async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  const escaped = await installOfflineGuard(context, origin);
  const page = await context.newPage();
  await page.goto(`${origin}${PM_FIXTURE}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const faults = [];
  /* One is rendered open. Escape is how it closes, and nothing may stay open. */
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  if (await page.evaluate(() => !!document.querySelector('.pm [data-fm].is-open'))) faults.push('at rest: Escape left a sheet open');
  const triggers = await page.evaluate(() => [...document.querySelectorAll('.pm .fm-trigger')].map((t, i) => { t.dataset.opt = String(i); return { i: String(i), label: t.textContent.trim(), menu: !!t.closest('.pm-center') }; }));
  if (triggers.length !== PM_SHEETS) faults.push(`${triggers.length} dropdown triggers, not ${PM_SHEETS}`);
  const rest = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  if (rest[0] > rest[1] + 0.5) faults.push(`at rest: H-SCROLL document ${rest[0]} wide in a ${rest[1]} viewport`);
  let armed = false;
  for (const t of triggers) {
    const stacked = t.menu && (await page.evaluate(() => getComputedStyle(document.querySelector('.pm-burger')).display !== 'none' && !document.querySelector('.pm').classList.contains('pm-menu-open')));
    if (stacked) { await page.click('.pm-burger'); await page.waitForTimeout(100); }
    await page.click(`[data-opt="${t.i}"]`, { timeout: 5000 }).catch(() => faults.push(`${t.label}: its trigger could not be pressed`));
    /* Wait for the sheet, not for a time. After a fixed 250ms a busy machine had
       not shown it yet, and a sheet still hidden measures as one with no faults
       (2026-12-25: six widths unarmed in one run, none in the next). */
    if (!(await page.waitForFunction(SHOWN, t.i, { timeout: 5000 }).then(() => true, () => false))) { faults.push(`${t.label}: pressing it showed no sheet in 5s`); continue; }
    const m = await page.evaluate(MEASURE);
    if (!m.open) { faults.push(`${t.label}: pressing it opened no sheet`); continue; }
    panelsMeasured++;
    const asked = await page.evaluate(PM_ASK, t.i);
    for (const f of [...m.faults, ...asked]) faults.push(`${t.label}: ${f}`);
    if (!armed) {
      const rows = [];
      for (const [kind, tag] of [['offscreen', 'OFFSCREEN'], ['overlap', 'OVERLAP'], ['hscroll', 'H-SCROLL']]) {
        await page.evaluate(PLANT, kind);
        const seen = (await page.evaluate(MEASURE)).faults.some((f) => f.includes(tag) && (kind === 'hscroll' || f.includes('planted')));
        await page.evaluate(UNPLANT);
        rows.push([kind, seen && (await page.evaluate(MEASURE)).faults.length === m.faults.length]);
      }
      for (const [kind, tag] of [['contrast', 'PM CONTRAST "planted"'], ['image', 'PM IMAGE data:']]) {
        await page.evaluate(PM_PLANT, kind);
        const seen = (await page.evaluate(PM_ASK, t.i)).some((f) => f.includes(tag));
        await page.evaluate(UNPLANT);
        rows.push([kind, seen && (await page.evaluate(PM_ASK, t.i)).length === asked.length]);
      }
      rows.push(['one', (await page.evaluate(PM_ASK, 'none')).some((f) => f.includes('PM ONE'))]);
      armed = rows.every(([, ok]) => ok);
      if (armed) pmArmed++;
      else faults.push(`UNARMED product menu: ${rows.filter(([, ok]) => !ok).map(([k]) => k).join(', ')} not seen when planted`);
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  }
  if (escaped.length) faults.push(`network: ${escaped.join(', ')}`);
  await context.close();
  return { width, faults, n: triggers.length };
};
{
  const results = [];
  const queue = [...WIDTHS];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let w; (w = queue.shift()) !== undefined;) results.push(await productWidth(w)); }));
  for (const { width, faults, n } of results.sort((a, b) => a.width - b.width)) {
    const tag = `${String(width).padStart(5)}  product menu  ${n} dropdowns`;
    if (faults.length) {
      failed = true;
      report.push({ width, faults, labels: [], tag, own: true });
      console.log(`  ${C.r}✖${C.x} ${tag}`);
      for (const f of faults.slice(0, SHOW)) console.log(`      ${C.r}${f}${C.x}`);
      if (faults.length > SHOW) console.log(`      ${C.dim}… ${faults.length - SHOW} more (--all)${C.x}`);
    } else console.log(`  ${C.g}✔${C.x} ${tag} ${C.dim}armed${C.x}`);
  }
}

await browser.close();
server.close();

/* Every width must reach every panel. A burger that opens fine but has lost
   the login or the language picker on the way into it fits perfectly and is
   still broken — so the count at the widest width is the bar for the rest. */
if (!SELF_TEST && report.length > 1) {
  const all = report.reduce((a, r) => (r.labels.length > a.length ? r.labels : a), []);
  for (const r of report.filter((x) => !x.own)) {
    const missing = all.filter((l) => !r.labels.includes(l));
    if (!missing.length) continue;
    failed = true; r.faults.push(`unreachable: ${missing.join(', ')}`);
    console.log(`  ${C.r}✖${C.x} ${r.tag}\n      ${C.r}${missing.length} of ${all.length} panels unreachable at this width: ${missing.join(', ')}${C.x}`);
  }
}

/* The product-bar row is skipped wherever the burger covers the bar. If no
   width could ask it, it was never asked — that is a failure, not a pass. */
if (!pmWidths) { failed = true; console.log(`  ${C.r}✖ SCRIM UNDER PRODUCT BAR was askable at none of ${WIDTHS.length} widths${C.x}`); }
else console.log(`  ${C.dim}scrim over the product bar asked at ${pmWidths} of ${WIDTHS.length} widths${C.x}`);

if (SELF_TEST) {
  /* The self-test asks one thing: did every load arm. Whatever the panels
     measured is the gate's business, not the instrument's. */
  const ok = armedLoads === WIDTHS.length && pmWidths > 0 && docsArmed === DKB_WIDTHS.length && DKB_WIDTHS.length > 0 && pmArmed === WIDTHS.length && stickyArmed === WIDTHS.length;
  console.log(ok ? `\n${C.g}✔  armed at ${armedLoads}/${WIDTHS.length} widths, the docs bar at ${docsArmed}/${DKB_WIDTHS.length}, the product menu at ${pmArmed}/${WIDTHS.length}, the sticky header at ${stickyArmed}/${WIDTHS.length} — each planted fault was seen and then gone${C.x}\n`
    : `\n${C.r}✖  armed at only ${armedLoads}/${WIDTHS.length} widths, the docs bar at ${docsArmed}/${DKB_WIDTHS.length}, the product menu at ${pmArmed}/${WIDTHS.length}, the sticky header at ${stickyArmed}/${WIDTHS.length}${C.x}\n`);
  process.exit(ok ? 0 : 1);
}
console.log(failed
  ? `\n${C.r}${C.b}✖  ${report.filter((r) => r.faults.length).length} width(s) with a panel that does not fit — ${panelsMeasured} panels measured${C.x}\n`
  : `\n${C.g}${C.b}✔  every panel fits at every width — ${panelsMeasured} panels measured, each load armed${C.x}\n`);
process.exit(failed ? 1 : 0);
