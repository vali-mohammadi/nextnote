# Collections, globals, access control, generated types

Type: task
Status: open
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
