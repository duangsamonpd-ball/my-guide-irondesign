# Working in this repo

Rules that cost real time when they were not known. Everything else — what the
components are, how to consume them, what each prop does — is in
[`README.md`](README.md) and [`astro-components/README.md`](astro-components/README.md).

**Deliberately not written here:** counts, token values, Figma node ids, or
anything else derivable. This repo generates what it can and gates prose that
restates a fact, so a number written down here would be the one thing nothing
checks. Keep this file to rules.

## Verify with the exit code

```sh
npm run check          # every gate; the only thing that decides is $?
```

Do not judge it by grepping the output for a failure marker. A gate that
**crashes** prints a stack trace containing no marker, so `… | grep ✖ || echo ok`
reports success on the worst failure there is. That mistake shipped two commits
with a red gate in one afternoon.

Chain it, so a failure cannot be walked past:

```sh
npm run check && git commit …
```

**Once a month, `npm run audit:monthly`.** The gates ask whether a commit broke
something; nothing else asks what has decayed while every commit was green. The
first pass, by hand, found `wide` red for a component's whole life, a critical
advisory in the lockfile, `node_modules` on a different astro than the lock, a
harness sending 122 requests off the machine, and a PR six weeks unreviewed. The
script runs every browser harness (self-test first), the deps, the skills room's
radar — a year ahead as well — the skill wiring, both repos' issues, PRs and
CI, every other repo that runs or deploys something (its `PROJECTS`: advisories,
Dependabot, node_modules, uncommitted or unpushed work), and the org mirror (below) — whether it still matches, is still push-only, and
whether anything reached it that the primary never sees; it compares itself with the previous pass in `.audit/`. Its rows are decided by
exit code, and an instrument that did not answer is reported as such, never as ok.
**Run it alone.** It refuses to start beside another harness — a plain
`npm run check` in a second shell included — and if one starts mid-pass the pass
becomes an error row and writes no baseline: on 2026-12-12 an overlap turned two
green gates red, and that file is what next month compares with.

`npm run preview <page>` renders the docs in a real browser (needs Chrome),
`node scripts/state-diff.mjs <page> --ref HEAD` compares interactive states pixel
for pixel, `npm run style-diff -- --ref HEAD` compares every computed value of every
element at rest on every docs page — the one to reach for after a token change,
since `state-diff` reports "nothing was compared" on a page with nothing to hover,
`npm run overflow` sweeps every component across the widths in its `DEFAULT_WIDTHS`
for anything that leaves its box, `npm run layout` asks the absolute questions
`overflow` cannot — two things overlapping, one escaping its parent, one that does
not fit — `npm run wide` sweeps the two widths ABOVE the
canvas for anything that keeps growing, and `npm run figma-size` measures every
band a component has DECLARED against the Figma node it comes from. Each
exits non-zero on failure. None is in `npm run check`, which stays runnable
anywhere Node runs.

`figma-size` is the only one that asks whether a number is RIGHT rather than
whether a layout is broken, and it is opt-in by design: the numbers live in the
component, in an `@figma-size` block, because a gate carrying one component's
heights only ever checks that component. It prints how many components declare
nothing, so unchecked is a visible state and not a silent pass. A declaration
that will not parse is an error, never a skip.

**Every other instrument here stops at 1440** — `overflow`'s widest width,
`layout`'s widest, `audit`'s only one, and every Figma frame. A fault above the
canvas can therefore only be reported by someone on a wide monitor, and the
first one was: FooterBar's middle band had no `max-width` while the bands either
side of it did. `wide` exists for that class and asks a different question from
`overflow` — **nothing overflowed**, the band was 1872 wide inside a 1920 parent;
it just did not stop where its neighbours did. Widening the overflow sweep would
not have found it, so do not reach for that instead.

A component whose width is the page's by ruling — it fills its container and
ships no cap — says so in its own header with an `@width page` block naming its
root (`select`), and `wide` then asks only that the root stays inside its slot
and nothing inside outgrows the root. Declare it there; do not add an ACCEPTED
entry for it. A declaration that excuses nothing is stale and fails the run.

**CI does have a browser** — this file said otherwise until 2026-08-12 and it was
never true. `ubuntu-latest` ships Google Chrome, and every browser harness
launches `channel: 'chrome'`, which is that install. The browser harnesses run
there now, in the `render` job (`wide` joined on 2026-12-12, by its second
real fault), because that job already pays for `npm ci` and the playground build
the sweeps read. **Before offering a commit, run what that job runs — and read the
steps off the workflow, not off this sentence**: it named two harnesses while the
job ran more, and `layout` was the one walked past on 2026-11-11. `state-diff`
does not run there, and the reason is not the browser: it compares against a git ref.

`audit` gates two things nothing else can see — every `<img>` by its **painted
pixels**, and every text run against WCAG AA as **composited and, over an image,
as actually painted**. It runs at 1440, which is the width its KNOWN exemptions
were measured at; text reflows over different parts of the footer artwork at
other widths, so a ruling sampled there is only a ruling there.

**`state-diff` is not gated and should not be.** It asserts "this tree renders
identically to a git ref", and on a direct-to-main repo that is either vacuous
(`--ref main` on a push to main compares HEAD with itself) or red for good
reasons (`--ref HEAD~1` flags every intended visual change). Changing how things
look is the work here; "nothing changed" is a thing to review, not to enforce.
Its **self-test** is gated, because a comparer that has stopped comparing
reports `0 differences`, which reads exactly like good news.

Do not assume a harness behaves on the runner the way it does here. Switching
`overflow` on found a bug macOS could not express: its arming check asked
`document.fonts.check('700 16px Montserrat')`, which a local Montserrat install
answers yes to on this machine no matter what the page does. Ten of nineteen
components turned out to be measured in Times, ~21% narrower than Montserrat, in
the direction that hides overflow. **A foreign machine is an instrument too, and
it can see what yours is built not to.**

**Every sweep above reads a demo AT REST.** A menu at rest is a bar, so a panel
that only exists once something is clicked is measured by none of them, and the
docs demos that are drawn open are pinned at 1440, where everything fits.
`npm run open-panels` clicks the burger and opens every TopNav panel from a
320 phone to the canvas, and checks the bar itself at rest. It renders the region as a page of its own,
not through `?frame=`: frame mode cuts the body to the region's height, which
for a nav is the 40px bar, so a panel hanging below it can never be wrong there.
A new disclosure that opens a panel belongs in that harness, not in a promise to
look at it. It renders TopNav inside `SiteHeader`, as a page does, so it also asks
the scrim the open panel brings: there while open and only then, at TopNav's foot,
`--transparent-black-30`, no pointer, above the product bar and under the panel.

Reach for `overflow` before believing a layout is fine at a width you have not
looked at. The bug it exists for is invisible to every other gate: a breakpoint
set below the width its content actually needs, where flex squashes children
past their own text rather than overflowing, and an `overflow: hidden` ancestor
cuts the rest with no scrollbar and a clean `document.scrollWidth`.

Each has a `--self-test` that must pass before its output is worth anything.

**A harness must not touch the network.** Every one of them lays out real text,
so every one needs the real font — a box measured in a fallback face is a box
measured wrong — and they used to fetch it from fonts.googleapis.com while they
ran. On the day `overflow` became a gate that CDN failed four times in
one morning, on a different page each time, and every failure was a red build
that said nothing about the code. The fonts are vendored now and served by each
harness's own server; `installOfflineGuard` aborts anything addressed elsewhere
and fails the run, so the property is checked rather than believed.

**That server is `scripts/lib/serve.mjs`, and only that one.** There were eight
hand-written copies until 2026-10-14, and they had drifted — different MIME
tables, two that did not confine a path to their root. A new harness or a
one-off probe imports `serveStatic`; it does not copy a `createServer` from a
neighbour. Fixtures are served exactly as given, because one of them must
render WITHOUT the font for a refusal case to be reachable.

**The one exception, and it is the CDN you would actually reach for.** This file
used to end that paragraph with "if you add a CDN link to a docs page, these will
tell you", which is true of every host but Google Fonts — `useLocalFonts` rewrites
a `fonts.googleapis.com` link to the vendored copy before the guard ever sees it.
Measured 2026-08-13: a second Google Fonts `<link>` added to a page leaves
`npm run preview` at exit 0 and says nothing, while `use.typekit.net` fails it
naming the host. So a new webfont from anywhere else is caught; another Google
family is not.

The docs pages still link Google Fonts as SHIPPED, deliberately — see the header
of `scripts/lib/local-fonts.mjs`. What a reader downloads is a product decision;
the vendoring is a testing one, and the bytes are identical either way.

## Edit the source, not the output

| Generated | Rebuild with | Authored source |
|---|---|---|
| `tailwind/theme.css`, `docs/tokens.css` | `npm run build:theme` | `tailwind/tokens.css` ← `tokens/tokens.w3c.json` |
| `docs/utilities.css` | `npm run build:utilities` | the classes components actually use |
| `docs/components.css` | `npm run build:components-css` | every component's `<style>` block |
| `<!-- demo:* -->` regions | `npm run build:demos` | `playground/src/pages/demos/*.astro` |
| `<!-- demo-css -->` blocks | `npm run build:demos` | the `/* demo-css */` `<style is:global>` in that demo page |
| `<!-- code:astro -->` samples | `npm run build:code` | the ```astro block in `astro-components/README.md` |
| `<!-- props:* -->` tables | `npm run build:props` | each component's `interface Props` (Notes = first sentence of its `/** */`) |
| every docs table's `class` (`data-ds-table`) | `npm run build:tables` | `astro-components/table.ts` — the Table component's own strings |
| `<!-- seo:* -->` blocks | `npm run build:seo` | the page's own `<h1>` and lead |
| the props manifest | `npm run build:manifest` | each component's `Props` interface |
| `vendor/fonts/` | `npm run vendor:fonts` | Google Fonts, fetched once (third-party, OFL) |

**A frame, a stage or a card around a demo is styled in the DEMO PAGE, never in
the docs page's own `<style>`.** Every sweep measures the playground render, so a
rule that exists only in the docs page styles something no sweep sees: on
2026-12-12, 94 such rules on 20 pages, and 32 regions whose docs container
carried an inline `max-width` the playground did not — a field a reader sees at
420 was measured at 2560. The rule goes in the demo page's `/* demo-css */`
block, and the `[data-demo]` wrapper carries the same `class` and `style` as the
docs element around the sentinels. `npm run demo-styles` checks both, in CI.

A token starts in `tokens/tokens.w3c.json`, is written by hand into
`tailwind/tokens.css`, and reaches everything else through `build:theme`.
Adding it to the JSON alone is a **warning**, not an error — the build stays
green with the token half-added.

**A token change makes `docs/utilities.css` stale too, with no new class
anywhere.** The row above reads "the classes components actually use", which is
what decides the *rules* in that file — but Tailwind also inlines every theme
variable those rules reference, so editing a value in `tailwind/tokens.css`
changes the compiled stylesheet even when no markup moved. `build:theme` does not
write it and `check:theme` does not look at it: `check:utilities` is the only gate
that says so, and it says it by recompiling. **Editing a token means running both
rebuilds** — `npm run build:theme && npm run build:utilities`. Skipping the second
committed a red tree to local `main` on 2026-08-18, on a tree whose `check:theme`
was green; it was amended before the push, so nothing red reached `origin` — and
the only reason is that the gate got run again before pushing rather than once at
the start.

## Things that fail silently

- **Never hardcode a colour** in a component — hex, `rgb()`, `hsl()`. Use a
  semantic token, or `color-mix()` over one so it follows into dark mode.
  `check:tokens` enforces this.
- **A product name's coloured half takes its colour from `productAccents`**
  in `astro-components/nav-content.ts` — the PDF in IRONPDF, the WORD in
  IRONWORD. Read it there (or call `productAccent()` with any name the
  product goes by); never default the colour to `--color-primary`. Pink is
  right for two products of ten, so a component that defaults to it looks
  right on the IronPDF demo and wrong everywhere else. ProductFooterMenu
  shipped IRONOCR pink that way, with every gate green, on 2026-12-07.
- **A component's own class must not be a Tailwind utility name.** Name a
  modifier `<block>--<mod>` (`tlink--md`), never a bare word. Every consumer's
  Tailwind scans the component file and emits the utility onto the element;
  this repo's Tailwind emits none for itself, so no docs page can show the
  damage. TextLink's `size-md` squashed every sized link in the consuming room
  while every gate here was green. `check:class-collisions` enforces it.
- **Overriding a `--text-*` size without its `--text-*--line-height` leaves
  Tailwind supplying the other half.** `text-<step>` emits font-size AND
  line-height, and the second reads `var(--text-<step>--line-height)` — from
  Tailwind's theme if not from ours. Nothing here renders the consequence: this
  repo's Tailwind emits no utilities for itself, and every component that uses one
  of these classes writes an explicit `leading-*` beside it, which wins. It
  reaches consumers. `check:type-scale` enforces the pairing, that each pair is a
  rung of `--leading-*` or the single-line `1`, and that a step a role uses agrees
  with that role — deriving both the step set and the role map from `tokens.css`
  rather than restating them.
- **Where the components are is asked once, in `scripts/lib/sources.mjs`.** It
  walks `astro-components/`, returns `internal` as data rather than as a folder
  each script has to remember, and THROWS on an `.astro` outside both declared
  folders — so a new folder cannot be invisible to every gate. The same module
  names the shared `.ts` modules that carry class strings (`SHARED_MODULES`),
  because Tailwind only emits a utility it has seen and a class string in a
  `.ts` file reaches the stylesheet only if a script was told about that file.

  This bullet used to say a shared module "must be named in two scripts" and
  name them. Both halves rotted: the list was written out in THREE scripts and
  regexed out of a fourth, and `internal/` was walked by four scripts and
  skipped by the rest — which is how `check:parity` stopped asking about
  FlyoutMenu the day it moved there, while its docs page went on serving a copy
  of the CSS from before the move. **A count of scripts is a fact nothing
  checks.** Import the list; do not restate it.
- **A bare tag selector in a docs page styles the components on it.** `docs.css`
  learned this once — a bare `footer { padding }` padded every component footer
  below 640 — and the per-page copies of that rule outlived the fix. On
  `07-components.html` the page's own `footer { padding: 48px 40px }` was adding
  **97px** to `FooterBar`, which renders a `<footer>`: measured `.fb` at 322px
  where the component is 225. `docs.css` already owns `footer.docfoot`; use it.
  `build-component-css.mjs` refuses to write a bare-tag selector for the same
  reason, so the trap cannot come back from the component side.
- **Renaming a CSS class means finding everything that wears it**, including
  hand-written cells in `docs/`. Twice in one day a rule was renamed and a user
  left behind — a native radio appeared where a styled one had been, and a
  tooltip silently lost 150px of width. The gates saw neither; a full-page box
  comparison against `HEAD` found both.
- **Tailwind only scans `.astro` and the listed `.ts`.** A class string anywhere
  else is never compiled.
- **A `*/` in a CSS comment's prose ends the comment.** Write `<hue>/300`, never
  `*/300`. The rest of the comment is parsed as CSS and the browser recovers
  silently: between rules it drops the NEXT RULE, inside a block the NEXT
  DECLARATION. Notice's `info` intent lost its fill and accent in both themes that
  way, with every gate green, until someone read the source.
  `check:css-comments` enforces it.
- **An icon `<svg>` clips to its viewBox, and Font Awesome 7 draws past it.**
  `awardSimple` runs from y −26 to 542 in a 0–512 box, so License Pricing
  shipped without its ribbon and every gate was green; Figma draws the glyph
  whole. Every `<svg>` whose `viewBox={…}` comes from data carries
  `overflow="visible"` — `check:icon-overflow` enforces it and `--write` adds
  it. Ask "is it cut" by painted pixels, not geometry bounds: two icons have
  geometry past the box and paint nothing there.
- **A diff against `HEAD` cannot see a fault that is already in `HEAD`.**
  `style-diff` answers "did this change", not "is this right" — an end-of-day
  review read "nothing renders differently" over that same broken Notice. When
  reviewing a component, also check each variant against its siblings and its
  declared token; four intents with a fill and one `transparent` is the finding.

## Attack your own instrument first

Before reporting a finding, prove the thing that found it is not the thing that
is broken. Real examples, all of which produced a confident, plausible, wrong
number: an unresolved `var()` reads back as the browser's default rather than as
an error; `:has()` does not re-evaluate when a script assigns `.checked`;
sampling a style mid-transition returns an interpolated value; and a state
harness that reports "0 element states identical" is telling you it compared
nothing at all.

Build the check so it proves it is aimed correctly before it reports — assert
that an injected override actually moves the number you are about to trust.

**A check that cannot fail on the machine that wrote it is not a check.** This
is the one that got past everything else, four times in a day. The overflow
sweep armed itself with `document.fonts.check('700 16px Montserrat')`, which a
local Montserrat install answers yes to whatever the page renders — so the
condition was unfalsifiable here and ten components were being measured in
Times. The module written to fix that shipped with the same flaw: `useLocalFonts`
only replaced an existing font link, so the self-test fixture got no font at all,
and again the local install hid it. When a check concerns a resource this machine
happens to have, **assert on the plumbing as well as the result** — one row that
inspects the transform and can fail anywhere, beside the row that inspects the
render and can only fail where the resource is missing.

**Repeating a measurement is not reproducing it.** Before keying contrast
exemptions to a sampled backdrop pixel, the sweep was run three times and gave
identical pairs. That showed stability on one machine, not reproducibility: the
runner samples the same text at `#250718` where this machine gives `#1E0818`,
because glyph rectangles rasterise differently and a different rectangle takes a
different slice of a gradient. If a value is **sampled** rather than declared,
ask what it is a property of before keying anything to it — and match it with a
tolerance that still has a refusal case, or a tolerance is just a wider hole.

## Git

Both this repo and the skills repo work **direct to `main`**. Commit, push and
similar steps happen **on an explicit request each time** — one step per
request, not chained ahead. Commit messages here carry the reasoning and the
measurements, not just the change.

**This repo pushes to two places.** `duangsamonpd-ball/my-guide-irondesign` is
where the work lives — issues, CI, Pages. `iron-software/irondesign-system` is
a private push-only mirror with Actions off, so the workflows and the deploy run
once. `origin` carries both as push URLs, so one `git push` sends to both, one
after the other. A push that reached only one leaves them apart, so after every
push compare `git ls-remote` on both with `git rev-parse HEAD`. A new tag goes to
the mirror the same way.
