# Research: Tailwind alongside the Payload admin panel

Ticket: [05-research-tailwind-payload-admin-coexistence](../issues/05-research-tailwind-payload-admin-coexistence.md)
Date: 2026-08-05
Method: current primary sources only (Payload template source at the exact branch `create-payload-app` downloads, Payload docs source, Tailwind docs, Next.js docs), plus a local Tailwind 4.3.3 compile harness to empirically settle the glob/variant questions. Nothing was installed into this repo.

**Versions pinned at time of research**

| Package | Latest | Note |
| --- | --- | --- |
| `payload` / `create-payload-app` / `@payloadcms/db-sqlite` | `3.87.0` | npm dist-tag `latest` |
| `tailwindcss` / `@tailwindcss/postcss` | `4.3.3` | npm dist-tag `latest` |
| `next` (blank template pin) | `16.2.6` | from the template's own `package.json` |
| `@tailwindcss/typography` | `0.5.20` | only if we ever render Lexical prose with it |

---

## TL;DR — the recommendation

1. **Tailwind v4.** Not v3. Payload's own first-party `website` template is on `tailwindcss ^4.1.18` with `@tailwindcss/postcss`, and Next.js's own CSS docs teach v4 as the default (v3 is now a separate legacy guide). No `tailwind.config.ts` at all.
2. **Isolation = scoped stylesheet import.** One Tailwind entry point, `src/app/(frontend)/globals.css`, imported from exactly one file: `src/app/(frontend)/layout.tsx`. `(payload)` never sees it, so Preflight never reaches `/admin`. Do **not** disable Preflight; the frontend wants it. Add one `@source not '../(payload)'` line as hygiene, not as the isolation mechanism.
3. **Payload's admin CSS needs nothing.** `src/app/(payload)/layout.tsx` already imports `@payloadcms/next/css` and `./custom.css`. That file carries a "DO NOT MODIFY" banner — leave both alone.
4. **Dark-first: author dark values as the base palette. No `dark` class on `<html>`, no `dark:` variants anywhere.** Plus `color-scheme: dark` on `:root`, which is the one thing a `dark` class would not have given us. Reasoning in §4.
5. **Tokens live in the `@theme` block of `src/app/(frontend)/globals.css`.** That single block is the design system's source of truth — accent, palette, type scale, the 375px breakpoint.
6. **`next/font` via the `variable` option**, wired into Tailwind with `@theme inline { --font-sans: var(--font-inter) }`, exactly as the Next.js font docs prescribe.

Full file contents in §7. Verified to compile in §8.

---

## 0. Ground truth: what the blank template actually ships

**Documented.** `create-payload-app` resolves templates from a hard-coded list where every starter URL ends `#3.x`, and downloads `https://codeload.github.com/payloadcms/payload/tar.gz/3.x` — so the tree that lands is the **`3.x` branch**, not `main`, not the release tag.

- [`packages/create-payload-app/src/lib/templates.ts`](https://github.com/payloadcms/payload/blob/v3.87.0/packages/create-payload-app/src/lib/templates.ts) — `url: 'https://github.com/payloadcms/payload/templates/blank#3.x'`
- [`packages/create-payload-app/src/lib/download-template.ts`](https://github.com/payloadcms/payload/blob/v3.87.0/packages/create-payload-app/src/lib/download-template.ts) — `const branchOrTag = template.url.split('#')?.[1] || 'latest'`

Root of `templates/blank` on `3.x` — **no `tailwind.config.*`, no `postcss.config.*`, no `components.json`:**

```
.env.example  .gitignore  .npmrc  .prettierrc.json  .vscode/  .yarnrc
Dockerfile  README.md  docker-compose.yml  eslint.config.mjs
next.config.ts  package.json  playwright.config.ts  src/
test.env  tests/  tsconfig.json  vitest.config.mts  vitest.setup.ts
```

`src/app/`:

```
src/app/(frontend)/layout.tsx
src/app/(frontend)/page.tsx
src/app/(frontend)/styles.css      <- hand-written plain CSS, ~180 lines
src/app/(payload)/admin/           <- [[...segments]] route + importMap.js
src/app/(payload)/api/
src/app/(payload)/custom.css       <- ships EMPTY (zero bytes)
src/app/(payload)/layout.tsx       <- auto-generated, "DO NOT MODIFY" banner
```

Its `package.json` dependencies contain **no `tailwindcss` and no `@tailwindcss/postcss`**. Engines: `node: ^18.20.2 || >=20.9.0`, `pnpm: ^9 || ^10 || ^11`.

> **Answer to sub-question 1, part two: the blank template ships no Tailwind at all.** We add it ourselves. This is good news — nothing to un-wire, and no v3-era config file to inherit.

**Documented.** The two layouts, verbatim from `3.x`:

`src/app/(frontend)/layout.tsx` — imports `./styles.css`, renders its own `<html>`/`<body>`:

```tsx
import React from 'react'
import './styles.css'

export const metadata = { /* ... */ }

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
```

`src/app/(payload)/layout.tsx` — imports the admin CSS and `./custom.css`, delegates `<html>`/`<body>` to Payload:

```tsx
/* THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD. */
/* DO NOT MODIFY IT BECAUSE IT COULD BE REWRITTEN AT ANY TIME. */
import config from '@payload-config'
import '@payloadcms/next/css'
// ...
import { importMap } from './admin/importMap.js'
import './custom.css'
// ...
const Layout = ({ children }: Args) => (
  <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
    {children}
  </RootLayout>
)
export default Layout
```

The blank template links to the admin with a plain anchor, not `next/link` — `src/app/(frontend)/page.tsx` line 35: `href={payloadConfig.routes.admin}`. Keep it that way (see §9).

---

## 1. Tailwind version: **v4**

**Documented — strongest evidence is Payload's own template.** `templates/website` at `v3.87.0`:

- [`templates/website/package.json`](https://github.com/payloadcms/payload/blob/v3.87.0/templates/website/package.json) — `devDependencies`: `tailwindcss: ^4.1.18`, `@tailwindcss/postcss: ^4.1.18`, `@tailwindcss/typography: ^0.5.19`, `postcss: ^8.4.38`
- [`templates/website/postcss.config.js`](https://github.com/payloadcms/payload/blob/v3.87.0/templates/website/postcss.config.js) — `plugins: { '@tailwindcss/postcss': {} }` (the v4 plugin; there is no `tailwindcss` PostCSS plugin entry and no `autoprefixer` in the plugin list)
- [`templates/website/src/app/(frontend)/globals.css`](https://github.com/payloadcms/payload/blob/v3.87.0/templates/website/src/app/(frontend)/globals.css) — opens `@import 'tailwindcss';` and uses `@theme`, `@theme inline`, `@custom-variant`, `@plugin`, `@source inline(...)`, `@variant`

A residual `tailwind.config.mjs` survives in that template, but it is **not** a v3 config: it is pulled in explicitly with `@config '../../../tailwind.config.mjs'` and contains only `theme.extend.typography` overrides for the typography plugin. That is the v4 escape hatch for JS-only plugin config, not the v4 setup model.

**Documented — Next.js's position.** [nextjs.org/docs/app/getting-started/css](https://nextjs.org/docs/app/getting-started/css) (v16.3.0 docs) teaches only the v4 install — `pnpm add -D tailwindcss @tailwindcss/postcss`, `postcss.config.mjs` with `'@tailwindcss/postcss': {}`, `@import 'tailwindcss';` — and relegates v3 to a separate page reachable via *"If you need broader browser support for very old browsers, see the Tailwind CSS v3 setup instructions."*

**Documented — the one real cost of v4.** [tailwindcss.com/docs/compatibility](https://tailwindcss.com/docs/compatibility): v4 targets **Chrome 111, Safari 16.4, Firefox 128**. Also: *"Tailwind CSS v4.0 is a full-featured CSS build tool designed for a specific workflow, and is not designed to be used with CSS preprocessors like Sass, Less, or Stylus."*

**Verdict.** v4. The browser floor (all three released by mid-2024) is irrelevant for an agency marketing site, and v4 is what Payload's own team ships against Payload 3. The Sass warning is a non-issue for us precisely because of the isolation design: Tailwind never enters the admin stylesheet, and the blank template's admin file is `custom.css`, not `.scss`. **Do not rename it to `.scss`.**

---

## 2. Isolation: scoped stylesheet import in `(frontend)/layout.tsx`

### 2a. Why the leak happens at all (mechanism)

**Documented.** Payload wraps all its CSS in cascade layers and declares the layer order from an inline `<style>` in the admin `<head>`. From [`packages/next/src/layouts/Root/index.tsx`](https://github.com/payloadcms/payload/blob/v3.87.0/packages/next/src/layouts/Root/index.tsx):

```tsx
return (
  <html data-theme={theme} dir={dir} lang={languageCode} suppressHydrationWarning={...} {...htmlProps}>
    <head>
      <style>{`@layer payload-default, payload;`}</style>
    </head>
    <body>
      {/* ... */}
      <div id="portal" />
    </body>
  </html>
)
```

And [the docs](https://payloadcms.com/docs/admin/customizing-css) confirm the intent: *"All Payload CSS is encapsulated inside CSS layers under `@layer payload-default`. Any custom css will now have the highest possible specificity. We have also provided a layer `@layer payload` if you want to use layers and ensure that your styles are applied after payload."*

**Inferred (mechanistic, from the CSS cascade + the above).** Tailwind v4's `@import "tailwindcss"` expands to `@layer theme, base, components, utilities;` followed by layered imports ([tailwindcss.com/docs/preflight](https://tailwindcss.com/docs/preflight)). Cascade layers are ordered by first declaration, and later-declared layers win. If Tailwind's stylesheet were also loaded on `/admin`, its layer names would be appended *after* `payload-default, payload`, so Tailwind's `base` layer (Preflight) would outrank **every** Payload style — not just tie with it. That is exactly the reported failure mode.

**Documented — confirmed by a Payload maintainer.** [payloadcms/payload#8878](https://github.com/payloadcms/payload/issues/8878) is the canonical thread. `@paulpopus`:

> "Did some testing and unfortunately it's basically always going to be the case that something will break when injecting new resets."

and, on the workaround for people who *want* Tailwind inside the admin:

> "You can leave preflight enabled and then just dont import the `@tailwind base;` import in your css file for payload. These styles are always going to interfere with Payload because those are style resets applied to elements themselves, what you want is just the components and utilities"

The reporter also found that wrapping Tailwind in `@layer payload-default` is not enough, because Payload's own `h1/h2/h3` rules live in that layer and get outranked from within it.

Note the shape of every complaint in that thread: the reporter imported Tailwind into a stylesheet that the **admin layout** loads. Nobody in the thread had a leak from a `(frontend)`-only import.

### 2b. Why importing only in `(frontend)/layout.tsx` is sufficient

Three documented facts compose into the answer:

1. **Two independent root layouts.** `(payload)` and `(frontend)` are sibling route groups, each with a `layout.tsx` that owns `<html>`/`<body>` (Payload's via `RootLayout`, ours directly). [Route Groups docs](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups) list *"Defining multiple root layouts"* as a first-class use case.
2. **CSS is layout-scoped.** [nextjs.org/docs/app/getting-started/css](https://nextjs.org/docs/app/getting-started/css): *"Global styles can be imported into any layout, page, or component inside the `app` directory."* Importing in the root layout is what applies styles *"to every route in your application"* — a non-root import applies to the routes that layout wraps. `/admin` is never wrapped by `(frontend)/layout.tsx`, so `globals.css` is not in its CSS chunk. In production, *"all CSS files are automatically concatenated into many minified and code-split `.css` files, ensuring the minimal amount of CSS is loaded for a route."*
3. **The one documented hole is closed by route groups.** The same page warns: *"since Next.js uses React's built-in support for stylesheets to integrate with Suspense, this currently does not remove stylesheets as you navigate between routes which can lead to conflicts."* That would be a real risk — a client-side nav from `/` to `/admin` carrying the frontend stylesheet along. But the Route Groups doc closes it: *"**Full page load**: If you navigate between routes that use different root layouts, it'll trigger a full page reload. … This **only** applies to multiple root layouts."* A full document load cannot carry a stale stylesheet.

**Inferred.** Point 3 is the load-bearing bit and it's the reason this approach is safe rather than merely usually-safe. Belt-and-braces: link to the admin with a plain `<a href="/admin">`, which is what the blank template already does.

### 2c. What to do about `@source` / content scoping

**Documented.** [tailwindcss.com/docs/detecting-classes-in-source-files](https://tailwindcss.com/docs/detecting-classes-in-source-files): automatic detection scans the whole project, skipping `.gitignore`d files, `node_modules`, binaries, CSS files and lockfiles. `@source not "<path>"` excludes a subtree; `@import "tailwindcss" source(none);` disables auto-detection entirely so only explicit `@source` entries count.

**Empirically verified locally** (Tailwind 4.3.3, CLI, marker classes planted one per directory — see §8 for the harness):

| Setup | `(frontend)` | `(payload)` | `src/components` | `src/blocks` | repo-root file |
| --- | --- | --- | --- | --- | --- |
| `@import 'tailwindcss'` from `src/app/(frontend)/globals.css` | scanned | **scanned** | scanned | scanned | scanned |
| `+ @source not '../(payload)'` | scanned | **excluded** | scanned | scanned | scanned |
| `source(none)` + explicit `@source './src/app/(frontend)'`, `'./src/components'` | scanned | excluded | scanned | not scanned | not scanned |

Two things this settles that the docs don't spell out:

- **Parentheses in a source path are treated literally** — `@source not '../(payload)'` and `@source './src/app/(frontend)'` both work; no glob escaping needed.
- **Auto-detection's root is the project, not the stylesheet's directory** — a nested `globals.css` still picks up classes from a file at the repo root.

**Verdict: use auto-detection plus one `@source not '../(payload)'` line.** Rationale:

- Source scoping is **not** the isolation mechanism. It only controls *which class names get compiled into the frontend bundle*; it has zero effect on whether Preflight reaches `/admin`. Treating `@source` as the isolation story would be a category error.
- `source(none)` fails in the worse direction. Forget to register `src/blocks` and utilities silently vanish from the built CSS — a "why is this class doing nothing" bug that costs an hour. Auto-detection's failure mode is a handful of spurious utilities in the bundle.
- The one `@source not` line pays for itself: it stops Tailwind reading `src/app/(payload)/admin/importMap.js` and friends, which is dead weight and a source of accidental utility generation.

**Caveat (documented).** Because `.gitignore`d files are skipped, never git-ignore a directory that contains JSX with Tailwind classes.

### 2d. Rejected alternatives

| Option | Verdict |
| --- | --- |
| **Disable Preflight globally** (omit `@import 'tailwindcss/preflight.css' layer(base)`) | **No.** Preflight is what makes utility-first work — `margin: 0`, `box-sizing: border-box`, unstyled headings/lists. Killing it globally to protect a route group that never loads the stylesheet is paying for insurance we don't need. Confirmed live in the #8878 thread: *"Disabling preflights works for the admin part, but it breaks all my custom dashboard components, and frontend unfortunately."* |
| **`@layer payload-default { … tailwind … }`** | **No.** Empirically broken per #8878 — Payload's own `h1/h2/h3` are in that layer and lose to Preflight from inside it. |
| **A second, preflight-free Tailwind entry for the admin** (Payload's own [Tailwind 4 admin-theming guide](https://payloadcms.com/posts/guides/how-to-theme-the-payload-admin-panel-with-tailwind-css-4), Feb 2025 — `src/styles/payloadStyles.css` with the `preflight.css` import commented out) | **Not now.** This is the right answer *if* you want to write Tailwind classes inside custom admin components. We aren't customising the admin. Filed as the known path if that changes. |
| **`tailwindcss-scoped-preflight` plugin** (`isolateInsideOfContainer(['.useTw'])`, suggested by `@paulpopus` in #8878) | **No.** A third-party dependency (needs the user's sign-off per the map's standing preferences) solving a problem the route-group split already solves, and it's a v3-era plugin. |
| **Tailwind v3 with scoped `content` globs** | **No.** See §1. `content` globs would have the same category error as `@source`: they never controlled whether Preflight loads. |

---

## 3. What the admin needs to stay intact

**Documented.**

- **`@payloadcms/next/css` is the admin stylesheet.** In the published package, `exports['./css']` resolves to `./dist/prod/styles.css` (verified against `@payloadcms/next@3.87.0` on the npm registry; in the monorepo it points at `src/dummy.css`). It is imported from `src/app/(payload)/layout.tsx`. **Nothing to add, nothing to reorder.**
- **`src/app/(payload)/layout.tsx` is generated and marked "DO NOT MODIFY IT BECAUSE IT COULD BE REWRITTEN AT ANY TIME."** Never edit it. In particular never add a Tailwind import there — that is precisely the #8878 failure.
- **`src/app/(payload)/custom.css` ships empty and should stay empty** for this project. It is the documented hook: *"You can add your own global CSS through the root `custom.scss` file of your app."* Keep the extension as `.css` — introducing Sass would collide with Tailwind's documented "not designed to be used with CSS preprocessors" stance if we ever did put Tailwind in the admin.
- **The admin has its own dark handling.** `RootLayout` renders `<html data-theme={theme}>` and the docs state colours *"automatically adapt to theme of the Admin Panel"*. Our frontend's dark decision must not try to reach it — and with a scoped stylesheet it can't.

**Inferred.** The only genuine ways to break the admin from our side of the fence are: importing the Tailwind stylesheet from `(payload)/*`; adding a top-level `src/app/layout.tsx` that imports it (which would wrap *both* groups and is the single most likely way to shoot ourselves in the foot); or putting Tailwind in `custom.css`. Guard: the comment at the top of `globals.css` in §7, and a grep gate in §8.

---

## 4. Dark-first — **decided: dark values as the base palette, no `dark:` variants, no `dark` class**

The site is dark by default with no toggle. The decision:

> **Author the dark palette as the base palette.** Zero `dark:` variants in the codebase. No `dark` class or `data-theme` attribute on `<html>`. Add `color-scheme: dark` to `:root` in `@layer base`.

**Reasoning.**

1. **A `dark` class only earns its keep if something is conditioned on it.** With no toggle there is no second theme, so every `dark:` variant would be permanently true — conditionality that can never be false. That doubles the token surface (a light value nobody sees, and the dark value everybody sees), and the invisible half rots immediately. Tailwind's own [theme docs](https://tailwindcss.com/docs/theme) put it plainly: `@theme` is for values that *"map directly to a utility class"*. `bg-ink` meaning "the page background" is a truthful token; `bg-white dark:bg-ink` is a lie about what the site is.
2. **It removes a whole class of bug.** [Tailwind's dark-mode docs](https://tailwindcss.com/docs/dark-mode): *"By default this uses the `prefers-color-scheme` CSS media feature."* So with no override, any `dark:` utility that sneaks in from a copied snippet applies **only to visitors whose OS is in dark mode** — a silent, per-visitor visual split on a site that has exactly one look. Not authoring `dark:` at all makes that unreachable.
3. **The one thing a `dark` class would *not* have given us, we still need: `color-scheme: dark`.** This is what makes the UA render scrollbars, form controls, `input` autofill and the spellcheck underline dark. It's a plain CSS declaration in `@layer base`, and it is scoped to the frontend stylesheet, so it never touches `/admin`.
4. **Precedent, and where it diverges.** Payload's `website` template *does* use `@custom-variant dark (&:is([data-theme='dark'] *))` with full light+dark token sets — because it ships a real theme **toggle** (`InitTheme`, a `Providers/Theme` tree, and the `html { opacity: 0 }` flash-guard). We have no toggle, so we inherit none of that machinery. Adopting the attribute pattern would mean importing the cost without the feature.

**One optional safety net (inferred, recommended).** Add `@custom-variant dark (&);` to the stylesheet. This redefines `dark:` to be unconditional, so if a `dark:` utility does get copied in from a shadcn/AI-generated snippet, it applies to everyone rather than only dark-OS visitors — turning a silent per-visitor split into an obvious, uniform result. Verified locally: `dark:text-accent` compiles to a plain `.dark\:text-accent { … }` with no wrapping media query or selector. Costs one line; keeps the failure mode boring.

---

## 5. Where design tokens live

**Single source of truth: the `@theme` block in `/Users/kave/Repos/nextnote-poc/src/app/(frontend)/globals.css`.** No `tailwind.config.ts`. No `theme.extend`.

**Documented** ([tailwindcss.com/docs/theme](https://tailwindcss.com/docs/theme)) — the namespaces the design-system ticket will use:

| Namespace | Generates |
| --- | --- |
| `--color-*` | `bg-*`, `text-*`, `border-*`, `ring-*`, … |
| `--font-*` | `font-sans`, `font-mono`, `font-<name>` |
| `--text-*` | `text-<name>`; supports paired `--text-<name>--line-height`, `--…--letter-spacing`, `--…--font-weight` |
| `--breakpoint-*` | responsive variants (`xs:*`) |
| `--spacing-*` | `p-*`, `m-*`, `gap-*`, `h-*`, … |
| `--radius-*`, `--shadow-*`, `--ease-*`, `--animate-*` | as named |

Guidance the design ticket should follow:

- **The accent colour is one token, `--color-accent`** (plus `--color-accent-hover`). The map calls for *one* strong accent — one token enforces it. `--color-accent` yields `bg-accent`/`text-accent`/`border-accent` with no config.
- **`@theme` vs `:root`, documented:** *"Use `@theme` when you want a design token to map directly to a utility class, and use `:root` for defining regular CSS variables that shouldn't have corresponding utility classes."* So: palette, type scale, breakpoints, section rhythm → `@theme`. One-off computed values → `:root`.
- **`@theme inline` only for variables that reference other variables** — i.e. the `next/font` bridge (§6). Documented: *"Using the `inline` option, the utility class will use the theme variable value instead of referencing the actual theme variable … Without using `inline`, your utility classes might resolve to unexpected values because of how variables are resolved in CSS."*
- **The 375px floor from the map becomes `--breakpoint-xs: 23.4375rem`** (375px ÷ 16). Verified to emit an `xs:` variant.
- **`@theme` must be top level** — *"required to be defined top-level and not nested under other selectors or media queries."*

---

## 6. `next/font` × Tailwind font tokens

**Documented, and Next.js documents this exact pairing.** From [nextjs.org/docs/app/api-reference/components/font](https://nextjs.org/docs/app/api-reference/components/font), section *"With Tailwind CSS"*:

```tsx
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' })
const roboto_mono = Roboto_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-roboto-mono' })

<html lang="en" className={`${inter.variable} ${roboto_mono.variable} antialiased`}>
```

```css
@import 'tailwindcss';

@theme inline {
  --font-sans: var(--font-inter);
  --font-mono: var(--font-roboto-mono);
}
```

The `variable` option *"define[s] the CSS variable name to be used"*. Three mechanics that matter:

1. **The `next/font` variable name must differ from the Tailwind theme variable name.** `--font-sans: var(--font-sans)` is circular and silently dead. Use distinct source names (`--font-inter`) and map them.
2. **The variable is delivered by a `className` on `<html>`**, not by a stylesheet — hence `@theme inline`, so `.font-sans` emits `font-family: var(--font-inter)` directly. Verified locally: the compiled rule is exactly `.font-sans { font-family: var(--font-inter); }`.
3. **Preload scope is per-layout, documented:** *"If it's the root layout, it is preloaded on all routes."* Calling the font loader in `(frontend)/layout.tsx` scopes preloading to the frontend — the admin doesn't pay for our fonts. Another reason not to hoist fonts into a shared top-level layout.

Also documented: *"Use an underscore (_) for font names with multiple words"*, and multi-place reuse belongs in a single font-definitions module so each face is instantiated once. Hence `src/fonts.ts` below.

**Inferred.** The website template writes the same bridge as non-`inline` `@theme { --font-sans: var(--font-geist-sans) }`. Both work here because `:root` *is* `<html>`, which is where `next/font` puts the variable. Follow the Next.js + Tailwind docs and use `@theme inline` — it is the documented form for variable-referencing theme values.

---

## 7. The concrete setup — real file contents

Paths assume the blank template scaffolded at the repo root (ticket 09).

### 7.1 Dependencies

```bash
pnpm add -D tailwindcss @tailwindcss/postcss
```

Both are implied by the brief's "Tailwind for styling" and need no extra sign-off. Nothing else — no `autoprefixer` (v4's PostCSS plugin handles prefixing), no `postcss` (transitively present), no `@tailwindcss/typography` unless the Lexical renderer ticket asks for it.

### 7.2 `/Users/kave/Repos/nextnote-poc/postcss.config.mjs` — new

```js
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}

export default config
```

### 7.3 `/Users/kave/Repos/nextnote-poc/src/app/(frontend)/globals.css` — new (delete `src/app/(frontend)/styles.css`)

The single Tailwind entry point and the single home of design tokens. Palette/scale values below are a working dark-first starting set for the design-system ticket (12) to refine — the *structure* is the finding, the exact oklch values are not.

```css
/* Tailwind v4 entry point for the (frontend) route group ONLY.
 *
 * NEVER import this from src/app/(payload)/*, and never create a top-level
 * src/app/layout.tsx that imports it: Tailwind's Preflight resets element
 * styles, and Payload's admin CSS (@layer payload-default) depends on the
 * browser defaults Preflight removes. See
 * .scratch/nextnote-agency-site/research/05-tailwind-payload-admin-coexistence.md
 */
@import 'tailwindcss';

/* Hygiene only, not the isolation mechanism: keep the generated admin tree out
 * of class detection so it can't contribute stray utilities to the bundle. */
@source not '../(payload)';

/* The site is dark, full stop — there is no toggle. Dark values ARE the base
 * palette and no `dark:` variants are authored. This redefinition makes `dark:`
 * unconditional so a variant copied in from a snippet applies to everyone
 * instead of only visitors whose OS is in dark mode. */
@custom-variant dark (&);

/* next/font delivers these on <html> via a className, so they must be `inline`. */
@theme inline {
  --font-sans: var(--font-inter);
  --font-mono: var(--font-jetbrains-mono);
}

@theme {
  /* ---- palette: authored dark, this IS the base ---- */
  --color-ink: oklch(15% 0.012 265);
  --color-ink-raised: oklch(19% 0.014 265);
  --color-ink-hairline: oklch(28% 0.014 265);
  --color-bone: oklch(97% 0.004 265);
  --color-bone-dim: oklch(72% 0.012 265);

  /* ---- the ONE accent ---- */
  --color-accent: oklch(74% 0.17 152);
  --color-accent-hover: oklch(80% 0.17 152);

  /* ---- type scale (fluid; -- suffixes pair line-height / tracking) ---- */
  --text-display: clamp(2.75rem, 7vw, 5.5rem);
  --text-display--line-height: 0.98;
  --text-display--letter-spacing: -0.035em;
  --text-title: clamp(2rem, 4vw, 3rem);
  --text-title--line-height: 1.08;
  --text-title--letter-spacing: -0.02em;
  --text-lede: clamp(1.125rem, 1.6vw, 1.375rem);
  --text-lede--line-height: 1.55;
  --text-eyebrow: 0.8125rem;
  --text-eyebrow--line-height: 1.2;
  --text-eyebrow--letter-spacing: 0.14em;

  /* ---- layout: 375px floor from the brief, plus section rhythm ---- */
  --breakpoint-xs: 23.4375rem;
  --spacing-section: 7.5rem;
}

@layer base {
  :root {
    /* Makes the UA render scrollbars, form controls and autofill dark.
     * This is the job a `dark` class could not have done. */
    color-scheme: dark;
  }

  body {
    background-color: var(--color-ink);
    color: var(--color-bone);
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  ::selection {
    background-color: var(--color-accent);
    color: var(--color-ink);
  }

  :focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
}
```

### 7.4 `/Users/kave/Repos/nextnote-poc/src/fonts.ts` — new

One instance per face, per the Next.js docs' font-definitions-file guidance. The actual faces are the design-system ticket's call; these are placeholders with the right wiring.

```ts
import { Inter, JetBrains_Mono } from 'next/font/google'

export const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
})
```

### 7.5 `/Users/kave/Repos/nextnote-poc/src/app/(frontend)/layout.tsx` — edited

The only file in the repo that imports `globals.css`.

```tsx
import type { Metadata } from 'next'
import React from 'react'

import { inter, jetbrainsMono } from '@/fonts'

import './globals.css'

export const metadata: Metadata = {
  title: 'nextnote',
  description: 'nextnote — a studio that charges well.',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`${inter.variable} ${jetbrainsMono.variable}`} lang="en">
      <body>{children}</body>
    </html>
  )
}
```

Note: the `@/` alias is already configured by the blank template's `tsconfig.json`. No `dark` class, no `data-theme` — that is the §4 decision made visible.

### 7.6 Files to leave strictly alone

| Path | Why |
| --- | --- |
| `src/app/(payload)/layout.tsx` | Generated; "DO NOT MODIFY". Already imports `@payloadcms/next/css` + `./custom.css`. |
| `src/app/(payload)/custom.css` | Ships empty; keep it empty and keep the `.css` extension. |
| `src/app/(payload)/admin/importMap.js` | Regenerated by `pnpm payload generate:importmap`. |

### 7.7 Files that must **not** exist

| Path | Why |
| --- | --- |
| `src/app/layout.tsx` | A top-level layout wraps **both** route groups. Anything it imports reaches `/admin`. This is the single most likely way to break the admin. |
| `tailwind.config.ts` / `.mjs` | v4 is CSS-first; tokens live in `@theme`. Only add one behind an explicit `@config` if a JS-only plugin ever demands it. |
| `src/app/(frontend)/styles.css` | The template's hand-written CSS; superseded by `globals.css`. |

---

## 8. Verification

### What was empirically validated

A throwaway harness at `<scratchpad>/twtest` (outside this repo) with `tailwindcss@4.3.3` + `@tailwindcss/cli@4.3.3`, marker classes planted one per directory:

- `@source not '../(payload)'` from a nested stylesheet excludes the parenthesised admin tree, while `src/components`, `src/blocks` and repo-root files keep being scanned. Parentheses need no escaping.
- `source(none)` + explicit `@source './src/app/(frontend)'` also resolves parenthesised paths, and does drop everything unregistered — confirming the failure mode described in §2c.
- Omitting `@import 'tailwindcss/preflight.css' layer(base)` from the explicit layered import still emits utilities and drops the resets (`margin: 0` absent; utilities present) — confirming Payload's own guide is mechanically sound, for when the admin ever needs Tailwind.
- The §7.3 stylesheet compiles clean on 4.3.3 and emits every intended utility: `bg-ink`, `text-bone`, `border-ink-hairline`, `text-accent-hover`, `text-display`/`text-title`/`text-lede`/`text-eyebrow` (each with paired `line-height` + `letter-spacing`), `py-section`, `xs:px-4`, `font-sans`, `font-mono`, plus `color-scheme: dark` and `::selection`.
- `.font-sans` compiles to `font-family: var(--font-inter)` — the `@theme inline` bridge behaves as documented.
- `@custom-variant dark (&)` compiles `dark:text-accent` to an unconditional `.dark\:text-accent { … }`.

### Gates for the implementing ticket

1. `pnpm dev`, open `/admin` — sidebar, buttons, field labels and the login form all look native. This is the actual regression test; #8878's symptom was unstyled Payload buttons.
2. In devtools on `/admin`, confirm no stylesheet from `app/(frontend)` is attached, and that `<head>` still contains `<style>@layer payload-default, payload;</style>`.
3. `pnpm build`, then re-check `/admin` in `pnpm start`. Next's own docs warn *"CSS ordering can behave differently in development, always ensure to check the build."* Dev-only verification is not enough.
4. Navigate `/` → `/admin` via the in-page link and confirm a full document load (no stale frontend CSS carried over).
5. Guard against the top-level-layout mistake:
   ```bash
   test ! -f src/app/layout.tsx && ! grep -rn "globals.css" "src/app/(payload)" && echo "isolation intact"
   ```

---

## 9. Risks and open edges

- **The `@source not` path is coupled to the stylesheet's location.** It is relative to the stylesheet ([documented](https://tailwindcss.com/docs/detecting-classes-in-source-files): *"source paths relative to the stylesheet"*). If `globals.css` moves, fix that line. Failure is cosmetic (a few extra utilities), not a break.
- **Tailwind v4 + Sass do not mix** ([documented](https://tailwindcss.com/docs/compatibility)). Irrelevant while the admin stylesheet stays `.css` and Tailwind-free. If we ever theme the admin, follow [Payload's Tailwind 4 admin guide](https://payloadcms.com/posts/guides/how-to-theme-the-payload-admin-panel-with-tailwind-css-4): a second, preflight-free entry point, and `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))` to respect Payload's own theme attribute.
- **`@tailwindcss/typography` is a live question for the Lexical renderer.** The website template pulls it in via `@plugin "@tailwindcss/typography"` plus a `@config`-loaded `tailwind.config.mjs` purely to override prose styles. If we want `prose` for rich text, that's a new dependency and needs the user's sign-off per the map. Hand-written `@layer base` rules keyed off our own `--text-*` tokens is the zero-dependency alternative, and referencing theme variables in custom CSS is [documented](https://tailwindcss.com/docs/theme).
- **Payload may eventually adopt Tailwind internally.** [RFC #15543](https://github.com/payloadcms/payload/discussions/15543) (Feb 2026, open discussion) proposes replacing the admin's SCSS+BEM with Tailwind, noting Payload *"already wraps styles in `@layer payload-default`"* and that v4 uses layers natively. Not actionable, but it means the isolation story gets easier, not harder.
- **`@custom-variant dark (&)` is a judgement call, not a documented pattern.** It's the one inferred line in the stylesheet. If it reads as too clever, drop it — the primary decision (no `dark:` variants at all) stands on its own; the line only changes what happens when someone violates it.

---

## 10. Documented vs. inferred

| Claim | Status |
| --- | --- |
| Blank template ships no Tailwind, no `postcss.config.*`, no `tailwind.config.*` | **Documented** — template source on `3.x` |
| `create-payload-app` downloads templates from the `3.x` branch | **Documented** — `templates.ts` + `download-template.ts` |
| Payload's `website` template uses Tailwind **v4** with `@tailwindcss/postcss` | **Documented** — its `package.json` + `postcss.config.js` + `globals.css` |
| Next.js teaches Tailwind v4 as default; v3 is a legacy path | **Documented** — nextjs.org CSS docs |
| Payload wraps its CSS in `@layer payload-default` and declares `@layer payload-default, payload;` in the admin `<head>` | **Documented** — docs + `RootLayout` source |
| Preflight breaks the admin; the fix for admin-side Tailwind is to omit the preflight import | **Documented** — issue #8878 (maintainer) + Payload's own guide |
| Global CSS may be imported in any layout, and production CSS is code-split per route | **Documented** — nextjs.org CSS docs |
| Navigating between different root layouts forces a full page load | **Documented** — nextjs.org Route Groups docs |
| Tailwind v4 browser floor: Chrome 111 / Safari 16.4 / Firefox 128; not for use with Sass | **Documented** — tailwindcss.com/docs/compatibility |
| `@theme` namespaces; `@theme inline` for variable-referencing values; `@theme` must be top level | **Documented** — tailwindcss.com/docs/theme |
| `next/font` `variable` + `@theme inline` bridge; per-layout preload scope | **Documented** — nextjs.org font docs |
| `dark:` defaults to `prefers-color-scheme`; `@custom-variant` overrides it | **Documented** — tailwindcss.com/docs/dark-mode |
| Auto source detection scans the project root even from a nested stylesheet; parentheses in `@source` paths are literal | **Verified locally** (Tailwind 4.3.3) — docs only say the cwd is the starting point |
| Omitting the preflight import still emits utilities and no resets | **Verified locally** |
| The §7.3 stylesheet compiles and emits every intended utility; `@custom-variant dark (&)` is unconditional | **Verified locally** |
| Layer-order mechanism (Tailwind's `base` outranking `payload`/`payload-default` because its layers are declared later) | **Inferred** from the CSS cascade + Payload's `@layer` declaration; consistent with the maintainer's confirmation in #8878 |
| Route-group full-reload is what closes the "stylesheets are not removed on navigation" hole | **Inferred** by composing two documented facts |
| `@source not` over `source(none)` (failure-mode argument) | **Inferred** — judgement, informed by the verified behaviour of both |
| `@custom-variant dark (&)` as a safety net | **Inferred** — judgement |
| Specific oklch palette values and type-scale numbers | **Invented** placeholders for ticket 12 to refine; the structure is the finding |

---

## Sources

Payload (primary)

- Blank template, `3.x` branch: <https://github.com/payloadcms/payload/tree/3.x/templates/blank>
- Website template at `v3.87.0`: <https://github.com/payloadcms/payload/tree/v3.87.0/templates/website>
- `RootLayout` source: <https://github.com/payloadcms/payload/blob/v3.87.0/packages/next/src/layouts/Root/index.tsx>
- `create-payload-app` template resolution: <https://github.com/payloadcms/payload/blob/v3.87.0/packages/create-payload-app/src/lib/templates.ts>, <https://github.com/payloadcms/payload/blob/v3.87.0/packages/create-payload-app/src/lib/download-template.ts>
- Customizing CSS & SCSS: <https://payloadcms.com/docs/admin/customizing-css>
- How to customize the Payload admin panel with Tailwind CSS 4 (Feb 2025): <https://payloadcms.com/posts/guides/how-to-theme-the-payload-admin-panel-with-tailwind-css-4>
- Issue #8878 — tailwind reset styles vs. admin styling: <https://github.com/payloadcms/payload/issues/8878>
- Discussion #15543 — RFC: Modernize `@payloadcms/ui`: <https://github.com/payloadcms/payload/discussions/15543>

Tailwind CSS (primary)

- Preflight: <https://tailwindcss.com/docs/preflight>
- Detecting classes in source files: <https://tailwindcss.com/docs/detecting-classes-in-source-files>
- Theme variables: <https://tailwindcss.com/docs/theme>
- Dark mode: <https://tailwindcss.com/docs/dark-mode>
- Font family: <https://tailwindcss.com/docs/font-family>
- Compatibility: <https://tailwindcss.com/docs/compatibility>

Next.js (primary)

- CSS: <https://nextjs.org/docs/app/getting-started/css>
- Route Groups: <https://nextjs.org/docs/app/api-reference/file-conventions/route-groups>
- Font Module: <https://nextjs.org/docs/app/api-reference/components/font>
