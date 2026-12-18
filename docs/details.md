# nextnote

[![CI](https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml/badge.svg)](https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16.2-black?logo=nextdotjs)
![Payload CMS 3](https://img.shields.io/badge/Payload-3.87-000)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4.3-38bdf8?logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-libSQL-003B57?logo=sqlite&logoColor=white)
![MIT license](https://img.shields.io/badge/license-MIT-green)

A Next.js + Payload CMS 3 agency website, built as a working POC for the fictional studio **Halyard** — a brand, product and digital strategy studio.

Payload runs *inside* the Next.js App Router: the `(payload)` and `(frontend)` route groups share one application, admin at `/admin`, public site at `/`. SQLite on purpose — no Docker, no Atlas, no infrastructure to stand up.

| | |
| --- | --- |
| Framework | Next 16.2.6 · React 19.2.6 |
| CMS | Payload 3.87.0 · `@payloadcms/db-sqlite` (libSQL — no native build step) |
| Styling | Tailwind 4.3.3, CSS-first |
| Media | Local disk — see [deploying on Vercel](#deploying-on-vercel) for the Blob swap |

## Quick start

Requires Node ≥ 20.9 and pnpm.

```bash
pnpm install
cp .env.example .env   # fill in the three required keys below
pnpm seed              # destructive + idempotent — see Seeding
pnpm dev               # → http://localhost:3000/admin
```

| Key | Value | Note |
| --- | --- | --- |
| `DATABASE_URL` | `file:./nextnote.db` | It is `URL`, not `URI`. `DATABASE_URI` was the name earlier in Payload 3.x and is now *silently ignored* — it fails without an error |
| `PAYLOAD_SECRET` | any long random string | |
| `PREVIEW_SECRET` | any long random string | Only needed for draft preview. Unset → preview is *disabled*, not open: the admin's Preview button disappears and `/next/preview` answers 403 |
| `NEXT_PUBLIC_SERVER_URL` | *optional* — production origin | Absolutises `og:image`/canonical URLs. Unset it falls back to the placeholder production domain, never localhost |

Against an empty database `/admin` redirects to `/admin/create-first-user`. The seed creates a local development admin, `dev@payloadcms.com` / `halyard-dev`.

> **Those defaults are for a local SQLite file and nothing else.** They are published here, so treat them as public. Any seed against a reachable database **must** pass `SEED_ADMIN_EMAIL` and `SEED_PASSWORD` — omitting them puts a documented username and password on a live admin panel. This exact mistake was made once during deployment: a reseed dropped the overrides and briefly left production open behind credentials printed in this file.

## Architecture

```mermaid
flowchart TB
    subgraph app["One Next.js app"]
        subgraph pg["(payload) route group"]
            admin["/admin — Payload admin panel"]
            rest["/api — Payload REST handlers"]
        end
        subgraph fg["(frontend) route group"]
            site["9 public routes — all prerendered"]
            prev["/next/preview + /next/exit-preview — enter and leave draft mode"]
        end
    end
    lapi["Payload Local API — overrideAccess: false, real user"]
    db[("SQLite via libSQL — live tables plus _v version tables holding drafts")]
    admin --> rest
    rest --> lapi
    site --> lapi
    prev -->|"secret + session check"| lapi
    lapi --> db
```

## Seeding

```bash
pnpm seed
```

> **Drops every table and recreates them.** Destructive by design — that is what makes it idempotent. Every run produces byte-identical output, including the generated images and the document ids.

51 documents: 18 media · 6 services · 4 admin users · 5 team members · 5 case studies (4 published + 1 **draft**, so draft mode is testable) · 3 blog posts · 4 testimonials · 4 block-composed pages · both globals. All nine block types and all six variant treatments appear somewhere, so nothing in the renderer is untested by the seed.

Placeholder images are SVG gradients generated locally from the site's own palette — a pure function of a seed string (`src/seed/placeholders.ts`), which is what makes reseeds reproducible. Nothing is hotlinked.

```bash
pnpm verify:seed   # 56 read-only assertions against the seeded database; exits 1 on failure
```

It re-checks the counts above, the sha256 of every generated image, that an anonymous reader sees four case studies while an authenticated one sees five, and that every post's byline resolves to a real `team` row with no user email or password hash anywhere near it.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server on :3000 |
| `pnpm build` / `pnpm start` | Production build and serve |
| `pnpm seed` | Drop, recreate and reseed the database |
| `pnpm verify:seed` | 56 read-only assertions against the seeded database |
| `pnpm payload generate:types` | Regenerate `src/payload-types.ts` — **run after every schema change** |
| `pnpm payload generate:importmap` | Regenerate the admin import map — needed when a field adds an admin component |
| `pnpm lint` | ESLint 9 flat config; clean (see [field notes](#field-notes) for what it took) |
| `pnpm test:e2e` / `pnpm test:int` | Playwright + Vitest harness |

## The block system

```mermaid
flowchart LR
    edit["Edit a page in /admin"] --> layout["pages.layout — ordered list of blocks"]
    layout --> gen["pnpm payload generate:types"]
    gen --> union["Page type — layout is a discriminated union on blockType"]
    union --> rb["RenderBlocks — exhaustive switch on blockType"]
    rb --> comps["9 block components render"]
    rb -.->|"config without a component"| err["Compile error — never a silently blank section"]
```

A page is an ordered list of blocks in `pages.layout` (under the *Content* tab). `/` is not hardcoded — it looks up the page with slug `home` and renders whatever blocks it contains. Editing it in `/admin` changes the homepage.

Nine block types live in `src/blocks/`, each a directory holding its Payload config beside its React component:

`hero` · `logoCloud` · `servicesGrid` · `caseStudyShowcase` · `testimonialSlider` · `statsBand` · `twoColumnText` · `faq` · `ctaBand`

| Block | Variants |
| --- | --- |
| `hero` | `centred` · `split` |
| `servicesGrid` | `ledger` · `grid` |
| `caseStudyShowcase` | `index` · `cards` |
| the other six | single-form on purpose — variants are a licence to make a site inconsistent, so they exist only where a real design decision needed both options |

Three properties worth knowing:

- **The barrels are split on purpose.** `src/blocks/config.ts` exports the configs (what `collections/Pages.ts` imports); `src/blocks/index.ts` exports the render surface. The Payload config must never import the latter — doing so pulls React and a `"use client"` module into the config's module graph.
- **The renderer is exhaustive by type, not by convention.** `RenderBlocks` switches on the generated `blockType` discriminant, so a block config without a component is a *compile error*, not a silently blank section. The same holds for `variant` unions. No `any`, no `as`, no index signature anywhere in `src/blocks`.
- **Curated or automatic.** `servicesGrid`, `caseStudyShowcase` and `testimonialSlider` take an optional relationship list. Empty → the block queries the collection itself, up to `limit`. Filled → exactly those documents, in that order. This self-heals: Payload sets a deleted relationship to `NULL`, so a curated list that loses a document degrades to its survivors, and an emptied list falls back to everything. Sourcing is owned by the *block*, not the route, because automatic mode is a **query** and `depth` cannot express one — a block is correct at any depth and merely cheaper at `depth: 2`, which is what the routes fetch at.

### Adding a tenth block

1. Create `src/blocks/MyBlock/config.ts` (set `interfaceName` so the generated type is named) and `src/blocks/MyBlock/Component.tsx`
2. Add the config to `layoutBlocks` in `src/blocks/config.ts`
3. Run `pnpm payload generate:types` → **the build now fails** — `RenderBlocks` has no case for it. That failure is the feature
4. Add the case in `src/blocks/RenderBlocks.tsx`

That is the whole list. There is no union to hand-maintain: `LayoutBlock` in `src/blocks/types.ts` is `NonNullable<Page['layout']>[number]`, so step 3 is what makes step 4 mandatory. `src/blocks/index.ts` needs no per-block export either — it exports `RenderBlocks`, not the components.

<details>
<summary><strong>Slug rules — collisions corrupt, length crashes</strong></summary>

**Give a new block a slug nothing else uses.** Block tables are keyed `{collection}_blocks_{slug}` with the field path absent, so two blocks sharing a slug do not error — they merge into one table and corrupt each other's rows. `src/blocks/config.ts` throws at config-build time to catch that.

**Keep the slug short.** Payload enforces a 63-character limit on generated identifiers as a hard crash at startup, and the longest one here is already 49 characters (`_pages_v_blocks_case_study_showcase_parent_id_idx`) — an *index* name, which is tighter than the table names suggest.

</details>

## Routes

| Routes | Build output |
| --- | --- |
| `/` · `/services` · `/work` · `/about` · `/blog` · `/contact` (+ `/_not-found` and the two icon files) | `○` static |
| `/services/[slug]` · `/work/[slug]` · `/blog/[slug]` | `●` SSG via `generateStaticParams` |
| `/admin` · `/api` · the two preview handlers | `ƒ` dynamic — the only ones, and all of them must be |

Every frontend route is prerendered, and that is not incidental — it is the precondition for the revalidation below. A route rendered on demand has no Full Route Cache entry, so nothing would be invalidated and nothing would prove it.

Pages are fetched at `depth: 2`. `/about` and `/contact` are hybrids: they render their page's blocks *and* a section the route supplies directly — `/about` reads the `team` collection, which has no block of its own. Only the homepage is required to be entirely block-composed.

**Posts carry a public byline, and the byline is a security boundary.** `posts.author` relates to **`team`**, not `users`: `users.read` is `authenticated`, so under `overrideAccess: false` an anonymous read gets a bare id and every post would ship bylineless. `team.read` is `anyone` and already carries the `role` the byline wants. Do not "fix" a missing byline by opening up `users` — that publishes `email` and the password `hash` to anyone who can read a post.

**`/contact` has a working form.** It posts through a server action into an `enquiries` collection (`src/collections/Enquiries.ts`), validated server-side; submissions are readable in `/admin`. Anyone may create one; only authenticated users can read them — an anonymous `GET /api/enquiries` returns 403.

## Drafts, preview, publish

```mermaid
flowchart TD
    save["Save in /admin"] --> mode{"Draft save or publish?"}
    mode -->|"draft"| iframe["Live preview iframe refreshes — draft content, real session"]
    iframe --> save
    mode -->|"publish"| hook["afterChange hook — gated on _status: published"]
    hook --> reval["revalidatePath — new path, old path on slug change, affected indexes"]
    reval --> cache["Full Route Cache entry dropped"]
    cache --> hit["Next request: MISS with fresh content, then HIT again"]
```

`pages`, `posts` and `caseStudies` have drafts and versions enabled. The seed includes one **draft case study** (`sundgren`) specifically so the flow is testable. `services` deliberately has neither `livePreview` nor `preview`: with no drafts there is nothing to preview, since every save is already live.

| Concern | Where |
| --- | --- |
| Enter draft mode | `src/app/(frontend)/next/preview/route.ts` — `GET /next/preview?path=…&previewSecret=…` |
| Leave draft mode | `src/app/(frontend)/next/exit-preview/route.ts` — 307 back to `/` |
| Document → URL, one source | `src/collections/paths.ts` (`documentPath`, `indexPath`, `generatePreviewPath`) |
| `livePreview.url` + `preview` | `src/collections/{Pages,Posts,CaseStudies}.ts` |
| Breakpoints (375 / 768 / 1440) | `src/payload.config.ts` → `admin.livePreview`, shallow-merged into each collection |
| Revalidation hooks | `src/hooks/revalidate.ts` |
| Refresh listener + draft banner | `src/app/(frontend)/lib/{LivePreviewListener,PreviewBanner}.tsx` |

The preview route requires **both** `PREVIEW_SECRET` and a real Payload session, and rejects any redirect target that isn't a relative path — including protocol-relative `//evil.com`, which a naive `startsWith('/')` check would let through. The exit route is triggered from a `<form>`, never a `<Link>`: prefetch would clear the cookie on hover.

### Revalidation

`afterChange` and `afterDelete` hooks call `revalidatePath` directly. That works because an admin save is a `PATCH` to Payload's REST route handler, which Next supports as a call site — but it does **not** work outside an HTTP request, which is why every seed write passes `context: { disableRevalidate: true }`. A hook that ignores that flag breaks `pnpm seed`.

On the three drafted collections the hooks gate on `doc._status === 'published'`, so a draft-only save never touches the public route. Unpublishing, deleting, and **changing a slug** all revalidate the *old* path as well as the new one — a slug change on a published case study takes the old URL from a cached 200 → 404 and rebuilds the index that linked it.

`services`, `team`, `testimonials` and `media` have **no** drafts, so `doc._status` is `undefined` on them and a copy-pasted status gate there would be a hook that never fires. They are handled by reach instead:

| Collection | Reach |
| --- | --- |
| `testimonials`, `media` | Site-wide — they surface only through a block an editor can place anywhere, so there is no canonical path to invalidate. `media` fires on update only: a fresh upload is referenced by nothing |
| `services` | `/services/<slug>` and `/services`, **plus** site-wide, because a `servicesGrid` block can sit on any page and `/work/<slug>` renders a strip of related services |
| `team` | Precise — see below |

Site-wide is `revalidatePath('/', 'layout')`, measured to reach all nine routes.

<details>
<summary><strong>Why team reaches further than /about — and why deletes go site-wide</strong></summary>

Posts are bylined from `team`, so renaming someone has to invalidate every page carrying their name, not just their bio. `revalidateTeam` revalidates `/about`, `/blog`, and one `/blog/<slug>` for each **published** post that person wrote — measured as precise: posts by other authors stay `HIT`. The enumerating query runs `overrideAccess: false` with `user: null` on purpose, which is where its draft-awareness comes from — an unpublished post has no prerendered HTML to invalidate, and asking as the public asks is what filters it out.

Deleting a team member deliberately falls back to site-wide. `posts.author` is `ON DELETE SET NULL` and the constraint has already fired by the time `afterDelete` runs, so the same enumerating query would come back empty and the hook would confidently invalidate nothing. Nine lazy re-renders beats `/blog/<slug>` serving a deleted person's name until the next deploy.

</details>

**There is deliberately no `revalidateTag` anywhere.** A tag only exists as a property of an `unstable_cache` entry, and the block reads in `src/blocks/sourcing.ts` are draft-aware — they take `draft` and a real `user`, so they must not be cached across requests. A tag-based hook on an uncached read is a hook that logs success and invalidates nothing.

<details>
<summary><strong>Verifying revalidation — pnpm dev proves nothing</strong></summary>

Under `pnpm dev` there is no Full Route Cache to invalidate, so "republishing updates the route" passes trivially while proving nothing. Gate it on a real build: `pnpm build && pnpm start`, watch `x-nextjs-cache`. Measured here as `HIT` → publish → `MISS` carrying the new content → `HIT`.

</details>

### The draft-leak defence

Anonymous requests cannot see drafts — measured, not assumed:

- The access rule returns a `Where` constraint (`_status: 'published'`) rather than `false`, so an anonymous read *filters* to published content instead of 403-ing — and the same rule covers both the live table and the version table when a query runs with `draft: true`. See `src/access/publishedOrAuthenticated.ts`.
- **Never call the Local API without `overrideAccess: false`.** It defaults to `true`, which bypasses access control entirely. Pass the real `user` from `payload.auth()`.

<details>
<summary><strong>Why the upstream draft-mode pattern is unsafe</strong></summary>

Payload's docs and official website template use `overrideAccess: isDraftMode`, which makes the `__prerender_bypass` cookie *sufficient* to read everything — a cookie with no user binding and no expiry tied to the session. Do not copy it. Here the attack was tested directly: a forged `__prerender_bypass` cookie alone still gets a 404 on the draft, because every read runs as the real (anonymous) user.

</details>

## Deploying on Vercel

The live site runs this way. Development, the seed script, tests and CI use SQLite and local disk; production on Vercel uses Postgres (Neon) and Vercel Blob. `src/payload.config.ts` picks the adapter from `DATABASE_URL`. What changes between the two:

| Concern | Change |
| --- | --- |
| Database | `@payloadcms/db-sqlite` locally, `@payloadcms/db-postgres` in production (Neon via `vercel install neon`) |
| Migrations | local Drizzle `push` mode; production runs the migrations in `src/migrations` from the `vercel-build` script |
| Media | local disk locally, `@payloadcms/storage-vercel-blob` with `clientUploads: true` in production |
| Build / runtime | nothing — `withPayload` already externalises `sharp`, `libsql`, `graphql`, `drizzle-kit` and `pino` |
| Seed | **never at build time** — it is destructive, builds may lack database access, and every push would wipe production. Run it once, from a laptop, against production env vars |

<details>
<summary><strong>Database — the adapter to avoid, pooled vs unpooled, migrations</strong></summary>

`vercel install neon` injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`. Use the **pooled** URL for the serverless runtime and the unpooled one only for migrations.

```ts
import { postgresAdapter } from '@payloadcms/db-postgres'

db: postgresAdapter({
  pool: { connectionString: process.env.DATABASE_URL },
})
```

**Avoid `@payloadcms/db-vercel-postgres`** despite the name. It depends on `@vercel/postgres`, which npm marks deprecated in favour of Marketplace integrations; Payload's own `with-vercel-postgres` template is stale in this respect, and Vercel Postgres is no longer a first-party product.

Locally the SQLite database uses Drizzle `push` mode, which must not be mixed with generated migrations on the same database. Postgres uses real migrations in `src/migrations`, generated from scratch since SQL is not portable across dialects, and the `vercel-build` script runs `payload migrate` before the build. Don't use `prodMigrations`; Payload warns it slows cold starts.

</details>

<details>
<summary><strong>Media — the 4.5 MB limit, and why clientUploads is not optional</strong></summary>

```ts
plugins: [
  vercelBlobStorage({
    collections: { media: true },
    token: process.env.BLOB_READ_WRITE_TOKEN,
    clientUploads: true,
  }),
]
```

No conditional is needed for local development: with `BLOB_READ_WRITE_TOKEN` unset the plugin disables itself and falls back to local disk. It also sets `disableLocalStorage` itself, so don't set it on the collection. The same guidance is in a TODO comment at the top of `src/collections/Media.ts`.

A Vercel Function's **request body is capped at 4.5 MB**. Exceed it and the platform returns `413 FUNCTION_PAYLOAD_TOO_LARGE` *before any Payload code runs* — no server-side configuration helps. `clientUploads: true` removes the upload from that path entirely: the admin form drops the `File` and substitutes a small JSON metadata string; the browser requests a short-lived client token from a Payload endpoint, then `PUT`s the bytes straight to Blob. Only metadata ever crosses the capped boundary.

Two consequences worth knowing. Payload then **fetches the object back server-side**, so `imageSizes` and `sharp` still run — function memory and duration become the real ceiling, not the 4.5 MB cap. And the token-minting route is gated by the plugin's own `access`, which defaults to "any logged-in user" rather than the collection's `create` rule — narrow it if that matters.

</details>

## Field notes

Things this codebase learned the hard way — each measured, not guessed.

**`loading.tsx` and a hard 404 are mutually exclusive.** A route-level Suspense boundary commits the HTTP status before `notFound()` runs, so with loading states in place every missing page returned **200**. Measured, then fixed by deleting the three `loading.tsx` files — these routes are prerendered, so a loading state essentially never displays, and misses now return real 404s.

**`pnpm lint` was broken by staleness, not by a missing package.** The obvious fix was wrong; the correct fix needed no new dependency at all.

<details>
<summary><strong>The lint post-mortem</strong></summary>

As scaffolded, `pnpm lint` exited 2 without linting a single file. Declaring the missing `@eslint/eslintrc` only moved the failure: it then crashed with `TypeError: Converting circular structure to JSON` inside eslintrc's config validator.

The real cause was staler than a missing package. `eslint.config.mjs` used `FlatCompat` to pull in the legacy shareable names `next/core-web-vitals` and `next/typescript`, but **`eslint-config-next@16` exports flat configs directly** and peer-depends on ESLint ≥ 9. So FlatCompat resolved something the eslintrc schema rejected, and eslintrc then crashed trying to `JSON.stringify` its own validation error, because the plugin graph is circular.

`eslint.config.mjs` now imports `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript` directly, and `@eslint/eslintrc` was removed again. `pnpm lint` reports zero errors and zero warnings.

</details>

**One dev-only console error on `/admin`.** A cold `/admin` load under `pnpm dev` can log `Failed to execute 'measure' on 'Performance': 'Page' cannot have a negative time stamp`. It comes from `flushComponentPerformance` in Next's bundled `react-server-dom-turbopack` — React's own RSC performance-track instrumentation, which is `__DEV__`-gated. It does not appear under `pnpm build && pnpm start`, where the browser console on all nine routes and `/admin` is clean.

## License

MIT — see [LICENSE](../LICENSE).
