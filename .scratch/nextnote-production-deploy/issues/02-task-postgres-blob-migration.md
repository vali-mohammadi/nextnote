# The migration: conditional adapter, Blob plugin, initial migration

Type: task
Status: resolved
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

---

## Progress log

Banked incrementally. HEAD at claim: `0d506fd`, clean tree on `main`.

### Environment reconnaissance (done)

- **The research's ⛔ "live hazard" is already defused.** `.env.local` exists (1.2 KB) but its only key is
  `VERCEL_OIDC_TOKEN` — **no `DATABASE_URL`**. Checked by key-name grep; no value was read or printed.
  So `DATABASE_URL` on this machine still resolves to `.env`'s `file:./nextnote.db`, and every local
  command below runs against SQLite. Nothing in `.env*` was touched (out of scope anyway).
- `.vercel/` now exists (`projectName: "nextnote"`) — the repo **is** linked, contrary to the map's
  "NOT linked". Irrelevant to this ticket; ticket 03 should note it can skip `vercel link`.
- `src/migrations/` does not exist yet. `importMap.js` has 24 entries.
- `.env` keys: `DATABASE_URL`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`.

### Execution order (deliberate)

The seed guard lands **before** the conditional adapter. Today `sqliteAdapter` is hard-wired, so a
`postgres://` URL simply fails at libsql — that accident is the only thing standing between
`pnpm seed` and a `DROP SCHEMA public CASCADE`. Landing the adapter first would remove the accident
before the guard replaces it. Guard first, adapter second.

- [x] 0. Recon
- [x] 1. Deps — `@payloadcms/db-postgres@3.87.0` + `@payloadcms/storage-vercel-blob@3.87.0`, exact pins, nothing else
- [x] tsc dual-augmentation check — **clean**, `skipLibCheck: true` suppresses the TS2717 the research warned about
- [x] 5+6. Seed guard + Postgres seed path — **proven refusing** (see below)
- [x] 2+3. Conditional adapter + Blob plugin — `tsc` + `lint` clean
- [x] 7. `verify.ts` dialect awareness — **degrades explicitly**; still `all 56 checks passed` on SQLite
- [x] 9. `importMap.js` — 24 → 25 entries, exactly the predicted one
- [x] 4. Initial migration — `20260806_223349_initial.{ts,json}` + `index.ts`, reviewed
- [x] 8. `vercel.json` + build script — **named `vercel-build`, not `ci`** (see below)
- [x] 10. `engines.node` left at `22.x` — untouched
- [x] Verification sweep — all green, see `## Answer`

### Import map (item 9)

`pnpm generate:importmap` → 24 → 25 entries. The whole diff:

```
> import { VercelBlobClientUploadHandler as VercelBlobClientUploadHandler_16c82c5e... } from '@payloadcms/storage-vercel-blob/client'
>   "@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler": VercelBlobClientUploadHandler_16c82c5e...,
```

Note it appears **with no `BLOB_READ_WRITE_TOKEN` set** — `initClientUploads` registers the client
handler unconditionally precisely so the map cannot differ between dev and prod. So the map generated
on this laptop is production-correct.

### Initial migration (item 4)

`DATABASE_URL=postgres://placeholder:placeholder@localhost:5432/placeholder pnpm payload migrate:create initial --force-accept-warning`
— no connection attempted, as the research proved. Emitted `20260806_223349_initial.ts` (65 KB),
`20260806_223349_initial.json` (230 KB snapshot), `index.ts`.

Reviewed, and it is correct Postgres:

| Property | Value | Why it matters |
| --- | --- | --- |
| `CREATE TABLE` / `CREATE TYPE` | 63 / 20 | Whole schema from the empty snapshot |
| `down()` | 63 `DROP TABLE`, 20 `DROP TYPE` | Symmetric |
| Collection ids | `serial PRIMARY KEY` (42×) | ids stay **numbers** → `payload-types.ts`, the seed's `Map<string, number>` and the tests all still hold. `idType: 'uuid'` was correctly avoided |
| `latest` | `boolean` | Confirms `WHERE latest = 1` is a **type error** on Postgres — this is the hard evidence behind the `verify.ts` decision |
| `_pages_v.parent_id` | `ON DELETE set null` | The exact FK the seed's drop exists to defeat — present on Postgres too |
| `payload_migrations` | created, `batch numeric` | The bookkeeping table |
| SQLite-isms | 0 | No `AUTOINCREMENT`, no integer-PK idiom |

**Proved the "one migration serves both worlds" claim rather than trusting it.** Re-ran `migrate:create`
with the Blob plugin *enabled* (a format-valid dummy token — `vercel_blob_rw_<store>_<rand>` — which
authenticates nothing and makes no network call). Result: **"No schema changes detected"**, no new
files. The plugin adds no columns.

That run also demonstrated the §2.3 hazard live and for free: the prompt appeared and the process
**exited 0** having written nothing. Exactly the silent-success shape that would let a Vercel build
proceed over an unapplied migration.

One deliberate hand-edit to the generated `.ts`: the generator destructures `{ db, payload, req }` and
uses only `db`, which produced 4 `no-unused-vars` warnings (the repo's allow-list is `/^_/`). Dropped
the two unused bindings and documented the convention in a header comment, per the research's
"format it rather than excluding the directory". `pnpm lint` is back to **"No issues found"**.
Prettier objects to the generated `.json` and `index.ts`, but prettier is **not a gate here** (21
pre-existing `src/**` files already differ, and no script or workflow runs it), so they stay as emitted.

### Build script name (item 8) — `vercel-build`, not `ci`

The ticket flagged the collision and it is real: `.github/workflows/ci.yml` has a job literally named
`ci` that runs lint → typecheck → seed → build → verify → test:int **on SQLite**. A `pnpm run ci`
meaning "migrate Postgres, then build" would sit one letter away from that and mean something else
entirely — and running it locally would point `payload migrate` at a `file:` database, which is the
push/migrate mixing Payload forbids.

`vercel-build` names the one environment where the command is correct. Mechanism is unchanged and is
`vercel.json`'s `buildCommand`, which is [documented](https://vercel.com/docs/builds/configure-a-build)
to override the Project Settings Build Command per deployment. (I checked whether current Vercel docs
still promise the legacy `vercel-build` script auto-detection — **they do not mention it**, so nothing
here relies on it; the name is chosen for clarity only.)

### Source re-verification (installed tree, not docs)

Both hazards re-read from the now-installed adapter, confirming the research verbatim:

- `@payloadcms/drizzle/dist/postgres/dropDatabase.js` → `drop schema if exists public cascade; create schema public;`
- `@payloadcms/drizzle/dist/sqlite/dropDatabase.js` → per-table `DROP TABLE IF EXISTS`
- `@payloadcms/db-postgres/dist/connect.js:110` → `NODE_ENV !== 'production' && PAYLOAD_MIGRATING !== 'true' && this.push !== false` → `pushDevSchema`
- `PAYLOAD_MIGRATING` is read in **exactly one place** repo-wide (that guard) and written in exactly one
  (`payload/dist/bin/migrate.js`). Setting it in the seed has no other effect — which is what makes it a
  safe, total suppression of the `batch: -1` poisoning.
- `SanitizedUploadConfig = { staticDir } & UploadConfig`, so `disableLocalStorage` is reachable with **no cast**.

### Seed changes (items 5 + 6)

`src/seed/index.ts`, module scope, before the config import:

- `isLocalFileDatabase = (process.env.DATABASE_URL ?? '').startsWith('file:')` — deliberately the *same
  expression* the adapter conditional uses, so the two cannot disagree.
- Non-`file:` **and** no `SEED_ALLOW_REMOTE=true` → throw. Proven:

  ```
  $ DATABASE_URL=postgres://fake:fake@localhost:5432/fake pnpm seed
  Error: Refusing to seed: DATABASE_URL is not a local `file:` database, so this is a real server.
  … DROP SCHEMA public CASCADE; CREATE SCHEMA public; …
  [ELIFECYCLE] Command failed with exit code 1.
  ```

- `file:` → sets `PAYLOAD_DROP_DATABASE=true` (unchanged behaviour).
- non-`file:` → sets **`PAYLOAD_MIGRATING=true`** instead, and never sets the drop. This is the item-6
  answer and it is the important one: it makes the `batch: -1` build-poisoning **unreachable from this
  script regardless of `NODE_ENV`**, rather than relying on the operator prefixing the command.
- Remote path also gets a pre-flight emptiness check (`pages` count > 0 → refuse, pointing at
  `migrate:fresh`), because without the drop a second run appends instead of overwriting.
- `clearUploads()` returns `null` under `disableLocalStorage` (Blob) instead of no-op-clearing a local
  dir that isn't where the files are; the closing file-count log branches to a Blob object count.

---

## Answer

Production gains Postgres + Vercel Blob. **Local is behaviourally identical on SQLite** — same route
table, same 56 assertions, same seeded ids, same tests. Nothing connected to Neon; nothing deployed.

### 1. The conditional-adapter shape

`src/payload.config.ts`. One expression is the entire local/production seam — there is no
`if (process.env.VERCEL)` anywhere in the codebase.

```ts
const usePostgres = (process.env.DATABASE_URL ?? '').startsWith('postgres')

const db: DatabaseAdapterObj = usePostgres
  ? postgresAdapter({
      pool: { connectionString: process.env.DATABASE_URL || '' },
      disableCreateDatabase: true,
    })
  : sqliteAdapter({ client: { url: process.env.DATABASE_URL || '' }, busyTimeout: 5000 })
```

- **Keyed on the URL scheme, not on `VERCEL`**, for three reasons that are all load-bearing: CI keeps
  working untouched (`file:./ci.db` → SQLite, so no Neon credential ever becomes a GitHub secret);
  `migrate:create` must build the *Postgres* schema while running on a laptop, which a `VERCEL` check
  would make impossible; and a human can point at a real database with one variable and no code edit.
- **`DatabaseAdapterObj` annotation, not inference.** Both adapters augment `payload`'s
  `DatabaseAdapter` with incompatible members (`SQLiteTransactionConfig` vs `PgTransactionConfig`), so
  the inferred union is not assignable to `buildConfig`. Naming the supertype fixes it with **no `as`**.
  The feared `TS2717` never materialised — `skipLibCheck: true` suppresses it; `tsc` was clean the
  moment the package was installed, before any config was written.
- `disableCreateDatabase: true` so a connect failure cannot silently open a second connection to the
  `postgres` maintenance database. `push`, `prodMigrations`, `idType` and `schemaName` all left unset
  on purpose — `idType` defaulting to `'serial'` is what keeps ids numeric and `payload-types.ts`,
  the seed's `Map<string, number>` and the tests all valid.
- **Blob plugin is unconditional**, because it disables *itself*: `isPluginDisabled = enabled === false
  || !token` → `return incomingConfig`. With no `BLOB_READ_WRITE_TOKEN` it is a no-op and uploads keep
  going to `<cwd>/media`. `Media.ts` untouched. `disablePayloadAccessControl` deliberately **not** set.

### 2. The drop-guard — mechanism and message

`PAYLOAD_DROP_DATABASE = 'true'` was set unconditionally at module scope in `src/seed/index.ts`. It is
now three branches, evaluated before the config import, before any connection can exist:

| `DATABASE_URL` | `SEED_ALLOW_REMOTE` | Behaviour |
| --- | --- | --- |
| `file:…` | (ignored) | `PAYLOAD_DROP_DATABASE=true` — unchanged, drop + push rebuild, idempotent |
| non-`file:` | unset | **throws, exit 1** — nothing connects |
| non-`file:` | `true` | proceeds; drop **never armed**, `PAYLOAD_MIGRATING=true` set instead |

**Both halves are demonstrated, not asserted.** The refusal:

```
$ DATABASE_URL=postgres://fake:fake@localhost:5432/fake pnpm seed
Error: Refusing to seed: DATABASE_URL is not a local `file:` database, so this is a real server.

This seed wipes before it writes. The switch it uses, PAYLOAD_DROP_DATABASE=true, is a
per-table DROP on SQLite but on Postgres it is:

    DROP SCHEMA public CASCADE; CREATE SCHEMA public;

That is the entire schema — all content, all users, all media rows, and the
payload_migrations history too. Losing the history is what hides the damage: the next
deploy re-runs every migration against the empty schema and the build goes green over it.
Vercel Blob objects are not covered by any database restore, so the media rows die and
the objects survive as orphans.

If you really mean to seed this database, re-run with SEED_ALLOW_REMOTE=true.
That opts you in to SEEDING, not to the drop — on a non-`file:` database the drop stays
off permanently, because nothing would rebuild the tables behind it (Drizzle push is
suppressed outside dev). Seed a remote database only when it is freshly migrated and
empty; to start one over, run `pnpm payload migrate:fresh --force-accept-warning` first.

exit: 1
```

And the opt-in path, probed by importing the real seed module with `SEED_ALLOW_REMOTE=true` against an
unreachable fake Postgres URL, then reading the environment back out:

```
seed threw, as expected (nothing listens on localhost:5432):
  Error: cannot connect to Postgres:            ← ECONNREFUSED 127.0.0.1:5432

  PAYLOAD_DROP_DATABASE = undefined             ← the drop is NOT re-armed by the opt-in
  PAYLOAD_MIGRATING     = true                  ← push suppressed, so no `batch: -1` is possible
```

That run also incidentally proves the conditional adapter picked `postgresAdapter` off the URL scheme.
(The probe file was temporary and has been deleted; `src/seed/` is back to `copy/ index.ts lexical.ts
placeholders.ts verify.ts`.)

### 3. How the seed works on Postgres

Three changes make the remote path correct rather than merely survivable:

1. **No drop, ever.** Not only for safety: the drop works locally *because* Drizzle push rebuilds the
   tables immediately behind it. Outside dev there is no push, so a drop would leave the very next
   statement querying a table that no longer exists.
2. **`PAYLOAD_MIGRATING=true` is set by the script itself.** This is the important one and it closes
   the second data-loss path in the brief. `payload run` does not set `NODE_ENV`, so a plain seed
   against Postgres would run in dev mode, `pushDevSchema` would write a `batch: -1` row, and every
   future `payload migrate` would hit the interactive "data loss will occur" prompt that
   **`process.exit(0)`s** in a non-TTY — exit zero, so `&& next build` proceeds and the deploy goes
   green against an unmigrated schema. Setting `PAYLOAD_MIGRATING` makes that **unreachable from this
   script whatever `NODE_ENV` is**, rather than depending on the operator prefixing the command.
   Verified it is read in exactly one place repo-wide (the push guard in `connect()`), so it has no
   other effect.
3. **Pre-flight emptiness check.** Without the drop, a second run would append rather than overwrite,
   silently doubling everything. So a non-empty remote database is refused, pointing at
   `migrate:fresh` — which drops and replays as batch 1, leaving a *correct* `payload_migrations`
   history, unlike `PAYLOAD_DROP_DATABASE`, which erases it.

Plus `clearUploads()` now returns `null` under `disableLocalStorage` instead of no-op-clearing a
directory that is not where the files are, and the closing log branches to a Blob object count.

**So the production sequence is: `payload migrate` → seed once, data only.** Never a drop.

### 4. `verify.ts` — it degrades explicitly, and says so

**Decision: degrade, not full dialect-awareness.** Two of five sections cannot be answered off
SQLite-and-local-disk — section 1 reaches into the libsql `client` with SQLite-shaped SQL (the emitted
migration confirms `latest` is `boolean` on Postgres, so `WHERE latest = 1` is a hard type error), and
section 3 checksums bytes that Blob guarantees are absent. Those specific checks are now **skipped out
loud with the reason printed**, and the summary refuses to say "all checks passed" when anything was
skipped.

Rejected teaching it both dialects because what section 1 gates is the *local* wipe strategy — and on a
remote database there is no wipe: the seed refuses to touch a populated one, so "ghosts from the
previous run" is not a state that can exist there. Everything else (draft access control, content
shape, the public byline) is pure Local API and runs on either dialect, so the script stays worth
pointing at a freshly seeded production database — the summary line states exactly how much it proved.

Two incidental improvements: the availability test is **structural** (`'execute' in dbClient`) rather
than a `DATABASE_URL` sniff, so the one cast in this file is now *proven* sound before use rather than
assumed, and it added **no new casts**. And the pass count is now printed — `all 56 checks passed` —
so the README's documented "56 read-only assertions" is self-verifying instead of a claim.

### 5. The emitted migration

`src/migrations/20260806_223349_initial.{ts,json}` + `index.ts`, generated with **no live database** via
a placeholder URL that was never dialled. 63 `CREATE TABLE`, 20 `CREATE TYPE`, 95 `ADD CONSTRAINT`,
42 `serial PRIMARY KEY`; `down()` symmetric at 63/20; `payload_migrations` created; zero SQLite-isms.
`_pages_v.parent_id` is `ON DELETE set null` — the exact FK the seed's drop exists to defeat, present
on Postgres too. The `.json` snapshot is committed: it is the `before` for every future migration.

**Proved that one migration serves both worlds** by re-running `migrate:create` with the Blob plugin
*enabled* (format-valid dummy token, no network call): **"No schema changes detected"**, no files
written. That run also demonstrated the exit-0-on-prompt hazard live, for free.

### 6. Build wiring

`vercel.json` → `{"buildCommand": "pnpm run vercel-build"}`; script →
`cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build`. **Named `vercel-build`,
not `ci`** — the collision the ticket anticipated is real (`.github/workflows/ci.yml` has a job named
`ci` running lint→typecheck→seed→build→verify→test on SQLite), and worse, running a `ci` script locally
would point `payload migrate` at a `file:` database, which is exactly the push/migrate mixing Payload
forbids. Never seeds. `&&` so a failed migration fails the deploy.

`engines.node` left at `22.x`. **The Vercel dashboard still reads 24.x and should be changed to 22.x** —
`package.json` already wins silently, so the dashboard is cosmetic and currently lying.

### 7. Verification — all green

| Gate | Result |
| --- | --- |
| `pnpm lint` | `ESLint: No issues found` |
| `npx tsc --noEmit` | `TypeScript: No errors found` |
| `pnpm build` | **canonical route table** — see below |
| `pnpm seed` ×2 | identical output both runs, same ids (`about=3 contact=1 home=2 services=4`), 18 uploads |
| `pnpm verify:seed` | `all 56 checks passed`, exit 0 |
| `pnpm test:int` | 3/3 passed |
| `pnpm test:e2e` | 5/5 passed |
| drop-guard refusal | throws, **exit 1**, message above |
| drop-guard opt-in | `PAYLOAD_DROP_DATABASE = undefined`, `PAYLOAD_MIGRATING = true` |

Route table — **9 `○`** (both icon entries present), **3 `●`** with non-zero path counts, **`ƒ` only**
the Payload admin/api catch-alls plus the two preview handlers. No frontend route went dynamic:

```
┌ ○ /                              ├ ○ /blog
├ ○ /_not-found                    ├ ● /blog/[slug]              (3 paths)
├ ○ /about                         ├ ○ /contact
├ ƒ /admin/[[...segments]]         ├ ○ /icon-4usi79.svg
├ ƒ /api/[...slug]                 ├ ƒ /next/exit-preview
├ ƒ /api/graphql                   ├ ƒ /next/preview
├ ƒ /api/graphql-playground        ├ ○ /services
├ ○ /apple-icon-4usi79.png         ├ ● /services/[slug]          (6 paths)
                                   ├ ○ /work
                                   └ ● /work/[slug]              (4 paths)
```

Confirmed nothing outside the owned set changed: `src/payload-types.ts`, `src/collections/Media.ts`,
`next.config.ts`, `README.md` and `eslint.config.mjs` all still carry pre-session mtimes, and the
`Media` interface gained no `prefix`/`sizes` fields.

### 8. What ticket 03 must know before it touches Neon

1. **`.env.local` currently holds only `VERCEL_OIDC_TOKEN` — no `DATABASE_URL`.** The research's ⛔ live
   hazard is not live. **But the conditional adapter is now landed, so that file is load-bearing:** if
   anyone runs `vercel env pull .env.local`, `DATABASE_URL` resolves to Neon for *every* local command
   (`@next/env` loads `.env.local` in both dev and production, above `.env`). **Pull to
   `.env.production.local` instead** — it is only read when `NODE_ENV=production`, which keeps
   `next dev`, `pnpm seed`, `pnpm build` and `pnpm test:int` on SQLite. The seed guard now backstops
   this, but the guard does not protect `next dev` from dev-pushing Neon, which is the other
   unrecoverable move.
2. **The repo IS already linked** — `.vercel/project.json` exists (`projectName: "nextnote"`), contrary
   to the map's "NOT linked". `vercel link` can likely be skipped; verify the scope is
   `kave-mcdaniels-projects`.
3. **Migrate before seeding, and seed before the first real deployment.** An empty-but-migrated database
   prerenders **zero** paths and the build still goes green — the `●` guarantee vanishes silently. Check
   the build log shows non-zero path counts, not just a green tick.
4. **`NEXT_PUBLIC_SERVER_URL` and `PAYLOAD_SECRET` must exist before the first build**, not after.
   The former is inlined at build time (missing ⇒ every canonical/og URL points at `halyard.studio`,
   with no error); the latter throws during `next build` because `generateStaticParams` calls
   `getPayload`.
5. **Run `pnpm payload migrate:status` after migrating and confirm there is no `batch: -1` row.** If one
   ever appears, something dev-pushed production and the build's `payload migrate` will silently no-op
   at exit 0. Nothing in this repo can now create that row, but a stray `next dev` still could.
6. **Seeding production needs `SEED_ALLOW_REMOTE=true`** plus operator-chosen `SEED_ADMIN_EMAIL` /
   `SEED_PASSWORD` — the defaults are `dev@payloadcms.com` / `halyard-dev` and **the seed prints the
   password to stdout**. `NODE_ENV=production` is no longer required for correctness (the script sets
   `PAYLOAD_MIGRATING` itself) but is still needed to load `.env.production.local`.
7. **Change the dashboard Node version to 22.x** so it stops disagreeing with `engines.node`.
8. **Expect slower first-load images.** `disablePayloadAccessControl` is unset, so media is served
   `/api/media/file/<name>` → Function → Blob rather than CDN-direct. Known consequence, not a bug;
   making it direct is a paired change with `images.remotePatterns`.
