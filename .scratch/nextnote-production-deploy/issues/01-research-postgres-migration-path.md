# The Postgres + Vercel migration path, exactly

Type: research
Status: claimed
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
