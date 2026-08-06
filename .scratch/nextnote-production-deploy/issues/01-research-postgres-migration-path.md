# The Postgres + Vercel migration path, exactly

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote production deploy](../map.md)

## Question

What precisely has to change to move this app from `@payloadcms/db-sqlite` (push mode, no migrations) to `@payloadcms/db-postgres` on Neon behind Vercel — and what breaks if it's done naively?

1. **Adapter config.** Exact `postgresAdapter({ pool: { connectionString } })` shape on Payload **3.87.0**. Pooled vs unpooled: Neon injects `DATABASE_URL` (PgBouncer-pooled) and `DATABASE_URL_UNPOOLED`. Which does the *runtime* need, which do *migrations* need, and why?
2. **The migration story — the load-bearing question.** This repo has **no `src/migrations`** because SQLite ran in Drizzle push mode. Postgres in production needs real migrations. Establish: can `payload migrate:create` generate an initial migration **without a live database to diff against**, or does it require a connection? If it requires one, what is the correct order (point `DATABASE_URL` at Neon → generate → commit → deploy)? Does Payload's docs' prohibition on mixing push and migrations mean local dev must also leave push mode?
3. **Local dev after the swap.** Three candidate postures — (a) local stays SQLite via a conditional adapter, (b) local moves to Neon too, (c) local runs a Postgres some other way (no Docker: the brief forbids it). For each: does the seed still work, do `test:int`/`test:e2e` still work, does CI still work? **Recommend one** with reasoning. Note the seed is destructive (`PAYLOAD_DROP_DATABASE=true`) — say plainly what that means pointed at a real Neon database.
4. **Build command on Vercel.** The build needs a *populated* database (`generateStaticParams` reads slugs). Sequence `payload migrate` → seed? → `next build`. Should seeding ever be part of the build (the first effort measured five reasons against it)? What should the Vercel Build Command actually be?
5. **`@payloadcms/storage-vercel-blob` on 3.87**: exact plugin config, `clientUploads: true` mechanics, and what changes for the existing `media` collection. Confirm the first effort's finding that the plugin **self-disables when the token is unset** (so local disk keeps working) — or correct it.
6. **Node version.** Vercel project reads 24.x; `engines.node` is now pinned `22.x`. What does Vercel do when they disagree, and which should win here?
7. **Anything that silently breaks the static build** in the swap — the prerendered routes are the precondition for revalidation, so a route going `ƒ` is a regression.

Cite doc URLs and label every claim `[documented]` / `[source-read]` / `[inferred]`. Where Payload's own docs conflict with what the installed 3.87.0 source says, **the source wins** — the predecessors were burned by stale docs twice (`overrideAccess: isDraftMode`, `db-vercel-postgres`).

**Owns:** `.scratch/nextnote-production-deploy/research/**` and this ticket file. Everything else READ-ONLY — install nothing, change no config, run no deploy. No git commands.

## Answer

Full findings: [research/01-postgres-migration-path.md](../research/01-postgres-migration-path.md).

1. **Adapter** — `postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL || '' }, disableCreateDatabase: true })`. `pool` is required and is a `pg.PoolConfig`. `idType` defaults to `'serial'`, so ids stay numbers and nothing downstream shifts. **Pooled** `DATABASE_URL` everywhere — runtime, build and migrations; `DATABASE_URL_UNPOOLED` only as a documented escape hatch, applied as a shell prefix on the migrate step, never in the config.
2. **`payload migrate:create` needs NO live database** — `payload/dist/bin/migrate.js` passes `disableDBConnect: true` for that one subcommand, and `buildCreateMigration` diffs the previous `.json` snapshot (or an empty `defaultDrizzleSnapshot`) against the in-memory Drizzle schema via drizzle-kit's pure `generateMigration`. The `pg.Pool` is not even constructed until `connect()`. So the initial migration is generated, reviewed and committed **before Neon exists**. Local push mode may stay: the push/migrate prohibition is enforced by a `batch: -1` row *inside the pushed database*, so SQLite's marker is invisible to Neon.
3. **Local dev stays SQLite** — conditional adapter keyed on the `DATABASE_URL` prefix. Neon-for-local would put a real credential in GitHub Actions (against the credential law), share one mutable database across dev/CI/tests, and risk §3.4; local Postgres needs Docker, which is forbidden. The dialect-fidelity cost is bounded because the migration is generated from the config, not the database.
4. **Build Command** — `pnpm run ci`, declared in a new `vercel.json` (`buildCommand` overrides Project Settings). `"ci": "cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build"`. Seeding never runs in the build — six reasons, two mechanical.
5. **Blob** — the first effort's self-disable claim is **confirmed verbatim**: `isPluginDisabled = enabled === false || !token`, then `return incomingConfig`. `Media.ts` needs no edit; enabling the plugin changes **no** database columns, so one migration serves both worlds.
6. **Node** — `engines.node` overrides the dashboard, so 22.x already wins silently. Keep 22.x, change the dashboard to match.
7. **Silent breakers** — an empty-but-migrated DB prerenders zero paths and still goes green; `disablePayloadAccessControl: true` would fail the build on `next/image`; a stale `importMap.js` breaks admin uploads; `NEXT_PUBLIC_SERVER_URL` is inlined at build time.

⚠️ Two things that would have destroyed data: **`PAYLOAD_DROP_DATABASE=true` on Postgres is `DROP SCHEMA public CASCADE`**, and the seed sets it unconditionally — it must become opt-in before anyone points it at Neon. And a plain `pnpm seed` against Neon runs in dev mode, so `pushDevSchema` writes a `batch: -1` row that makes the build's `payload migrate` **exit 0 without migrating**.

⛔ **Live, unrelated-to-me change spotted mid-research:** `.env.local` appeared in the repo root at 01:12:44 today (contents not read) and `.gitignore` gained a trailing `.env*` at the same second — the `vercel env pull` signature. `.env.local` outranks `.env` in **both** dev and production mode, so local `DATABASE_URL` is now almost certainly Neon. Inert today (the config is still SQLite-only), lethal the moment the conditional adapter lands. Re-pull to `.env.production.local` instead — see the runbook step 13.
