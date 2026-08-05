# Design system and layout shell

Type: task
Status: resolved
Blocked by: 05, 07, 09
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide once the visual direction has landed — translate the approved tokens into the real app.

1. Set up Tailwind per the coexistence research ticket, confirming the admin panel at `/admin` stays visually intact. Check this explicitly; it is the failure mode that ticket exists to prevent.
2. Encode the approved palette, type scale, and spacing rhythm as Tailwind theme tokens — single source of truth, no hardcoded hex values scattered through components.
3. Load fonts via `next/font`.
4. Build `(frontend)/layout.tsx`: the dark shell, `<Header />` and `<Footer />` driven by the **globals** (not hardcoded), skip-to-content link, sensible `<html lang>`.
5. Build the shared primitives the blocks will need — `Section` (vertical rhythm + max width), `Container`, heading/eyebrow/lede text components, `Button`/`Link` in accent and ghost variants, and the `Icon` component doing the typed `lucide-react` lookup from `services.icon`.
6. Responsive down to **375px**: nav collapse behaviour, type scale reduction, section padding collapse. Verify at 375px, not just "it has `sm:` classes".
7. Verify contrast on the accent and on muted body text.

Record the token names and primitive APIs so every later component uses them rather than reinventing.

## Carried in from research

From [Tailwind alongside the Payload admin panel](05-research-tailwind-payload-admin-coexistence.md), which is resolved — read its findings file for complete file contents before starting:

- **Tailwind v4**, CSS-first, no `tailwind.config.*`. The blank template ships no Tailwind, so this is a clean install rather than a rewire.
- **Isolation is the scoped import, nothing else.** `src/app/(frontend)/globals.css`, imported from `src/app/(frontend)/layout.tsx` and nowhere else. Do **not** disable Preflight and do **not** wrap Tailwind in `@layer payload-default` — both were considered and rejected. Source scoping (`@source not '../(payload)'`) is hygiene, not the isolation mechanism.
- **Grep gate: there must be no top-level `src/app/layout.tsx`.** That single file would defeat the isolation and unstyle the admin panel. Check for it explicitly as an acceptance step.
- **Leave `(payload)/custom.css` empty**, and keep it `.css` — never `.scss`. `(payload)/layout.tsx` is generated and marked DO NOT MODIFY.
- **Dark-first: base palette, zero `dark:` variants, no `dark` class, no `data-theme`.** Tailwind's default `dark:` is `prefers-color-scheme`, so a stray variant would apply to only *some* visitors — an especially nasty bug class. Add `color-scheme: dark` on `:root` for dark scrollbars and form controls.
- **Tokens go in the single `@theme` block** in `(frontend)/globals.css` — one `--color-accent`, `--text-*` with paired line-height/letter-spacing, and `--breakpoint-xs: 23.4375rem` for the 375px floor.
- **`next/font`**: define once in `src/fonts.ts` using the `variable` option, apply as `className` on `<html>` in the frontend layout, bridge with `@theme inline`. The font-loader variable name **must differ** from the theme variable name or the reference is circular and silently dead. Calling the loader in the frontend layout also keeps font preload off admin routes.

Verify `/admin` still renders correctly after Tailwind is installed. That check is the entire reason this research ticket existed.

From [Visual direction & brand invention](07-prototype-visual-direction.md), now resolved — **the tokens are already decided and measured, do not re-pick them**:

- Copy the `@theme` block from [prototypes/07-visual-direction.html](../prototypes/07-visual-direction.html) essentially verbatim. It was authored in Tailwind v4 syntax specifically so it transfers with no translation step.
- Surfaces `ink-950 #0A0A0B` / `ink-900 #101014` / `ink-850 #16161B` / `ink-800 #1F1F26` / `ink-700 #2E2E37`; text `paper #F4F2EF` / `muted #9C9CA6` / `faint #7A7A84`; accent `signal #FF3B2F` with `signal-hi #FF5B4F` and `signal-lo #E22A1E`.
- **`--color-faint` must not be darkened.** `#67676F` was measured at 3.53:1 and fails AA for small text; `#7A7A84` is 4.66:1. It is used on every eyebrow, caption and metric label.
- **Accent buttons are `text-ink-950` on the red fill.** Dark-on-red measures 5.58:1; white-on-red measures 3.18:1 and fails. This is counterintuitive and easy to get backwards.
- Display face `Instrument Serif`, body `Inter`, both via `next/font` per the research ticket's `variable`-option pattern.
- The `Button` primitive needs accent and ghost variants matching the prototype's pill treatments; the `Section` primitive should encode `clamp(4.5rem, 11vh, 9rem)` vertical rhythm, `75rem` max width, `42rem` prose measure.
- Zero horizontal overflow at 375px was verified in the prototype by walking every element's bounding box — hold the real build to the same check, not a visual glance.

From the committed baseline ([Scaffold the project](09-task-scaffold-baseline.md)):

- **No top-level `src/app/layout.tsx` exists** — confirmed by grep. Research 05's scoped-stylesheet isolation is viable exactly as designed. Keep it that way.
- The scaffold emitted `src/app/(frontend)/styles.css`. **Rename it to `globals.css`** and make it the single Tailwind entry point.
- `(payload)/custom.scss` ships as **`.scss`**, not `.css`. Research 05 wants `.css` — convert it and leave it empty.
- **`lucide-react` is 1.28.0, a 1.x major**, not the 0.x line most snippets assume. Treat 0.x guidance as suspect. The `Icon` primitive must be an **explicit static map** of the twelve curated `services.icon` values to imported components — `DynamicIcon` is `"use client"` and indexing the aggregate `icons` map server-side would bundle ~1600 icons. The package ships no `exports` field, so verify any subpath import against `pnpm build`, not just `pnpm dev`.

## Answer

Built. The design system is Tailwind v4 CSS-first with one `@theme` block as the single source of
truth, and the Payload admin panel survived — verified visually **and** mechanically, in dev **and**
in the production build.

### Installed

| Package | Version | Where |
|---|---|---|
| `tailwindcss` | **4.3.3** | `devDependencies` |
| `@tailwindcss/postcss` | **4.3.3** | `devDependencies` |

Nothing else. **`@tailwindcss/typography` was NOT installed** — still parked in the map's dependency
queue awaiting the user's sign-off. Ticket 13 must ask before reaching for `prose`.

No `tailwind.config.*` exists and none should be created. New file: `postcss.config.mjs`
(`@tailwindcss/postcss` only — no `autoprefixer`, no bare `postcss`).

### Files

| Path | State |
|---|---|
| `src/app/(frontend)/globals.css` | **new** — the only Tailwind entry point; carries the whole `@theme` block and a DO-NOT-MOVE-THIS banner |
| `src/app/(frontend)/styles.css` | **deleted** |
| `src/app/(frontend)/layout.tsx` | rewritten — the dark shell; the **only** file that imports `globals.css` |
| `src/app/(frontend)/page.tsx` | rewritten — **temporary** design-system reference page, no Payload calls (see *Notes for ticket 11*) |
| `src/fonts.ts` | **new** — `Instrument_Serif` + `Inter`, `variable` option, plus a `fontClassNames` convenience export |
| `postcss.config.mjs` | **new** |
| `src/components/{cn,Container,Section,Text,Button,Icon,Header,Footer,index}.ts(x)` | **new** |

`src/app/(payload)/**` was not touched at all (`git status` on that path is clean).

### Tokens — final names

All in the one `@theme` block in `src/app/(frontend)/globals.css`, copied from the prototype
essentially verbatim. **Never hardcode a hex value in a component.**

Surfaces (`bg-*`/`border-*`): `ink-950 #0A0A0B` (page) · `ink-900 #101014` (elevated) ·
`ink-850 #16161B` (card) · `ink-800 #1F1F26` (hairline) · `ink-700 #2E2E37` (hairline, stronger).

Text (`text-*`): `paper #F4F2EF` · `muted #9C9CA6` · **`faint #7A7A84`**.

Accent: `signal #FF3B2F` · `signal-hi #FF5B4F` (hover) · `signal-lo #E22A1E` (pressed).

Type (`text-<name>`, each carrying its own line-height/letter-spacing — so **never** pair these with
`leading-*`/`tracking-*`): `eyebrow` · `display` · `h1` · `h2` · `h3` · `lede` · `body` · `small`.

Fonts: `font-display` (Instrument Serif) · `font-sans` (Inter). Bridged in `@theme inline` from the
loader variables `--font-instrument-serif` / `--font-inter`, whose names deliberately differ from the
theme variable names. **Verified live, not assumed:** computed `h1` font-family is
`"Instrument Serif", "Instrument Serif Fallback", ui-serif, Georgia, serif` and body is
`Inter, "Inter Fallback", …` — the bridge is not the silent circular-reference failure.

Layout — named so they compile to real utilities rather than loose CSS vars:

| Token | Utility | Value |
|---|---|---|
| `--spacing-section` | `py-section` | `clamp(4.5rem, 11vh, 9rem)` |
| `--spacing-section-tight` | `py-section-tight` | `clamp(2.5rem, 6vh, 4rem)` |
| `--spacing-gutter` | `px-gutter` | `clamp(1.25rem, 4vw, 4rem)` |
| `--container-page` | `max-w-page` | `75rem` |
| `--container-measure` | `max-w-measure` | `42rem` |
| `--breakpoint-xs` | `xs:*` | `23.4375rem` (= exactly 375px) |

Plus, per research 05: `color-scheme: dark` on `:root`, `@source not '../(payload)'`,
`@custom-variant dark (&)` as the safety net, and `::selection` / `:focus-visible` base rules.
**Zero `dark:` variants are authored, there is no `dark` class and no `data-theme`** — confirmed at
runtime: `darkClassPresent: false`, `dataTheme: null`, `colorScheme: "dark"`.

### Primitive APIs — use these, do not reinvent

Import from the barrel: `import { Section, Container, Heading, Eyebrow, Lede, Body, Accent, Link, Button, Icon, Measure, cn } from '@/components'`.

Every primitive is a **server component**. Nothing in `src/components/` carries `"use client"`, and
the mobile nav is a native `<details>` specifically to keep it that way.

- **`Section`** — the vertical unit; one block = one `Section`.
  `{ as?: 'section'|'div'|'header'|'footer'; spacing?: 'default'|'tight'|'none'; rule?: boolean;
  contained?: boolean; width?: 'page'|'measure'; className?; containerClassName?; id? }`.
  `spacing="default"` is the site rhythm; `rule` draws the top hairline (`border-ink-800`);
  `contained={false}` skips the inner `Container` for full-bleed hairline rows that supply their own.
- **`Container`** — horizontal frame only. `{ as?; width?: 'page'|'measure'; className?; id? }`.
  Owns `px-gutter` + `mx-auto`. This is why nothing overflows at 375px.
- **`Measure`** — `mx-auto max-w-measure` with **no** gutter, for nesting inside a `page` Container.
- **`Heading`** — `{ as?: 'h1'|'h2'|'h3'|'h4'|'p'|'span'|'div'; size?: 'display'|'h1'|'h2'|'h3' }`.
  Level and size are separate props on purpose. Defaults `as="h2" size="h2"`.
- **`Eyebrow`** — `{ as?: 'p'|'span'|'div'|'dt' }`. `text-eyebrow uppercase text-faint`.
- **`Lede`** — `{ as?: 'p'|'div' }`. `text-lede text-muted`.
- **`Body`** — `{ as?: 'p'|'div'|'span'|'dd'; tone?: 'muted'|'paper'|'faint' }`, default `muted`.
- **`Accent`** — the one accented word in a heading; renders `<em class="text-signal not-italic">`.
- **`Button`** / **`Link`** — share `variant` and `size`.
  `variant: 'accent' | 'ghost' | 'nav' | 'quiet'` (default `accent` for Button, **`quiet` for Link**),
  `size: 'md' | 'sm'` (`md` = the prototype pill, `px-8 py-4`).
  - `accent` — the red pill. **`text-ink-950` on `bg-signal`.** Measured in the built page:
    `bg rgb(255,59,47)` / `color rgb(10,10,11)`. Dark-on-red is 5.58:1; white-on-red is 3.18:1 and
    FAILS. Do not "fix" this to white.
  - `ghost` — outlined pill, `border-ink-700` lifting to `border-faint`.
  - `nav` — **added beyond the brief's two variants** because header/footer links needed
    `text-muted → text-paper` and faking it with a `className` would collide with `quiet`'s
    `text-signal` (see `cn` caveat below).
  - `quiet` — the inline accented text link ("Enquire", "All work →").
  - `nav` and `quiet` take no padding. `buttonClassName({variant,size,className})` is exported for a
    one-off element that must wear the same treatment.
  - `Link` picks `next/link` for in-app paths and a plain `<a>` for absolute/`mailto:`/`tel:`/`#`, or
    when `external` is passed. **Use `external` for `/admin`** — it lives in the other root layout, and
    the plain anchor guarantees the full document load.
  - Full-width-then-auto is layout, not identity: pass `className="w-full justify-center xs:w-auto"`.
- **`Icon`** — `{ name: IconName; size?: number (24); strokeWidth?: number (1.5); label?: string; className? }`.
  Decorative by default (`aria-hidden`); pass `label` to get `role="img" aria-label`.
  An **explicit static map** of the twelve names to twelve named `lucide-react` imports — no
  `DynamicIcon`, no indexing the aggregate `icons` map. `ICON_NAMES` is exported as a `const` tuple and
  `IconName` is derived from it, so the map is exhaustive by type: adding a name without a component
  is a compile error. All twelve export names verified against the installed `lucide-react@1.28.0`
  d.ts: `Compass Target Type Layers PenTool LayoutGrid Monitor Sparkles Route GitBranch Megaphone Boxes`.
- **`cn(...)`** — a 3-line join-and-filter. **Not `clsx` + `tailwind-merge`** (both would need the
  user's sign-off). Consequence: conflicting utilities are resolved by CSS source order, not
  last-wins. Every primitive puts its own classes first and the caller's `className` last. For a real
  conflict, pass the variant prop — don't fight it with a class. This is why `nav` exists and why the
  wordmark in `Header`/`Footer` uses a bare `next/link` rather than `Link`.

`Header` / `Footer` — **presentational only, prop types declared locally** (`HeaderProps`,
`HeaderNavItem`, `FooterProps`, `FooterColumn`, `FooterLink`). Nothing is imported from
`payload-types.ts`. See *Notes for ticket 13*.

### /admin survived — the evidence

Checked at `http://localhost:3020` (port 3020 as instructed; both servers stopped afterwards, 3000 /
3010 / 4317 untouched). Checked in **dev** and again against **`next build` + `next start`**, because
research 05 warns CSS ordering can differ between the two.

- **Visually native.** Payload wordmark, field labels with red required asterisks, bordered inputs,
  solid dark Login button, underlined "Forgot password?". Screenshots taken at 1440 and 375.
- **Computed styles are Payload's own, not Preflight-mangled:** Login button
  `bg rgb(47,47,47)` / `color rgb(255,255,255)` / `radius 3px` / `padding 8px 16px`; email input
  `bg #FFF` / `border 1px solid rgb(221,221,221)` / `radius 3px` / `padding 8px 15px`; label
  `13px`, Payload's `-apple-system` stack. #8878's symptom was exactly unstyled Payload buttons.
- **No frontend stylesheet is attached to `/admin`.** Enumerated `document.styleSheets` rule by rule:
  `tailwindTokensPresent: false` (searched for `--color-signal`, `--color-ink-950`,
  `--spacing-section`), `preflightPresent: false`. 188 CSS rules, all Payload's.
- **`<style>@layer payload-default, payload;</style>` is still the first thing in `<head>`**, and
  `<html data-theme="light">` — Payload's own theme handling is untouched by our `color-scheme: dark`.
- **Zero console errors on `/admin`.**
- **Grep gate passes: there is no `src/app/layout.tsx`**, and `grep -rn "globals.css"` across `src/`
  finds exactly one real import — `src/app/(frontend)/layout.tsx:15`. Nothing in `(payload)` references it.
- `pnpm build` succeeds. TypeScript clean: `tsc --noEmit` → **No errors found** across the repo.
  `lucide-react`'s missing `exports` field caused no dev-vs-build divergence, because the `Icon` map
  uses **root** named imports only — no subpath is imported anywhere.

### 375px — measured, not eyeballed

Walked **every** element's `getBoundingClientRect()` against `document.documentElement.clientWidth`
in headless Chromium (Playwright, already in the repo) against the **production build**:

| Viewport | Elements walked | `clientWidth` | `scrollWidth` | Horizontally scrollable | Offenders |
|---|---|---|---|---|---|
| 320 | 211 | 320 | 320 | no | **0** |
| **375** | **211** | **375** | **375** | **no** | **0** |
| 390 | 211 | 390 | 390 | no | **0** |
| 768 | 211 | 768 | 768 | no | **0** |
| 1024 | 211 | 1024 | 1024 | no | **0** |
| 1440 | 211 | 1440 | 1440 | no | **0** |

One element is excluded per pass and the exclusion is counted so it stays auditable: the `sr-only`
skip link, which Tailwind parks at 1×1 with `clip-path: rect(0 0 0 0)` at `left: -1px`. It cannot
produce a scrollbar — proven independently by `scrollWidth === clientWidth`.

Also verified at 375px, by measurement rather than by "it has `sm:` classes":

- **Nav collapse.** Inline `<nav aria-label="Primary">` computes `display: none` below `sm`; the
  `<details>` disclosure is present, closed, labelled "Menu". Clicking it opens a full-width panel at
  exactly `left 0 → right 375`, and re-running the full bounding-box walk **while the panel is open**
  still yields **0 offenders**. At 1440 the inverse holds: `details` is `display: none`, inline nav is
  `flex`.
- **Type scale reduction** is intrinsic — every heading size is a `clamp()`, so there is no
  responsive-type class to forget. `h1` computes `108px` at 1440 (the `6.75rem` ceiling).
- **Section padding collapse** is likewise a `clamp()` against `vh`.
- **`xs:` compiles and fires at exactly 375px** — the hero's two pills sit side by side at 375 and
  stack below it.
- **Skip-to-content works.** One `Tab` from load focuses `<a href="#main">`, which leaves `sr-only`
  and paints on-screen at `16,16` / `133×40`.

### Contrast — re-confirmed against the built page, not re-picked

`--color-faint` resolves to `#7a7a84` and the eyebrow computes `rgb(122,122,132)` — **not darkened**
(`#67676F` was 3.53:1 and failed AA). `--color-signal` resolves to `#ff3b2f`. The accent pill is
dark-on-red as measured above. The skip link and `::selection` also use `text-ink-950` on signal.

### Deviations, and one thing left undone

1. **`(payload)/custom.scss` was NOT converted to `.css`.** The "Carried in from research" block above
   asks for this, but converting it means editing a file inside `src/app/(payload)/**`, which this
   session was told to leave strictly alone (`(payload)/layout.tsx` is generated and marked DO NOT
   MODIFY, and it is the file that imports `./custom.scss`). **Left as `.scss`, 0 bytes, untouched.**
   This is harmless today — research 05's Sass concern only bites if Tailwind is ever put *into* the
   admin stylesheet, which it is not. Whoever owns `(payload)` next should rename `custom.scss` →
   `custom.css` and fix the one import line in `(payload)/layout.tsx`. Recording it so it isn't lost.
2. **A `nav` variant was added** to `Button`/`Link` beyond the briefed accent + ghost. Reason under
   the `cn` caveat above.
3. **`page.tsx` is a temporary reference page** and reads nothing from Payload.

### Notes for ticket 11 (routes / blocks)

- Compose pages from `Section` + `Container`, one `Section` per block. Use `rule` for the hairline
  between stacked blocks; use `contained={false}` for the `caseStudyShowcase` `index` treatment where
  rows run full-bleed and each row supplies its own `Container`.
- `src/app/(frontend)/page.tsx` is **yours to replace**. It currently renders the split hero, ledger
  services, index work rows and the statement CTA using only the primitives — read it as a worked
  example of the approved layouts before writing the real blocks.
- The temporary page links to `/work` and `/contact`, which do not exist yet, so Next's prefetch logs
  two `404` console errors at narrow viewports. They vanish once those routes exist. At 390px and
  wider there were **zero** console errors. Nothing to fix in the design system.
- Do **not** add `dark:` anywhere, and do not import `globals.css` from a page or component.

### Notes for ticket 13 (globals wiring, rich text)

- `Header` and `Footer` already accept everything they need as props. The wiring is confined to the
  two literals `HEADER` and `FOOTER` in `src/app/(frontend)/layout.tsx`, each marked
  `TODO(ticket 13)` — swap them for `payload.findGlobal({ slug: 'header' | 'footer' })` and map the
  documents onto `HeaderProps` / `FooterProps` (or widen those types). **No component file needs to
  change.** Note the `footer` global as generated carries `navItems` with a
  `type: 'custom' | 'reference'` shape, so the mapping is a real transform, not a spread.
- `Icon` declares its twelve-value union locally as `ICON_NAMES` / `IconName`. Assert it agrees with
  the generated `services.icon` select union — a `satisfies` check is the intended form, and the
  comment in `src/components/Icon.tsx` says so.
- `@tailwindcss/typography` is still **not** installed and still needs the user's sign-off. The
  zero-dependency alternative recorded in research 05 is hand-written `@layer base` rules in
  `globals.css` keyed off the existing `--text-*` tokens.
