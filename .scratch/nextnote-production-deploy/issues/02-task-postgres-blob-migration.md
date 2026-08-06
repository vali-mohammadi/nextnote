# The migration: conditional adapter, Blob plugin, initial migration

Type: task
Status: claimed
Blocked by: 01
Parent: [Map: nextnote production deploy](../map.md)

## Question

Nothing to decide — ticket 01's findings file is a numbered runbook. Execute it. **Local must keep working on SQLite throughout**; production gains Postgres + Blob.

1. **Deps** (both pre-approved, nothing else): `@payloadcms/db-postgres@3.87.0`, `@payloadcms/storage-vercel-blob@3.87.0`.
2. **Conditional adapter** keyed on `DATABASE_URL`'s prefix — `file:` → `sqliteAdapter` (unchanged, with its `busyTimeout`), otherwise `postgresAdapter({ pool: { connectionString }, disableCreateDatabase: true })`. Keep it obvious and commented; this is the seam a future reader will misunderstand first.
3. **Blob plugin** in `plugins`. Do **not** set `disablePayloadAccessControl` (research: it switches media URLs to the blob host and fails `next build` on `next/image`). Do **not** edit `Media.ts` — the plugin self-disables when `BLOB_READ_WRITE_TOKEN` is unset, which is exactly what keeps local disk working.
4. **Generate the initial migration** — no live database needed: `DATABASE_URL=postgres://placeholder@localhost:5432/x pnpm payload migrate:create initial --force-accept-warning`. Review the emitted SQL before committing it; commit `src/migrations/**` including the `.json` snapshot.
5. **Make the seed's drop opt-in.** `PAYLOAD_DROP_DATABASE=true` is set unconditionally at module scope, and on Postgres it is `DROP SCHEMA public CASCADE`. Gate it so it cannot fire against a non-`file:` database without an explicit, deliberate flag — and make the refusal message say why. This is the single most dangerous line in the repo right now.
6. **Make the seed work on Postgres at all.** Research: with push suppressed, nothing rebuilds tables after the drop. Establish the correct Postgres path (migrate → seed data only, no drop) and implement it.
7. **`src/seed/verify.ts:67`** reaches into `payload.db.client` (libsql-specific) and reads media off local disk — it will die on Postgres/Blob. Make it dialect-aware or degrade cleanly, and say which.
8. **`vercel.json`** with `buildCommand: "pnpm run ci"`, plus a `ci` script: `cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build`. **Never seed in the build.** Note the name collides conceptually with `.github/workflows/ci.yml` — if that confuses, pick a clearer script name and say so.
9. **Regenerate and commit `importMap.js`** — `next build` never regenerates it, and a stale one breaks admin uploads.
10. Keep `engines.node` at **22.x** (it overrides the dashboard); note in your answer that the dashboard should be changed to match.

## Verify — local must be untouched in behaviour
- `pnpm lint`, `npx tsc --noEmit`, `pnpm build` clean; **route table still canonical** (9 `○` incl. both icons, 3 `●`, `ƒ` only admin/api + the two preview handlers). A route going dynamic is a regression.
- `pnpm seed` + `pnpm verify:seed` still green on SQLite (56 assertions), `pnpm test:int` + `pnpm test:e2e` still pass.
- Prove the drop-guard: attempt the seed against a fake non-`file:` `DATABASE_URL` and show it refusing.
- Do **not** connect to Neon in this ticket. No deploys.

**Owns:** `src/payload.config.ts`, `src/seed/**`, `src/migrations/**`, `package.json`, `vercel.json`, `src/app/(payload)/admin/importMap.js`, and this ticket file. **Must not touch** `src/blocks/**`, `src/components/**`, route files, `README.md`, `.env*`. No git commands. Bank progress incrementally.
