# Collections, globals, access control, generated types

Type: task
Status: resolved
Blocked by: 02, 08, 09
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide once the field-schema grilling has landed — build the data model.

Collections, per the brief:

- `pages` — slug, title, SEO group, `layout` blocks field (the page builder; the blocks themselves are the next ticket — wire the field, reference the block configs)
- `posts` — author relation, published date, hero image, rich text
- `services` — title, slug, short blurb, icon name (`select`, lucide names), body
- `caseStudies` — client name, slug, industry, summary, hero image, exactly 3 result metrics (label + value), body, related services relation
- `team` — name, role, bio, headshot
- `testimonials` — quote, author name, author role, company, optional related case study relation
- `media` — local disk storage, **with the TODO comment showing the `@payloadcms/storage-vercel-blob` swap** (content comes from the Vercel research ticket)

Globals: `header` (nav links, CTA) and `footer` (columns, social links, legal text).

Then:

1. **Drafts + versions** on `pages`, `posts`, `caseStudies` only.
2. **Access control.** Anyone reads published documents; only authenticated users read drafts or write anything. Factor the published-or-authenticated read rule into one reusable function rather than repeating it — and make sure the draft-hiding actually works for anonymous requests, since a naive `read: () => true` leaks drafts.
3. Run `pnpm payload generate:types` and commit `payload-types.ts`.
4. Confirm the SQLite schema syncs cleanly and every collection is creatable in `/admin`.

Record: the access-control helper's shape, and any schema-sync surprises for the seed ticket to know about.

## Carried in from research

- **Do not enable `versions.drafts.schedulePublish`, and do not enable `jobs.autoRun`.** Payload's internal schedule task passes no `context`, so revalidation hooks throw (payload#15388). Neither is in the brief — this is a note to not add them helpfully.
- **The access helper must default to `overrideAccess: false` thinking.** Local API `overrideAccess` defaults to `true`, so the risk is not in the collection's `read` function but in every call site that forgets to opt into it. See [Draft Mode + live preview wiring](03-research-draft-mode-live-preview.md).
- `afterChange` fires on **draft** saves, so the revalidation hooks added later must gate on `doc._status === 'published'`. Worth knowing while shaping the collections.

From [SQLite adapter with drafts + versions](02-research-sqlite-adapter-drafts-versions.md):

- Adapter config is `sqliteAdapter({ client: { url: process.env.DATABASE_URL } })`. **Add `busyTimeout: 5000`** or the seed will hit `SQLITE_BUSY` whenever `next dev` is running against the same file.
- **Keep the default `push` posture and generate no migrations.** Push is on whenever `NODE_ENV !== 'production'` and `PAYLOAD_MIGRATING !== 'true'`; the docs explicitly forbid mixing push and migrations on one local DB, and a seed changes data, never schema.
- **Leave `autoIncrement: false`** (the default) — it's what makes a wiped-and-reseeded database produce reproducible IDs.
- Uploads need **zero** adapter-specific config; `upload: true` is the whole setup.
- Watch the 63-char identifier guard when naming collections, since the collection name is the prefix every block sub-table inherits. `caseStudies` → `_case_studies_v_blocks_*` is already the longest branch.

From [Vercel deployment delta](06-research-vercel-deployment-delta.md), for the `media` collection's TODO comment — copy-ready snippet is in §2 of its findings file:

- The TODO is simpler than the brief assumed. `vercelBlobStorage` **sets `disableLocalStorage: true` itself** and **disables itself when `BLOB_READ_WRITE_TOKEN` is unset**, falling back to local disk. So the swap needs no `if (process.env.VERCEL)` conditional — one config works in both places. Write the TODO to say that, rather than implying a fork.
- Note in the comment that `clientUploads: true` is what sidesteps Vercel's 4.5MB request-body cap, and that `imageSizes` still run server-side afterwards because the plugin re-fetches the uploaded object.

## Answer

Built: seven collections, two globals, an access module, a shared-fields module and one
field hook. `pnpm payload generate:types` exits 0, `npx tsc --noEmit` is clean, the SQLite
schema pushed with no 63-char identifier crash, and every collection and both globals are
creatable — verified 22/22 through the Local API, again through REST over HTTP, and again
as `200` on every `/admin` list, create, edit and versions route.

### Files

```
src/access/anyone.ts                  src/fields/link.ts          src/collections/Pages.ts
src/access/authenticated.ts           src/fields/metric.ts        src/collections/Posts.ts
src/access/publishedOrAuthenticated.ts src/fields/order.ts        src/collections/CaseStudies.ts
src/access/index.ts                   src/fields/sectionHeading.ts src/collections/Services.ts
src/hooks/formatSlug.ts               src/fields/seo.ts           src/collections/Team.ts
src/globals/Header.ts                 src/fields/slug.ts          src/collections/Testimonials.ts
src/globals/Footer.ts                 src/fields/index.ts         src/collections/Media.ts (rewritten)
src/payload.config.ts (rewritten)     src/payload-types.ts        src/collections/Users.ts (rewritten)
```

### The access-control helper

Three functions, and the whole surface is a table in `src/access/index.ts`.

```ts
// src/access/publishedOrAuthenticated.ts  — the one reusable rule
export const publishedOrAuthenticated: Access = ({ req: { user } }) => {
  if (user) return true
  return { _status: { equals: 'published' } }
}
```

The load-bearing detail is that the anonymous branch returns a **`Where` constraint, not
`false`**. That is what makes an anonymous read *filter* to published rather than 403, and
it is exactly what `read: () => true` gets wrong. Payload applies it to the live table on a
normal read and to `_status` on the version table when the read goes through `queryDrafts`
(`draft: true`), so one function covers both paths.

| Collection / global | read | create / update / delete |
| --- | --- | --- |
| `pages`, `posts`, `caseStudies` | `publishedOrAuthenticated` | `authenticated` |
| `services`, `team`, `testimonials`, `media` | `anyone` | `authenticated` |
| `header`, `footer` | `anyone` | `authenticated` (globals: `update`) |
| `users` | `authenticated` | `authenticated` |

`anyone` is a second (trivial) function rather than a reuse of the first, because
`publishedOrAuthenticated` on a collection with no `_status` column would filter every
document out. Its docblock says so, and says never to use it on a draft-enabled collection.
`users` is stated explicitly even though it matches Payload's default, so the whole surface
reads in one pass; first-user creation is unaffected because `/admin` routes it through
`first-register`, which never consults `create`.

**The `overrideAccess` warning is written into `publishedOrAuthenticated.ts` as a docblock**,
with the required call shape (`overrideAccess: false` + the real `user` from
`payload.auth()`), and an explicit "do not use `overrideAccess: isDraftMode`". Measured, so
tickets 13/14 can't talk themselves out of it:

```
anon  find(pages)                          -> ["Home"]
anon  find(pages, draft: true)             -> ["Home"]              ← draft hidden
anon  findByID(draft page)                 -> NotFound
auth  find(pages, draft: true)             -> ["Secret Draft","Home"]
DEFAULT overrideAccess:true, draft: true   -> ["Secret Draft","Home"]  ← the leak
anon  POST /api/pages                      -> Forbidden
anon  updateGlobal(header)                 -> Forbidden
anon  GET /api/users                       -> 403
anon  GET /api/pages?draft=true            -> 1 doc  ["Home"]        ← REST path, same result
```

### Field lists as built, and the four deviations from ticket 08

`pages` — `title`, `slug`, `seo` tab. **No `layout` field** (see below).
`posts` — `title`, `slug`, `publishedAt` (sidebar), `author`→`users` (sidebar), tabs
[Content: `heroImage`, `excerpt`, `content` richText | `seo`]. `defaultSort: '-publishedAt'`.
`services` — `title`, `slug`, `order` (sidebar), `icon` select ×12 (sidebar), tabs
[Content: `blurb`, `body` richText | `seo`]. `defaultSort: ['order','createdAt']`.
`caseStudies` — `clientName`, `slug`, `order` (sidebar), tabs [Content: `industry`,
`summary`, `heroImage`, `results` (shared `metric`, `minRows:3 maxRows:3 required`), `body`
richText, `relatedServices` hasMany→`services` | `seo`]. `defaultSort: ['order','createdAt']`.
`team` — `name`, `role`, `bio`, `headshot`. No SEO, no drafts.
`testimonials` — `quote`, `authorName`, `authorRole`, `company`, `relatedCaseStudy`→`caseStudies`.
`media` — `alt` required, `upload: true`, plus the copy-ready Vercel Blob TODO.
`header` — `navItems` (array of shared `link`, max 6), `cta` (group of shared `link`).
`footer` — `columns` (max 4, each `title` + `links` array of `link` max 8), `socialLinks`
(`label` + `url`), `legalText`.

Shared shapes are factored exactly as ticket 08 specified: `metricArray`/`metricFields`,
`linkFields`/`linkGroup`/`linkArray`, `sectionHeadingFields`, `seoTab`, `slugField`,
`orderField`. `sectionHeadingFields` and the `link` factories exist and are unused by any
collection — **they are there for ticket 11's blocks**, import them rather than redeclaring.

Deviations, all small and deliberate:

1. **`seoTab` is a *named* tab (`name: 'seo'`)**, so values nest under `doc.seo` and the
   columns are `seo_title`, `seo_description`, `seo_image_id`, `seo_no_index`. An unnamed
   tab would have put a second `title` field at the document root and collided with the
   collection's own `title`. Still a tab in the UI, which is what ticket 08 asked for.
2. **`posts.excerpt` added** (textarea). Ticket 08 requires the SEO description to fall back
   to "blurb / summary" and `posts` had neither, so there was nothing to fall back to; the
   `/blog` index needs a teaser anyway.
3. **`users.name` added** (text). `posts.author` needs a byline that isn't an email address.
4. **`link.label` is `required: true`**; ticket 08 left it unqualified. A link with no label
   renders nothing.

`caseStudies`' slug is the literal string **`'caseStudies'`** (camelCase), matching the
brief's vocabulary — so the REST route is `/api/caseStudies` and the admin route
`/admin/collections/caseStudies`. It snake_cases to `case_studies` either way, so table
names are identical to a kebab-case slug's. **Tickets 11/13/15 must use `'caseStudies'`.**
Generated type is `CaseStudy`.

Required-ness was kept deliberately minimal — `title`/`slug`, `clientName`, `team.name`,
`testimonials.quote`, `media.alt`, and the within-array requirements ticket 08 named
(`metric.label`/`value`, `sectionHeading.heading`, `footer` column titles). Everything else
is optional, so nothing blocks a partial save in `/admin`.

`services.icon`'s twelve values are exported as `serviceIconValues` from
`src/collections/Services.ts` — type the frontend's static `lucide-react` map against that
const rather than restating the list.

### The empty `layout` blocks field: it does NOT work. Omitted.

`blocks: []` is accepted by `buildConfig`, by `payload generate:types` (as
`layout?: unknown[] | null`) and by the Drizzle push — and then breaks the admin panel.
Root cause read out of the installed 3.87.0 source, not guessed:

- `createClientField` (`payload/dist/fields/config/client.js`) copies `blocks` onto the
  client field only `if (incomingField.blocks?.length)`, so an empty array leaves the client
  field with **neither `blocks` nor `blockReferences`**;
- `buildClientFieldSchemaMap`'s `traverseFields` (`@payloadcms/ui`) then runs
  `(field.blockReferences ?? field.blocks).map(...)` and throws.

Observed on **every** `pages` document view — `/create`, `/:id` and `/:id/versions` — as
`TypeError: Cannot read properties of undefined (reading 'map')` inside `buildFormState`.
The routes still answer `200`, so it is silent apart from a server-log stack trace and a
form that fails to build. Removing the field cleared it: 0 TypeErrors across the same routes.

**So `pages` currently has no `layout` field.** `src/collections/Pages.ts` carries a
`TODO(ticket 11)` with the exact tab-and-field snippet to paste, the nine block names, and
this whole diagnosis. Ticket 11 should add the `Content` tab *before* the `seo` tab. Nothing
else in the collection changes. No block configs were authored.

### For ticket 15 (seed)

1. **`payload.create` will not typecheck without an explicit `slug`.** `slug` is
   `required: true`, so the generated `Page`/`Post`/`Service`/`CaseStudy` types demand it
   even though the `beforeValidate` hook fills it in at runtime. Pass slugs explicitly —
   which you want anyway for deterministic URLs. (Auto-derivation was verified working:
   `"Naming & Narrative"` → `naming-and-narrative`, `"Northwind Freight"` →
   `northwind-freight`.) A hand-typed slug is slugified too, and `unique: true` is really
   enforced — a duplicate `home` was rejected.
2. **Schema push is not safe to run from two processes at once.** With `next dev` already up
   and the schema freshly changed, a second process calling `getPayload` died in
   `pushDevSchema` with `SQLITE_ERROR: index payload_locked_documents_rels_order_idx already
   exists` — drizzle-kit's diff asked for an index that was already there. It did **not**
   recur once the schema had settled (both the dev server and a second process then pushed
   as clean no-ops). `busyTimeout: 5000` does not help; this is not a lock error. Either let
   one process apply a schema change first, or run the seed with
   `PAYLOAD_DROP_DATABASE=true` as research 02 recommends, which sidesteps push-diffing
   entirely. Retrying also worked.
3. **Seed order:** `media` → `users` → `services` → `caseStudies` (needs media + services)
   → `posts` (needs users + media) → `testimonials` (needs caseStudies) → `pages` → globals.
   `header.cta`/`navItems` and `footer.columns[].links` reference `pages`/`services`, so
   globals go last.
4. **`caseStudies.results` needs exactly 3 rows** (`minRows: 3, maxRows: 3`) or the create
   fails validation.
5. `payload.updateGlobal` upserts — globals need no delete step, but their arrays
   (`header_nav_items`, `footer_columns`, `footer_columns_links`, `footer_social_links`) are
   replaced wholesale on each update, so they are idempotent for free.
6. Media files land in **`<process cwd>/media`**, which is already gitignored. Research 06's
   duplicate-filename suffixing applies: clear that directory as well as the DB.
7. The `link` shape's `reference` is polymorphic, so it lives in `*_rels` and is
   `ON DELETE CASCADE` out of that table — a link can lose its reference and survive.
   Single relationships (`posts.author`, `testimonials.relatedCaseStudy`, all uploads) are
   `ON DELETE SET NULL`. Renderers must tolerate null on both.
8. The database is left **empty and at create-first-user state** — 0 rows everywhere
   including `users`, `header`, `footer` and `payload_preferences` — with the full new
   schema pushed. Verification gate 1 ("`pnpm dev` + create first admin user") is intact.

### Schema shape

**30 tables**, 130 indexes, longest identifier **`_case_studies_v_version_results` at 31 of
63 characters** — no crash, comfortable margin. Note the `version_` infix that versioned
sub-tables pick up; it is 8 characters ticket 11's budget must account for. Only three
versioned collections produced `_v` tables, and only `caseStudies` needed a `_rels` pair
(every other relationship in the project is single, hence an FK column). Ticket 11's nine
blocks will add roughly 20 tables per research 02's arithmetic; the longest name it will
generate is `_pages_v_blocks_case_study_showcase` at 35.

`versions: { drafts: true }` on `pages`, `posts`, `caseStudies` only. **`schedulePublish` is
not set and there is no `jobs` block** — both are commented in-place with the payload#15388
reason so a later session doesn't add them helpfully. The sqlite adapter got
`busyTimeout: 5000`; `push`, `autoIncrement` and `migrationDir` are all left at their
defaults and **no migrations were generated**.

### One thing I could not do — ownership boundary

**`pnpm payload generate:importmap` still needs to be run, and I was not permitted to run
it.** Adding the first `richText` fields (`posts.content`, `services.body`,
`caseStudies.body`) means the admin needs
`@payloadcms/richtext-lexical/rsc#RscEntryLexicalField` in its import map, and the map
currently holds only `CollectionCards`. The dev server logs it on every affected view:

```
getFromImportMap: PayloadComponent not found in importMap {
  key: '@payloadcms/richtext-lexical/rsc#RscEntryLexicalField', ... }
You may need to run the `payload generate:importmap` command to generate the importMap ahead of runtime.
```

The SSR HTML for `/admin/collections/posts/create` contains no lexical editor markup, so
**the rich-text editor does not render in `/admin` until this is run**. It is not
auto-generated on `next dev` — the file was untouched across four dev boots. The command
rewrites `src/app/(payload)/admin/importMap.js`, which is under `src/app/**` and outside
this ticket's file ownership while ticket 12 is in flight, so it is reported rather than
done. It is one command and needs no code change.
