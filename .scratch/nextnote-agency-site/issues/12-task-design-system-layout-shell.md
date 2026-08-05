# Design system and layout shell

Type: task
Status: open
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
