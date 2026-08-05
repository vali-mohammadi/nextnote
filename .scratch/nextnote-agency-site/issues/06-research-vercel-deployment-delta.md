# Vercel deployment delta (for the README)

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

Exactly what would change to deploy this on Vercel? The README documents it; we do not perform it (see the map's Out of scope).

Get these accurate and current:

1. **Database.** Swapping `@payloadcms/db-sqlite` for `@payloadcms/db-postgres` against Neon or Vercel-marketplace Postgres — package name, adapter config shape, the env var(s), and the migration story (SQLite push-mode dev → generated Postgres migrations for production). Note that Vercel Postgres as a first-party product is retired in favour of marketplace integrations; confirm the current wording.
2. **Storage.** `@payloadcms/storage-vercel-blob` — package name, config shape, which env var (`BLOB_READ_WRITE_TOKEN`), and how it attaches to the `media` collection. This is also the content of the TODO comment the brief wants left in the media collection.
3. **The 4.5MB limit.** Vercel's request-body ceiling on server uploads, and how `clientUploads: true` sidesteps it by uploading direct from browser to Blob. Explain the mechanism, not just the flag, and note any access-control implication of client-side uploads.
4. Build/runtime notes: Node version, whether Payload's admin needs any `serverExternalPackages` entry, function timeout relevance for seeding, and why seeding should not run at build time.
5. Anything about `sharp` on Vercel for image resizing, if the media collection uses image sizes.

Cite doc URLs. Output should be close to README-ready prose.

## Answer

Full findings, README-ready and cited: [06-vercel-deployment-delta](../research/06-vercel-deployment-delta.md). Verified against Payload `3.87.0` (source read at tag `v3.87.0`) and current Vercel/Neon docs.

1. **Database.** Swap `@payloadcms/db-sqlite` → **`@payloadcms/db-postgres`**, `postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL } })`. **Confirmed: Vercel Postgres is not a first-party product** — databases come from the Vercel Marketplace (Neon, Supabase, AWS Aurora Postgres); Neon's integration injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`. Do **not** use `@payloadcms/db-vercel-postgres`: it depends on `@vercel/postgres@^0.10.0`, which npm marks deprecated. Migration story: SQLite dev ran in Drizzle `push` mode (no `src/migrations`), so Postgres means `payload migrate:create` against a Postgres dev DB, then Build Command `"ci": "payload migrate && pnpm build"`. Never `prodMigrations` — Payload warns it slows serverless cold starts on Vercel. SQLite migration SQL is not portable; content moves via `pnpm seed`.
2. **Storage.** `@payloadcms/storage-vercel-blob`, `vercelBlobStorage({ collections: { media: true }, token: process.env.BLOB_READ_WRITE_TOKEN, clientUploads: true })` in `payload.config.ts` plugins. It sets `disableLocalStorage: true` itself, and **disables itself and falls back to local disk when the token is unset** — so one config serves both environments. Copy-ready TODO comment for `src/collections/Media.ts` is in the findings file, §2.
3. **The 4.5MB limit.** Platform cap on a Vercel Function's request body (413 `FUNCTION_PAYLOAD_TOO_LARGE`), so a >4.5MB upload dies before Payload runs. `clientUploads` mechanism, traced through source: the admin form **deletes the `File` from the request** and substitutes a JSON metadata string (`clientUploadContext`/`collectionSlug`/`filename`/`mimeType`/`size`); the browser POSTs to a Payload endpoint for a short-lived client token, then PUTs bytes **browser → Blob**, bypassing the function entirely. Then — the non-obvious part — `addDataAndFileToRequest` **fetches the object back server-side** into `req.file.data`, so `imageSizes`/sharp still run and function memory/duration become the real ceiling. **Access control:** the token route is gated by the plugin's own `access` fn, defaulting to `({ req }) => !!req.user` — *not* the collection's `create` access; Payload passes `allowOverwrite: true` and no `allowedContentTypes`; blobs are `access: 'public'` (the adapter supports nothing else); and a rejected document leaves an orphan blob.
4. **Build/runtime.** Vercel default Node is **24.x** (24/22/20 available); Payload 3.87 engines `^18.20.2 || >=20.9.0` — nothing to pin. **No `serverExternalPackages` entry needed**: `withPayload` already injects `sharp`, `libsql`, `graphql`, `drizzle-kit`, `pino` et al. Seeding runs from a laptop against prod env vars, so no function timeout applies (300s default only bites if you expose seeding over HTTP). Not at build time because: builds may not reach the DB at all (Payload documents this), the seed is destructive and builds run on every push including previews (which share the prod Blob store), builds are ephemeral/retried/cacheable, and it burns the 45-min build cap. `payload migrate` is the only DB work that belongs in the build.
5. **`sharp`.** Required in the Payload config for `imageSizes`/crop/focal point; already there via `create-payload-app`. `withPayload` externalises it, Next output-file-tracing ships it, and Vercel's Linux x64 build machine installs the matching prebuilt binary — **nothing to configure**. Note Vercel's `next/image` optimization needs no sharp (that's a self-hosting requirement); Payload's `imageSizes` are separate and do. Resizing runs in the function even with `clientUploads: true`.
