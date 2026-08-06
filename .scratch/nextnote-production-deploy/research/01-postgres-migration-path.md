# Research: the Postgres + Vercel migration path, exactly

Resolves [01-research-postgres-migration-path](../issues/01-research-postgres-migration-path.md).

**Nothing here was performed.** No install, no config change, no deploy, no credential touched.

**Verified against:** the *installed* tree at `/Users/kave/Repos/nextnote-poc/node_modules` — `payload@3.87.0`,
`@payloadcms/drizzle@3.87.0`, `@payloadcms/db-sqlite@3.87.0`, `drizzle-kit@0.31.7`, `drizzle-orm@0.45.2`.
`@payloadcms/db-postgres` and `@payloadcms/storage-vercel-blob` are **not installed** (installing is
forbidden by the ticket), so their package-private files were read from the `v3.87.0` git tag on
GitHub, which is the same commit npm published. Crucially, **the shared half of the Postgres adapter
*is* installed** — `@payloadcms/drizzle/dist/postgres/**` and `dist/utilities/**` contain
`createMigration`, `migrate`, `pushDevSchema`, `dropDatabase`, `createDatabase`, `defaultSnapshot`,
`requireDrizzleKit` — so the load-bearing answers below come from local source, not the web.

**Labels:** `[source-read]` = read out of source (local `node_modules` unless the path says
`v3.87.0` tag). `[documented]` = first-party docs. `[inferred]` = my reasoning.

---

## TL;DR — the three answers that change the plan

1. **`payload migrate:create` needs NO live database.** `[source-read]` It is the one migrate
   subcommand that explicitly skips `db.connect()`, and the diff it performs is snapshot-JSON →
   in-memory Drizzle schema, never a query. So the initial migration can be generated, reviewed and
   committed **before Neon exists**. Proof in §2.
2. **Local dev stays on SQLite, via a one-line conditional adapter.** Postgres locally buys nothing
   and breaks CI, the seed and both test suites. Defence in §3.
3. **Build Command = `pnpm run ci`**, where
   `"ci": "cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build"`, declared in
   `vercel.json`. Never seed in the build. §4.

And the thing that will silently ruin someone's day: **`PAYLOAD_DROP_DATABASE=true` on Postgres runs
`drop schema if exists public cascade`** — not "delete Payload's rows", the whole schema. The seed
sets that variable unconditionally at module scope. §3.4.

> ### ⛔ Live hazard, right now, on this machine
>
> While this research was running, **`.env.local` appeared in the repo root** (created `01:12:44`
> today, 1,279 bytes) and `.gitignore` gained a trailing `.env*` line at the same second — the
> signature of `vercel env pull`. Its contents were deliberately **not read**.
>
> `.env.local` is loaded by `@next/env` in **both** dev and production mode, at **higher priority than
> `.env`**. So `DATABASE_URL` on this machine now almost certainly resolves to Neon for every local
> command — `next dev`, `pnpm seed`, `pnpm test:int`.
>
> **Today that is inert**: `payload.config.ts` still hard-wires `sqliteAdapter`, and libsql simply
> fails on a `postgres://` URL. **The moment the conditional adapter in §1.2 lands, `pnpm seed` on
> this machine drops the production schema.** Before writing any config, either delete
> `.env.local` and re-pull to `.env.production.local` (§8.13), or land the seed guard (§3.4) first.
> Deleting it is also the only way to keep `pnpm build` / `pnpm test:int` running against SQLite.

---

## 1. Adapter config — exact shape on 3.87.0

### 1.1 The `Args` type

`pool` is **required** (no `?`), and it is a `pg.PoolConfig`, not a string
(`packages/db-postgres/src/types.ts` @ `v3.87.0`) `[source-read]`:

```ts
export type Args = {
  afterSchemaInit?: PostgresSchemaHook[]
  allowIDOnCreate?: boolean
  beforeSchemaInit?: PostgresSchemaHook[]
  blocksAsJSON?: boolean
  disableCreateDatabase?: boolean   // @default false
  extensions?: string[]
  generateSchemaOutputFile?: string
  idType?: 'serial' | 'uuid' | 'uuidv7'
  localesSuffix?: string
  logger?: DrizzleConfig['logger']
  migrationDir?: string
  pg?: PgDependency
  pool: PoolConfig                  // <- REQUIRED
  prodMigrations?: { name: string; up: ...; down: ... }[]
  push?: boolean
  readReplicas?: string[]
  readReplicasAfterWriteInterval?: number   // @default 2000
  relationshipsSuffix?: string
  schemaName?: string               // @experimental
  tablesFilter?: string[]
  transactionOptions?: false | PgTransactionConfig
  versionsSuffix?: string
}
```

Defaults read off the factory (`packages/db-postgres/src/index.ts` @ `v3.87.0`) `[source-read]`:
`idType` → `'serial'` (so Payload ids stay **numbers**, matching today's SQLite integer ids and
therefore matching `payload-types.ts` and the seed's `Map<string, number>` — do **not** set `uuid`),
`versionsSuffix` → `'_v'`, `relationshipsSuffix` → `'_rels'`, `localesSuffix` → `'_locales'`,
`disableCreateDatabase` → `false`, `blocksAsJSON` → `false`, `migrationDir` →
`findMigrationDir(undefined)` (resolves to `./src/migrations` when `src/` exists).

The factory stores `poolOptions: args.pool` and leaves `pool: undefined` — **the `pg.Pool` is not
constructed until `connect()`**. That is half of why `migrate:create` can run dry (§2).

### 1.2 The config change

```ts
// src/payload.config.ts
import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'

const usePostgres = (process.env.DATABASE_URL ?? '').startsWith('postgres')

// ...
db: usePostgres
  ? postgresAdapter({
      // `pool` is a pg.PoolConfig. Neon's pooled DATABASE_URL already carries
      // `?sslmode=require`, so no `ssl` key is needed — node-postgres parses it
      // out of the connection string.
      pool: { connectionString: process.env.DATABASE_URL || '' },
      // Every Postgres environment this project has is a managed Neon database
      // that already exists. Auto-CREATE DATABASE is a footgun we don't need:
      // on failure it opens a SECOND connection to the `postgres` maintenance
      // database (drizzle/dist/postgres/createDatabase.js) which Neon may not
      // grant. Fail loudly instead.
      disableCreateDatabase: true,
      // No `push` key: it must stay undefined so `push !== false` is true and
      // the NODE_ENV/PAYLOAD_MIGRATING guards in connect() do the deciding.
    })
  : sqliteAdapter({ client: { url: process.env.DATABASE_URL || '' }, busyTimeout: 5000 }),
```

See §3 for why this conditional is the recommendation rather than a flat swap, and §3.5 for the one
`tsc` trap it introduces.

### 1.3 Pooled vs unpooled — which URL where

Neon's Vercel-native integration injects both `[documented]`
(<https://neon.com/docs/guides/vercel-native-integration>): `DATABASE_URL` is the **PgBouncer-pooled**
endpoint (`...-pooler.<region>.aws.neon.tech`), `DATABASE_URL_UNPOOLED` is the direct endpoint.

| Consumer | Use | Why |
| --- | --- | --- |
| Vercel **runtime** (functions, admin, ISR renders) | `DATABASE_URL` (pooled) | Many short-lived concurrent invocations, each wanting its own `pg.Pool`. PgBouncer is the thing that stops Neon's connection limit being the ceiling. Vercel functions also share a 1,024-fd budget across concurrent executions (<https://vercel.com/docs/functions/limitations>). `[documented]` |
| `payload migrate` in the **Build Command** | `DATABASE_URL` (pooled) is fine **for this project**; keep `DATABASE_URL_UNPOOLED` as the documented escape hatch | Payload runs each migration inside a transaction (`drizzle/dist/migrate.js` → `initTransaction` … `commitTransaction`) `[source-read]`. PgBouncer in **transaction** pooling mode handles a plain BEGIN/DDL/COMMIT correctly. Neon's pooler does not support session-level features (`SET LOCAL` across statements outside a txn, advisory locks, `LISTEN`), none of which Payload's generated DDL uses. `[inferred]` |
| `next build`'s `generateStaticParams` reads | `DATABASE_URL` (pooled) | Same process, same adapter. Nothing to configure separately. |
| A **laptop** run of `pnpm seed` against prod | `DATABASE_URL` (pooled) | One process, ~40 sequential writes. Pooled is simplest and is what `vercel env pull` gives you. |

`[inferred]` Only reach for `DATABASE_URL_UNPOOLED` if a specific `payload migrate` fails with a
pooler-shaped error (`prepared statement "s1" already exists`, or an advisory-lock timeout). The way
to do that is a Build Command of `DATABASE_URL="$DATABASE_URL_UNPOOLED" pnpm run ci` — a shell prefix on
the migrate step only, **not** a change to `payload.config.ts`, because the runtime must stay pooled.
Do not do this pre-emptively; it costs the pooler's connection reuse for no measured gain.

`[documented]` Neon also injects `PGHOST`, `PGUSER`, `PGDATABASE`, `PGPASSWORD`, `PGHOST_UNPOOLED`
and a set of `POSTGRES_*` aliases "for backwards compatibility with Vercel Postgres templates". We use
none of them. Note `drizzle/dist/postgres/createDatabase.js` reads `process.env.POSTGRES_URL` as a
fallback `[source-read]` — another reason to set `disableCreateDatabase: true` and not care.

---

## 2. The migration story — THE load-bearing answer

### 2.1 `payload migrate:create` does not need a database. Two independent proofs.

**Proof A — the CLI explicitly disables the connection.**
`node_modules/payload/dist/bin/migrate.js`, lines 36–43 `[source-read]`:

```js
process.env.PAYLOAD_MIGRATING = 'true';
// Barebones instance to access database adapter
await payload.init({
    config,
    disableDBConnect: args[0] === 'migrate:create',
    disableOnInit: true,
    ...prettySyncLogger
});
```

`migrate:create` is the **only** subcommand in that list that gets `disableDBConnect: true`.
`node_modules/payload/dist/index.js` line 379 `[source-read]`:

```js
if (this.db?.init) { await this.db.init(); }          // builds this.schema — no I/O
if (!options.disableDBConnect && this.db.connect) { await this.db.connect(); }
```

`db.init()` (which builds the Drizzle table/enum/relation objects from the Payload config) runs;
`db.connect()` — the only place `new this.pg.Pool(...)` happens
(`packages/db-postgres/src/connect.ts` @ `v3.87.0`) `[source-read]` — does not. **No socket is
opened.**

**Proof B — the diff is snapshot-vs-schema, not schema-vs-database.**
`node_modules/@payloadcms/drizzle/dist/utilities/buildCreateMigration.js` `[source-read]`:

```js
const { generateDrizzleJson, generateMigration, upSnapshot } = this.requireDrizzleKit();
const drizzleJsonAfter = await generateDrizzleJson(this.schema);      // in-memory schema
// ...
let drizzleJsonBefore = this.defaultDrizzleSnapshot;                  // an empty {} snapshot
if (!upSQL) {
  const latestSnapshot = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().reverse()?.[0];
  if (latestSnapshot) { drizzleJsonBefore = JSON.parse(fs.readFileSync(`${dir}/${latestSnapshot}`, 'utf8')); }
  const sqlStatementsUp   = await generateMigration(drizzleJsonBefore, drizzleJsonAfter);
  const sqlStatementsDown = await generateMigration(drizzleJsonAfter, drizzleJsonBefore);
  // ...
  fs.writeFileSync(`${filePath}.json`, JSON.stringify(drizzleJsonAfter, null, 2));
}
```

`requireDrizzleKit()` for Postgres pulls `generateDrizzleJson`, `generateMigration`, `pushSchema`,
`upPgSnapshot` from `drizzle-kit/api` (`drizzle/dist/postgres/requireDrizzleKit.js`) `[source-read]`.
`generateMigration(before, after)` is drizzle-kit's **pure** JSON differ — it takes two snapshots and
returns SQL strings. The only filesystem input is the previous `.json` snapshot beside the migration.
With an empty `src/migrations`, `before` is `defaultDrizzleSnapshot` — literally
`{ dialect: 'postgresql', tables: {}, enums: {}, ... }`
(`drizzle/dist/postgres/defaultSnapshot.js`) `[source-read]` — so the first run emits `CREATE TABLE`
for the whole schema.

Note also that `pushSchema` (the one drizzle-kit API that *does* talk to a database) is only reached
from `pushDevSchema`, which `connect()` calls — never from `createMigration`. `[source-read]`

**Verdict: `pnpm payload migrate:create initial` can be run right now, on this laptop, with
`DATABASE_URL` still pointing at `file:./nextnote.db`, and it will emit correct Postgres DDL** —
provided the config resolves to `postgresAdapter` at that moment (that is what determines
`this.schema`'s dialect). With the §1.2 conditional, that means running it with a `postgres://`-shaped
`DATABASE_URL`; the value does not have to be reachable, only the right shape. A throwaway
`DATABASE_URL=postgres://x:x@localhost:5432/x pnpm payload migrate:create initial` is enough, and
`localhost:5432` is never dialled.

Two caveats to that, both real:

- **`prompts` will block if the diff is empty.** If `upSQL` and `downSQL` both come back empty and
  `forceAcceptWarning` is falsy, `createMigration` opens an interactive confirm and `process.exit(0)`
  on cancel `[source-read]`. On a first migration against an empty snapshot the diff is never empty,
  so this will not fire — but add `--force-accept-warning` in any non-interactive context.
- **`migrate:create` writes three things**: `src/migrations/<ts>_initial.ts`,
  `src/migrations/<ts>_initial.json` (the snapshot — **must be committed**, it is the `before` for
  every future migration), and `src/migrations/index.ts` (via `writeMigrationIndex`) `[source-read]`.

### 2.2 Everything else *does* need a database

`migrate`, `migrate:status`, `migrate:down`, `migrate:refresh`, `migrate:reset`, `migrate:fresh` all
run with `disableDBConnect: false` and query `payload_migrations` `[source-read]`.

### 2.3 "Don't mix push and migrations" — what it actually is in code

It is not a lint. It is a **runtime interactive prompt in `payload migrate`**
(`drizzle/dist/migrate.js`) `[source-read]`:

```js
if (migrationsInDB.find((m) => m.batch === -1)) {
  const { confirm: runMigrations } = await prompts({
    name: 'confirm', type: 'confirm', initial: false,
    message: "It looks like you've run Payload in dev mode, meaning you've dynamically pushed changes to your database.\n\n"
           + "If you'd like to run migrations, data loss will occur. Would you like to proceed?"
  }, { onCancel: () => { process.exit(0) } })
  if (!runMigrations) { process.exit(0) }
}
```

The `batch: -1` row is written by `pushDevSchema` on every successful dev push
(`drizzle/dist/utilities/pushDevSchema.js`) `[source-read]`:

```js
const devPush = result.rows            // SELECT * FROM payload_migrations WHERE batch = '-1'
if (!devPush.length) {
  await drizzle.insert(adapter.tables.payload_migrations).values({ name: 'dev', batch: -1 })
}
```

**⚠️ This is a silent-failure landmine on Vercel.** `prompts` in a non-TTY build environment resolves
to the `initial` value (`false`) or fires `onCancel`; either path ends at **`process.exit(0)`**.
Exit code **zero**. So `payload migrate && next build` would happily continue to the build with the
migration **never applied**, and the deployment would go green while running against an unmigrated
schema. `[source-read]` + `[inferred]`

The one way to reach that state is: point a dev-mode (`NODE_ENV !== 'production'`) Payload at the
production Neon database even once. Then `batch: -1` exists forever until deleted. **So the rule
"never run `next dev` or `pnpm seed` with `DATABASE_URL` pointing at Neon" is not hygiene — it is the
thing that keeps the production Build Command honest.** This is the single strongest argument for §3's
recommendation.

Does it force local dev out of push mode? **No** — the prohibition is per *database*, not per
project. Push writes its marker into the database it pushed to. A local SQLite file that has
`batch: -1` in it is irrelevant to Neon, which never sees it, and `payload migrate` is never run
against the SQLite file. Payload's docs phrase it as "do not mix 'push' and migrations with **your
local development database**" `[documented]` (<https://payloadcms.com/docs/database/migrations>) —
the docs and the source agree, and the source is narrower than the folklore.

### 2.4 What runs the migration in production, and what must NOT

- ✅ **`payload migrate` in the Build Command.** Runs once per deployment, in a real terminal-less
  but full Node process, fails the deploy loudly on a SQL error (`runMigrationFile` →
  `process.exit(1)`) `[source-read]`.
- ❌ **`prodMigrations: migrations` on the adapter.** It exists (`Args.prodMigrations`) and
  `connect()` runs it when `NODE_ENV === 'production'` `[source-read]` — i.e. **on every cold start of
  every function**, each one hitting `payload_migrations` first. Payload's own docs warn it "may slow
  down serverless cold starts on platforms such as Vercel… should only be used for long-running
  servers / containers" `[documented]`. Do not set it.
- ❌ **`push: true` in production.** `connect()` gates `pushDevSchema` on
  `NODE_ENV !== 'production' && PAYLOAD_MIGRATING !== 'true' && this.push !== false`
  `[source-read]`. Vercel sets `NODE_ENV=production` for builds and runtime, so push is off by
  construction. Leave `push` unset — setting `push: true` would explicitly override the NODE_ENV
  guard's *intent* only if you also forced it, but more importantly setting `push: false` locally
  would break SQLite dev. Leave it undefined.

### 2.5 SQL is not portable — so this is a fresh `src/migrations`, not a translation

`[source-read]` `defaultDrizzleSnapshot` is `dialect: 'postgresql'`; the SQLite equivalent is a
different snapshot with a different dialect, and `sanitizeStatements`/`executeMethod` differ per
adapter (`execute` vs `run`). There is nothing to port. `src/migrations` starts empty and is
generated once against the Postgres schema. **It must never contain a SQLite-generated migration** —
which is a second reason the recommended posture (§3) keeps SQLite in push mode with no migrations
directory participation at all.

---

## 3. Local dev after the swap — RECOMMENDATION: (a) stay on SQLite

### 3.1 The recommendation, stated flatly

**Keep local development, `pnpm seed`, `test:int`, `test:e2e` and GitHub Actions CI on SQLite in push
mode. Add a conditional adapter (§1.2) keyed off the *shape* of `DATABASE_URL`. Postgres exists in
exactly one place: Vercel.**

### 3.2 Why, against the two alternatives

| | (a) local SQLite *(recommended)* | (b) local → Neon | (c) local Postgres some other way |
| --- | --- | --- | --- |
| `pnpm seed` works | ✅ unchanged | ⚠️ works, but see §3.4 — it would **`drop schema public cascade`** on the shared cloud database | ✅ if a server exists |
| `test:int` works | ✅ unchanged (`vitest` against the seeded file) | ⚠️ every dev/CI run mutates one shared remote db; parallel runs corrupt each other | ✅ |
| `test:e2e` works | ✅ unchanged | ⚠️ same, plus every query is a network round trip | ✅ |
| CI works | ✅ unchanged — `DATABASE_URL: file:./ci.db`, throwaway, hermetic, no secrets | ❌ CI would need a **real Neon credential as a GitHub secret** — directly against this effort's credential law, and the GitHub account (`vali-mohammadi`) is a different account from the Vercel team | ⚠️ needs a `services: postgres:` container in the workflow — which is Docker, and the brief forbids Docker |
| Dialect fidelity of local testing | ❌ SQLite ≠ Postgres; a schema change could pass locally and fail `migrate` on Vercel | ✅ perfect | ✅ near-perfect |
| Risk of touching prod data | ✅ zero — a `file:` URL cannot reach Neon | ❌ **high**, and the failure mode is unrecoverable (§3.4) | ✅ zero |
| Setup cost | ✅ none | ✅ none | ❌ Postgres.app / Homebrew install — a new machine dependency the repo can't pin |

`[inferred]` The only column where (a) loses is dialect fidelity, and that risk is **bounded and
observable**: the migration is generated from the Payload config, not from the local database, so the
generated SQL is Postgres-correct regardless of what the laptop runs. The failure mode is "a schema
change I made didn't produce the migration I expected", which `pnpm payload migrate:create` shows you
as a reviewable diff *before* anything is deployed. That is a code-review problem, not a data problem.

Option (b)'s losses are not bounded. Its worst case is §3.4.

The mitigation for (a)'s one weakness, which should be a rule in the README: **after any change to a
collection, global or field, run `pnpm payload migrate:create <name>` and commit the generated
`.ts` + `.json` + `index.ts` in the same commit as the schema change.** That is cheap (no database
needed — §2.1) and turns dialect drift into a reviewable artifact.

### 3.3 Why keying on `DATABASE_URL`'s shape beats keying on `process.env.VERCEL`

`[inferred]` `startsWith('postgres')` is true for `postgres://` and `postgresql://` and false for
`file:./nextnote.db`. It therefore:

- keeps CI green with **zero workflow changes** (`file:./ci.db` → SQLite),
- lets a human deliberately point at Neon for a one-off `pnpm seed` **by changing one variable**,
  with no code edit and no `VERCEL=1` lie,
- and, unlike `if (process.env.VERCEL)`, it is true during `payload migrate:create` on a laptop,
  which is exactly when you need the Postgres schema built (§2.1).

The predecessor efforts' standing constraint says "pick one and record it" — this records it, and it
is one expression, not a fork spread across the codebase.

### 3.4 `PAYLOAD_DROP_DATABASE=true` pointed at Neon — say it plainly

`src/seed/index.ts` line 76, before any import that opens a connection:

```ts
process.env.PAYLOAD_DROP_DATABASE = 'true'
```

`connect()` reads it and calls `this.dropDatabase({ adapter: this })`. The two adapters' implementations
are **not equivalent** `[source-read]`:

```js
// @payloadcms/drizzle/dist/sqlite/dropDatabase.js  — enumerate and drop Payload's own tables
SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
→ DROP TABLE IF EXISTS <each>

// @payloadcms/drizzle/dist/postgres/dropDatabase.js — drop the ENTIRE schema
drop schema if exists public cascade;
create schema public;
```

**On Postgres it is `DROP SCHEMA public CASCADE`.** Not "wipe the seeded collections". Not "drop
Payload's tables". Every table, view, sequence, index, enum type, function and extension object in
`public` — Payload's and anything else's — gone, in one statement, inside no transaction you can
abort, with no confirmation prompt of any kind. On Neon that means:

- all production content, users, media rows, versions and `payload_migrations` history destroyed;
- `payload_migrations` being gone means the next `payload migrate` re-runs **every** migration from
  batch 1 against the freshly empty schema, so the deploy goes green and hides it;
- the only recovery is Neon's point-in-time restore / branch history, which on the free plan is a
  short window (Neon's default history retention is measured in hours-to-days, plan-dependent) and
  which nobody thinks to use until after the next deploy has overwritten the evidence;
- the Vercel Blob store is **not** covered by any of that — the media *rows* die, the *objects*
  survive as orphans and every media URL in the restored content breaks.

And the trigger is trivially easy: `vercel env pull .env.local` writes the real `DATABASE_URL` into a
file `next dev` and `payload run` both load, and then `pnpm seed` is a five-keystroke catastrophe.

`[inferred]` **Recommended guard — one cheap addition to the seed** (out of this ticket's scope to
apply; ticket for whoever implements the swap):

```ts
// src/seed/index.ts — before setting PAYLOAD_DROP_DATABASE
if (!(process.env.DATABASE_URL ?? '').startsWith('file:') && process.env.SEED_ALLOW_REMOTE !== 'true') {
  throw new Error(
    'Refusing to seed: DATABASE_URL is not a local file: URL. This seed sets ' +
    'PAYLOAD_DROP_DATABASE=true, which on Postgres runs `DROP SCHEMA public CASCADE`. ' +
    'Set SEED_ALLOW_REMOTE=true only if you mean to destroy the target database.',
  )
}
```

This is the *only* reason the one-off production seed (§4.4) is safe to describe as a runbook step
rather than a hazard: the destructive default becomes opt-in, and the opt-in is spelled out in the
error message that stops you.

</content>

### 3.5 What the recommendation costs, honestly

- **Both adapter packages stay installed.** `@payloadcms/db-sqlite` is not removed. Both get imported
  by `payload.config.ts`, so both are in the bundle. `withPayload` already forces
  `outputFileTracingIncludes: { '**/*': ['@libsql/client'] }` **unconditionally**
  (`node_modules/@payloadcms/next/dist/withPayload/withPayload.js`) `[source-read]`, so the libsql
  native binaries were always going to be traced into the Vercel function — keeping db-sqlite
  is not a new cost. Against the 250 MB uncompressed function limit this is comfortable.
- **A TypeScript risk that must be checked the moment `db-postgres` is installed.** Both adapters ship
  a `declare module 'payload' { interface DatabaseAdapter … }` augmentation with **conflicting** member
  types — `db-sqlite`'s (`node_modules/@payloadcms/db-sqlite/dist/types.d.ts:188`) declares
  `beginTransaction: (options?: SQLiteTransactionConfig) => …`, `transactionOptions: SQLiteTransactionConfig`,
  `schema: Record<string, GenericRelation | GenericTable>`; `db-postgres`'s declares the Pg equivalents
  `[source-read]`. Interface merging normally rejects that with `TS2717`. **This repo already sets
  `skipLibCheck: true`** (`tsconfig.json`), and TS2717 is reported *inside the `.d.ts`*, so it should be
  suppressed. `[inferred]` — **verify with `npx tsc --noEmit` as the very first thing after
  `pnpm add @payloadcms/db-postgres`, before writing any config.** If the union assignment to
  `buildConfig({ db })` complains, the no-`as` fix is an explicit annotation:
  `const db: DatabaseAdapterObj = usePostgres ? postgresAdapter({…}) : sqliteAdapter({…})`
  (`DatabaseAdapterObj` is exported from `payload`).
- **`pnpm verify:seed` is SQLite-only and stays that way.** `src/seed/verify.ts:67` does
  `payload.db as unknown as { client: { execute } }` — `client` is the **libsql** client; the Postgres
  adapter has `pool` and `execute()` instead, so the cast lands on `undefined` and the script dies.
  Its raw SQL is SQLite-shaped too (`WHERE latest = 1` against a column Postgres will type as
  `boolean`), and section 3 reads media files off local disk, which Blob's `disableLocalStorage: true`
  guarantees are absent. **Never point `verify:seed` at production.** Under recommendation (a) it never
  sees Postgres and needs no change; under (b) it would have to be rewritten.

---

## 4. Build Command on Vercel

### 4.1 The answer

Add one script and one config file. **Do not change the existing `build` script.**

```jsonc
// package.json — scripts
{
  "build": "cross-env NODE_OPTIONS=\"--no-deprecation --max-old-space-size=8000\" next build",
  "ci": "cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build"
}
```

```jsonc
// vercel.json  (new file, repo root)
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "pnpm run ci"
}
```

**Build Command = `pnpm run ci`.** Put it in `vercel.json`, not the dashboard: `[documented]`
"The `buildCommand` property can be used to override the Build Command in the Project Settings
dashboard, and the `build` script from the `package.json` file for a given deployment… This value
overrides the Build Command in Project Settings."
(<https://vercel.com/docs/project-configuration/vercel-json>). Version-controlled, reviewable in the
same PR as the migration, and it cannot drift from the repo the way a dashboard field can.

Notes on the exact string:
- `cross-env NODE_OPTIONS=--no-deprecation` on the migrate half mirrors every other `payload` script in
  this repo and suppresses the Node punycode deprecation spam that would otherwise be the first thing
  in the build log. `cross-env` is a `dependencies` entry (not dev), so it survives a production install.
- `&&`, not `;` — a failed migration must fail the deployment. `runMigrationFile` exits 1 on SQL error
  `[source-read]`, and `&&` propagates it.
- ⚠️ **The one hole in `&&`:** the dev-push prompt in §2.3 exits **0**. `&&` cannot see that. There is no
  flag on `payload migrate` to make it non-interactive-safe; the defence is procedural (never dev-push
  Neon) plus `pnpm payload migrate:status` in the runbook's verification step.
- `--max-old-space-size=8000` is inherited from the existing `build` script. Vercel's build container is
  8 GB, so an 8000 MB heap cap leaves the rest of the container ~190 MB. It has never been exercised
  there. `[inferred]` If a build OOMs, that number is the first suspect — but do not pre-emptively
  change it, the local CI mirror depends on it.

### 4.2 Seeding must never be in the build. Six reasons, the last two measured here.

1. `[inferred]` The seed is **destructive by design** and a build runs on **every** deployment. Every
   push would wipe whatever the client edited in `/admin` since the last deploy.
2. `[inferred]` On Postgres that wipe is `DROP SCHEMA public CASCADE` (§3.4) — which also deletes
   `payload_migrations`, so the *next* deploy's `payload migrate` silently re-runs everything from
   batch 1 and the corruption is invisible in the build log.
3. `[inferred]` Preview deployments build too, and share the production Blob store even if Neon
   branching isolates the database.
4. `[inferred]` Builds are the wrong idempotency boundary: ephemeral, retried, cacheable, and they
   succeed whether or not the deployment is ever promoted.
5. `[source-read]` **The seed would deadlock the build's own schema.** With `NODE_ENV=production`
   (which Vercel sets), `connect()` skips `pushDevSchema` — so after the seed's drop nothing recreates
   the tables and the very next statement fails. The seed's `PAYLOAD_DROP_DATABASE` only works because
   push is there to rebuild behind it, and push is exactly what production does not have.
6. `[source-read]` `payload run src/seed/index.ts` calls `getPayload()`, which is a *second* Payload
   init inside the build with its own pool, on top of the one `next build` already holds.

**What does belong in the build:** `payload migrate` and nothing else. Schema, not content; idempotent
by construction (`payload_migrations` bookkeeping); loud on failure.

### 4.3 The build needs a populated database — and an empty one fails *silently*

`generateStaticParams` in the three `[slug]` routes calls `slugParams(await buildContext(), …)`
(`src/app/(frontend)/{blog,work,services}/[slug]/page.tsx`). Two distinct failure shapes:

| DB state at build | What happens |
| --- | --- |
| No tables (migration not run) | `payload.find` → `relation "posts" does not exist` → **build fails loudly.** Good. |
| Tables exist, no rows | `generateStaticParams` returns `[]` → **zero prerendered paths**, build succeeds, deployment goes green. The routes fall back to on-demand rendering and the README's `●` guarantee — the precondition for the revalidation gate — is quietly gone. `[inferred]` |

That second row is why the runbook (§8) seeds **before** the first real deployment rather than after.

### 4.4 Seeding production: the exact, safe recipe

Run it from the laptop, once, with production env pulled. Three non-obvious requirements, all
source-derived:

1. **Suppress push.** `payload run` does **not** set `NODE_ENV` (`payload/dist/bin/index.js`)
   `[source-read]`, so a plain `pnpm seed` against Neon runs with `NODE_ENV` undefined →
   `pushDevSchema` fires → a `batch: -1` row is written → **`payload migrate` is poisoned forever**
   (§2.3). Run it as `NODE_ENV=production pnpm seed` (or `PAYLOAD_MIGRATING=true pnpm seed`; either
   satisfies the guard in `connect()`).
2. **Do not let it drop the schema.** With push suppressed there is nothing to recreate the tables
   afterwards (§4.2 reason 5). The first seed runs against a freshly-migrated *empty* schema, where the
   drop buys nothing anyway. This requires the seed change in §3.4 (make the drop conditional on a
   `file:` URL) — **the seed cannot safely be run against Postgres as it is written today.**
3. **Never use the default admin credentials.** `src/seed/copy/team.ts` defaults to
   `SEED_ADMIN_EMAIL=dev@payloadcms.com` / `SEED_PASSWORD=halyard-dev`, and `src/seed/index.ts:233`
   **prints the password to stdout**. Seeding production without overriding both creates a live admin
   account whose password is committed to a public-ish repo. The person running the seed sets these
   themselves; no agent handles them.

**To re-seed production later** (a clean slate, not an incremental change), the source-supported route
is `payload migrate:fresh` — it drops the schema and replays every migration with `batch: 1`
(`drizzle/dist/migrateFresh.js`) `[source-read]`, leaving a correct `payload_migrations` table — and
*then* the (non-dropping) seed:

```bash
pnpm payload migrate:fresh --force-accept-warning
NODE_ENV=production SEED_ALLOW_REMOTE=true pnpm seed
```

Without `--force-accept-warning` it opens an interactive confirm and exits 0 on cancel `[source-read]`.

---

## 5. `@payloadcms/storage-vercel-blob` on 3.87.0

### 5.1 The first effort's claim: **confirmed, verbatim, from source**

`packages/storage-vercel-blob/src/index.ts` @ `v3.87.0` `[source-read]`:

```ts
/**
 * Vercel Blob storage read/write token
 * Usually process.env.BLOB_READ_WRITE_TOKEN set by Vercel
 * If unset, the plugin will be disabled and will fallback to local storage
 */
token: string | undefined

// ...
const isPluginDisabled = options.enabled === false || !options.token

// Don't throw if the plugin is disabled
if (!storeId && !isPluginDisabled) {
  throw new Error('Invalid token format for Vercel Blob adapter. Should be vercel_blob_rw_<store_id>_<random_string>.')
}
// ...
// If the plugin is disabled or no token is provided, do not enable the plugin
if (isPluginDisabled) {
  if (options.alwaysInsertFields) { /* … */ }
  return incomingConfig
}
```

So with `BLOB_READ_WRITE_TOKEN` unset the plugin returns the config **untouched** and local disk keeps
working. **No conditional is needed around the plugin, and the TODO comment already in
`src/collections/Media.ts` is accurate.** The token-format regex is only enforced when the plugin is
*not* disabled, so a malformed local value would still throw — leave it unset, don't set it to `''`
deliberately (that is falsy, so it is also fine, but unset is clearer).

### 5.2 The config, exactly

```ts
// src/payload.config.ts
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'

plugins: [
  vercelBlobStorage({
    collections: { media: true },     // must match Media.slug
    token: process.env.BLOB_READ_WRITE_TOKEN,
    clientUploads: true,
  }),
],
```

`enabled: true` is the default and adds nothing. Do **not** set `prefix`, `alwaysInsertFields` or
`addRandomSuffix` — see §5.4 and §7.

### 5.3 What changes for the `media` collection: nothing in the file, one thing at runtime

- `[source-read]` The plugin rewrites the collection itself:
  `upload: { …, disableLocalStorage: true }`. Do not set it in `Media.ts`.
- `[source-read]` `disableLocalStorage` touches **no field definitions** — it is only read in
  `uploads/generateFileData.js` and the create/update operations. **No column changes.**
- `[source-read]` `plugin-cloud-storage`'s `getFields` replaces the `url` field with a
  same-named, same-typed (`type: 'text'`) field plus hooks, and adds a `prefix` field **only** when
  `typeof prefix !== 'undefined' || alwaysInsertFields`. We set neither. `sizes` is added only when
  `upload.imageSizes` exists; `Media` deliberately has none.
- **Therefore the Drizzle schema is byte-identical whether the plugin is enabled or disabled.** That is
  what makes it safe to generate the migration on a laptop with no Blob token (§2.1) and deploy it to
  an environment where the plugin is live. `[source-read]` + `[inferred]`
- `[source-read]` `getAfterReadHook` only swaps in the absolute Blob URL when
  `disablePayloadAccessControl` is true. We leave it unset, so `media.url` stays
  `/api/media/file/<filename>` and bytes are served by `adapter.staticHandler` through Payload's API
  route. **This is what keeps `next.config.ts`'s `images.localPatterns` valid — see §7.2.**

### 5.4 `clientUploads: true` — mechanics, re-verified

The first effort's six-step description holds; the parts that matter for this deploy:

- `[source-read]` `initClientUploads` pushes a `POST /api/vercel-blob-client-upload-route` endpoint
  **only when enabled**, but **always** registers the client provider *and* — importantly —
  `config.admin.dependencies['@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler']`,
  with the literal comment *"Ensure client handler is always part of the import map, to avoid import map
  discrepancies between dev and prod"*. So generating the import map locally **without** a token still
  produces a production-correct map. It still has to be **regenerated and committed** — see §7.5.
- `[source-read]` The token-minting route's default gate is `({ req }) => !!req.user`
  (`getClientUploadRoute.ts`). This project's `media.create` is `authenticated`, so they agree today.
  Mirror it explicitly if that ever narrows.
- `[source-read]` Server-side uploads (the Local API path the seed uses) call
  `put(fileKey, buffer, { access, addRandomSuffix, allowOverwrite: true, cacheControlMaxAge, contentType, token })`
  — `allowOverwrite` is **hard-coded true**, so a re-seed overwrites the 18 deterministically-named
  objects rather than erroring or orphaning them. Good news for idempotency.
- `[inferred]` The seed's `clearUploads()` (`fs.rm` on `<cwd>/media`) does **not** clear the Blob store.
  Against Blob it is a harmless no-op on a local directory. Nothing to change; just don't read it as
  "the store was reset".

---

## 6. Node version

`[documented]` (<https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>, last updated
2026-02-27): available majors are **24.x (default)**, 22.x, 20.x, and —

> You can define the major Node.js version in the `engines#node` section of the `package.json` to
> override the one you have selected in the Project Settings.
> …when you set the Node.js version to **20.x** in the Project Settings and you specify a valid semver
> range for **Node.js 24** … in `package.json`, your project will be deployed with the latest **24.x**.

**So `package.json` wins. Today's disagreement resolves to 22.x, silently.** The dashboard's "24.x" is
already cosmetic.

**Recommendation: 22.x, and change the dashboard to 22.x so it stops lying.**

- `engines.node: "22.x"` (just pinned), CI's `actions/setup-node@v4` `node-version: 22`, and
  `@types/node@22.19.9` all agree. Matching the deployed runtime to the types the code is checked
  against is worth more than being on the newest major.
- `[documented]` Payload 3.87.0 declares `engines.node: "^18.20.2 || >=20.9.0"` — 22 and 24 both
  satisfy it, so this is a consistency choice, not a compatibility one.
- ⚠️ `[documented]` Note the docs' own example: `>=20.0.0` maps to **latest 24.x**. Exact-major forms
  (`22.x`, `^22.0.0`) are the only ones that pin. `22.x` is correct as written — do not loosen it.
- Verification after deploy: `[documented]` "run `node -v` in the Build Command or log
  `process.version`."

---

## 7. What silently breaks the static build

Route staticness is decided by Next's dynamic-API analysis, not by which database adapter is loaded, so
**nothing in the adapter swap itself converts a route from `○`/`●` to `ƒ`.** `pageContext()`'s careful
`headers()`-inside-the-`if` structure (`src/app/(frontend)/lib/context.ts`) is untouched by any of this.
The regressions are all *around* the swap:

**7.1 An empty-but-migrated database → zero prerendered paths, green build.** §4.3. The highest-
probability silent regression in the whole effort, and the reason for the runbook's ordering.
`[inferred]` If you want it to be loud, a one-line `if (params.length === 0) throw` in `slugParams`
would do it — a design call for the implementer, not something this ticket decides.

**7.2 `disablePayloadAccessControl: true` would break every prerendered page that renders an image.**
`next.config.ts` declares `images.localPatterns: [{ pathname: '/api/media/file/**' }]` and **no**
`remotePatterns`. Setting that plugin flag switches `media.url` to
`https://<storeId>.public.blob.vercel-storage.com/…` `[source-read]`, and `next/image` throws on an
unconfigured hostname **during prerender**, i.e. a hard build failure on `/`, `/work/[slug]`, etc.
**Leave `disablePayloadAccessControl` unset.** If someone later wants direct-from-CDN images (a real
performance win — today every image byte passes through a Vercel Function), it is a *paired* change:
the flag **and** `images.remotePatterns`.

**7.3 `NEXT_PUBLIC_SERVER_URL` is inlined at build time.** `src/app/(frontend)/layout.tsx:46` —
`metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL ?? 'https://halyard.studio')`. If it is not
set in Vercel **before the build**, every canonical and `og:image` on the production site points at
`halyard.studio`. Nothing fails; the pages render. Set it to
`https://nextnote-kave-mcdaniels-projects.vercel.app` and remember that changing it later requires a
**redeploy**, not just an env edit.

**7.4 `PAYLOAD_SECRET` missing → the build fails, loudly.** `payload/dist/index.js:318` `[source-read]`:
`if (!this.config.secret) { throw new Error('Error: missing secret key. A secret key is needed to secure Payload.') }`.
Since `generateStaticParams` calls `getPayload`, this is a build-time throw, not a runtime one. Same for
a missing `DATABASE_URL` (empty connection string → pool connect failure). Both must exist in the
**Production** environment before the first build. `PREVIEW_SECRET` is read at *runtime* only
(`src/collections/paths.ts`, `next/preview/route.ts`) — its absence disables preview rather than
breaking the build.

**7.5 A stale `importMap.js` breaks admin uploads, not the build.**
`src/app/(payload)/admin/importMap.js` is committed and currently has 24 entries, none of them the Blob
client handler. `next build` does **not** regenerate it — `generateImportMap` runs from
`payload/dist/bin/index.js` (`generate:importmap`) and from the dev/HMR `reload` path, never from a
production build `[source-read]`. **Run `pnpm generate:importmap` and commit the result in the same
commit that adds the plugin.**

**7.6 `payload generate:types`.** The Postgres adapter uses `idType: 'serial'` by default → Payload ids
stay `number`, so `payload-types.ts` and the seed's `Map<string, number>` are unaffected. Setting
`idType: 'uuid'` would flip every id to `string` and cascade through the seed, `verify.ts`, and the
tests. **Don't.** `[source-read]`

**7.7 The Vercel ↔ GitHub account split.** `[documented from the map]` The repo lives under
`vali-mohammadi`; the Vercel team is `kave-mcdaniels-projects`. `vercel.json`'s `buildCommand` is read
from the **deployment source**, so it applies to CLI deploys (`vercel --prod`, which uploads the working
tree) exactly as it does to Git deploys. Choosing CLI deploys therefore costs nothing here. This ticket
does not decide that question — it just records that §4.1 works either way.

---

## 8. The runbook

Phase A needs **no Neon and no credentials** — it can run right now, in parallel with the user's
dashboard provisioning. That is the whole payoff of §2.1.

### Phase A — prepare the code (no database required)

1. **Install the two pre-approved packages.**
   ```bash
   pnpm add @payloadcms/db-postgres@3.87.0 @payloadcms/storage-vercel-blob@3.87.0
   ```
   Pin to `3.87.0` — every other `@payloadcms/*` in `package.json` is exact-pinned, and the adapters
   declare `peerDependencies: { payload: '3.87.0' }` (exact) `[source-read, npm registry]`.
   `@payloadcms/db-postgres` pulls `pg@8.20.0`, `drizzle-kit@0.31.7`, `drizzle-orm@0.45.2` — the last
   two already in the lockfile at those exact versions, so no duplication.
   `@payloadcms/storage-vercel-blob` pulls `@vercel/blob@2.3.1` and
   `@payloadcms/plugin-cloud-storage@3.87.0`. **Neither pulls `@vercel/postgres`.**

2. **Immediately** `npx tsc --noEmit`. This is the §3.5 dual-augmentation check. Fix before writing any
   config; if it is clean, the conditional adapter is safe.

3. **Edit `src/payload.config.ts`** — conditional adapter (§1.2) + the plugin (§5.2). Replace the
   `plugins: []` line. Keep the `sqliteAdapter` branch's `busyTimeout: 5000` and its docblock.

4. **Edit `src/seed/index.ts`** — the remote guard and the conditional drop (§3.4):
   ```ts
   const isLocalDatabase = (process.env.DATABASE_URL ?? '').startsWith('file:')

   if (!isLocalDatabase && process.env.SEED_ALLOW_REMOTE !== 'true') {
     throw new Error(
       'Refusing to seed: DATABASE_URL is not a local file: URL. On Postgres this seed runs ' +
       'DROP SCHEMA public CASCADE. Set SEED_ALLOW_REMOTE=true only if you mean that.',
     )
   }

   // Only SQLite can be dropped safely: the drop relies on Drizzle push to rebuild the
   // tables behind it, and push is off whenever NODE_ENV=production (see connect()).
   if (isLocalDatabase) {
     process.env.PAYLOAD_DROP_DATABASE = 'true'
   }
   ```
   Update the file's header docblock — mechanism (1) is no longer unconditional.

5. **`pnpm generate:importmap`**, and commit `src/app/(payload)/admin/importMap.js` (§7.5). Expect one
   new entry: `@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler`.

6. **Generate the initial migration, with no database:**
   ```bash
   DATABASE_URL=postgres://placeholder:placeholder@localhost:5432/placeholder \
     pnpm payload migrate:create initial --force-accept-warning
   ```
   `localhost:5432` is never dialled (§2.1); the URL only has to *look* like Postgres so the
   conditional picks the Postgres branch. An inline assignment wins over `.env`, because Payload's
   `loadEnv` uses `@next/env`, which does not overwrite variables already present in `process.env`
   `[source-read: payload/dist/bin/loadEnv.js]` `[inferred: the non-overwrite semantics]`.

   **Review the emitted SQL** — this is the artifact everything downstream depends on. Then commit all
   three files: `src/migrations/<ts>_initial.ts`, `<ts>_initial.json` (the snapshot — *not* optional),
   and `src/migrations/index.ts`.

7. **Check the new files pass the standing gates.** `src/migrations/**` is inside `tsconfig.json`'s
   `include` (`**/*.ts`) and eslint's scope. Run `npx tsc --noEmit && pnpm lint`. A generated migration
   is machine-formatted; if Prettier/eslint objects, format it rather than excluding the directory.

8. **Re-run the whole local CI mirror on SQLite** to prove nothing regressed:
   ```bash
   pnpm lint && npx tsc --noEmit && pnpm seed && pnpm build && pnpm verify:seed && pnpm test:int
   ```
   `pnpm build`'s route table must still show the three `[slug]` routes as `●` and only
   `/admin`, `/api`, the two preview handlers as `ƒ` (§7).

9. **Add `vercel.json`** with `buildCommand: "pnpm run ci"`, and the `ci` script to `package.json`
   (§4.1).

### Phase B — after the user's Neon + Blob stores exist

10. **Link the project** (writes `.vercel/`, which is gitignored):
    `vercel link --scope kave-mcdaniels-projects --project nextnote`.

11. **Confirm the injected variables exist** without reading their values:
    `vercel env ls production`. Expect `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `PG*`, `POSTGRES_*`
    from Neon and `BLOB_READ_WRITE_TOKEN` from Blob.

12. **Add the three variables Vercel does not inject**, each piped from stdin, never echoed:
    `PAYLOAD_SECRET` and `PREVIEW_SECRET` (newly minted random values — ordinary deployment work under
    the map's credential law) and `NEXT_PUBLIC_SERVER_URL` =
    `https://nextnote-kave-mcdaniels-projects.vercel.app` (§7.3 — it is inlined at build time, so it
    must exist before step 15).
    ```bash
    openssl rand -hex 32 | tr -d '\n' | vercel env add PAYLOAD_SECRET production
    ```

13. **Pull production env to `.env.production.local` — NOT `.env.local`.** `[source-read + inferred]`
    Payload and Next load `.env.local` in **both** dev and production mode, but
    `.env.production.local` **only** when `NODE_ENV=production`. Pulling into `.env.production.local`
    therefore means `next dev` and a bare `pnpm seed` keep seeing `.env`'s
    `DATABASE_URL=file:./nextnote.db`, and the Neon URL is visible only to commands that opt in with
    `NODE_ENV=production`. This one filename choice is most of the §3.4 defence.
    ```bash
    vercel env pull .env.production.local --environment=production
    ```
    (Covered by `.gitignore`'s `.env*.local` and `.env*`.)

14. **Migrate Neon from the laptop**, then confirm:
    ```bash
    NODE_ENV=production pnpm payload migrate
    NODE_ENV=production pnpm payload migrate:status
    ```
    Expect one row, `batch 1`, and **no** `dev`/`batch -1` row. If a `-1` row is ever there, stop:
    something dev-pushed the production database and the build's `payload migrate` will silently
    no-op (§2.3).

15. **Seed production once**, with credentials the operator chooses and this agent never sees:
    ```bash
    NODE_ENV=production SEED_ALLOW_REMOTE=true \
      SEED_ADMIN_EMAIL='<real address>' SEED_PASSWORD='<strong password>' \
      pnpm seed
    ```
    `NODE_ENV=production` is load-bearing twice: it suppresses `pushDevSchema` (§4.4.1) *and* it is what
    loads `.env.production.local`. The seed prints the password to stdout — run it somewhere the
    scrollback is not shared.

16. **Deploy.** `vercel --prod` (CLI, sidestepping the GitHub/Vercel account split) or a push to `main`
    if Git integration is connected. The build runs `payload migrate` again; it will find the
    migration already applied and do nothing.

17. **Read the build log, not just the green tick.** Confirm: `payload migrate` printed
    "No migrations to run." (or migrated cleanly); the route table still shows `●` for the three
    `[slug]` routes **with non-zero path counts**; and no `Invalid token format for Vercel Blob`.

18. **Reconcile the Node version.** Set Settings → Build and Deployment → Node.js Version to **22.x**
    so the dashboard matches `engines.node`, which is already winning (§6). Confirm with
    `node -v` output in the build log if you want proof.

19. **Production QA** — the map's acceptance list. Note for whoever writes it: with the Payload-proxied
    media URLs of §5.3, an image request is `/api/media/file/<name>` → Vercel Function → Blob fetch, so
    first-load image latency is worse than a CDN-direct URL. That is a *known consequence*, not a bug.

---

## Env var summary

| Variable | Set by | Needed at | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | Neon integration (pooled) | build + runtime | `postgresAdapter({ pool: { connectionString } })`. Its **prefix** also selects the adapter (§1.2). |
| `DATABASE_URL_UNPOOLED` | Neon integration | — | Escape hatch for a pooler-hostile migration only (§1.3). |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store | runtime (+ build, harmlessly) | Unset ⇒ plugin self-disables ⇒ local disk (§5.1). |
| `PAYLOAD_SECRET` | You, minted | **build** + runtime | Missing ⇒ `next build` throws "missing secret key" (§7.4). |
| `PREVIEW_SECRET` | You, minted | runtime | Missing ⇒ preview disabled, not open. |
| `NEXT_PUBLIC_SERVER_URL` | You | **build** (inlined) | Missing ⇒ canonical/og URLs silently point at `halyard.studio` (§7.3). |
| `SEED_ADMIN_EMAIL`, `SEED_PASSWORD` | Operator, at the seed command only | one-off seed | **Never** set these as Vercel project env vars. |
| `SEED_ALLOW_REMOTE` | Operator, at the seed command only | one-off seed | The §3.4 opt-in. |
| `PG*`, `POSTGRES_*` | Neon integration | — | Unused. `createDatabase` reads `POSTGRES_URL` as a fallback — neutralised by `disableCreateDatabase: true`. |

---

## Answers to the seven questions, in one line each

1. `postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL || '' }, disableCreateDatabase: true })`; **pooled** `DATABASE_URL` for runtime, build and migrations alike, unpooled only as a documented escape hatch (§1).
2. **No live database needed** for `migrate:create` — `disableDBConnect` + a pure snapshot diff. Generate and commit before Neon exists; `payload migrate` in the Build Command applies it. Local push mode may stay, because the push/migrate prohibition is per-database (§2).
3. **(a) local stays SQLite**, conditional adapter keyed on the `DATABASE_URL` prefix. `PAYLOAD_DROP_DATABASE=true` on Postgres is `DROP SCHEMA public CASCADE` and must be made opt-in (§3).
4. `"ci": "cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build"`, wired as `vercel.json`'s `buildCommand: "pnpm run ci"`. Seeding is never a build step — six reasons, two of them mechanical (§4).
5. Plugin config as in §5.2; **self-disable on missing token confirmed verbatim from source**; the media collection needs **no** edit, and the Drizzle schema is unchanged by enabling it (§5).
6. `engines.node` **overrides** the dashboard, so 22.x already wins; keep 22.x and change the dashboard to match (§6).
7. Seven named regressions, the top three being: an empty-but-migrated DB prerendering zero paths with a green build; `disablePayloadAccessControl: true` breaking `next/image` at prerender; and a stale `importMap.js` breaking admin uploads (§7).

---

## Sources

**Installed source** (`/Users/kave/Repos/nextnote-poc/node_modules`, all `3.87.0` unless noted)
- `payload/dist/bin/migrate.js` — `disableDBConnect: args[0] === 'migrate:create'`
- `payload/dist/bin/index.js` — subcommand dispatch, `generate:importmap`, `run` (no `NODE_ENV`)
- `payload/dist/bin/loadEnv.js` — `@next/env` `loadEnvConfig`
- `payload/dist/index.js` — `db.init()` / `db.connect()` split (L369–381), secret check (L318)
- `payload/dist/uploads/getBaseFields.js`, `generateFilePathOrURL.js` — core `url` field
- `@payloadcms/drizzle/dist/utilities/buildCreateMigration.js` — the snapshot diff
- `@payloadcms/drizzle/dist/utilities/pushDevSchema.js` — the `batch: -1` marker
- `@payloadcms/drizzle/dist/migrate.js`, `migrateFresh.js` — the dev-push prompt, `process.exit(0)`
- `@payloadcms/drizzle/dist/postgres/{dropDatabase,createDatabase,defaultSnapshot,requireDrizzleKit,types.d}.js`
- `@payloadcms/db-sqlite/dist/{connect.js,types.d.ts}` — push guard, module augmentation
- `@payloadcms/next/dist/withPayload/withPayload.js` — `serverExternalPackages`, tracing
- `tsconfig.json` (`skipLibCheck: true`), `next.config.ts` (`images.localPatterns`)

**Payload source, tag `v3.87.0`** (github.com/payloadcms/payload/tree/v3.87.0)
- `packages/db-postgres/src/{index,connect,types}.ts`
- `packages/storage-vercel-blob/src/{index,uploadFile}.ts`
- `packages/plugin-cloud-storage/src/{plugin.ts,fields/getFields.ts,hooks/afterRead.ts,utilities/initClientUploads.ts}`

**npm registry** (checked 2026-08-07)
- `@payloadcms/db-postgres@3.87.0` deps: `pg@8.20.0`, `drizzle-kit@0.31.7`, `drizzle-orm@0.45.2`, … — **no `@vercel/postgres`**
- `@payloadcms/db-vercel-postgres@3.87.0` deps: includes `@vercel/postgres@^0.10.0`
- `@vercel/postgres@0.10.0` — deprecation notice, verbatim, still live: *"@vercel/postgres is deprecated. If you are setting up a new database, you can choose an alternate storage solution from the Vercel Marketplace…"* → **the first effort's finding stands, unchanged.**
- `@payloadcms/storage-vercel-blob@3.87.0` deps: `@vercel/blob@2.3.1`, `@payloadcms/plugin-cloud-storage@3.87.0`

**Vercel docs**
- <https://vercel.com/docs/project-configuration/vercel-json> — `buildCommand` overrides Project Settings
- <https://vercel.com/docs/functions/runtimes/node-js/node-js-versions> — 24.x default; `engines.node` overrides
- <https://vercel.com/docs/functions/limitations> — 4.5 MB body, fd budget, memory/duration
- <https://vercel.com/docs/project-configuration> — configuration surface

**Payload docs** (used only where source was unavailable or as corroboration)
- <https://payloadcms.com/docs/database/migrations> — "do not mix 'push' and migrations with your local development database"
- <https://payloadcms.com/docs/database/postgres>, `/sqlite`, `/upload/storage-adapters`
- <https://payloadcms.com/docs/production/deployment> — persistent filesystem requirement

**Neon**
- <https://neon.com/docs/guides/vercel-native-integration> — injected variable names, pooled vs unpooled
- <https://neon.com/docs/guides/vercel-postgres-transition-guide> — the Vercel Postgres → Neon handover

**Prior art**
- `.scratch/nextnote-agency-site/research/06-vercel-deployment-delta.md` — its two headline claims
  (avoid `db-vercel-postgres`; the Blob plugin self-disables) are **both confirmed**. Corrections made
  here: it recommended pinning Node **24.x** (§6 says 22.x, for consistency with CI and `@types/node`);
  it treated the pooled-vs-unpooled split for migrations as unsettled (§1.3 settles it on pooled); and
  it did not know that `migrate:create` needs no database, which changes the whole execution order.
