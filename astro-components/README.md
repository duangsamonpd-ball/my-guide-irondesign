# Iron Software Astro Components

Astro wrapper components for the Iron Software Design System.

A component is styled one of two ways, and `npm run check:parity` checks both —
which one applies to a given component is read from the file, never assumed:

- **scoped `<style>`** — that block is the source of truth, and the matching docs
  page under `../docs/component-*.html` must mirror every rule in it inline, so
  the page renders standalone on GitHub Pages.
- **Tailwind utility classes** — nothing to mirror, so the checks change: the docs
  page must link `utilities.css`, every class in its markup must resolve, and no
  rule may be left behind describing markup the component no longer emits.

See [Setup](#setup) for what each kind needs from you.

## Setup

**Requires Astro 7 or newer.** `TopNav` renders `<slot name={it.flyout} />`: the
panel behind a nav item is the consumer's content, so it has to be a slot, and
which slot has to be chosen per item. Only Astro 7's compiler accepts a dynamic
slot name — Astro 3-5 (`@astrojs/compiler` 2.x) and Astro 6 (`@astrojs/compiler`
4.x) both stop the build with `slot[name] must be a static string`, in a file
you do not own. `npm run check:peer-range` compiles every component against the
floor `peerDependencies` advertises, and reads the version out of this sentence
too, so the two cannot drift apart.

These components are token-driven — they don't ship their own colors, sizes,
or radii. Import the design system's token file once, globally, before using
any component (e.g. in your root layout).

### Two kinds of component, and they need different things

The components are being converted from scoped `<style>` blocks to Tailwind
utility classes, at the request of Iron Software's dev team. Both kinds are in
this package right now, and they do not have the same requirements:

| | Styled by | You need |
|---|---|---|
| **Converted** (16 of 30) | Tailwind utility classes | Tailwind, or the pre-compiled stylesheet |
| **Not yet converted** (14 of 30) | their own scoped `<style>` | the tokens, nothing else |

Every converted component's section below carries a **Needs Tailwind** note, and
`npm run check:exports` fails if one is missing or stale — the list above is not
kept by hand.

**If you run Tailwind**, import the theme and point Tailwind at this package's
sources — Tailwind only emits a class it has seen in a file it scanned, and it
does not scan `node_modules` by default:

```css
@import "@iron-software/design-system/theme.css";

@source "../../node_modules/@iron-software/astro-components/components/*.astro";
@source "../../node_modules/@iron-software/astro-components/internal/*.astro";
@source "../../node_modules/@iron-software/astro-components/field.ts";
@source "../../node_modules/@iron-software/astro-components/choice.ts";
@source "../../node_modules/@iron-software/astro-components/table.ts";
```

Those four are not a suggestion: they are the exact source set the design system
compiles its own stylesheet from, and `npm run check:exports` fails if this block
and that set stop matching. `internal/` holds partials a component renders,
`field.ts` and `choice.ts` hold class strings shared between components — miss
either and the classes are in the markup with no rules behind them, which looks
like nothing at all going wrong.

**If you do not run Tailwind**, import the pre-compiled stylesheet instead. It is
generated from the components' own class usage and committed, so it cannot go
stale:

```css
@import "@iron-software/design-system/utilities.css";
```

A converted component copied into a project with neither renders as **unstyled
markup, with no error anywhere** — no build warning, no console message. That is
the whole reason this section exists.

**Resolved by package name** (preferred). Both packages are `private`, so make
them resolvable first — a workspace entry in a monorepo, otherwise `npm link` or
a symlink into `node_modules/@iron-software/`:

```astro
---
// src/layouts/Layout.astro
import '@iron-software/design-system/tokens.css';
---
```

```astro
---
// any page or component
import { Badge, Button, Input } from '@iron-software/astro-components';
---
<Badge intent="success" dot>Active</Badge>
```

Deep imports stay available, and are the better choice when you want one
component and nothing else:

```astro
import Badge from '@iron-software/astro-components/components/Badge.astro';
import { icons } from '@iron-software/astro-components/icons';
```

The `exports` map is **only consulted for name-based resolution**. A relative
directory import (`import { Badge } from '../../astro-components'`) will not find
the barrel — point at the file instead, or resolve by name:

```astro
// relative fallback, no package resolution needed
import '../../astro-components/../tailwind/tokens.css';
import Badge from '../../astro-components/components/Badge.astro';
```

### What each package exposes

| Import | Resolves to |
|---|---|
| `@iron-software/astro-components` | `index.ts` — every component + `icons` |
| `@iron-software/astro-components/components/*.astro` | one component |
| `@iron-software/astro-components/icons` | shared icon path data |
| `@iron-software/design-system/tokens.css` | hand-authored token layer |
| `@iron-software/design-system/theme.css` | generated Tailwind theme |
| `@iron-software/design-system/colors.css` | raw palette |
| `@iron-software/design-system/tokens.json` | W3C DTCG source of truth |

`index.ts` must list every file in `components/`, and `npm run check:exports`
enforces it — along with every barrel target resolving, the exports staying
alphabetical, and every path in either `exports` map existing on disk. Without
that gate a missing export only surfaces as a build-time `[MISSING_EXPORT]`
inside the consuming app, which is a long way from the mistake.

Adjust the relative path to wherever you copy/symlink `tailwind/tokens.css`
into your Astro project.

## Where these sit

**No component here renders a page-level landmark it cannot own.** A component
knows what it is; only the page knows where it is. So `TopNav` and `ProductMenu`
each emit their own `<nav>` with a name, but neither emits `<header>`. Two
headers on one page would be wrong, so the one component that does is
`SiteHeader`, which exists to hold both bars and is the page's header by
definition. `Footer.astro` is a `<section>`, because it is a band that stacks above
`FooterBar`, which *is* the `<footer>`.

```astro
<SiteHeader>                        <!-- already the <header>; do not wrap it -->
  <TopNav items={items} />          <!-- <nav aria-label="Corporate"> -->
  <ProductMenu … />                 <!-- <nav aria-label="Product">   -->
</SiteHeader>

<main>
  <h1>…</h1>                        <!-- one per page, and it is the subject -->
  <FormCard headingLevel={2} … />   <!-- the card is the <form> -->
</main>

<footer>
  <Footer products={products} />    <!-- a <section>, named by `label` -->
  <FooterBar />                     <!-- already a <footer>; do not wrap it -->
</footer>
```

The same rule governs headings: a component that hard-codes its level breaks the
outline wherever it does not happen to sit at that depth, so `Footer`, `FormCard`
and `TrialKeyCard` take a `headingLevel` prop and default to what they rendered
before.

The full reference — element-by-element, with the mistakes this library actually
had — is `docs/09-semantic-html.html`.

## Components

### `Button.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
---
import Button from '.../astro-components/components/Button.astro';
---
<Button variant="primary" size="md">Get started</Button>
<Button variant="outline" size="sm" href="/pricing">Outline link</Button>
<Button variant="ghost" disabled>Disabled</Button>
<Button variant="tertiary" size="lg" href="/suite" arrow>Get the Suite</Button>
```

Props: `variant` (`primary` | `secondary` | `tertiary` | `outline` | `ondark` | `ghost`, default `primary`),
`size` (`lg` | `md` | `sm`, default `md`), `wrap`, `arrow`, `disabled`, `type`, `href` (renders an `<a>` instead of `<button>`), `class`.

`wrap` lets a long label break onto a second line instead of leaving the button.
It is off by default — one line reads better, and most labels are short. Reach
for it where the label is long and the container is narrow: a label that cannot
bend does not shrink, so it overflows, and if any ancestor is `overflow: hidden`
it is cut with no scrollbar to show for it. Turning it on also swaps the fixed
height for the same value as a minimum, so the pill grows rather than clipping
the second line. It has to be this prop and not a `whitespace-normal` you pass
through `class`: both are one class deep, so the winner is decided by their
order in the compiled stylesheet, and `nowrap` is emitted after `normal`.

`arrow` adds a trailing → that moves 0.1875em forward on hover AND on keyboard
focus (3px at `lg`), and jumps instead of gliding under reduced motion. It is a
transform, so the button's width does not change. Use it on a button that takes
the reader somewhere new, and leave it off Submit, Cancel and other actions. A
trailing svg you put in the slot yourself still works, but it will not move.

Any other attribute — `data-*`, `aria-*`, `id`, `target`, `name` — is passed
through to the `<button>` / `<a>`. The ones Button sets itself (`href`, `type`,
`disabled`, `aria-disabled`) stay Button's.

### `NugetButton.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

The NuGet download CTA — a stacked label and install count, the NuGet mark
leading and a caret trailing:

```astro
---
import NugetButton from '.../astro-components/components/NugetButton.astro';
---
<NugetButton subtext="Total download 19,002,577" />
<NugetButton size="md" subtext="Total download 19,002,577" href="/downloads" />
<NugetButton label="Download for .NET" trailingIcon={false} />
<NugetButton size="md" variant="secondary" subtext="Total download 19,002,577" />
```

Props: `variant` (`primary` | `secondary`, default `primary` — Button's fill, hover and focus ring for each), `size` (`lg` | `md`, default `lg`), `label` (default `Free NuGet Download`),
`subtext`, `trailingIcon` (default `true`), `disabled`, `type`, `href` (renders an
`<a>` instead of `<button>`), `class`.

**One published part: `[data-part="label"]`.** Every class in this component is a
Tailwind utility, and utilities are not a contract — they change when the markup
does, which is how four page-side overrides in a consuming app went dead silently
once. So the label carries a stable attribute instead, and a composing layout may
write CSS against it. `ProductMenu` is the first caller: when its bar cannot fit
the brand and the full pill, it takes the label out of flow (a clipped 1px box,
not `display: none`, so the link keeps its accessible name) and the pill goes
186.64px → 88px. **When that happens is measured at runtime, not written as a
width** — see `ProductMenu.astro` below. The rule stays in `ProductMenu` either
way, because it is about that bar — brand + CTA + burger — not about this button.

Reaching for anything else in here is reaching for a utility class, and it will
break. If you need another part named, ask for one.

**Its own component rather than a seventh `Button` variant**, because Figma
models it as a separate frame (`277:372`, `button-Nuget`) beside the button set
(`231:1406`) — and the shape agrees, since a stacked label plus install count,
a brand mark and a caret do not fit an API whose entire content is one slot.
Everything else is Button's: the same `button/primary` fill and hover, the same
magenta focus ring, the same `rounded-full`, the same `--size-btn-*` heights of
56 and 48.

`subtext` has no boolean beside it, where Figma carries `hasDownloadCount`: the
string's presence is the switch, because unlike `TextLink`'s `external` the
layer being toggled has content of its own and there is nothing to draw without
it. `trailingIcon` stays a boolean for the opposite reason — the caret is the
same caret whether or not it is there.

### `NugetDownload.astro`

The NuGet downloads band, from Figma component set `NuGet download` (`1971:4`): `Viewport=Desktop` (1440 x 550), `Tablet` (754 x 550) and `Mobile` (390 x 476), each in `Theme=Dark` and `Theme=Light`. A headline, six customer marks, the running total in a glowing card, and the downloads per year drawn as a curve over a dotted axis. It follows the theme: `Theme=Dark` is Dark Purple (and Midnight in that mode), and `Theme=Light` takes its colours from the Learning file's Graph (`3075:2889`) — a white band, slate marks, and a flat iron-blue/50 card with no glow. With no props it renders the frame:

```astro
<NugetDownload
  title="22M+ NuGet Installs and Only Accelerating"
  figure="22"
  unit="M+"
  year="2026"
  basePath="/assets/ds"
/>
```

Props: `title`, `figure` (painted secondary), `unit` (beside the figure from 1100 up, default `'M+'`), `unitLong` (beside it below 1100, default `'Million'`), `year` (under the total from 1100 up; below it the line reads "NuGet Download in {year}"), `logos` (`{ name, file, w, h }[]`, masks painted iron-violet/400 at 50%; default the frame's six `nuget-*.svg`), `years` (`[year, value][]`, oldest first; default the frame's twelve; a value that is not a number is shown as given at Tablet too), `basePath` (where the `nuget-*.svg` marks are served from), `id` (the prefix for the heading and gradient ids; set it when two bands share a page), `class`.

From 1100 up it is the Desktop frame, every value in full: twelve values up to 82px wide need the plot's full width. From 769 to 1099 it is the Tablet frame: the same layout with each value written short (`23.6K`, `20.9M`, from the full value through `Intl.NumberFormat`), which fits the ~47px between dots at 769; the full value stays in the accessible name. From 768 down it is the Mobile frame: centred, the marks wrap, the card runs the width less 24 a side, and the plot is not drawn, as the frame does not draw it. The axis is the frame's own flex row and the curve is its vector in a box measured off the plot, so the curve follows the dots at every width the plot is drawn. The figure is a fixed 48 at both frames, as Figma's `size/6xl` is; the DS's `--font-size-6xl` is h1-hero's fluid 36 to 48. The six marks' files carry no opacity of their own: four of Figma's exports had `opacity="0.5"` baked in, which a mask multiplied by the 50% again.

### `TextLink.astro`

Two variants for two contexts:

```astro
<!-- plain — general / marketing pages: coloured text, no underline -->
<p>Save 80% on all 10 products with the new <TextLink href="/iron-suite">Iron Suite</TextLink></p>

<!-- underline — long-form content (blog, news): heading text, solid underline that thickens on hover -->
<p>Save 80% on all 10 products with the new <TextLink href="/iron-suite" variant="underline">Iron Suite</TextLink></p>

<TextLink href="/docs" variant="underline" dark>Create Blank PDF</TextLink>
<TextLink href="https://example.com" external>Learn more</TextLink>
```

Props: `href` (required), `variant` (`plain` | `underline`, default `plain`), `dark` (use on dark backgrounds — code blocks, dark sections), `white` (`plain` only: white text for a standalone link on a dark band, where `dark`'s blue would be a second accent — hover and focus as `dark`), `external` (adds `target="_blank" rel="noopener"`, a trailing north-east arrow icon, and a visually-hidden " (opens in a new tab)" for screen readers), `newTabLabel` (replaces that text, e.g. for another language), `arrow` (a trailing → that nudges right on hover and focus, for a standalone link; `external` wins if both are set), `size` (`md` | `sm`, for a standalone link — see below), `class`. Both icons are `plain` only — an `underline` link sits in a sentence, so it draws no icon; `external` there still opens a new tab and still says so to a screen reader. `size` has no default (Figma's `size`: md is 16/28, sm is 14/20) and is for a standalone link, such as `<TextLink href="/trial" size="md" arrow>Start free trial</TextLink>`; leave it off inside a sentence and the link takes the size of the surrounding text. The icons are sized in `em`, so they follow either way. Its leading icon (`icon` + `Icon name`, plain only) is the `icon` **slot** here — `<TextLink href="/docs"><svg slot="icon" viewBox="…"><path d="…" /></svg>Read the docs</TextLink>` — any SVG or icon component, 1em, 0.25em before the text (the arrow's gap); an `<svg>` without `fill` takes the link's colour. The slot is the link text.

- **`plain`** — `--color-text-link` / hover `--color-text-link-hover`, no underline. For general and marketing pages where a whole paragraph of underlines would read as dense.
- **`underline`** — text stays `--color-text-heading` throughout; a solid `--color-border-selected` underline goes from 1px (default) to 2px (hover) and changes nothing else — the tailwindcss.com docs link, by Ball's call 2026-10-13. Implemented with `text-decoration` rather than a separate absolutely-positioned line (which is how the Figma source models it); real `text-decoration` reflows correctly with text wrapping, a manual line does not.

`dark` swaps each variant's light-mode tokens for the matching dark-mode ones — currently identical values, kept separate for when dark mode diverges from light.

The external marker is an **icon, not a `↗` character** — this was the last
component still setting one in type. Montserrat carries `U+2191` and `U+2193`
but not `U+2197`, so the arrow fell through `--font-sans` onto whatever face the
OS picked: at 0.7em of 16px text, `.SF NS` painted 6.63px of ink in an 8.88px
box while `Hiragino Sans` painted 9.90px in 11.20px. Same trap as FormCard,
Select, FileUpload and Tooltip. It is `icons.arrowRight` **rotated -45°**,
because Font Awesome Free Solid has no bare north-east arrow (`arrow-up-right`
is Pro, and `arrow-up-right-from-square` is a different mark) — which is also
why it is the one caller that does not use the module's own `viewBox`: 512×384
of ink turned 45° needs 633 units of box, so the stock 512 would clip the tips.
Sized `0.55em`, since `TextLink` sets no `font-size` without `size` and inherits the run it
sits in; that puts 8.7px of ink against Montserrat 600's measured 8.66px
x-height at 16px, so it reads level with the lowercase at any size.

**Known, and unchanged from the character it replaced:** in a narrow column the
arrow can wrap onto a line of its own — an atomic inline offers a line-break
opportunity at its own boundary, with no whitespace needed, and a `U+2060` word
joiner in that gap does not stop Chrome (measured at 375px, with the joiner
confirmed present in the built markup). The only reliable fix is
`white-space: nowrap` around the last word *and* the icon, which a `<slot>`
cannot reach into.

### `Prose.astro`

A wrapper for long-form content you do not write the markup for — a rendered
Markdown post, CMS HTML, release notes. Markdown writes its own `<a>`, and
`TextLink`'s styles are scoped to the markup it renders, so a bare post gets the
browser's links. Inside `Prose` they get the `TextLink variant="underline"`
values: heading text at 600, a solid 1px underline in `--color-border-selected`,
`21.5%` offset, thickening to 2px on hover, and the same focus ring. Inline
`code` gets the `code-inline` tokens — pink/600 on pink/50, Roboto Mono 16/28,
padding 4, radius 4 — the only component allowed them, since they are for
article prose only; a code block (`<pre><code>`) is left alone.

```astro
---
import { Prose } from '@iron-software/astro-components';
const { Content } = await render(post);
---
<Prose>
  <Content />
</Prose>
```

**Documented on the Text Link page** (`docs/component-textlink.html#prose`,
"Links in Markdown & CMS content") — it is how links look inside content you do
not write, so it sits beside the link it imitates (Ball, 2026-10-01).

**Links and inline code only** (Ball, 2026-10-01; code 2026-11-16). Headings,
lists and code blocks inside the content keep whatever the page gives them; a full article typography ramp waits
for a real article page to measure against. The class is `ds-prose`, not
`prose`, so it cannot collide with `@tailwindcss/typography`. Its rules sit at
one class of specificity (`:where(a)`), so any single class overrides a link and
a real `<TextLink>` inside keeps its own look. If `TextLink`'s underline values
change, change these with them — they are two stylesheets for one look.

Props: `dark` (the dark-surface colours), `class`.

### `Input.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Input label="Email address" name="email" type="email" placeholder="you@example.com" hint="We'll never share your email." />
<Input label="Email address" name="email" error errorMessage="Enter a valid email address." value="not-an-email" />
```

Props: `label`, `id`, `name`, `type` (default `text`), `autocomplete`, `placeholder`, `value`, `hint`,
`error`, `errorMessage`, `disabled`, `required`, `describedby`, `icon` (a name from `icons.ts`, 16px before the text), `clearable` (a ✕ that empties the field, refocuses it and fires `input`), `clearLabel` (default `"Clear"`), `hideLabel` (label for screen readers only — still pass `label`), `class`. A search field is `<Input type="search" label="Search IronPDF" hideLabel icon="magnifyingGlass" clearable />`. The field fills its container and sets no maximum width; set the width you want with `class` or a wrapper (the Figma frame is 340). Pass `autocomplete` on any field
that collects personal data (`email`, `name`, `tel`, `current-password` …) — it is what lets
the browser fill it, and WCAG 1.3.5 asks for it. The field also points `aria-describedby`
at its hint or error and sets `aria-invalid` when `error`. `describedby` adds more ids after
those, which is how a `PasswordChecklist` below the field gets read with it.

### `PasswordChecklist.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Input id="pw" label="Password" type="password" autocomplete="new-password" required describedby="pw-rules" />
<PasswordChecklist for="pw" />
```

Props: `for` (the input's id, required), `id` (default `<for>-rules`), `minLength` (default `15`),
`value`, `touched`, `class`. The password rule under a password Input: at least 15 characters and
no composition rule, as NIST SP 800-63B-4 requires of a password that is the only factor (lower
`minLength` only behind MFA, and only to what the backend enforces). It ticks off while the user types and turns an unmet item red only after the field is
left or the form submitted; `touched` starts it there for a form re-rendered after a failed submit
(pass `error` to the Input too when the value fails, so the danger border is in the first HTML instead of fading in
when the script runs).
It also sets the input's `setCustomValidity` and `aria-invalid`, so native validation and the field's
danger border follow it. The rule is `checkPassword()` in `password.ts`, exported from the package
(`@iron-software/astro-components/password`), so a submit handler or server code can use the same
function: length counts characters (code points), so a space, a Thai letter or an emoji is one each.
The backend must enforce the same minimum, and 800-63B-4 also requires it to refuse breached and
common passwords — a list this component cannot hold. Documented
on the Input page, section *Password checklist*.

### `Textarea.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Textarea label="Message" name="message" placeholder="Type your message here…" hint="Tell us a bit about what you need." />
<Textarea label="Message" name="message" error errorMessage="Message must be at least 20 characters." value="too short" />
```

Props: `label`, `id`, `name`, `placeholder`, `value`, `rows` (default `3`), `hint`,
`error`, `errorMessage`, `disabled`, `required`, `class`. Like Input, it fills its container and the width is the caller's. Shares Input's field/label/hint/error tokens — the two always feel like one family.

### `FileUpload.astro`

```astro
<FileUpload name="doc" />
<FileUpload name="doc" error errorMessage="File too large" />
<FileUpload name="doc" fileName="quote-request.pdf" fileSize="2.4 MB" />
```

Props: `label` (default `Drag & drop your file`), `linkText`, `sizeLimitText`, `name`, `accept`,
`error`, `errorMessage`, `disabled`, `fileName` + `fileSize` (renders the has-file state), `class`.

The whole dropzone is a `<label>` wrapping a visually-hidden native `<input type="file">`, so click-to-browse works with zero JS. A scoped `<script>` adds drag-over styling and wires a `Remove` button that dispatches a `file-remove` custom event (bubbles) — the consuming app decides what removal actually does, this component only handles the visual state.

The dropzone icon (upload / has-file / error) is an inline **Font Awesome Free Solid** SVG — `cloud-arrow-up`, `circle-check`, `triangle-exclamation` — path data hard-coded directly in the component, `fill="currentColor"` so it inherits the icon-box's tint color per state. No icon font or CDN dependency.

### `Select.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Select
  label="Country"
  name="country"
  placeholder="Select a country"
  options={[
    { value: 'us', label: 'United States' },
    { value: 'th', label: 'Thailand' },
    { value: 'jp', label: 'Japan' },
  ]}
  value="us"
/>
```

Props: `label`, `options` (`{ value, label }[]`, required), `value`, `placeholder`,
`name`, `error`, `errorMessage`, `hint`, `disabled`, `required` (blocks form
submit when empty; also sets `aria-required` on the listbox and draws the `*`),
`labelSize` (`md` | `sm`, default `md`), `class`.

A hidden native `<select>` mirrors the chosen value so the component still
works inside a plain HTML `<form>` submit without JS — `tabindex="-1"` +
`aria-hidden="true"` keep it out of the tab order and the accessibility tree
once the enhanced UI takes over, so keyboard/AT users don't hit two controls
for one field. The visible dropdown is progressively enhanced via the
component's own `<script>` (safe with multiple `<Select>` instances on one
page, and re-initializes on Astro View Transitions).

The selected-option checkmark is an inline **Font Awesome Free Solid** `check` SVG (`fill="currentColor"`), shown via `opacity` toggle — no icon font or CDN dependency.

**Accessibility (WAI-ARIA "select only" listbox pattern):** the trigger carries `aria-haspopup="listbox"` + `aria-expanded` + `aria-controls`, and is named via `aria-labelledby` (label + trigger, so the accessible name includes the current value). The menu is `role="listbox"` with `aria-activedescendant` tracking the highlighted option as DOM focus stays on the listbox — options are `role="option"` + `aria-selected`. Full keyboard support: `↑`/`↓` moves the highlight, `Home`/`End` jump to the ends, `Enter`/`Space` commits and closes, `Esc` closes without changing the value, and both close paths return focus to the trigger. `error`/`hint` wire up `aria-invalid` + `aria-describedby`. Fixed 2026-07-20 — previously the custom dropdown had zero ARIA and the hidden native `<select>` was still keyboard-focusable, creating an invisible duplicate tab stop.

### `Checkbox.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Checkbox label="Accept terms" description="By clicking, you agree." checked />
<Checkbox label="Required" invalid />
<Checkbox label="Accept terms" description="Whole card is the target." card />
<Checkbox name="consent">I agree to the <TextLink href="/terms" variant="underline">terms</TextLink>.</Checkbox>
```

Props: `label` (or the default **slot**, for a label that needs markup such as a link; the slot wins, and clicking the link follows it rather than ticking the box), `description`, `id`, `name`, `value` (what a ticked box submits; default `on`), `required` (native validation, no `*`), `size` (`sm` | `md` | `lg`, default `md`), `checked`, `invalid` (danger edge + `aria-invalid`; a script can set the attribute instead), `errorMessage` (icon + message under the label while `invalid`, so the error is not colour alone), `ariaLabel` (names it when there is no visible `label`), `disabled`, `card` (renders the whole-card selectable layout), `class`. Any other attribute (`data-*`, `aria-*`, `form`) goes onto the `<input>`.

### `Radio.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Radio name="bill" value="monthly" label="Monthly" description="$29/month" checked />
<Radio name="bill" value="yearly" label="Yearly" />
<Radio name="bill" value="monthly" label="Monthly" card checked />
```

Props: `name` (required — groups radios), `value` (required), `label`, `description`, `id`, `required` (one radio makes the group required), `size` (`sm` | `md` | `lg`, default `md`), `checked`, `invalid` (danger ring + `aria-invalid`, which a script can set instead; put the message on the group's `<fieldset>`), `ariaLabel` (names it when there is no visible `label`), `ariaDescribedby` (id of the group's error message), `disabled`, `card`, `class`. Any other attribute (`data-*`, `aria-*`, `form`) goes onto the `<input>`.

### `Badge.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Badge intent="success" dot>Active</Badge>
<Badge intent="warning">Pending</Badge>
<Badge intent="info" variant="solid">Beta</Badge>
<Badge intent="important">Important</Badge>
<Badge intent="neutral" pill>Draft</Badge>
<Badge intent="info" size="sm">Small</Badge>

<!-- dark mode: no prop — a .dark ancestor re-themes every badge -->
<div class="dark"><Badge intent="success">Active</Badge></div>
```

Props: `intent` (`success` | `warning` | `danger` | `info` | `important` | `neutral`, default `neutral`), `variant` (`subtle` | `solid`, default `subtle`), `size` (`sm` | `md`, default `md`), `pill`, `dot`, `class`.


Subtle fill/text use the semantic `--color-{intent}-subtle` / `--color-{intent}-strong` pair; solid uses the base `--color-{intent}` (verified against Figma node `776-899`). Every value is a semantic token, so dark mode needs no per-badge rule — inside a `.dark` ancestor those tokens swap to their Dark Purple counterparts (see the `.dark` block in `tokens.css`) and the badge re-themes automatically. `important` and `neutral` are full semantic intents with their own subtle/strong/base tokens (from the Figma color_ui export), the same as the original four.

Default shape is `--rounded-sm` — Figma's Badge frame (node `776-899`) uses this on every badge, not a pill. `pill` opts into the fully-rounded `--rounded-full` shape instead (this used to be the component's default, with a `square` prop for the opposite; the default and prop were swapped 2026-07-17 to match Figma).

### `Notice.astro`

Non-interactive informational block — disclaimers, notes, tips, callouts. Two shells for two contexts, five intents shared by both:

```astro
<!-- filled — tinted rounded card, icon + title on their own line -->
<Notice variant="filled" intent="info" title="Please note" text="Aspose, SyncFusion, and iText are registered trademarks of their respective owner." />

<!-- bordered — coloured left bar, icon + bold label lead straight into the paragraph -->
<Notice variant="bordered" intent="info" title="Please note" text="Aspose, SyncFusion, and iText are registered trademarks of their respective owner." />

<Notice variant="filled" intent="important" title="Important" text="Requires design sign-off before shipping." />
```

Props: `variant` (`filled` | `bordered`, default `filled`), `intent` (`info` | `success` | `important` | `warning` | `danger`, default `info`), `title` (required), `text` (required), `live` (default `true`), `class`.

By default the root is a `<div>` with a live-region role derived from the intent: `alert` for `warning` and `danger`, `status` for the rest. It adds no landmark. Pass `live={false}` for a notice that is standing page furniture rather than a response to something the user did — a live region already on screen at load can be announced out of nowhere. That variant is an `<aside>`, a complementary landmark, which is what a standing call-out is.

Only the icon (and, on `bordered`, the left bar) carries the intent colour — the title and paragraph always stay neutral (`--color-text-heading` on `filled`, `--color-text-body` on `bordered`). `important` is a genuinely new intent (not one of the system's original 4 semantic colours) — it uses the `iron-purple-50`/`iron-purple-500` primitives directly since there's no `status/important` semantic token yet.

Each intent's icon is the one Figma draws — Font Awesome 7 Pro **Regular** `circle-info`, `lightbulb`, `message-exclamation`, `triangle-exclamation`, `octagon-exclamation` — **exported from Figma** as path data (`icons.ts`, `notice*`), `fill="currentColor"` so it inherits the intent color. No icon font or CDN dependency; see "Icon strategy" below. Since 2026-11-18 every value follows Figma's spec frame `852:1267`: 645 wide, body 16/28, a 20px icon box on filled and 20px of inline ink on bordered, bordered padded 8 down and 24 across.

### `Table.astro`

A styled box for an ordinary HTML table. You write `<thead>`, `<tbody>`, `<tr>`, `<th>` and `<td>`; the component styles them, and a cell can hold any other component:

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Table label="Products">
  <thead>
    <tr><th scope="col">Product name</th><th scope="col">Category</th><th scope="col">Price</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">IronPDF</th><td>PDF</td><td><Badge intent="success">$749</Badge></td></tr>
    <tr><th scope="row">IronOCR</th><td>OCR</td><td>$749</td></tr>
  </tbody>
  <tfoot>
    <tr><th scope="row">Total</th><td></td><td>$1,498</td></tr>
  </tfoot>
</Table>

<!-- dense reference tables -->
<Table size="sm">…</Table>
```

Props: `size` (`md` | `sm`, default `md`), `label` (an `aria-label` for the table when no visible heading names it), `class` (on the scroll box).

Cells are left-aligned. To align a column, put `text-right` or `text-center` on its `<th>` and every `<td>` — the table sets `text-left` only on `<table>`, so a class on the cell wins. Right-align number columns, header included, so the digits line up. In Figma this is `align` on `Table cell`.

Put a summary row — a total, a sum — in `<tfoot>`: it is set semibold in `--color-text-heading` with the body rows' divider above it, and its first cell is a `<th scope="row">` like any other row. In Figma it is `type=summary` on `Table row` and `Table cell`.

Use `<th scope="row">` for the cell that names its row — it takes `--color-text-heading` at medium weight, and a screen reader reads it out with every cell in that row. A table wider than its container scrolls sideways inside the rounded box instead of widening the page; the box is `[data-part="scroller"]`.

It is modelled on Flowbite's default table (Ball's reference, 2026-09-18), in system tokens: box `--rounded-xl` with a `--color-border` edge on `--color-bg-card`; header row `--color-bg-section`, medium weight, sentence case; body text `text-caption` (14/20) — header cells in `--color-text-support`, body cells in `--color-text-body`, summary row semibold in `--color-text-heading`; row dividers `--color-border`; padding `md` 24 across / 16 down (header 12), `sm` 16 / 12 (header 8). Figma's `Table` set is drawn from these values and bound to the same variables.

The class strings live in `table.ts`, not in the component, because **every table in `docs/` wears the same ones** — `build-docs-tables.mjs` stamps them onto the docs markup and `check:tables` fails if one differs. The styling is Tailwind descendant variants (`[&_th]:…`) rather than a `<style>` block, because the cells are the caller's markup: Astro's scoping never reaches slotted elements, and `:global()` is dropped by the browser on a docs page that carries the rule verbatim.

### `Tooltip.astro`

```astro
<Tooltip title="Title" body="Supplementary detail here." linkHref="/docs" linkText="Learn more">
  <button class="tt-trigger">Hover me</button>
</Tooltip>
<Tooltip body="Compact, title-less tooltip." placement="below">
  <button class="tt-trigger">No title</button>
</Tooltip>
```

Props: `variant` (`default` | `action`, default `default`), `title` (omit for the compact, title-less variant), `icon` (a name from `../icons`), `body` (required), `linkHref`, `linkText`, `placement` (`above` | `below` | `left` | `right`, default `above`), `wide` (widens the bubble for longer copy), `fit` (the bubble takes the width of its one line, for a short label), `focusable` (default `true`; pass `false` when the trigger is already a button or link, so the control keeps one tab stop), `class`. The trigger is whatever you put in the default slot. The body publishes `data-part="body"`, so a composer can change its words without reaching for Tooltip's classes; CodeExample does that for "Copied!".

`variant` is Figma's own axis. `action` left-aligns the bubble and opens the
title's icon slot; `default` centres everything and draws no icon. **A tooltip
with a link is `action` whether or not you pass the prop** — Figma draws no
centred tooltip carrying a link, and that inference is what the component did
before the prop existed, so nothing written earlier changes behaviour. `icon`
needs a `title` to sit in and is ignored on `default`, which is the one
combination the canvas does not draw.

The link's trailing arrow is an **icon, not a `→` character**. Montserrat has no
arrow glyph, so a bare one falls out of the font stack onto the system face and
changes width — the trap FormCard and Select both hit. The arrow beside the
bubble is a rotated, corner-rounded square rather than the usual CSS border
triangle: Figma's 5.17157px depth is a 90° tip with a 2px radius
(`6 − 2(√2−1)`), and a border triangle can neither round its tip nor stop at
anything but the full 6px.

Ships its own `<script>` for the hover-with-a-gap interaction (JS open/close with a 200ms close-delay, since pure CSS `:hover` breaks once there's a gap between trigger and bubble and the mouse can't reach a link inside) — scoped per-instance, safe with multiple `<Tooltip>`s per page, re-initializes on Astro View Transitions.

### `FlyoutMenu.astro` — moved

**Not a public component as of 2026-08-19.** It is the disclosure behind
TopNav's flyouts and nothing else, so it lives in `astro-components/internal/`.

Reach for it through `TopNav` instead: give a nav item a `flyout`. TopNav
renders its own DS panel for the six names it knows (`products`, `enterprise`,
`licensing`, `about`, `contact`, `language`); for any other name, or to replace
one, put the panel in the slot it names.

```astro
<TopNav items={[{ label: 'Products', flyout: 'products' }, { label: 'Careers', flyout: 'careers' }]}>
  <MyCareersPanel slot="careers" />
</TopNav>
```

The old PRODUCTS mega-menu, `ProductFlyout`, was deleted on 2026-12-07 with its
Figma node; `NavProductsPanel` replaced it.

**Since 2026-12-04 `ProductMenu` uses it too**, the same way: an item's `flyout`
or the `ctaFlyout` prop names a slot, filled with `internal/MenuPanel` (see
ProductMenu's Dropdowns). That added two things to FlyoutMenu, both internal:
`caret` (`triangle`, the default, or `chevron`, the product bar's), and a `trigger`
slot that replaces the built-in button. The slotted element must carry the
`fm-trigger` class, which is the script's hook; FlyoutMenu sets its `aria-controls`
and `aria-expanded`. The built-in button's look sits on a separate class,
`fm-btn`, so a slotted trigger keeps its own: the CTA stays a pink NugetButton.

### `Footer.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

```astro
<Footer
  variant="default"
  productName="IronPDF"
  products={[
    { prefix: 'IRON', suffix: 'PDF', desc: 'Create, read, and edit PDFs.', accent: 'var(--iron-blue-500)' },
    { prefix: 'IRON', suffix: 'WORD', desc: 'Edit DOCX Word files.' },
  ]}
/>
```

Props: `variant` (`suite` shows the full-brand logo headline; `default` names the current product for cross-sell, default `default`), `productName` (required when `variant="default"`), `products` (`{ prefix, suffix, desc, accent?, href? }[]`, required), `suiteHref` / `trialHref` (where the two buttons go, each default `#`), `headingLevel` (`2` | `3` | `4`, default `2`), `label` (landmark name, default `Iron Suite`), `donateImgSrc`, `suiteLogoImgSrc`, `productLogoSrc`, `rainbowSrc` (asset paths, defaulting to site-root `/assets/…` — pass your own if they live elsewhere), `class`.

**The four asset paths default to the site root, and the rainbow is a prop for a reason.** A component cannot know where your images are, so it guesses `/assets/…` — right for an app served from its own origin, and overridable everywhere else. The previous defaults were *page-relative* (`assets/logo.svg`), which resolves against the current URL: correct on `/`, a silent 404 on `/pricing`. The backdrop was worse than a bad default — it was a bracketed `bg-` arbitrary value holding the url, so the path was compiled into the stylesheet where a consumer's bundler rewrote it to `/_astro/assets/Rainbow.svg`, it 404'd, the band rendered flat, and no prop existed to correct it (the ROI calculator carried an `!important` global override instead). The class is not spelled out here on purpose: Tailwind extracts candidates from prose too, and `npm run check:prose-classes` fails if it reappears anywhere this package ships. It is painted inline from `rainbowSrc` now. The docs are the one caller that overrides all four, because they publish under a repository subpath where a root path leaves the site.

**The rainbow is stretched to the band, never cropped.** The whole picture shows at every width, so an SVG you pass as `rainbowSrc` needs `preserveAspectRatio="none"` on its root — without it the browser letterboxes the art inside the band. If you keep your own copy of `Rainbow.svg`, take the current one.

**`product.href` is rendered.** Each row is an `<a>`. It had been in the interface since this component shipped and was never used — the rows were `<span>`s with `cursor: pointer`, so ten internal links were invisible to a crawler and unreachable by keyboard. Rows with no `href` fall back to `#`, matching every other component here. The band's root is a `<section>` named by `label`, and the headline is a real heading whose level you set with `headingLevel` — the band cannot know how deep it sits in your page.

**The two CTAs are real `Button` instances** — `variant="tertiary"` and `variant="ghost"`, both `size="lg"` — because that is what Figma composes here (nodes `507:4078` / `507:4079`). They were hand-rolled `.btn-dark` / `.btn-text-light` rules until 2026-08-03 and had drifted: gap 8 against the DS's 12, and the ghost one was not a button at all, rendering as a 19px text link with no padding, no pill, and a white label where Figma paints `on-action-tertiary` blue. If you restyle these, restyle `Button.astro`.

Their icons are inline **Font Awesome Free Solid** `key` and `arrow-right` SVGs. Figma sets both in FA 7 Pro *Regular*, which is not reachable — free-regular ships 273 icons and neither is among them — so Solid is the closest weight and the buttons come out 3–4px wider than the design file's. That is why the CTA row is `justify-content: space-between` with no column gap: Figma's own 18px spacing is what space-between produced at its narrower widths, and any fixed gap pushes the pair past the 567 column.

### `FooterBar.astro`

**Not the same component as `Footer.astro`, despite the name.** `Footer` is the violet IRONSUITE cross-sell band; `FooterBar` is the black bar that sits *underneath* it — menu, review badges, brand, socials, partner logos, legal line. They stack; neither replaces the other. From Figma's "Footer 2026" section (node `263:1386`, set `footer-lg` `877:2953`).

```astro
<!-- every band, all defaults -->
<FooterBar basePath="/assets" />

<!-- Figma's "Free tools version" — reveals the Free Tools menu item -->
<FooterBar freeTools basePath="/assets" />

<!-- Figma's "Free tool open" — the item becomes a disclosure for the tools panel -->
<FooterBar freeTools toolsOpen basePath="/assets" />
```

**No `variant` prop**, unlike the other seven components that have one. Figma's `Property 1` axis (`Default` / `Free tools version` / `Free tool open`) is two booleans here, because the three values are not mutually exclusive looks — they are cumulative states, and `toolsOpen` is a starting position the component's own trigger takes over from the moment anyone clicks. A `variant` union would have made "open" a thing the caller sets and the component then contradicts.

Props, all optional — every one has a real default, so `<FooterBar />` renders the whole Iron Software footer as drawn:

| | |
|---|---|
| `menu` | `{ label, href?, caret? }[]` — the top row |
| `freeTools` | reveals the Free Tools item (hidden in Figma's Default variant, not absent) |
| `freeToolsLabel`, `freeToolsHref` | its label and target |
| `toolGroups` | `{ title, icon?, columns }[]` — the panel. `columns` is `Link[][]`: a list *of columns*, each a list of links, because Figma's column breaks are editorial, not something a layout algorithm should guess at. `icon` is a named glyph (`arrowsRotate` \| `penToSquare` \| `wrench`) |
| `toolsOpen` | render the panel already open; the trigger owns it after that |
| `closeToolsLabel` | `aria-label` for the close button |
| `reviews` | `{ name, logo, stars, starsHover, score, outOf? }[]` — two artwork files per row, not one plus a CSS filter (see below) |
| `address`, `copyright` | single strings |
| `socials` | `{ name, icon, href? }[]` |
| `messageLabel`, `messengers` | the "Message us on:" row — plain label, then `{ name, icon, href? }[]`, each icon its own link (Slack and WhatsApp by default) |
| `partners` | `{ name, logo, width }[]` — `width` in px, height is fixed at 28 |
| `legal` | `{ label, href? }[]` — the Terms / Privacy / Cookie / llms.txt line |
| `donateLabel`, `donateImg` | the 1% for the Planet block |
| `basePath` | where `docs/assets/` was copied to, default `assets` |
| `class` | |

Assets are real files here, like `Logo.astro` — a partner logo is artwork and no token can stand in for it. `basePath` is the escape hatch; filenames are URL-encoded rather than interpolated raw, because `1% logo - Horizontal.png` contains a percent sign and `% l` is an invalid escape sequence.

Three things that look like bugs and are not:

- **The band fills are the opposite way round to the token names.** The menu row and brand row are both `--color-bg-footer-alt`; only the bottom legal row is `--color-bg-footer`. This component is the first consumer either token has ever had.
- **Both star rows are white at 30%** — that is the *empty* state, which is why they read as grey. The filled row is a second artwork file, not a CSS filter: the 30% is baked into the resting SVG as `opacity="0.3"` on white paths, and nothing CSS can do to an `<img>` reaches inside to raise the alpha, let alone recolour it.
- **The Free tools panel opens with `grid-template-rows: 0fr → 1fr`**, not an animated `max-height` — no number to guess, no number to go stale when someone adds a link. It keeps `inert` while collapsed (it has to stay in the DOM to animate, and without `inert` a closed panel silently holds nine links in the tab order), and collapses to a cut under `prefers-reduced-motion`.

Ships its own `<script>` for the disclosure — scoped per-instance, safe with multiple `<FooterBar>`s per page, re-initializes on Astro View Transitions, same pattern as `Tooltip`.

**All three of Figma's frames are built** — `footer-lg` (877:2953), `footer-md` (879:649) and `footer-sm` (879:650) — mapped onto the project's own breakpoints: lg holds down to 1024, md covers 768–1023, sm everything below. The two smaller frames are two bands where lg is three, but the top two lg bands already share a fill, so only padding and gaps change; the menu drops its 16px per-item padding for a flat 12px gap and wraps, and the middle and legal bands become grids so the brand lockup and the socials can stay on one row at md while everything centres and stacks at sm. The breakpoints are literal numbers, not `var(--breakpoint-lg)` — a custom property in a media query condition never matches.

**The Free tools panel has no md or sm frame** — all three of its variants live on `footer-lg` — so instead of inventing two fixed layouts it fits itself to any width, with no breakpoint-specific number in it. The groups stack, and inside each one Figma's editorial column breaks stay intact as grid items while `auto-fill` decides how many sit per row: 4 at 768, 2 at 375, 1 at 320. Note that the `auto-fill` floor and the column gap spend the same pixels (`n × floor + (n−1) × gap ≤ width`), so raising one costs the other a column.

The docs page previews all of this in a **resizable frame** — drag the handle or use the 390/768/1024 presets, and the readout names which of the three layouts you are looking at. It has to be an `<iframe>`: these layouts key off the viewport, and `.frame-scroll` pins every ordinary demo on the page to 1440. The frame loads the same page again at `?frame=<region>`, so nothing is duplicated to make it work. Deviations from the design file — including two the design side agreed to fix — are listed on that page too.

### `FormCard.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

Generic wrapper for form cards (the "Request a Quote" / "Activate your upgrade" pattern) — compose it with `Input` / `Select` / `Textarea` / `FileUpload` / `Checkbox` as children; the card draws its own submit, the DS `Button` (primary, md):

```astro
<FormCard
  icon="quote"
  title="Request Your Discounted Quote"
  submitLabel="Get Your Migration Quote"
  action="/api/quote"
  method="post"
  noteLeft="No obligation to proceed"
  noteRight="Response within 1 business day"
>
  <Input label="First name *" name="firstName" />
  <Input label="Last name *" name="lastName" />
  <Input label="Email address *" name="email" type="email" placeholder="you@example.com" />
  <Select label="Document library I am replacing" name="library" placeholder="Choose option" options={[...]} />
  <FileUpload name="quoteFile" />
</FormCard>
```

Props: `icon` (`'quote' | 'key' | 'check'`, optional — leave it off for a title on its own), `variant` (`bordered` | `elevated`, default `bordered`: `elevated` drops the border for `--shadow-modal`, for a card over a hero), `title`, `subtitle`, `submitLabel`, `noteLeft`, `noteRight`, `headingLevel` (`2`–`5`, default `3`), `action`, `method` (`get` | `post`), `id`, `class`. Fields go in the default slot.

**Its design is Figma 2787:10701** (suite-upgrade's card, Ball 2026-11-02) — the only form card drawn: 440 wide, 32 padding, 24 between title block, fields and submit, 16 between fields, a 14/21 medium subtitle 8 under the title, and the md `Button` as the submit.

**The card's root is the `<form>` — do not wrap it in one.** It used to be a `<div>` holding a `type="submit"` button with no form anywhere, so the submit did nothing on its own and this README told you to add the `<form>` yourself; nesting one now would be invalid HTML. Omit `action` to post to the current URL. The form is named by its own title via `aria-labelledby`, and the title's level is a prop — it was a hard-coded `<h3>`, which broke the page outline anywhere the card did not happen to sit under an `<h2>`.

`icon` is a named icon, not a free-form string — it resolves to an inline **Font Awesome Free Solid** SVG (`file-invoice` / `key` / `check`) inside the component, same approach as `Notice.astro`/`FileUpload.astro`. Previously this took an emoji string directly; changed 2026-07-17 for consistency with the rest of the icon system. Ask before adding a 4th icon name — extract the path data with the method in "Icon strategy" below.

### `TrialKeyCard.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

The centered, single-field "instant capture" card pattern (different enough from `FormCard` — centered icon halo, one input, no label row — that it's its own component rather than a `FormCard` variant):

```astro
<TrialKeyCard
  icon="key"
  headingBold="30-day Trial Key"
  inputPlaceholder="Your Business Email*"
  inputName="trialEmail"
  hint="Your trial license will be sent to this address"
  submitLabel="Get my free trial key"
  submitIcon="key"
  footerNotes={['Free for development', 'Trial key in 60 seconds', 'No credit card']}
/>
```

Props: `icon` (`'quote' | 'key' | 'check'`), `headingPrefix` (default `"Get your free"`), `headingBold` (required — rendered bold), `headingSuffix` (default `"instantly."`), `inputPlaceholder`, `inputName`, `inputLabel` (defaults to the placeholder), `hint`, `submitLabel`, `submitIcon` (same 3-value type, optional), `footerNotes` (`string[]`), `headingLevel` (`2`–`5`, default `3`), `action`, `method` (`get` | `post`), `class`.

Both `icon` and `submitIcon` resolve to inline Font Awesome SVGs the same way as `FormCard.astro` — see that section above.

**The root is the `<form>`** (same change as `FormCard`), and the email field now has a real `<label>`, rendered visually hidden because the design has no room for a visible one. A placeholder is not a label: it is not announced by every screen reader, and it vanishes the moment the user types, taking the only description of the field with it. Override the wording with `inputLabel`. The field also gained `autocomplete="email"` and `required`, and the headline is a real heading rather than a `<p>`, so the card contributes to the page outline.

The `footerNotes` row is a `<ul>`, and each dot separator sits **inside** the item it precedes rather than between items — the row wraps, and a separator that is its own flex child gets stranded at the end of a line. Same convention as the `FooterBar` menu dividers. This is the one visible change in the semantic pass: where the row wraps, the dot now travels to the next line with its label instead of dangling at the end of the previous one.

### `VideoThumbnail.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

A video's thumbnail as one control: the whole picture is a `<button>`, with a pink play disc centred on it. The picture goes in the default slot, and an `<img>` placed there directly is made to fill the box and crop to it. The box's size and position are the page's, through `class`: give it a width and an aspect ratio (`aspect-[476/270]` in Tailwind), never a fixed height, so the picture is not re-cropped at other widths.

```astro
<VideoThumbnail
  label="Play the video: What is Iron Suite?"
  playSize={12.4497}
  data-video="what-is-iron-suite"
>
  <img src={thumbnail} alt="" />
</VideoThumbnail>
```

Props: `label` (required — what a screen reader hears; the picture is decoration), `playSize` (the disc's width as a percentage of the box's inner width, default `16.22`), `class`. Any other attribute, such as `data-video`, reaches the `<button>`; it plays nothing on its own.

The edge is a 1.5px stroke of white at 50% (`--transparent-white-50`) on `--rounded-lg`. The disc is `--color-primary` under `--shadow-modal`. On hover and keyboard focus the edge goes white, the picture leans in to 1.03 and the disc to 1.1; the two scales stop under reduced motion. Ball's ruling of 2026-11-02 picked each part from one of the three hand-built copies it replaces: the homepage's edge, Why IronPDF's disc and hover. The slot can hold any picture, an `<img>`, an `<Image>` or several layers, and it all leans in together.

### `Breadcrumb.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

Where a page sits, root first: an `<ol>` inside a `<nav>` landmark, each crumb but the last a link, the last one `aria-current="page"`. `variant="footer"` is the dark strip that sits between a page and its footer — the same trail on the left, "Back to top" on the right, full width, 80 tall, its content held to the 1232 column the 1440 frame draws.

```astro
<Breadcrumb
  variant="footer"
  items={[
    { label: 'Iron Software', href: '/' },
    { label: 'Suite' },
  ]}
/>
```

Props: `items` (required — `{ label, href? }[]`, root first; the last crumb never links), `variant` (`'default' | 'footer'`, default `'default'`), `dark` (the trail on a dark band of a light page; `footer` ignores it), `label` (the landmark's name, default `"Breadcrumb"`), `backToTop` (the strip's link text, default `"Back to top"`), `class`.

From Figma's `breadcrumb menu` section (`1647:2505`), which draws two frames rather than a variant set, and promoted from page-experiments' `shared/Breadcrumb.astro`. A linked crumb is SemiBold `--color-text-link`; the separator is drawn by CSS, so a screen reader reads crumbs and not "slash", in the body colour at 50% on a page and 75% on the strip; the current page is the heading colour. A linked crumb hovers to `--color-text-link-hover` on both variants — the `link-hover` token, by Ball's ruling, although it is 3.8:1 on `--color-bg-footer`. With `dark` (2026-11-23), the default trail uses TextLink `dark`'s colours instead: `--color-text-dark-link` #67B3F2, hovering to `--color-text-dark-link-hover` #F08DAC, with a white current page and the strip's 75% separator. These pass AA on `bg-dark`, `bg-dark-card` and `bg-footer`.

### `ProductFooterMenu.astro`

A product's own footer menu, from Figma `Product footer menu` (`1823:1085`): the product lockup and its one-line pitch, a rainbow rule, and columns of links. It sits above `FooterBar` on a product's pages. It uses the Default mode only and does not follow the theme. With no props it renders the frame, IronPDF's:

```astro
<ProductFooterMenu
  product="ocr"
  productName="OCR"
  tagline="Read text from images and scans in 125 languages."
  columns={[
    { heading: 'Documentation', links: [{ label: 'Get Started', href: '/docs/' }] },
    { heading: 'Try IronOCR Free', links: [
      { label: 'Download on NuGet', icon: 'nuget', tone: 'primary' },
      { label: 'Start Free Trial', icon: 'key' },
    ] },
  ]}
>
  <Fragment slot="col-1"><li><a href="/docs/">Your own link</a></li></Fragment>
</ProductFooterMenu>
```

Props: `product` (Logo's short key, default `'pdf'`), `productName` (the coloured half after IRON, default `'PDF'`), `accent` (its colour; left out, the product's own from `productAccents`), `runtime` (default `'for .NET'`; empty hides it), `tagline` (empty hides it), `columns` (`{ heading, links, slot? }[]`; a link is `{ label, href?, icon?, tone?, caret? }`, where `icon` is `nuget` / `download` / `windows` / `sparkles` / `key`), `basePath` (where the product mark lives, default `'assets'`), `label` (the `<nav>`'s name, default `Iron<productName>`), `class`.

Slots: `col-<n>` (1-based, or the column's own `slot` name) replaces that column's links and keeps its heading. Pass `<li>` elements, which are styled like the generated links because the stylesheet is global. `logo` replaces the lockup.

The default columns are `productFooterMenuColumns` in `nav-content.ts`. Links are `text/default/link`'s Default value, `--color-secondary` (#2693EC, 5.52:1 on the band), and hover to `--color-primary`. The `tone: 'primary'` link is pink at rest and on hover: 3.81:1, below AA, kept by Ball's ruling of 2026-12-07. The rule under the tagline is Figma's `Rainbow` component (`1506:3307`), drawn as a gradient over its twelve palette steps.

### `CodeExample.astro`

A code example card, from Figma `Code example` (`1921:519`): a title with an Online demo pill and a link to every example, a tab per language, the code with line numbers, and the NuGet install line. It is fixed-dark and does not follow the theme. With no props it renders the frame, IronPDF's HTML to PDF in C# and VB:

```astro
<CodeExample
  title="Read a barcode"
  demoHref="/demos/barcode/"
  allHref="/examples/"
  installCommand="PM > Install-Package BarCode"
  downloads="5M"
  examples={[
    { label: 'C#', lang: 'csharp', code: `var result = BarcodeReader.Read("barcode.png");` },
    { label: 'VB', lang: 'vb', code: `Dim result = BarcodeReader.Read("barcode.png")` },
  ]}
/>
```

Props: `title` (default `'HTML to PDF'`), `examples` (`{ label, lang, code }[]`, one tab each; `lang` is any Shiki language id), `active` (the tab open first, 0-based), `demoHref` / `demoLabel` (the pill; an empty label hides it), `allHref` / `allLabel` (the link at the top right; an empty label hides it), `installCommand` (an empty string hides the footer), `downloads` (the badge's count; empty hides the badge), `showHeader`, `showTabs`, `showFooter` (Figma's three booleans), `headingLevel` (the title's, default 3), `id` (the prefix for the tab and panel ids; set it when two cards on a page share a title), `class`.

The code is highlighted at build time by Shiki, through Astro's own `Code` component, with a theme whose colours are the `--color-text-code-*` tokens. Figma's `Code lines` slot is `examples` here. Nine lines show (252px) and the rest scroll, both ways; a long line never wraps. Line numbers are a CSS counter, so they are never copied. Copy code copies the open tab, Copy install command drops a leading `PM >` prompt, and both announce "Copied". The tab bar's two icons behave as ironpdf.com's do: green on hover, and copy turns into a green check for two seconds. Full screen lifts the tab bar and code into a modal `<dialog>` over a dimmed page, at most 1180 wide and 32 in from the viewport, with every line showing; Esc, the dimmed page or the same button close it, and focus returns to the button. The code scrolls with the site's own scrollbar: 8 wide and a dark track, with a thumb that rests dim and lights while the code is hovered or focused. It is never hidden, because with nine lines showing it is the only sign that more code follows.

### `DocsBar.astro`

The phone docs bar, under `ProductMenu` on a documentation page: **Docs** on the
left opens the documentation's sections, **On This Page** on the right opens the
article's headings. Each opens a sheet from the bar's bottom edge to the
viewport's that scrolls inside; one at a time, Escape closes and hands focus back,
and the page behind does not scroll while one is open. Figma: board
[`2092:1073`](https://www.figma.com/design/Yjom8rPbyL5U1wtwOLkgtU/?node-id=2092-1073)
(Ball, 2026-12-24), after ironpdf.com/get-started/windows/ at 390.

```astro
---
import { DocsBar } from '@iron-software/astro-components';
---
<DocsBar current="/get-started/windows/" article="article" />
<article>
  <h2 id="notes">Important Notes</h2>
  …
</article>
```

- **The sections are the DS's own Docs list** — `productMenuContent.docs` in
  `nav-content.ts`, the product bar's Docs dropdown — and their pages are
  `docsNav` in `docs-nav.ts`, read off the live site's Docs menu. Pass `nav` for
  another product.
- **`current`** is the page's href. It marks that page `aria-current="page"` and
  opens its section and group, so the menu opens where the reader is.
- **On This Page reads the article** — every `h2[id]` and `h3[id]` in `article`
  (`main` by default) — unless `toc` is passed. As the page scrolls, the H2 in
  view is marked and its H3s open under it; above the first H2 nothing is marked.
  A tap jumps to the heading and closes the sheet. With no headings the button
  is hidden.
- **Above 768 it steps out**, where `DocsSidebar` steps in, and an open sheet
  closes with it. The page needs no rule of its own to hide it.

Props: `nav`, `current`, `label` (`'Docs'`), `tocLabel` (`'On This Page'`),
`contained` (the sheets fill the nearest positioned ancestor and the page is not
locked: a phone frame in a demo), `open` (`'nav'` or `'toc'`, rendered open),
`toc`, `article` (`'main'`), `class`.

### `DocsSidebar.astro`

The desktop menu on the left of a documentation page: the install command, then
the pages of the area the reader is in, with the current page marked. `DocsBar`
is its phone version, and both read one tree. Figma, Learning Design System:
[`3115:2100`](https://www.figma.com/design/O5Eqd8dcQSUQkWrI70Walz/?node-id=3115-2100)
and its links
[`3115:2026`](https://www.figma.com/design/O5Eqd8dcQSUQkWrI70Walz/?node-id=3115-2026).

```astro
---
import { DocsSidebar } from '@iron-software/astro-components';
---
<div class="docs-layout"> <!-- display: grid; grid-template-columns: 300px minmax(0, 1fr) -->
  <DocsSidebar current="/get-started/windows/" />
  <main>…</main>
</div>
```

- **`current` picks the menu.** It shows the section holding that page, not the
  whole tree, and marks the page `aria-current="page"`. In a long area the list
  opens scrolled to it. A section can be split under more than one header with
  `sidebar` in `docs-nav.ts`, as Get Started is. The tree's `foot` can carry one
  too: Product Changelog is a link in `DocsBar` and the Product Updates menu here.
  `sections` replaces the menu for an area the tree has no pages for.
- **It sticks under `SiteHeader sticky`** and scrolls inside itself. The header
  publishes where it ends on screen as `--sh-top`, so the sidebar follows the
  corporate strip as it tucks and returns. Put it in the article's own grid or
  flex row, with no `overflow: hidden` around it.
- **At 768 and below it steps out**, and `DocsBar` takes over. Its column has to
  go too: set the grid to one column there.
- 300 wide, or its column's width when that is narrower.

Props: `nav` (`docsNav`), `current`, `sections`, `installCommand`
(`'PM > Install-Package IronPdf'`; a leading `PM >` is not copied, empty hides the
strip), `label` (`'Documentation'`), `class`.

### `Logo.astro`

> **Needs Tailwind.** This component has no `<style>` of its own — every value
> comes from a utility class. See [Setup](#setup) for the two ways to satisfy that.

The three logo families from Figma section `471:112` behind one prop API:

```astro
<!-- marks — 12 products × brand/black/white -->
<Logo product="pdf" />
<Logo product="pdf" tone="black" />
<Logo product="pdf" tone="white" />
<Logo product="suite" size={96} />

<!-- wordmarks — iron: default/ondark/white/onhero · suite: default/ondark -->
<Logo kind="wordmark" brand="iron" />
<Logo kind="wordmark" brand="iron" variant="ondark" height={40} />

<!-- illustrative product elements -->
<Logo kind="element" product="drawing" />

<!-- as a link, and decorative next to a visible name -->
<Logo product="pdf" href="/ironpdf" />
<Logo product="pdf" label="" /> <span>IronPDF</span>
```

Props: `kind` (`mark` | `wordmark` | `element`, default `mark`), `product`, `brand`
(`iron` | `suite`), `variant` (`default` | `ondark` | `white` | `onhero`; `mono` = `white`), `tone` (mark only: `brand` | `black` | `white`), `mono` (deprecated, = `tone="black"`),
`size` (`16` | `24` | `32` | `48` | `64` | `72` | `96` | `144` | `192`, default `48`), `height` (wordmark only, default `32`),
`href` (renders an `<a>` with `aria-label`), `label` (alt override — pass `""` for
decorative use), `basePath` (default `assets`), `class`.

**`variant="onhero"` is the colour mark beside an all-white wordmark** (iron only;
Figma `Main logo` variant `Onhero`, added 2026-08-21). It exists because `ondark`
is not enough over photography: `ondark` keeps SOFTWARE on `brand/primary`, which
measures **1.21:1** against a warm image and cannot be rescued by treating the
image — that colour's luminance is 0.173, so it reaches only 4.46:1 against pure
black. `white` fixes the contrast by discarding all four brand colours; `onhero`
keeps them and whitens only the wordmark. Over `bg-dark-shade` use `ondark`,
where SOFTWARE clears 4.04:1 and the pink is the point. On `brand="suite"` it
falls back to `ondark`, which is the nearest artwork suite has.

**This is the one component that references real files.** A logo *is* its artwork —
there is no token that can stand in for it — so `basePath` is the escape hatch,
same idea as `Footer.astro`'s `*ImgSrc` props: point it at wherever you copied
`docs/assets/` to.

`size` is a closed union, and since 2026-08-31 it is the **standard icon ladder** (20 and 80 joined it 2026-12-08, the nav panels' sizes)
rather than a list of sizes this artwork renders well. That is a deliberate
change of meaning: a ladder is an API about layout, and whether one drawing stays
sharp across it is a property of the artwork.

What each rung costs is measured, not guessed — the share of path coordinates
landing on a whole pixel, across everything this component ships:

|  | 16 | 20 | 24 | 32 | 48 | 64 | 72 | 80 | 96 | 144 | 192 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| mark | 5.7% | 1.9% | 11.4% | 5.7% | 18.9% | 5.7% | 11.4% | 5.7% | 18.9% | 18.9% | 19.0% |
| element | 0.6% | 0.2% | 2.1% | 2.8% | 4.2% | 2.8% | 2.1% | 0.6% | 12.6% | 4.2% | 12.6% |

`check:logo-grid` re-derives that table from the SVGs on every run and fails if
the copy in `Logo.astro` has drifted from it, so re-exporting the artwork
re-derives the ladder rather than leaving a stale number behind. It **reports**
the soft rungs and refuses none of them.

Two things worth knowing before choosing a size:

- **The two families sit on different grids.** The marks are on even integers,
  the elements on thirds. Swept 8–96 they agree everywhere except four sizes:
  32 and 64 suit the elements, 36 and 60 suit the marks. Both are at their best
  at 24, 48, 72 and 96.
- **The ceiling is low for the marks at any size.** 81% of their coordinates are
  not integers at all, which is ordinary for logo artwork exported from Figma. A
  mark that must be genuinely sharp at 16 or 32 needs its own drawing at that
  size — optical sizing, what Material and SF Symbols both ship — not a different
  number here.

Prefer 24, 48, 96 or 192 wherever one will do; the mark is where the difference
shows. This paragraph has now been wrong twice by restating a measurement that
moved underneath it — the element row read a flat `0.3%` here long after
`91cd864` re-exported those files — so the numbers above are the ones the gate
prints, and the gate is the thing to believe.

Two naming traps worth knowing:

- **Marks and elements are different families with different keys.** A mark is
  `wd`/`bc`/`prt`/`ws`; the matching element is `word`/`barcode`/`print`/`webscraper`.
  The element files also kept their original export names (`logo-01-pdf.svg` …
  `logo-13-freetools.svg`) — the numbering is a Figma export artefact, and several
  docs pages already link them, so they were not renamed when the `mark-*.svg`
  family was added. `ELEMENT_FILES` in the component maps over it.
- **Iron Suite has no white or onhero wordmark in Figma.** `brand="suite"` with
  either falls back to `ondark`, the nearest on-dark artwork, rather than
  requesting a file that doesn't exist (until 2026-12-07 `mono` fell back to
  `default`, dark text on a dark ground).

### `ProductMenu.astro`

The full-width product header from Figma node `790:4778` — brand lockup, main
navigation, Search / Ask AI utilities and the primary CTA, plus an optional
second tier of sub-navigation chips:

```astro
<ProductMenu
  product="pdf" productName="PDF"
  items={[
    { label: 'Home', active: true },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Features' },
    { label: 'Resources' },
    { label: 'Docs' },
  ]}
/>

<!-- with the sub tier -->
<ProductMenu
  variant="submenu"
  items={items}
  subLead={{ label: 'Get Started' }}
  subItems={[{ label: 'Tutorials' }, { label: 'API Reference' }]}
  showMenuItems2
  subItemsTrailing={[{ label: 'Licensing' }]}
/>
```

Props: `variant` (`default` | `submenu`), `product`, `productName`, `accent` (the product half's colour; left out, the product's own from `productAccents`), `runtime`
(default `"for .NET"` — pass `""` to hide), `platforms`, `platformsOpen`, `productHref`, `hasTrailingIcon`,
`items` (`{ label, href?, active?, caret?, flyout?, flyoutOpen? }[]`), `subLead`, `subItems`
(`{ label, href?, icon?, active? }[]`),
`showMenuItems2`, `subItemsTrailing`, `cta` (`nuget` | `button`), `ctaLabel`,
`ctaHref`, `ctaFlyout`, `ctaFlyoutOpen`, `drawer`, `site`, `search`, `drawerLabel`, `showSearch`, `showAskAi`,
`searchLabel`, `askAiLabel`, `basePath` (default `assets`), `class`.

**Sub-menu icons and the current page.** Each sub-menu item takes an `icon` name from
`icons.ts` (a graduation cap when left out), and `active` marks the current page wherever it
sits in the row: boxed, pink, its icon solid. `subLead` is for a current page that leads the
row with a divider after it.

**Platform switcher.** `platforms` turns the runtime label into a dropdown,
`for [.NET ⌄]` (Figma `Platform dropdown`, `2115:985`): each row is `{ label, icon, href?, active? }`,
and the `active` one is the button's own label. `productPlatforms` in
`nav-content.ts` is the four the site has:

```astro
---
import { productPlatforms } from '@iron-software/astro-components/nav-content';
const paths = { dotnet: '/', java: '/java/', python: '/python/', nodejs: '/nodejs/' };
---
<ProductMenu items={items} platforms={productPlatforms.map((p) => ({ ...p, href: paths[p.icon], active: p.icon === 'java' }))} />
```

It reads eight files from `basePath`: `platform-<icon>.svg` (hover) and
`platform-<icon>-fade.svg` (rest). `hasTrailingIcon` does not apply with it, and in
the phone drawer's bar the plain label shows, because the drawer's chips choose.

**Dropdowns.** An item's `flyout` names a slot and turns the item into a
dropdown trigger, the same contract as TopNav's `items[].flyout`; `ctaFlyout`
does it for the NugetButton CTA. Fill the slot with `internal/MenuPanel`, whose
default rows are `productMenuContent` in `nav-content.ts` (Figma `Product menu
dropdown`, `1852:1179`):

```astro
---
import MenuPanel from '@iron-software/astro-components/internal/MenuPanel.astro';
import { productMenuContent as menus } from '@iron-software/astro-components/nav-content';
---
<ProductMenu items={[{ label: 'Home', active: true }, { label: 'Pricing', flyout: 'pricing' }]} ctaFlyout="cta">
  <MenuPanel slot="pricing" label="Pricing" menu={menus.pricing} />
  <MenuPanel slot="cta" label="Start for Free" menu={menus.cta} shape="card" />
</ProductMenu>
```

**Phone menus (opt-in).** `drawer`, `site` and `search` each name a slot. With
`drawer` set, below 769 the bar becomes the 56px phone bar (Figma
mesMlipWEsPONvRRRHtVQP `13:2687`): a dark # tab, the product name, a search glass
and the burger. The burger opens `drawer` as a full-height modal drawer under the
bar instead of the stacked menu; the # tab opens `site` full screen; the glass
opens `search` under the bar. One layer at a time, focus kept inside, Escape or a
press outside to close, the page behind held still. `site` and `search` need
`drawer`. Without `drawer`, nothing changes at any width. Fill them with the three
internals, whose defaults read `nav-content.ts`, so the phone and the desktop
menus share one set of labels:

```astro
---
import ProductDrawer from '@iron-software/astro-components/internal/ProductDrawer.astro';
import ProductSiteMenu from '@iron-software/astro-components/internal/ProductSiteMenu.astro';
import ProductSearch from '@iron-software/astro-components/internal/ProductSearch.astro';
---
<ProductMenu items={items} drawer="drawer" site="site" search="search">
  <ProductDrawer slot="drawer" />
  <ProductSiteMenu slot="site" basePath="/assets" />
  <ProductSearch slot="search" />
</ProductMenu>
```

Hiding TopNav below 769, so the phone bar is the only header, is the page's call,
not this component's.

The drawer's Start for Free is one link (`ctaHref` on ProductDrawer): no caret
and no options. The desktop CTA's dropdown (Start Free Trial, NuGet, DLL,
Windows Installer) stays on desktop; a menu rising out of the drawer's foot did
not work on a phone (Ball, 2026-12-22).

**Ask AI (opt-in, #24)** is a mode of the search sheet, not a surface of its own:
`<ProductSearch slot="search" ask={{ endpoint: '/api/ask', examples: [...] }} />`.
That one prop adds a Search | Ask AI tablist to the sheet, a "Try asking AI"
action to a search with no results (the words carry over), and a ✨ to the phone
bar beside the glass, which opens the sheet in Ask AI. The design system has no
answering engine: `endpoint` is POSTed `{ question, product }` and answers
`{ answer, sources?: [{ label, href }] }`, the answer is set as text and only
http(s) sources are linked. With `ask` but no `endpoint` the mode renders and
says it is not connected — it never makes an answer up. Without `ask`, the sheet
and the bar are exactly as before.

**The bar fits itself to its own content.** It sheds three things in order as
room runs out — the runtime label, then the Search / Ask AI bubbles (the menu
starts scrolling at the same moment), then the CTA's label and the brand's
chevron. Which width each of those happens at is **measured in the browser**, not
written into the stylesheet.

That is not the usual arrangement and it is worth knowing why. Those three
thresholds used to be three numbers — 1180, 1058, 434 — every one an honest
measurement of `IRONPDF` and `Start for Free`, and every one wrong for a consumer
passing anything longer. With `productName="SUITE"` and `ctaLabel="Buy License
Today"` the CTA left the bar by 31.55px across 434–465 and the brand's chevron
left its column by 13.52px across 1181–1207. A container query does not help: the
bar is full-bleed, so its inline size is the viewport, and the threshold would be
just as fixed.

What this means for you:

- **No JavaScript, no problem.** The old media queries are still there as the
  fallback and still carry those numbers, which remain correct for the defaults.
  A page that never runs the script gets exactly the behaviour it got before.
- **Long labels are safe.** Pass whatever `productName`, `runtime` and `ctaLabel`
  the design asks for; the bar sheds in the same order and finds the point
  itself. Swept 320–1460 at every width with the strings above: nothing leaves
  its box.
- **It reads its own layout, so it respects its container.** Placed in something
  narrower than the viewport, it sheds when *that* box runs out rather than when
  the window does.

`cta` is Figma's `Instance` swap. The canvas exposes the call-to-action as an
instance-swap property whose preferred list is exactly two — `button-Nuget` and
`button` pinned at `231:1411` (`Variant=primary, Size=md`) — so it is an enum
here rather than a slot: a closed set of two, and the only one of the two shapes
a props table and the manifest can check. **The size is fixed at `md` on
purpose.** `314:205` is 48 tall inside a 72px tier, and `button` at `lg` is 56.

`hasTrailingIcon` and `showMenuItems2` keep Figma's own property names so the
component stays traceable to the design file — the first toggles the caret after
the product lockup, the second the divided trailing group at the right end of the
sub tier.

Every Figma variable on this component already had a system counterpart, so it
introduced **no new tokens** — `surface/card-alt` → `--color-bg-card-alt`,
`border/strong` → `--color-border-strong`, `neutral/50` → `--neutral-50`, and so
on. Menu items use Figma's "Typography/UI/Button large" style (`--fw-btn-lg` /
`--font-size-base`); the CTA is a [`NugetButton`](#nugetbuttonastro) at `size="md"`,
which brings that style with it.

**The CTA is a composed `NugetButton`, and Figma says it should be**: node
`790:1177` — the Default variant of this component — contains `790:2393`, an
instance of `button-Nuget` at `md` with its Download Count layer hidden. It was
hand-drawn here until 2026-08-19 and had drifted twice: 183.64px against the
node's 187.00 (the 3px is the caret — a raw 9×6 glyph beside a flat 8px gap, where
the node centres an 8.745×5.271 vector in a 16px box with 4px beside it), and a
2px `--color-border-focus` outline, which resolves to `#2693EC` — a blue ring on a
pink button. Composed it renders 186.64, and the 0.36 is text measurement.

`ctaLabel` and `ctaHref` still belong to this component; the label's narrow-width
collapse is written here against `NugetButton`'s published `[data-part="label"]`,
in an `is:global` block, because Astro's scoping cannot reach into a child
component's markup.

Three things worth knowing before you change it:

- **The tier is 72px *including* its bottom rule** (Figma's submenu variant is
  137px = 72 + 65). `.pm-bar` therefore sets `box-sizing: border-box`, and menu
  items stretch to the bar instead of carrying their own height.
- **Both side columns are `flex: 1 0 0`**, not `1 0 auto`. That is what keeps the
  menu optically centred instead of being pushed around by the brand's width —
  but only while the utility bubbles are still up. Once they are shed the rule
  flips to `1 0 auto`, because basis 0 on two columns that cannot shrink splits
  the free space equally whatever each one needs, and never asks the centre
  column (which scrolls) to give anything up. That is what used to put the CTA
  and the wordmark outside their boxes at 769–1057.
- **The 40px brand mark is off the logo grid**, so it is a plain `<img>` rather
  than a `<Logo>`. That was written when the union was believed to be
  24/48/96/192 and widening it was believed to cost the grid rule something.
  Neither survived being measured: **40px scores 3.4% of coordinates on whole
  pixels**, and since 2026-08-31 the union is the standard ladder and its gate
  reports the cost of a rung instead of refusing it — so "off the grid" is no
  longer a reason for anything. The reason this is an `<img>` is history. Whether
  to make it a `<Logo>` is open; it changes what a shipped component renders, so
  it is a decision rather than a tidy-up.

Figma covers 1440px desktop only — there is no mobile frame. The narrow-viewport
behaviour is an implementation decision, not a handed-over design: drop the
runtime label, then the utility bubbles and the menu's optical centring, then the
CTA's label and the brand's chevron — **each when the bar measures that it no
longer fits**, not at a width written here. Two thresholds are still numbers
because they are layout MODES rather than fit decisions: the sub tier starts
scrolling at 1043px and the centre group becomes a disclosure panel at 769px.

The three fit numbers used to be written down — 1180, 1058 and 434 — each found
by sweeping 1px at a time, and each correct only for `IRONPDF` and
`Start for Free`. They survive as the no-JS fallback and nothing else.

- **The centre group is a disclosure below 769**, not a deletion. Same WAI-ARIA
  pattern as `TopNav`'s corporate menu and `FooterBar`'s tools tab, and the same
  `<ul>` at every width — inline above the breakpoint, stacked below it — so one
  set of links, nothing to keep in sync, and no screen reader hears "Licensing"
  twice. Escape closes and returns focus; an outside click closes without taking
  it.
- **The narrow end is where an affordance costs the most.** The fallback's 434 is
  the record of that: the bar needs 410 for the brand and the full CTA, and a
  24px burger plus its 16px gap took it to 434, breaking 320/375/414 — clean a
  moment earlier. That was the second time adding an affordance moved a
  narrow-end number (`deb78df` was the first). The runtime measurement absorbs
  this now, but the lesson stands for anything it cannot see: re-sweep the narrow
  end after adding an affordance, not just the band being fixed. When the label
  goes it moves to a clipped 1px box — **not** `display: none`, which would leave
  a pink pill with no accessible name.

### `TopNav.astro`

The 40px corporate utility strip that sits above `ProductMenu`, from Figma node
`507:5349`. **With no props it is the whole approved nav** (`1871:9011`, Ball
2026-12-07): Products, Enterprise, Buying, About Us and Contact Us, each
opening its DS panel; the login icon; `EN` opening the language panel. The
address and the right-hand Contact Us link are off. A page that fills a flyout
slot replaces that one panel, and `basePath` says where the default panels
load their artwork from.

```astro
<!-- both strips belong inside the page's own <header> — see "Where these sit" -->
<header>
  <TopNav basePath="/assets/ds" />
  <ProductMenu product="pdf" productName="PDF" items={menu} />
</header>

<!-- over a hero image -->
<TopNav variant="transparent" basePath="/assets/ds" />

<!-- your own menu, with the office line and Contact link back -->
<TopNav items={items} showAddress contact={{ label: 'Contact Us', href: '/contact' }} />
```

The office line renders as `<address>`, the element for the contact details of the nearest article or document. It costs two resets the component already carries — the UA italicises `<address>` and gives it block margins. Inside it are two links: the street line goes to a map and the number to a dialler, and **both hrefs are derived from the strings they label**, so changing `address` cannot leave the map pointing at Chicago. Pass `addressHref` / `phoneHref` to aim them somewhere else, or `''` to render that half as plain text.

**Narrow widths need no props.** The strip sheds in five measured stages, and a
hamburger takes over where the menu no longer fits inline:

| below | what changes |
|---|---|
| **1505** | the phone number goes — the Contact Us link beside it already reaches the same place |
| **1390** | the address goes — the longest item and the least navigational |
| **1080** | the corporate menu becomes a panel under the bar, opened by the hamburger |
| **769** | the hamburger opens the **phone menu** instead: `ProductSiteMenu`'s full-screen drill menu, the one ProductMenu's # tab opens |
| **565** | the Live Chat pill leaves the bar (a row of the panel above 768; the phone menu's Contact Us › Live Chat below it) |
| **460** | Contact Us moves into that same panel; the login and the language picker stay on the bar, and their panels hang from it like the others |

The hamburger runs all the way down to 320 — there is no phone floor (Ball,
2026-12-09; it stopped at 768 until then, and a page without `ProductMenu`'s
phone drawer had no navigation at all on a phone).

**At 768 and below it opens the phone menu** (Ball, 2026-12-22, #21: one phone
menu for site and product pages). It is a modal dialog over the whole screen —
focus moves in and stays, Escape or its ✕ hands focus back to the hamburger, the
page behind does not scroll — and it is fed by the same `panels` as the
flyouts, so a link set there is set on the phone too. A site page is about no
one product, so no product is marked and there is no "Back to IRON…" row.
`phoneMenu={false}` keeps the dropdown at every width. A page that has
ProductMenu's drawer may still hide TopNav below 769 — that stays the page's
call. `npm run open-panels` opens every panel from 320 to 1440, and below 769
opens the phone menu and drills into every level.

Every number is the width the content actually stops fitting at, measured on the
rendered bar rather than read off Figma, which covers 1440 only. The menu is the
same `<ul>` at every width — inline from 1080, the panel below it — so a screen
reader is never offered two copies of the same link. The trigger follows the
WAI-ARIA disclosure pattern: it owns `aria-expanded`, points at the panel with
`aria-controls`, closes on Escape with focus handed back, and closes on a click
outside without stealing focus.

Props: `variant` (`default` | `transparent`), `items`
(`{ label, href?, caret?, flyout? }[]`, caret on by default; defaults to the five
`1871:9011` items), `basePath` (artwork for the default panels), `panels`
(`{ products?, enterprise?, licensing?, about?, contact? }`, each that panel's
`nav-content` export with your own labels and hrefs — every href there is `#`), `showAddress` (Figma's own
toggle, and it covers the number too — the node has no separate switch),
`address`, `phone`, `addressHref`, `phoneHref`, `contact`, `language`,
`showLanguage`, `showLogin`, `liveChat` (`{ status?: 'online' | 'offline', href?, label? }`,
on by default as online; `null` removes it), `ticketHref`, `licenseHref`, `loginOpen`,
`phoneMenu` (the hamburger opens the full-screen phone menu at 768 and below; `false` keeps the dropdown),
`trial` and `sales` (the two buttons at that menu's foot, each `{ label, href }`),
`brandHref`, `brandLabel` (the lockup link's accessible name, default
`'Iron Software'` — the wordmark has no space, so without it a screen reader
says "IRONSOFTWARE"), `class`.

**The Live Chat pill** (Figma `_Live Chat Status / B Status Rounded` `2014:1706`,
added 2026-12-17) sits before the account icon: a 1px outline, a 12px status dot
and LIVE CHAT in the badge-sm role. `State=Online` is green (`iron-green/500`
outline and dot, its halo the same green at 30%, pulsing; reduced motion stops
it) and links to `liveChat.href`; on hover its label turns the same green
(`State=Online hover`), the one hover on the bar that is not pink, because the
pill is a status in its own colour rather than a menu link; `State=Offline` is slate/600 and slate/500
and links nowhere (`aria-disabled`). Only Online is used today; the second
variant is there so going offline is a prop. The accessible name says the
state the dot shows: "Live chat, online".

**The account trigger** (Figma `login-hubspot` `1245:1966`, added 2026-09-30)
sits between Contact Us and the language picker: a 16px user-lock glyph and the
caret, an icon-only FlyoutMenu whose `aria-label` is "Customer HUB Login". It
opens `LoginFlyout` (`internal/`, from `Top nav flyout` Menu=Login `1856:903`) — 297
wide, two tiles, **one mode** like the PRODUCTS panel (Ball, 2026-09-30: the
product menu and the flyout menus have no dark mode). The
panel hangs from the trigger's right edge (`align="end"`) because centred it runs
off a 1440 screen, and the notch is aimed at the icon either way. Figma names no
URLs, so pass `ticketHref` / `licenseHref`; both default to `#`. `showLogin={false}`
removes it, and it adds exactly 48px to every breakpoint above.

**Over a picture** (`variant="transparent"`) the strip takes the default
variant's `--slate-800` while the pointer is on it or one of its panels is open
(Ball, 2026-12-17), fading over `--duration-base` — the same slate `SiteHeader`'s
overlay gives a scrolled page.

Like `ProductMenu` it introduced **no new tokens**: `slate/800` →
`--slate-800`, `text/on-dark/heading` → `--color-text-on-dark-heading`, and
the two type styles land on the system's existing nav-label / caption-sm
weights and letter-spacings.

Two details worth keeping:

- **The Iron Software mark is `--color-neutral` (#62748E), not white.** Verified
  against both the exported SVG's fill and the pixels of Figma's own render — it
  is deliberately recessive next to the white wordmark. Don't "fix" it to white.
- **Figma sets `gap: 0` between a label and its caret**, letting the caret's own
  16×16 box provide the spacing. The caret SVG therefore uses an offset
  `viewBox` (`-4.8768 -6.1177 16 16`) to centre its 6.2×3.8 triangle inside
  16×16, rather than adding a wrapper element or a gap.

Figma covers 1440px desktop only; every width in the table above is an
implementation decision rather than a handed-over design.

### `SiteHeader.astro`

The page's `<header>`: put `TopNav` and `ProductMenu` straight inside it. It adds
one thing neither bar can draw alone, the **scrim**: while one of TopNav's flyouts
is open, everything below the corporate strip (the product bar and the page)
dims to black at 30% (`--transparent-black-30`), under the open panel. Figma draws
it as `Rectangle 34625747` in every `Top nav` flyout frame of the Flyout menu
section `2929:7116` (Learning Design System), in raw black at 25% with no
variable. The palette has no 25 step, so Ball ruled the palette's 30 on
2026-12-09. ProductMenu's dropdowns draw none, so the scrim answers to TopNav
alone.

```astro
---
import { ProductMenu, SiteHeader, TopNav } from '@iron-software/astro-components';
---
<SiteHeader>
  <TopNav />
  <ProductMenu items={items} />
</SiteHeader>
```

Props: `scrim` (dim the page below the strip while a TopNav flyout is open, default `true`), `sticky` (keep the header at the top while the page scrolls: `true`, or `'overlay'` over a hero; default `false`), `class`.

**`sticky`**, as ironpdf.com and ironsoftware.com do it (measured 2026-12-11):

| | ≥769 | ≤768 |
|---|---|---|
| TopNav + ProductMenu | Both bars stay at the top. Scrolling down past 80 tucks the strip away, so the product bar sits flush at the top; any scroll up brings it back. | Only the product bar sticks. The strip scrolls away and does not come back. |
| TopNav only | The whole header tucks on a scroll down and returns on a scroll up. | The bar stays at the top and never tucks. |

- **Put it straight in `<body>`.** Sticky sticks within its parent, so a wrapper
  as short as the header pins nothing.
- **The tuck moves `top`, never a transform.** A transform would make the header
  the containing block for ProductMenu's fixed phone layers (drawer, site menu,
  search).
- **The strip's height is measured**, so a page that hides TopNav on a phone
  needs nothing extra. It never tucks while a menu inside is open
  (`aria-expanded="true"`), and in-page links land below the header at its
  tallest, strip included (`scroll-padding-top` on the root).

**`sticky="overlay"`**, as ironsoftware.com does it over its hero image: for a
page whose `transparent` TopNav sits over a picture.

```astro
<SiteHeader sticky="overlay">
  <TopNav variant="transparent" />
</SiteHeader>
<section class="hero">…</section>   <!-- starts at y=0, under the header -->
```

- **The header is `fixed`** and takes no space, so the hero runs up under it.
- **At scroll 0 the strip has no fill.** From the first pixel of scroll a
  `transparent` TopNav takes the `default` variant's `--slate-800`, fading in.
  The live site paints `#263040`, which has no token.
- **It tucks and returns on desktop** exactly as `sticky` does. On a phone it
  stays at the top, because it is the only bar there is.

- **It owns the banner landmark**, the way `FooterBar` owns the `<footer>`. Do not
  wrap it in another `<header>`.
- **The dim starts at TopNav's foot, wherever that is.** The header is a flex
  column with TopNav ordered first and the zero-height scrim second, so no
  `40px` is written anywhere.
- **Every layer is positive** (header 40, TopNav 20, scrim 15). page-experiments
  ran negative layers until a frosted `ondark` Button's backdrop-filter painted
  over an open panel.
- **ProductMenu gets no z-index.** Unpositioned, its bar already goes under the
  scrim, and its phone site menu (`fixed; inset: 0; z-index: 60`) still covers
  the strip. Giving `.pm` a z-index from the page would put the strip over it.
- **The scrim takes no pointer.** A press on the dimmed page reaches the page, and
  FlyoutMenu's own outside-press closes the flyout. That's the click-to-close
  behaviour, with no handler of its own.

## Prop API conventions

These are **descriptive, not aspirational** — they were read off the 18 existing
components (181 prop declarations, 100 distinct names). Follow them so a new
component feels like the rest of the family; where reality is already split, that
is called out rather than papered over.

### The shape every component has

Universal — all 18 do this, so a new component should too:

```astro
---
interface Props {
  /* … component-specific props … */
  class?: string;
}

const { /* …defaults… */, class: className } = Astro.props;
---

<div class:list={['root', { someFlag }, className]}>…</div>

<style>/* one block, the source of truth for this component's CSS */</style>
```

- **`class?: string`, destructured as `class: className`** — 18/18. `class` is a
  reserved word, so the alias is not optional.
- **`class:list` on the root, with `className` last** — 18/18. Trailing position
  is what lets a caller's utility class land after the component's own.
- **Exactly one `<style>` block** — 18/18, and it is the source of truth that
  `check:parity` holds the docs page to.

### Choosing a prop shape

| The prop expresses… | Shape | Examples in this library |
|---|---|---|
| One of several mutually exclusive looks | string union | `variant`, `intent`, `size`, `placement`, `kind` |
| A state that is either on or off | `boolean` | `disabled`, `error`, `checked`, `pill`, `dot` |
| Whether an optional part renders | `boolean`, named `show…` | `showSearch`, `showAskAi`, `showAddress`, `showLanguage`, `showMenuItems2` |
| Free-form content | slot (not a prop) | `Badge`, `Button`, `FormCard`, `TextLink`, `Tooltip` |
| Repeating content | array of small objects | `items`, `options`, `products`, `subItems`, `footerNotes` |

Never take a boolean where a union belongs. `variant="filled" \| "bordered"`
survives a third option; `filled={true}` does not.

### Naming

- **The variant axis is `variant`** unless the component has a more precise word
  for it: `Badge`/`Notice` use `intent` because the choice carries meaning rather
  than looks, `Logo` uses `kind` for its three families. Seven components use
  plain `variant`.
- **Booleans read as adjectives or `show…`/`has…`** — `disabled`, `checked`,
  `invalid`, `external`, `showAddress`, `hasTrailingIcon`. No `isX`.
- **Port names verbatim from Figma when they exist.** `hasTrailingIcon`,
  `showMenuItems2` and `variant` on the nav components are Figma's own property
  names, kept so the component stays traceable to the design file — even where a
  different name would read better in isolation.
- **Form-field props are a fixed set**, and a new field-like component should use
  all of them rather than inventing near-synonyms: `label`, `name`, `id`,
  `value`, `placeholder`, `hint`, `error`, `errorMessage`, `required`,
  `disabled`.

### Defaults and required props

- **Give every prop a default that has an obvious "plain" value**, in the
  destructure rather than the interface. Only 11 of 30 components take a required
  prop at all, and each one is genuinely un-defaultable content: `Notice.title`,
  `Select.options`, `Radio.name`/`value`, `TextLink.href`, `Footer.products`,
  `Tooltip.body`, `VideoThumbnail.label`, `PasswordChecklist.for`, `Breadcrumb.items`, and the card components' labels.
- **A required prop must be un-defaultable.** `TrialKeyCard` requires five, which
  is the most in the library — it renders blank or throws without them.
  `footerNotes` is required for exactly this reason: it is read with `.length`.
- **`href` switches the rendered tag** where it makes sense — `Button`, `Logo`,
  `ProductMenu` and `TopNav` render an `<a>` when given one and a
  `<button>`/`<span>` otherwise. Add `aria-label` on the anchor when the visible
  content is an icon.

### Naming rules

Settled 2026-08-06 after auditing every prop against its Figma node. Two were
genuinely wrong and were renamed; two looked wrong and turned out to be a rule
worth writing down.

**Renamed — breaking, done once, together:**

- **`Badge.small` → `size?: 'sm' | 'md'`** (default `md`). Figma's Badge set has
  shipped `size=sm|md` all along, and every other sized component takes `size`.
  A two-step boolean was the odd one out, not a simpler spelling of the same idea.
- **`Tooltip.maxWidth` → `wide?: boolean`.** The old name was wrong twice over: a
  boolean that reads like a length, and what it actually sets is `width: 350px` —
  a fixed width, not a maximum.

**Not inconsistencies — these two splits are deliberate, and Figma models them
the same way. Do not "unify" them:**

- **`invalid` (choice) vs `error` (text entry).** `Checkbox` and `Radio` take
  `invalid`; `Input`, `Textarea`, `Select` and `FileUpload` take `error` +
  `errorMessage`. Figma draws the same line — `Variant=Invalid` on the choice
  controls, `State=Error` on the fields — and so does HTML, where `:invalid` is a
  control state while an error message is content. A checkbox is not "in error";
  it is in an invalid selection. **Use `error` when there is a message to show,
  `invalid` when the control itself is the signal.**
- **`Logo.tone` vs `variant="white"`.** `kind="mark"` takes `tone` —
  `brand` | `black` | `white` — matching Figma `New logo` → `Color` (2026-12-07;
  it was a `mono` boolean, which had no white, so nothing could put a one-colour
  mark on a dark ground). `mono` is kept and means `tone="black"`.
  `kind="wordmark"` takes `variant`; its all-white form is `white`, renamed from
  `mono` on 2026-12-07 with Figma `Main logo` (`Variant=White`) so that no word
  means black on one and white on the other. `variant="mono"` is still accepted.

## Shared field styles

`Input` and `Textarea` render the same field — wrapper, label, control, and one
message slot that is a hint or an error — differing only in the control's box.
The class strings they must agree on live in **`astro-components/field.ts`**,
not in either component. What legitimately differs stays inline, where it reads
as the difference: `h-[var(--size-input)] px-sm` against
`min-h-[86px] p-sm resize-y`.

This exists because the duplication demonstrably drifted. On 2026-08-06 five
values were edited in both files in lockstep — inline padding, the hint ramp,
the hint colour, the label colour and `leading-7` — and **no gate would have
caught one of them being missed.** `check:parity` matches each component against
*its own* docs page, so two components drifting apart from each other is the one
shape it cannot see.

**Scripts have to know about this file, and one place tells them.** Tailwind's
`@source` glob was `*.astro`, so a class string moved into a `.ts` module would
simply have stopped being compiled — absent from the stylesheet every docs page
links, with the class still in their markup. `build-utilities.mjs` scans it,
`check-component-vars.mjs` validates its strings, and `check-type-weight.mjs`
reads it too.

**Adding another shared module means adding it in exactly one place:**
`SHARED_MODULES` in `scripts/lib/sources.mjs`. This paragraph used to say "two
scripts, add it to both lists". The list was written out in three scripts and
regexed out of a fourth by 2026-08-26 — a count of scripts is a fact nothing
checks, and it had already been wrong for weeks.

## Icon strategy

Components inline real **Font Awesome Free Solid** vectors as
`<svg viewBox="…" fill="currentColor"><path d="…"/></svg>` — no `@fortawesome/*`
package, icon font, or CDN link ships at runtime, so components stay
self-contained.

**Shared path data lives in [`icons.ts`](icons.ts).** The same vectors used to be
retyped in several components (`key` in three, `check` in three, `circle-check`
and `triangle-exclamation` in two each), which is exactly the kind of copy that
drifts. Each entry is a `{ viewBox, path }` pair; components keep their own
`<svg>` wrapper so per-use classes, sizing and `aria-hidden` stay where they are
read:

```astro
import { icons } from '../icons';
<svg viewBox={icons.key.viewBox} fill="currentColor"><path d={icons.key.path} /></svg>
```

Deliberately still inline: `Checkbox`'s tick (stroke-drawn — needs `fill="none"`
plus stroke attributes), `ProductMenu`'s CTA glyph (needs `fill-rule="evenodd"`),
and the single-use vectors in `TopNav` / `ProductMenu`. Each is used once and
carries attributes the shared `Icon` shape doesn't model, so moving them buys
nothing.

To add another icon: temporarily `npm install @fortawesome/free-solid-svg-icons` somewhere scratch (not in this repo), `require()` the icon you need, and read `icon.icon` — it's `[width, height, ligatures, unicode, svgPathData]`. Use `viewBox="0 0 {width} {height}"` and that path data; put it in `icons.ts` if more than one component will draw it, then remove the temporary install. Free Solid icons are CC-BY-4.0-compatible for this kind of embedding. Never hand-draw path data — for vectors that only exist in Figma, export the node instead (see the navigation components above).

**An icon in Figma may not be a vector at all.** The four in `FooterBar`'s Free tools panel are `<text>` nodes set in `Font Awesome 7 Pro: Solid`, so `download_assets` returns nothing for them and they look like a missing export. Read the character instead: `get_design_context` gives it back as an escape (`\uF021`), which is the Font Awesome code point and names the icon. Check the Free tier before assuming Pro is needed — all four of those were Free, and Free Solid 7.3.1 turned out to match every icon already in `icons.ts` byte for byte, so "Pro" in the font name says nothing about whether the artwork is reachable.

## Verifying changes

There's no permanent Astro app in this repo to preview against. Before committing changes to any `.astro` file here, scaffold a throwaway Astro project (`npm init -y && npm install astro@latest`), copy the component(s) + `tailwind/tokens.css` (+ `icons.ts`, if the component imports it) in, write a quick test page, run `astro build`, and inspect the rendered HTML — then delete the throwaway project. Don't skip this just because there's nothing permanent to run it against.

For a refactor that is meant to change nothing — the `icons.ts` extraction was one — save the rendered HTML **before** the change and diff it after. Two ids regenerate on every build and will always differ: `Select`'s `randomUUID()` and `Checkbox`'s `Math.random()` fallback. Normalise those two, and the rest of the document should match byte for byte.

## 30 components ported

Button, NugetButton, TextLink, Prose, Input, PasswordChecklist, Textarea, FileUpload, Select, Checkbox,
Radio, Badge, Notice, Table, Tooltip, FlyoutMenu, Product Footer, FooterBar, FormCard,
TrialKeyCard, VideoThumbnail, Logo, TopNav, ProductMenu, SiteHeader, Breadcrumb, ProductFooterMenu, CodeExample, NugetDownload, DocsBar and DocsSidebar are all available. `TopNav` + `ProductMenu` inside `SiteHeader` are the full
two-bar site header, and `Footer` + `FooterBar` the full two-band site footer. If
the design system docs (`docs/component-*.html`) gain a new
variant or pattern, check it here too — the docs' own Code-tab samples have
a history of drifting out of sync with the live markup on the same page.

This count is a gate, not a claim: `check:exports` fails when a component has no
``### `Name.astro` `` section below, and when the heading above disagrees with the
number of components on disk. It went stale once — `FooterBar` shipped in four
commits without ever reaching this file — which is what the check is for.

`Logo` was ported from the "Logo" section of the Figma file (node `471:112`)
together with its 34 new SVG assets; `docs/logo.html` is the brand-guidelines
page for the same artwork, while `docs/component-logo.html` is the component's
API reference and the page `check:parity` holds it to.

`FormCard` and `TrialKeyCard` were ported from the "04 Form & Input Cards"
section of the "Other element" page in Figma (node `723:5520`), not from a
`docs/component-*.html` page. Their docs pages
(`docs/component-formcard.html`, `docs/component-trialkeycard.html`) were
added afterward and are now covered by `check:parity` like every other
component — so the same "keep the Code-tab / inline CSS in sync" rule applies.
