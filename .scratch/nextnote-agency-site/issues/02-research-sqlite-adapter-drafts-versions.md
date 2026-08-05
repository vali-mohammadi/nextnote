# SQLite adapter with drafts + versions

Type: research
Status: resolved

Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

How does `@payloadcms/db-sqlite` behave for the schema this brief needs, and what will bite us?

1. Current config shape for the adapter — connection options, and how `DATABASE_URI` maps to a local file.
2. **Schema sync model.** Does it push schema automatically in dev (`push: true`) or require generated migrations? What is the recommended dev-vs-production posture, and which do we want given the seed script wipes and reinserts repeatedly?
3. **Drafts + versions on SQLite.** Enabling `versions: { drafts: true }` on `pages`, `posts`, `caseStudies` creates `_versions` tables. Any SQLite-specific limitations, column-count ceilings, or known issues — particularly with a **blocks** field inside a versioned collection (blocks generate their own tables, and versioned blocks multiply them)?
4. Relationship fields inside blocks under versioning — any gotchas.
5. Does repeated wipe-and-reseed leave orphaned rows in versions/blocks tables, and does anything need explicit cleanup for the seed to be genuinely idempotent?
6. Whether `localStorage`-style local-disk uploads need any adapter-specific config alongside SQLite.

Cite doc URLs. The collections ticket and the seed ticket both depend on this.

## Answer

Full findings, with observed evidence: [research/02-sqlite-adapter-drafts-versions.md](../research/02-sqlite-adapter-drafts-versions.md)

1. **Config.** `sqliteAdapter({ client: { url: process.env.DATABASE_URL } })` — the blank template's own scaffold. `DATABASE_URL` (not `DATABASE_URI`); `file:./nextnote.db` is resolved **cwd-relative**. Add `busyTimeout: 5000` so the seed doesn't `SQLITE_BUSY` against a running `next dev`.
2. **Schema sync.** `push` is on whenever `NODE_ENV !== 'production'` and `PAYLOAD_MIGRATING !== 'true'`. Keep it; generate **no** migrations for the POC — docs explicitly forbid mixing push and migrations on one local DB. A seed changes data, never schema, so the two are orthogonal.
3. **Drafts + versions + 9 blocks: fine.** ~107 tables / 409 indexes; widest table 13 columns against SQLite's measured 2000-column and 32766-parameter ceilings. No SQLite limit is remotely close. The real ceiling is **Payload's hard-coded 63-char identifier guard** (Postgres-derived, still enforced on SQLite, hard crash at init). Budget for versioned collections: `snake(collection) + snake(block_slug) + snake(deepest_array_name) ≤ 51`. Our worst real name was 42. `dbName` is *not* a reliable escape — payloadcms/payload#16116 (open) shows it doesn't propagate to nested sub-tables under versions.
4. **Relationships in blocks.** `hasMany`/polymorphic → collection-level `*_rels` / `_*_v_rels`; single → FK column with `ON DELETE SET NULL`. Deleting a target leaves the block alive with a null relationship, so **every block component must tolerate `null`**.
5. **Orphans — Attempt 1's "zero orphans" is refuted for the path we plan to use.** `payload.delete({where:{}})` is clean. `payload.db.deleteMany` orphans **every** version row (`_pages_v.parent_id` FK is `ON DELETE SET NULL`, not CASCADE), and those parentless rows keep `latest = 1`, so `find({ draft: true })` returns **ghost pages from the previous seed run**. Must pair with `payload.db.deleteVersions`, or better: run the seed with `PAYLOAD_DROP_DATABASE=true`, which drops and re-pushes every table.
6. **Uploads.** Zero adapter-specific config; `upload: true` is the whole setup and the db adapter never touches it. But `db.deleteMany` leaves files on disk, and duplicate filenames auto-suffix (`hero.svg` → `hero-1.svg`), changing seeded URLs every run — **the seed must also clear the upload directory**. `staticDir` resolved cwd-relative, contradicting the docs.
