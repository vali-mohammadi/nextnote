# Tailwind alongside the Payload admin panel

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

How do we run Tailwind on `(frontend)` without leaking it into the `(payload)` admin panel?

1. **Tailwind version.** v4 (CSS-first, `@import "tailwindcss"`, `@theme`) or v3 (`tailwind.config.ts` + `content` globs)? Determine what the Payload community and docs currently recommend against Payload 3, and what the scaffold ships (cross-reference the scaffold research ticket).
2. **Isolation.** Both route groups share one root. Tailwind's preflight/base reset will style the admin panel if the stylesheet is imported globally. Establish the accepted approach — importing the Tailwind stylesheet only in `(frontend)/layout.tsx`, scoping `content` globs to `src/app/(frontend)` and `src/blocks`/`src/components`, disabling preflight, or a `@layer`/`@source` strategy on v4.
3. Whether Payload's own admin CSS needs anything to stay intact, and where the admin stylesheet import lives in the scaffold.
4. **Dark-first setup.** The design is dark by default (not a toggle). Cleanest way to express that — a `dark` class on `<html>` in the frontend layout, or just author dark values as the base palette with no `dark:` variants at all. Recommend one.
5. Where to define the accent colour and type scale as tokens so the design system ticket has a single source of truth (`@theme` block on v4 vs `theme.extend` on v3).
6. Font loading via `next/font` and how that interacts with Tailwind's font-family tokens.

Recommend a concrete setup with file paths.

## Answer

Findings: [05-tailwind-payload-admin-coexistence](../research/05-tailwind-payload-admin-coexistence.md)

1. **Tailwind v4** (`tailwindcss` + `@tailwindcss/postcss`, currently 4.3.3). CSS-first, no `tailwind.config.*`. Payload's own `website` template runs v4, and Next 16's CSS docs teach v4 as the default. **The blank template ships no Tailwind at all** — nothing to un-wire.
2. **Isolation = scoped stylesheet import.** One entry point, `src/app/(frontend)/globals.css`, imported from exactly one file, `src/app/(frontend)/layout.tsx`. `(payload)` and `(frontend)` are separate root layouts, so `/admin` never loads it; crossing between them forces a full page load, which closes Next's documented "stylesheets aren't removed on navigation" hole. **Do not** disable Preflight, wrap Tailwind in `@layer payload-default`, or add a top-level `src/app/layout.tsx` — that last one is the real footgun. Source scoping is hygiene, not isolation: one `@source not '../(payload)'` line (verified: parenthesised paths need no escaping). Rejected `source(none)` — a forgotten dir silently drops utilities.
3. **The admin needs nothing.** `(payload)/layout.tsx` already imports `@payloadcms/next/css` (→ `dist/prod/styles.css`) and `./custom.css`; it is generated and marked DO NOT MODIFY. Leave `custom.css` empty and `.css`, never `.scss`. Payload declares `@layer payload-default, payload;` in the admin `<head>` — Tailwind's later-declared `base` layer would outrank all of it, which is exactly why issue #8878's buttons went unstyled.
4. **Dark-first: author dark values as the base palette. No `dark:` variants, no `dark` class, no `data-theme`.** With no toggle a `dark` class is conditionality that can never be false — it doubles the token surface and half of it rots unseen. Worse, Tailwind's default `dark:` is `prefers-color-scheme`, so any stray variant would apply to *some* visitors only. Instead add `color-scheme: dark` on `:root` (the one thing a `dark` class wouldn't do — dark scrollbars/form controls), plus optional `@custom-variant dark (&)` so a copied-in `dark:` degrades uniformly. The website template's `data-theme` pattern exists only because it ships a toggle; we don't.
5. **Tokens: the `@theme` block in `src/app/(frontend)/globals.css`** — one `--color-accent`, `--text-*` with paired `--…--line-height`/`--…--letter-spacing`, `--breakpoint-xs: 23.4375rem` for the 375px floor. That block is ticket 12's single source of truth.
6. **`next/font` via the `variable` option**, defined once in `src/fonts.ts`, applied as `className` on `<html>` in the frontend layout, bridged with `@theme inline { --font-sans: var(--font-inter) }`. The font-loader variable name must differ from the theme variable name or it's circular and silently dead. Calling the loader in `(frontend)/layout.tsx` also keeps preload off admin routes.

Full file contents (postcss config, stylesheet, `fonts.ts`, layout), verification gates, and a documented-vs-inferred table are in the findings file. The stylesheet was compiled against Tailwind 4.3.3 outside this repo; nothing was installed here.
