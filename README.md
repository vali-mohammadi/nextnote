# nextnote

A Next.js + Payload CMS 3 agency website, built as a working POC. The fictional studio is
**Halyard** — a brand, product and digital strategy studio.

Payload runs *inside* the Next.js App Router. The `(payload)` and `(frontend)` route groups
share one application: the admin panel lives at `/admin`, the public site at `/`. The database
is SQLite, deliberately — no Docker, no Atlas, no infrastructure to stand up.

- **Next** 16.2.6 · **React** 19.2.6 · **Payload** 3.87.0 · **Tailwind** 4.3.3 (CSS-first)
- Database: `@payloadcms/db-sqlite` (libSQL — no native build step)
- Media: local disk. See [Deploying on Vercel](#deploying-on-vercel) for the Blob swap.

---

## Running it

**Requires** Node ≥ 20.9 and pnpm.

```bash
pnpm install
cp .env.example .env
```

`.env` needs three keys. Note the database key is **`DATABASE_URL`** — `DATABASE_URI` was the
name earlier in Payload 3.x and is now *silently ignored*, which fails without an error.

```
DATABASE_URL=file:./nextnote.db
PAYLOAD_SECRET=<any long random string>
PREVIEW_SECRET=<any long random string>
```

`PREVIEW_SECRET` is only needed for draft preview. Leave it unset and preview is *disabled*,
not open: the admin's Preview button disappears and `/next/preview` answers 403.

Then:

```bash
pnpm dev
```

Open <http://localhost:3000/admin>. Against an empty database this redirects to
`/admin/create-first-user`; fill it in and you land on the dashboard.

### Seeding

```bash
pnpm seed
```

> **This drops every table and recreates them.** It is destructive by design — that is what
> makes it idempotent. Run it as many times as you like; it produces byte-identical output
> every time, including the generated images and the document ids.

Seeds 18 media, 6 services, 4 admin users, 5 team members, 5 case studies (4 published plus one
**draft**, so Draft Mode is testable), 3 blog posts, 4 testimonials, 4 block-composed pages and
both globals — 51 documents. All nine block types and all six variant treatments appear
somewhere in the seeded pages, so nothing in the renderer is untested by it. The seeded admin
login is `dev@payloadcms.com` / `halyard-dev` (override with `SEED_ADMIN_EMAIL` and
`SEED_PASSWORD`).

Placeholder images are generated locally as SVG gradients from the site's own palette — nothing
is hotlinked from an image service. The generator is a pure function of a seed string, which is
what makes reseeds reproducible. See `src/seed/placeholders.ts`.

```bash
pnpm verify:seed   # 56 read-only assertions against the seeded database; exits 1 on failure
```

It re-checks the counts above, the sha256 of every generated image, that an anonymous reader
sees four case studies and an authenticated one sees five, and that every post carries a byline
resolving to a real `team` row with no user email or password hash anywhere near it.

### Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server on :3000 |
| `pnpm build` / `pnpm start` | Production build and serve |
| `pnpm seed` | Drop, recreate and reseed the database |
| `pnpm verify:seed` | 56 read-only assertions against the seeded database |
| `pnpm payload generate:types` | Regenerate `src/payload-types.ts` — **run after every schema change** |
| `pnpm payload generate:importmap` | Regenerate the admin import map — needed when a field adds an admin component |
| `pnpm lint` | ESLint 9 flat config; clean (see [Known issues](#known-issues) for what it took) |
| `pnpm test:e2e` / `pnpm test:int` | The scaffold's Playwright + Vitest harness. The frontend smoke test was rewritten against this site; the rest is untouched scaffold and has not been run. |

---

## The block system

The `pages` collection has a `layout` **blocks** field (under the *Content* tab). A page is an
ordered list of blocks, and `/` is not hardcoded — it looks up the page with slug `home` and
renders whatever blocks it contains. Editing it in `/admin` changes the homepage.

Nine block types live in `src/blocks/`, each as a directory holding its Payload config beside
its React component:

`hero` · `logoCloud` · `servicesGrid` · `caseStudyShowcase` · `testimonialSlider` ·
`statsBand` · `twoColumnText` · `faq` · `ctaBand`

### Three things worth knowing

**The barrels are split on purpose.** `src/blocks/config.ts` exports the configs and is what
`collections/Pages.ts` imports. `src/blocks/index.ts` exports the render surface. The Payload
config must never import the latter — doing so pulls React and a `"use client"` module into the
config's module graph.

**The renderer is exhaustive by type, not by convention.** `RenderBlocks` switches on the
generated `blockType` discriminant, so adding a block config without a component is a *compile
error*, not a silently blank section. The same holds for `variant` unions. There is no `any`,
no `as`, and no index signature anywhere in `src/blocks`.

**Three blocks have layout variants**, because three different homepage directions were all
worth keeping:

| Block | Variants |
| --- | --- |
| `hero` | `centred` · `split` |
| `servicesGrid` | `ledger` · `grid` |
| `caseStudyShowcase` | `index` · `cards` |

The other six are single-form on purpose. Variants are a licence to make a site inconsistent,
so they exist only where a real design decision needed both options.

### Curated or automatic

`servicesGrid`, `caseStudyShowcase` and `testimonialSlider` each take an optional relationship
list:

- **Leave it empty** → the block queries the collection itself and shows everything, up to `limit`.
- **Fill it in** → it shows exactly those documents, in that order.

This also self-heals. Payload sets a deleted relationship to `NULL` rather than removing the
row, so a curated list that loses a document degrades to its survivors instead of rendering a
hole — and an emptied list falls back to showing everything.

Sourcing is owned by the *block*, not the route, because automatic mode is a **query** and
`depth` cannot express one. A block is therefore correct at any depth and merely cheaper at
`depth: 2`, which is what the routes fetch at.

### Adding a tenth block

1. Create `src/blocks/MyBlock/config.ts` (set `interfaceName` so the generated type is named)
   and `src/blocks/MyBlock/Component.tsx`.
2. Add the config to `layoutBlocks` in `src/blocks/config.ts`.
3. Run `pnpm payload generate:types`. **The build now fails** — `RenderBlocks` has no case for
   it. That failure is the feature.
4. Add the case in `src/blocks/RenderBlocks.tsx`.

That is the whole list. There is no union to hand-maintain: `LayoutBlock` in
`src/blocks/types.ts` is `NonNullable<Page['layout']>[number]`, so step 3 is what makes step 4
mandatory. `src/blocks/index.ts` needs no per-block export either — it exports `RenderBlocks`,
not the components.

**Give it a slug nothing else uses.** Block tables are keyed `{collection}_blocks_{slug}` with
the field path absent, so two blocks sharing a slug do not error — they merge into one table and
corrupt each other's rows. `src/blocks/config.ts` throws at config-build time to catch that.

**Keep the slug short.** Payload enforces a 63-character limit on generated identifiers as a
hard crash at startup, and the longest one here is already 49 characters
(`_pages_v_blocks_case_study_showcase_parent_id_idx`) — an *index* name, which is tighter than
the table names suggest.

---

## Routes

`/` · `/services` · `/services/[slug]` · `/work` · `/work/[slug]` · `/about` · `/blog` ·
`/blog/[slug]` · `/contact`

Every one is prerendered — static, or SSG via `generateStaticParams`. None is server-rendered on
demand. In the build that is six frontend `○` (`/`, `/services`, `/work`, `/about`, `/blog`,
`/contact`) plus `/_not-found`, and three `●` (`/services/[slug]`, `/work/[slug]`,
`/blog/[slug]`). The only `ƒ` entries are the admin panel, the API, and the two preview handlers,
all of which must be.

That is not incidental — it is the precondition for the revalidation below. A route rendered on
demand has no Full Route Cache entry, so nothing would be invalidated and nothing would prove it.

Pages are fetched at `depth: 2`. `/about` and `/contact` are hybrids: they render their page's
blocks *and* a section the route supplies directly — `/about` reads the `team` collection, which
has no block of its own. Only the homepage is required to be entirely block-composed.

**Posts carry a public byline.** `posts.author` relates to **`team`**, not `users`, and both
`/blog` and `/blog/[slug]` render the author's name and role. This is a correctness matter, not a
design one: `users.read` is `authenticated`, so under `overrideAccess: false` an anonymous read
gets a bare id rather than a populated document and every post shipped bylineless. `team.read` is
`anyone` and it already carries the `role` the byline wants. Do not "fix" a missing byline by
opening up `users` — that publishes `email` and the password `hash` to anyone who can read a post.

**`/contact` has a working form.** It posts through a server action into an `enquiries`
collection (`src/collections/Enquiries.ts`), validated server-side, and submissions are readable
in `/admin`. Anyone may create one; only authenticated users can read them — an anonymous
`GET /api/enquiries` returns 403. This is one collection beyond the original data model, added
deliberately so the contact page does something real rather than printing an email address.

---

## Drafts and live preview

`pages`, `posts` and `caseStudies` have drafts and versions enabled. The seed includes one
**draft case study** (`sundgren`) specifically so the flow is testable.

| Concern | Where |
| --- | --- |
| Enter draft mode | `src/app/(frontend)/next/preview/route.ts` — `GET /next/preview?path=…&previewSecret=…` |
| Leave draft mode | `src/app/(frontend)/next/exit-preview/route.ts` — 307 back to `/` |
| Document → URL, one source | `src/collections/paths.ts` (`documentPath`, `indexPath`, `generatePreviewPath`) |
| `livePreview.url` + `preview` | `src/collections/{Pages,Posts,CaseStudies}.ts` |
| Breakpoints (375 / 768 / 1440) | `src/payload.config.ts` → `admin.livePreview`, shallow-merged into each collection |
| Revalidation hooks | `src/hooks/revalidate.ts` |
| Refresh listener + draft banner | `src/app/(frontend)/lib/{LivePreviewListener,PreviewBanner}.tsx` |

`services` deliberately has neither `livePreview` nor `preview`: with no drafts there is nothing
to preview, since every save is already live.

The preview route requires **both** `PREVIEW_SECRET` and a real Payload session, and rejects any
redirect target that isn't a relative path — including protocol-relative `//evil.com`, which a
naive `startsWith('/')` check would let through. The exit route is triggered from a `<form>`,
never a `<Link>`: prefetch would clear the cookie on hover.

### Revalidation

`afterChange` and `afterDelete` hooks call `revalidatePath` directly. That works because an admin
save is a `PATCH` to Payload's REST route handler, which Next supports as a call site — but it
does **not** work outside an HTTP request, which is why every seed write passes
`context: { disableRevalidate: true }`. A hook that ignores that flag breaks `pnpm seed`.

On the three drafted collections the hooks gate on `doc._status === 'published'`, so a draft-only
save never touches the public route. Unpublishing, deleting, and **changing a slug** all
revalidate the *old* path as well as the new one — a slug change on a published case study takes
the old URL from a cached 200 to a 404 and rebuilds the index that linked it.

`services`, `team`, `testimonials` and `media` have **no** drafts, so `doc._status` is `undefined`
on them and a copy-pasted status gate there would be a hook that never fires. They are handled by
reach instead:

| Collection | Reach |
| --- | --- |
| `testimonials`, `media` | Site-wide. They surface only through a block an editor can place anywhere, so there is no canonical path to invalidate. `media` fires on update only — a fresh upload is referenced by nothing. |
| `services` | `/services/<slug>` and `/services`, **plus** site-wide, because a `servicesGrid` block can sit on any page and `/work/<slug>` renders a strip of related services. |
| `team` | Precise, and this is the interesting one. |

**`team` reaches further than `/about`.** Since posts are bylined from `team`, renaming someone
has to invalidate every page carrying their name, not just their bio. `revalidateTeam` therefore
revalidates `/about`, `/blog`, and one `/blog/<slug>` for each **published** post that person
wrote — measured as precise: posts by other authors stay `HIT`. The enumerating query runs
`overrideAccess: false` with `user: null` on purpose, which is where its draft-awareness comes
from: an unpublished post has no prerendered HTML to invalidate, and asking as the public asks is
what filters it out.

**Deleting a team member deliberately falls back to site-wide.** `posts.author` is
`ON DELETE SET NULL` and the constraint has already fired by the time `afterDelete` runs, so the
same enumerating query would come back empty and the hook would confidently invalidate nothing.
Nine lazy re-renders beats `/blog/<slug>` serving a deleted person's name until the next deploy.

Site-wide is `revalidatePath('/', 'layout')`, measured to reach all nine routes.

**There is deliberately no `revalidateTag` anywhere.** A tag only exists as a property of an
`unstable_cache` entry, and the block reads in `src/blocks/sourcing.ts` are draft-aware — they
take `draft` and a real `user`, so they must not be cached across requests. A tag-based hook on
an uncached read is a hook that logs success and invalidates nothing.

> Gate this on a real build. Under `pnpm dev` there is no Full Route Cache to invalidate, so
> "republishing updates the route" passes trivially while proving nothing. Test with
> `pnpm build && pnpm start` and watch `x-nextjs-cache`.

### Two security facts worth stating

**Anonymous requests cannot see drafts.** The access rule returns a `Where` constraint
(`_status: 'published'`) rather than `false`, so an anonymous read *filters* to published
content instead of 403-ing — and the same rule covers both the live table and the version table
when a query runs with `draft: true`. See `src/access/publishedOrAuthenticated.ts`.

**Never call the Local API without `overrideAccess: false`.** It defaults to `true`, which
bypasses access control entirely. Pass the real `user` from `payload.auth()`. In particular, do
*not* copy the `overrideAccess: isDraftMode` pattern from Payload's docs and website template —
it makes the `__prerender_bypass` cookie sufficient to read everything, and that cookie has no
user binding and no expiry tied to the session.

---

## Deploying on Vercel

Not done here — SQLite and local-disk media are deliberate for a zero-infrastructure POC. This
is what would change.

### 1. Database → Postgres

Swap `@payloadcms/db-sqlite` for **`@payloadcms/db-postgres`** and provision Neon from the
Vercel Marketplace (`vercel install neon`), which injects `DATABASE_URL` (pooled) and
`DATABASE_URL_UNPOOLED`.

```ts
import { postgresAdapter } from '@payloadcms/db-postgres'

db: postgresAdapter({
  pool: { connectionString: process.env.DATABASE_URL },
})
```

**Avoid `@payloadcms/db-vercel-postgres`** despite the name. It depends on `@vercel/postgres`,
which npm marks deprecated in favour of Marketplace integrations. Payload's own
`with-vercel-postgres` template is stale in this respect. Also note Vercel Postgres is no longer
a first-party product; databases come from the Marketplace.

Use the **pooled** `DATABASE_URL` for the serverless runtime and the unpooled one only for
migrations.

**Migrations.** Locally this project runs Drizzle in `push` mode with no `src/migrations`, which
is correct for a POC and explicitly not to be mixed with generated migrations on the same
database. Postgres needs real migrations, generated from scratch since SQL is not portable
across dialects:

```bash
pnpm payload migrate:create initial
```

Then set the Vercel Build Command to run them first — e.g. a `"ci": "payload migrate && pnpm build"`
script. Don't use `prodMigrations`; Payload warns it slows cold starts.

### 2. Media → Vercel Blob

```bash
pnpm add @payloadcms/storage-vercel-blob
```

```ts
plugins: [
  vercelBlobStorage({
    collections: { media: true },
    token: process.env.BLOB_READ_WRITE_TOKEN,
    clientUploads: true,
  }),
]
```

No conditional is needed for local development: with `BLOB_READ_WRITE_TOKEN` unset the plugin
disables itself and falls back to local disk. It also sets `disableLocalStorage` itself, so
don't set it on the collection. The same guidance is in a TODO comment at the top of
`src/collections/Media.ts`.

### 3. The 4.5 MB limit, and why `clientUploads` is not optional

A Vercel Function's **request body is capped at 4.5 MB**. Exceed it and the platform returns
`413 FUNCTION_PAYLOAD_TOO_LARGE` *before any Payload code runs* — so no amount of server-side
configuration helps.

`clientUploads: true` removes the upload from that path entirely. The admin form drops the
`File` and substitutes a small JSON metadata string; the browser requests a short-lived client
token from a Payload endpoint, then `PUT`s the bytes **straight from the browser to Blob**. Only
metadata ever crosses the capped boundary.

Two consequences worth knowing. Payload then **fetches the object back server-side**, so
`imageSizes` and `sharp` still run — function memory and duration become the real ceiling, not
the 4.5 MB cap. And the token-minting route is gated by the plugin's own `access`, which
defaults to "any logged-in user" rather than the collection's `create` rule — narrow it if that
matters.

### 4. Build and runtime

Nothing to configure. Vercel's default Node satisfies Payload's `engines`, and `withPayload`
already injects `sharp`, `libsql`, `graphql`, `drizzle-kit` and `pino` as external packages, so
no `serverExternalPackages` entry is needed.

**Do not run the seed at build time.** It is destructive, builds may have no database access,
and every push — previews included — would wipe production data. Run it from a laptop against
production environment variables, once.

---

## Known issues

**`pnpm lint` — fixed, and worth knowing why.** As scaffolded it exited 2 without linting a
single file. The obvious fix — declaring the missing `@eslint/eslintrc` — was tried and only
moved the failure: it then crashed with `TypeError: Converting circular structure to JSON` inside
eslintrc's config validator.

The real cause was staler than a missing package. `eslint.config.mjs` used `FlatCompat` to pull
in the legacy shareable names `next/core-web-vitals` and `next/typescript`, but
**`eslint-config-next@16` exports flat configs directly** and peer-depends on ESLint ≥ 9. So
FlatCompat resolved something the eslintrc schema rejected, and eslintrc then crashed trying to
`JSON.stringify` its own validation error, because the plugin graph is circular.

`eslint.config.mjs` now imports `eslint-config-next/core-web-vitals` and
`eslint-config-next/typescript` directly. `@eslint/eslintrc` was removed again — the correct fix
needed **no new dependency at all**. `pnpm lint` reports zero errors and zero warnings.

**One dev-only console error on `/admin`.** A cold `/admin` load under `pnpm dev` can log
`Failed to execute 'measure' on 'Performance': '​Page' cannot have a negative time stamp`. It
comes from `flushComponentPerformance` in Next's bundled `react-server-dom-turbopack` — React's
own RSC performance-track instrumentation, which is `__DEV__`-gated. It does not appear under
`pnpm build && pnpm start`, where the browser console on all nine routes and `/admin` is clean.
