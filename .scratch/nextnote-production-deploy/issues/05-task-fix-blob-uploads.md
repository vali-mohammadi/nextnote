# Blob uploads: 18 rows, 1 object

Type: task
Status: resolved
Blocked by: —
Parent: [Map: nextnote production deploy](../map.md)

## Question

Nothing to decide — production media is broken and the seed lies about it. Fix both.

**Symptom:** seeding production creates **18 `media` rows** in Neon but only **1 object** reaches Vercel Blob. Every image except one 404s on the live site (`/api/media/file/<name>` → 404).

## What the orchestrator already measured — do not re-derive

1. **`clientUploads: true` breaks server-side uploads.** With it on, four sequential `payload.create({ file })` calls in one process produced **four rows and ONE blob object**; with it hardcoded `false`, **four rows and four objects**. Reproduced twice. The flag tells the plugin uploads arrive from a browser, so the server-side path isn't serviced. It is still REQUIRED for the running app (Vercel's 4.5 MB function-body cap).
2. **A fix is already in `src/payload.config.ts`**: `clientUploads: process.env.SEED_ALLOW_REMOTE === undefined`. **It provably works in isolation** — a probe run with `SEED_ALLOW_REMOTE=true` uploaded 3/3 objects successfully.
3. **But the real seed still produces 1 object with that same fix in place.** Identical config, identical env var, and `pnpm seed` yields one object while `npx payload run <probe>` yields all of them. **That gap is the thing to find.** Suspects worth checking in order: whether `SEED_ALLOW_REMOTE` is visible at the moment `@payload-config` is *evaluated* under `pnpm seed` (module-eval order vs the guard's own env writes at `src/seed/index.ts` ~line 41, which sets `PAYLOAD_DROP_DATABASE`/`PAYLOAD_MIGRATING` at module scope); whether the guard's remote branch mutates env the config depends on; whether something later in the seed deletes objects (the surviving object is always the FIRST created, which argues against overwrite and for "uploads 2..n never happen").
4. **The seed's self-check is a lie and must be fixed**: `src/seed/index.ts:543` logs `media: N objects in Vercel Blob` from `payload.count({ collection: 'media' })` — a **database row count**. It reports 18 while Blob holds 1. Make it actually verify the store (e.g. HEAD each `media.url`, or list the store) or stop claiming to.
5. `verify.ts` should gain an assertion that every media row's bytes are retrievable — the gap that let this ship.

## Environment

Credentials are in `.env.production.local` (gitignored, mode 600) — **user-supplied temporary dev credentials, being rotated at the end of the effort** (ticket 06). Source them in a subshell; never print them.

- Reset the database with `pnpm payload migrate:fresh --force-accept-warning`, then seed. The seed **refuses to run against a populated remote database** by design — that guard is correct, work with it.
- Purge the store between attempts: `vercel blob list --limit 500` / `vercel blob del <url>`.
- **Always set `PAYLOAD_MIGRATING=true`** on any ad-hoc `payload run` against Neon. Without it, dev-push writes a `batch: -1` row into `payload_migrations` that makes the next Vercel build's `payload migrate` exit 0 *without migrating*. The orchestrator already tripped this once and cleaned it; check for it before finishing (`select batch,name from payload_migrations`).

## RESOLVED — root cause found, and it is not `clientUploads`

### The bug

`src/seed/index.ts` passed **one shared `CONTEXT` object literal** (`const CONTEXT = { disableRevalidate: true }`) to all ~30 writes.

`createLocalReq` (`payload/dist/utilities/createLocalReq.js:65`, via `getRequestContext`) assigns that **exact object by reference** as `req.context` when the incoming `req` has no context — it does not copy. So all 18 media creates shared one mutable context object.

The cloud-storage plugin writes bookkeeping onto `req.context`. In `@payloadcms/plugin-cloud-storage/dist/hooks/afterChange.js`:

```js
if (req.context?.skipCloudStorage) { return doc }        // line 4  — the early exit
...
req.context.skipCloudStorage = true                       // line 31
try { await req.payload.update({ ..., req }) }            // nested update, SAME req
finally { delete req.context.skipCloudStorage }           // line 45
```

The nested `payload.update({ req })` re-enters `createLocalReq` with a **non-empty** `req.context`, which takes the `{ ...req.context, ...context }` branch and **reassigns `req.context` to a fresh copy**. The `finally` therefore deletes `skipCloudStorage` from the *copy*. The seed's shared `CONTEXT` object keeps `skipCloudStorage: true` **permanently**.

Media create #2 hands that same polluted object back in, `afterChange` hits the line-4 early exit, and **no upload is attempted for creates 2..18**. Hence: 18 rows, 1 object, and the survivor is always the first.

(The line-31 block runs even though `addRandomSuffix` is false, because the vercel-blob adapter's `handleUpload` returns `data` — the whole doc — not `{}`, so `uploadMetadata` is never empty.)

Second, latent symptom of the same aliasing: `getPreserveFileDataHook` stamps `_payloadCloudStorage = { file }` on the shared object and then never refreshes it (`if (req.file && !req.context?._payloadCloudStorage)`), so every later write in the run — services, users, pages, globals — carries media #1's file buffer in its context.

**Why local seeding stayed green (56/56):** with no `BLOB_READ_WRITE_TOKEN` the vercel-blob plugin self-disables and `cloudStoragePlugin` never installs the hooks, so nothing writes to `req.context` and all 18 files land on local disk. The defect is only reachable when the store is live.

### Measured 2×2 (local SQLite + the real Blob store, so the loop is fast)

| seed `context` | `clientUploads` | objects in store |
| --- | --- | --- |
| shared object | `true`  | **1** / 18 (full `pnpm seed`) |
| shared object | `false` | **1** / 18 (full `pnpm seed`) |
| fresh per call | `false` | 4 / 4 |
| fresh per call | `true`  | 4 / 4 |

**`clientUploads` is innocent.** The earlier A/B was confounded — the shared-context object, not the flag, is the whole effect. Column 2 is the disproof: `clientUploads: false` still yields 1 object.

### Two more defects found on the way, both real

**B. Every production filename was silently suffixed `-1`.** The first clean production seed produced `ostgard-hero-1.svg` … all eighteen. Cause: Payload's `getSafeFileName` checks `fileExists(<staticPath>/<name>)` **regardless of `disableLocalStorage`**, and `clearUploads()` deliberately does not clear `<cwd>/media` when Blob is live (its docblock asserted that clearing "would do nothing" — wrong). So a `media/` directory left by any previous *local* seed renames every *remote* upload. Production filenames depended on what happened to be on the operator's laptop.

Fixed at the source: `upload()` now passes `overwriteExistingFiles: true`, so the name is a pure function of the content slug and consults neither the filesystem nor the database. The uniqueness the collision check was incidentally providing is now asserted directly (`claimedFilenames`), so a genuine seed clash throws instead of quietly becoming `-1`. `clearUploads()` is left alone on purpose — a remote seed must not delete a developer's local uploads — but its docblock is corrected.

**C. The public Blob URL is not a sound oracle for a gate.** The first version of the new check fetched each `media.url`'s object. It flapped. Measured on one object right after a purge-and-reseed of the same key:

```
bare URL      x6 → 200 404 200 404 200 200
unique query  x6 → 200 200 200 404 200 404
```

Public objects are CDN-cached (`cacheControlMaxAge` = 1 year) and eventually consistent per PoP. It flaps **both** ways — a false 404 fails a good run, and a false 200 was observed served from a copy cached before the object was removed (`age: 453`). `?cache=0` is rejected: *"cache=0 is only available for private stores"*. A check a stale edge can satisfy is the same class of lie as counting rows.

So the gate now calls the store's **list API** (`GET https://vercel.com/api/blob`, `Bearer` + `x-api-version: 12`, lifted from the installed SDK) — authoritative, strongly consistent, one request for all eighteen, and it returns `size`, which preserves the wrong-bytes discriminator. Verified stable across three consecutive purge-and-reseed cycles; per-object fetching failed one of three.

### The fix, as landed

| File | Change |
| --- | --- |
| `src/seed/index.ts` | `CONTEXT` constant → `writeContext()` **factory**; all 11 call sites pass `context: writeContext()`. `upload()` gains `overwriteExistingFiles: true` + a filename-uniqueness assertion. Final self-check asks the store and **throws** instead of logging a row count. |
| `src/seed/blob.ts` | **New.** Lists the Blob store over its API and matches every media row by filename and size. |
| `src/seed/verify.ts` | Section 3 no longer skips on remote storage — it asserts every row has a matching object at the row's byte length. |
| `src/payload.config.ts` | `clientUploads: process.env.SEED_ALLOW_REMOTE === undefined` → unconditional `clientUploads: true`. |

**Why the factory is the un-breakable option.** `context: writeContext` without the parentheses is a compile error — confirmed, not assumed:

```
src/seed/index.ts(280,14): error TS2322: Type '() => { disableRevalidate: true; }'
  is not assignable to type 'RequestContext'.
```

So the precise mistake that cost production seventeen images cannot be reintroduced by copy-paste. And keying an app-wide plugin option off a seed-only env var is deleted rather than hardened: `@payload-config` is an ESM import, evaluated before any statement in the importing module's body, so anything it reads must already be in the environment — an ordering trap with no reason to exist once the real bug was found.

### Verified

- **Neon + Blob, from a reset:** `migrate:fresh` → purge → `pnpm seed` → **18 objects listed in the store**, canonical filenames, **zero `-N` suffixes** (`vercel blob list`).
- `pnpm verify:seed` against Neon: **47 passed, 0 failed**, 10 skipped (9 SQLite-only raw-SQL ghost checks + upload directory).
- `payload_migrations`: **1 row, batch 1**. No `batch: -1`.
- Local SQLite: `pnpm seed` twice → `all 56 checks passed` both times.
- `pnpm lint` clean · `npx tsc --noEmit` clean · `pnpm build` exit 0, canonical route table (3 + 6 + 4 = 13 prerendered slug paths) · `pnpm test:int` 3/3.
- Negative test: delete one object → `FAIL media rows with NO matching object in the Blob store = 1`. The gate bites.

## Done when

`pnpm seed` against Neon leaves **18 objects in Blob**, verified by listing the store — not by counting rows — and every `media.url` returns 200 from the deployed site. `pnpm lint`, `tsc`, `pnpm build` clean; local SQLite seeding still green (56/56).

**Owns:** `src/payload.config.ts`, `src/seed/**`, this ticket file. No git commands. Do not deploy — report readiness and the orchestrator deploys.
