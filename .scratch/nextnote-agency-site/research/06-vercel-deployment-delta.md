# Research: Vercel deployment delta (for the README)

Resolves [06-research-vercel-deployment-delta](../issues/06-research-vercel-deployment-delta.md).

**Nothing here is performed.** Deploying, migrating off SQLite, and wiring Vercel Blob are all
[out of scope](../map.md) for this effort. This file exists so the README can describe the delta
accurately without anyone having to re-derive it.

**Verified against:** Payload `3.87.0` (current npm `latest`, published 2026-08-05) — all Payload
source citations are from the `v3.87.0` git tag, not `main` (`main` is `4.0.0-canary`). Vercel docs
as of 2026-08-05 (`last_updated` stamps on the fetched pages range 2026-05-06 to 2026-07-10).

**Labelling:** every claim is marked **[documented]** (stated in first-party docs or read directly
out of first-party source), or **[inferred]** (my reasoning from those facts — plausible, unverified).

---

## 0. Correction to stale knowledge, up front

> **[documented]** Vercel Postgres and Vercel KV are no longer first-party Vercel products.

Vercel's storage overview lists exactly three things, and Postgres is not one of them:

- **Vercel Blob** — "Large file storage"
- **Vercel Global Config** — "Global, low-latency data store"
- **Vercel Marketplace** — "Find Postgres, KV, NoSQL, and other databases from providers like Neon,
  Upstash, and AWS"

— <https://vercel.com/docs/storage>

The marketplace page is explicit about who supplies Postgres now: "For Postgres, you can use
providers like Neon, Supabase, or AWS Aurora Postgres. For KV (key-value stores), you can use Upstash
Redis." — <https://vercel.com/docs/marketplace-storage>

Neon's transition guide dates the handover: "Vercel transitioned all Vercel Postgres stores to Neon's
native integration (Q4 2024 – Q1 2025)."
— <https://neon.com/docs/guides/vercel-postgres-transition-guide>

**Correct README wording:** "a Postgres database provisioned through the Vercel Marketplace (Neon,
Supabase, or AWS Aurora Postgres)" — *not* "Vercel Postgres".

---

## 1. Database: `@payloadcms/db-sqlite` → `@payloadcms/db-postgres`

### What we have locally

**[documented]** `@payloadcms/db-sqlite`, `push` mode on by default: "Push is enabled by default, but
you can opt out if you'd like." — <https://payloadcms.com/docs/database/sqlite>

```ts
// src/payload.config.ts — today
import { sqliteAdapter } from '@payloadcms/db-sqlite'

db: sqliteAdapter({
  client: { url: process.env.DATABASE_URL },
}),
```

### What it becomes

**Package:** `pnpm add @payloadcms/db-postgres` (remove `@payloadcms/db-sqlite`).

```ts
// src/payload.config.ts — on Vercel
import { postgresAdapter } from '@payloadcms/db-postgres'

db: postgresAdapter({
  // `pool` is required.
  pool: {
    connectionString: process.env.DATABASE_URL,
  },
}),
```

— config shape verbatim from <https://payloadcms.com/docs/database/postgres> **[documented]**

### Why `@payloadcms/db-postgres` and not `@payloadcms/db-vercel-postgres`

**[documented]** Payload publishes both. `@payloadcms/db-vercel-postgres` exports
`vercelPostgresAdapter()`, which "Automatically uses `process.env.POSTGRES_URL` if no options are
provided", and Payload's own `templates/with-vercel-postgres` still uses it with `POSTGRES_URL`.

But **[documented]** `@payloadcms/db-vercel-postgres@3.87.0` depends on `@vercel/postgres@^0.10.0`
(read from its `package.json` at tag `v3.87.0`), and `@vercel/postgres@0.10.0` carries an npm
deprecation notice:

> `@vercel/postgres` is deprecated. If you are setting up a new database, you can choose an alternate
> storage solution from the Vercel Marketplace. If you had an existing Vercel Postgres database, it
> should have been migrated to Neon as a native Vercel integration.

(`npm view @vercel/postgres deprecated`, checked 2026-08-05.)

**[inferred]** So the Vercel-specific adapter is now a thin wrapper over a deprecated SDK, kept for
projects that already ran on it. For a greenfield deploy, plain `@payloadcms/db-postgres` — Drizzle
over `node-postgres` — is the neutral choice, works with any marketplace Postgres provider, and needs
no `@vercel/postgres` at all. Mention `db-vercel-postgres` in the README only as "exists, wraps a
deprecated SDK, don't reach for it on a new project".

### Env vars

Provision with `vercel install neon` (or from the dashboard); "The integration automatically injects
credentials into your projects as environment variables."
— <https://vercel.com/docs/marketplace-storage> **[documented]**

Neon's native integration sets **[documented]** (<https://neon.com/docs/guides/vercel-native-integration>):

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | **Pooled** connection string (PgBouncer) — this is the one to use |
| `DATABASE_URL_UNPOOLED` | Direct connection string |
| `PGHOST`, `PGHOST_UNPOOLED`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` | Raw pieces for building custom strings |
| `POSTGRES_*` | Provided only "for backwards compatibility with Vercel Postgres templates" |

Plus these, which are ours to set, not the integration's:

| Variable | Meaning |
| --- | --- |
| `PAYLOAD_SECRET` | Long, high-entropy string. "Make sure your Production `secret` is a long, complex string." — <https://payloadcms.com/docs/production/deployment> **[documented]** |
| `BLOB_READ_WRITE_TOKEN` | See §2 |

**[inferred]** Use pooled `DATABASE_URL` for the serverless runtime — Vercel's own best practice is
"In serverless environments, use connection pooling (e.g., built-in pooling or PgBouncer) to manage
database connections efficiently" (<https://vercel.com/docs/marketplace-storage>), and functions share
a 1,024 file-descriptor budget across concurrent executions
(<https://vercel.com/docs/functions/limitations>). Reach for `DATABASE_URL_UNPOOLED` only if a DDL
migration misbehaves through the pooler.

**[documented]** Neon preview branching injects branch-specific connection variables "at deployment
time only and not stored" in project env settings, so each preview deployment gets its own isolated
database branch.

### Migration story: push-mode dev → generated Postgres migrations for production

**[documented]** (<https://payloadcms.com/docs/database/migrations>) The workflow has three steps and
one hard rule.

1. **Work locally in push mode.** "Payload uses Drizzle ORM's powerful `push` mode to automatically
   sync data changes to your database for you while in development mode. By default, this is enabled
   and is the suggested workflow." This is what SQLite has been doing all along — it is why this
   project has no `src/migrations` directory.

   The hard rule: "do not mix 'push' and migrations with your local development database. If you use
   'push' locally, and then try to migrate, Payload will throw a warning, telling you that these two
   methods are not meant to be used interchangeably."

2. **Generate a migration** once the schema is settled:

   ```bash
   pnpm payload migrate:create initial
   ```

   Migrations land in `./src/migrations` by default. Each file exports `up` and `down`.

   Full CLI surface: `migrate`, `migrate:create [name]`, `migrate:status`, `migrate:down`,
   `migrate:refresh`, `migrate:reset`, `migrate:fresh`.

3. **Run migrations in CI before the build.** Payload's recommended `package.json` script, verbatim,
   and the one Payload's own `with-vercel-postgres` template ships:

   ```json
   {
     "scripts": {
       "build": "cross-env NODE_OPTIONS=--no-deprecation next build",
       "payload": "cross-env NODE_OPTIONS=--no-deprecation payload",
       "ci": "payload migrate && pnpm build"
     }
   }
   ```

   Set **`pnpm ci`** as the Vercel project's Build Command. "This will require that your build
   pipeline can connect to your database, and it will simply run the `payload migrate` command prior
   to starting the build process… If it fails, the deployment will be rejected."

**[documented]** The alternative — `prodMigrations: migrations` on the adapter, which runs pending
migrations at Payload init — is explicitly warned against here: "if Payload is instructed to run
migrations in production, this may slow down serverless cold starts on platforms such as Vercel.
Generally, this option should only be used for long-running servers / containers." Don't use it.

**[documented]** Also worth a README line: "Your configuration may include environment-specific
settings… If you generate migrations without considering the environment, it can lead to discrepancies
and issues."

**[inferred]** Two SQLite-specific gotchas the docs don't spell out:

- Migration files are **dialect-specific SQL**. Anything generated against SQLite is not reusable
  against Postgres. The switch means starting the `src/migrations` directory from scratch against a
  Postgres dev database, not translating anything.
- Data does not come along. `pnpm seed` (idempotent, Local API, per the map) is the migration path for
  content: point `DATABASE_URL` at the provisioned Postgres and run the seed once. That is
  deliberately a human-run, one-off step — see §4 on why it is not part of the build.

---

## 2. Storage: local disk → `@payloadcms/storage-vercel-blob`

**Package:** `pnpm add @payloadcms/storage-vercel-blob` **[documented]**
(<https://payloadcms.com/docs/upload/storage-adapters>; the package also pulls in `@vercel/blob` and
`@payloadcms/plugin-cloud-storage` transitively — you do not install those yourself.)

**Env var:** `BLOB_READ_WRITE_TOKEN`. "Ensure you have `BLOB_READ_WRITE_TOKEN` set in your Vercel
environment variables. This is usually set by Vercel automatically after adding blob storage to your
project." **[documented]**

Two behaviours worth knowing, both read from the plugin source
(`packages/storage-vercel-blob/src/index.ts` @ `v3.87.0`) **[documented]**:

- The plugin **sets `disableLocalStorage: true` for every collection you list**. You do not set it
  yourself, and you must not — that is what stops Payload writing to `staticDir`.
- **If `token` is undefined the plugin disables itself and falls back to local storage.** The source
  comment is literal: "If unset, the plugin will be disabled and will fallback to local storage." So
  a single config can serve both worlds — local dev without the env var keeps writing to disk, and
  production with the var writes to Blob. No conditional wiring needed.

The token is also format-validated (`vercel_blob_rw_<store_id>_<random>`), and the store id is parsed
out of it to build the public base URL `https://<storeId>.public.blob.vercel-storage.com`.

### Options

| Option | Description | Default |
| --- | --- | --- |
| `enabled` | Whether or not to enable the plugin | `true` |
| `collections` | Collections to apply the Vercel Blob adapter to | *required* |
| `token` | Vercel Blob storage read/write token | `''` |
| `clientUploads` | Do uploads directly on the client to bypass limits on Vercel | — |
| `addRandomSuffix` | Add a random suffix to the uploaded file name | `false` |
| `cacheControlMaxAge` | Cache-Control max-age in seconds | `365 * 24 * 60 * 60` (1 year) |
| `prefix` (per collection) | Prefixes file paths in blob storage | — |
| `useCompositePrefixes` | Combine collection prefix with document prefix instead of the document prefix overriding it | `false` |
| `access` | **Only `'public'` is supported by this adapter** | `'public'` |

— <https://payloadcms.com/docs/upload/storage-adapters> **[documented]**, `access` from the source's
own comment: "Access control level. Currently, only `'public'` is supported. Vercel plans on adding
support for private blobs in the future." **[documented]**

Note the mismatch: Vercel Blob itself now supports both public and private stores (its client-upload
guide shows `access: 'private'`), but the Payload adapter does not expose private yet
(<https://vercel.com/docs/vercel-blob/client-upload>). **[inferred]** Treat everything in the media
collection as world-readable-by-URL.

### Copy-ready TODO comment for the media collection

Drop this verbatim at the top of `src/collections/Media.ts`. It is the whole of the brief's
"TODO comment showing how to swap in `@payloadcms/storage-vercel-blob`" ask.

```ts
/**
 * TODO: Vercel Blob storage (not wired — local disk is deliberate for this POC).
 *
 * Uploads currently go to the local filesystem, which does not survive on Vercel's
 * ephemeral serverless filesystem. To swap in Vercel Blob:
 *
 *   1. pnpm add @payloadcms/storage-vercel-blob
 *
 *   2. Add the plugin in src/payload.config.ts (NOT here — it is a config-level
 *      plugin that rewrites this collection):
 *
 *        import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
 *
 *        plugins: [
 *          vercelBlobStorage({
 *            enabled: true,                     // optional, defaults to true
 *            collections: { media: true },      // must match this collection's slug
 *            token: process.env.BLOB_READ_WRITE_TOKEN,
 *            clientUploads: true,               // see (4) — required on Vercel
 *          }),
 *        ]
 *
 *   3. Set BLOB_READ_WRITE_TOKEN. Vercel adds it automatically once a Blob store is
 *      connected to the project. Leave it unset locally and the plugin disables
 *      itself and falls back to local disk, so this file needs no conditional logic.
 *      Do NOT set `disableLocalStorage` here — the plugin sets it to true for every
 *      collection listed above.
 *
 *   4. clientUploads: true is not optional on Vercel. A Vercel Function's request
 *      body is capped at 4.5 MB (413 FUNCTION_PAYLOAD_TOO_LARGE), so any upload over
 *      that fails before Payload sees it. With clientUploads the admin panel PUTs the
 *      file straight from the browser to Blob and only sends Payload the metadata,
 *      so the cap never applies. The token-minting route it registers defaults to
 *      "any logged-in Payload user" — narrow it with
 *      `clientUploads: { access: ({ req, collectionSlug }) => ... }` if this
 *      collection's create access is stricter than that.
 *
 * Docs: https://payloadcms.com/docs/upload/storage-adapters#vercel-blob-storage
 *       https://vercel.com/docs/vercel-blob/client-upload
 */
```

And the config-side snippet on its own, for the README body:

```ts
// src/payload.config.ts
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'

export default buildConfig({
  // ...
  plugins: [
    vercelBlobStorage({
      enabled: true,
      collections: {
        media: true,
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      clientUploads: true,
    }),
  ],
})
```

---

## 3. The 4.5 MB limit, and the mechanism `clientUploads: true` uses to sidestep it

### The limit

**[documented]** <https://vercel.com/docs/functions/limitations> — "Request body size" section:

> The maximum payload size for the request body or the response body of a Vercel Function is
> **4.5 MB**. If a Vercel Function receives a payload in excess of the limit it will return an error
> [413: `FUNCTION_PAYLOAD_TOO_LARGE`].

This is a platform limit on the **inbound HTTP request**, not a Payload limit and not something a
config flag on our side can raise. Vercel's own guidance is to route large files around the function
entirely: "upload large files directly to a media host from your browser without needing a Vercel
Function as a proxy"
(<https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions>).

Payload states the consequence plainly: "When deploying to Vercel, server uploads are limited with
4.5MB. Set `clientUploads` to `true` to do uploads directly on the client."
— <https://payloadcms.com/docs/upload/storage-adapters> **[documented]**

Because the whole file arrives as one multipart request body to Payload's REST create endpoint, a
5 MB hero image on the default (server-upload) path fails with a 413 **before any Payload code runs**.
The admin panel surfaces it as a generic upload failure. **[inferred]** For this project's SVG
gradients it would never trigger; for a real agency site's photography it triggers constantly.

### The mechanism, end to end

Six steps. Steps 1–2 are Payload wiring, 3–5 are the actual byte path, 6 is the surprise.

**1. `clientUploads` registers a token-minting endpoint and an admin-side upload handler.**
`initClientUploads` pushes a `POST` endpoint onto `config.endpoints`, and registers a React provider
into `config.admin.components.providers` for each collection.
(`packages/plugin-cloud-storage/src/utilities/initClientUploads.ts` @ `v3.87.0`) **[documented]**

**2. The admin provider installs an upload handler into the admin's form layer** via
`setUploadHandler({ collectionSlug, handler })`.
(`packages/plugin-cloud-storage/src/client/createClientUploadHandler.tsx`,
`packages/ui/src/providers/UploadHandlers/index.tsx`) **[documented]**

**3. On submit, the admin form strips the file out of the request.** This is the crux. In
`packages/ui/src/forms/Form/index.tsx` (`createFormData`) **[documented]**:

```ts
if (docConfig && 'upload' in docConfig && docConfig.upload && file) {
  delete data.file
  const handler = getUploadHandler({ collectionSlug })
  if (typeof handler === 'function') {
    let filename = file.name
    const clientUploadContext = await handler({ /* ... */ file, updateFilename })
    file = JSON.stringify({
      clientUploadContext,
      collectionSlug,
      filename,
      mimeType: file.type,
      size: file.size,
    })
  }
}
```

The `File` object is replaced by a **JSON string of metadata** — a few hundred bytes. That is what
crosses the 4.5 MB-capped boundary. The bytes do not.

**4. The browser mints a token, then PUTs the bytes straight to Blob.** The handler calls
`upload()` from `@vercel/blob/client`
(`packages/storage-vercel-blob/src/client/VercelBlobClientUploadHandler.ts`) **[documented]**:

```ts
const result = await upload(pathname, file, {
  access: 'public',
  clientPayload: collectionSlug,
  contentType: file.type,
  handleUploadUrl: endpointRoute,   // the Payload endpoint from step 1
})
```

`upload()` first POSTs a *small* JSON request to `handleUploadUrl` to obtain a short-lived client
token, then PUTs the file body directly to `blob.vercel-storage.com`. Vercel's description: "The
files will go directly from the browser to Vercel Blob without going through your server… the upload
is done securely by exchanging a token with your server before uploading the file."
— <https://vercel.com/docs/vercel-blob/client-upload> **[documented]**

So the file crosses **browser → Blob**, never **browser → Vercel Function**. The 4.5 MB request-body
cap governs the second path only, which now carries nothing but metadata. Vercel Blob's own per-object
ceiling is what applies to the file instead.

**5. Payload's endpoint mints the token, and this is the only authorization gate.**
`packages/storage-vercel-blob/src/getClientUploadRoute.ts` @ `v3.87.0` **[documented]**:

```ts
const defaultAccess: Args['access'] = ({ req }) => !!req.user

// inside handleUpload({ ... }):
onBeforeGenerateToken: async (_pathname, collectionSlug) => {
  if (!collectionSlug) { throw new APIError('No payload was provided') }
  if (!(await access({ collectionSlug, req }))) { throw new Forbidden() }
  return Promise.resolve({ addRandomSuffix, allowOverwrite: true, cacheControlMaxAge })
},
onUploadCompleted: async () => {},
```

Override it with an object rather than `true` (this is the exact shape Payload's own integration test
uses):

```ts
vercelBlobStorage({
  clientUploads: {
    access: ({ req, collectionSlug }) => Boolean(req.user),  // narrow this
  },
  collections: { media: true },
  token: process.env.BLOB_READ_WRITE_TOKEN,
})
```

**6. The surprise: the server then fetches the object back.** With client uploads,
`addDataAndFileToRequest` sees a *string* where a file should be, parses the metadata, calls the
collection's upload handlers (i.e. the adapter's `staticHandler` → `head()` + `fetch()` against the
blob URL), and rehydrates `req.file`
(`packages/payload/src/utilities/addDataAndFileToRequest.ts` @ `v3.87.0`) **[documented]**:

```ts
req.file = {
  name: filename,
  clientUploadContext,
  data: Buffer.from(await response.arrayBuffer()),
  mimetype: response.headers.get('Content-Type') || mimeType,
  size,
}
```

**[inferred]** Consequences worth a README sentence, because they are easy to get wrong:

- **`imageSizes` still work.** Server-side `sharp` resizing is unaffected, because the server ends up
  holding the full buffer anyway. `clientUploads` is not a "no server-side processing" mode.
- **The bytes still transit the function — just outbound, not inbound.** The 4.5 MB cap is on the
  request body; a server-initiated `fetch()` is not subject to it. But function **memory** (2 GB
  default, 4 GB max on Pro) and **duration** (300 s default) now become the real ceiling for large
  files, and the file crosses the network twice.
- **A failed document create can orphan a blob.** The object is written to storage before Payload
  validates and persists the document, so a validation failure or access-control rejection at the
  create step leaves the blob behind. Nothing in the plugin cleans it up.

### Access-control implications of client-side uploads

**[documented]** Vercel's warning is emphatic, and it applies to any client-upload route:

> **You must authenticate and authorize users** in the `onBeforeGenerateToken` callback of your server
> route before generating a client token. Without authentication, anyone can upload files to your Blob
> store.

Payload does supply a default (`({ req }) => !!req.user`), so this is not an open door out of the box.
But four things are true that the flag alone doesn't tell you:

1. **[documented]** The gate is the plugin's own `access` function, **not** the media collection's
   `create` access control. They are separate checks on separate routes. This project's rule is "only
   authenticated users write anything", so the default happens to line up — but the moment media
   `create` is narrowed (a role, a field condition), the token route stays at "any logged-in user" and
   becomes the weaker link. Mirror the collection's rule into `clientUploads.access` explicitly rather
   than relying on them agreeing.
2. **[documented]** Payload's route does **not** pass `allowedContentTypes` (Vercel's own example
   does), and it does pass `allowOverwrite: true`. A minted token therefore permits an arbitrary
   content type at that pathname, and permits overwriting an existing object there.
3. **[documented]** Objects are stored `access: 'public'` — the Payload adapter supports nothing else.
   Payload proxies the document's `url` through `/api/media/file/<filename>` (so Payload access
   control governs *that* route) unless `disablePayloadAccessControl: true`, but the underlying
   `https://<storeId>.public.blob.vercel-storage.com/...` URL is fetchable by anyone who has it,
   independent of Payload. `addRandomSuffix: true` makes the URL unguessable; it does not make it
   private.
4. **[inferred]** Server-side byte inspection moves *after* the write. Payload's file restrictions and
   mime checks run when the document is created — by then the object exists in the store. Combined
   with (2), an authenticated user can put arbitrary bytes into the Blob store even if the resulting
   document is rejected.

**[documented]** One footnote that saves debugging time: Vercel notes `onUploadCompleted` "will not
work" locally because Blob cannot reach localhost, and suggests an ngrok tunnel. Payload's
`onUploadCompleted` is an empty function — it uses step 6's server-side fetch instead of the webhook —
so **no tunnel is needed** for Payload client uploads in local development.

---

## 4. Build and runtime notes

### Node version

**[documented]** Vercel: "By default, a new project uses the latest Node.js LTS version available on
Vercel." Available majors are **24.x (default)**, 22.x, 20.x. Override in project settings
(**Settings → Build and Deployment → Node.js Version**) or via `engines.node` in `package.json`, which
takes precedence over the project setting.
— <https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>

**[documented]** Payload `3.87.0` declares `"engines": { "node": "^18.20.2 || >=20.9.0" }`. Node 24 is
inside that range, so the Vercel default works with no action.

**[documented]** Node 18 is deprecated on Vercel. **[inferred]** Nothing to pin; if you pin anything,
pin `"node": "24.x"` for reproducibility rather than to fix a problem.

### `serverExternalPackages` — nothing to add

**[documented]** `withPayload` already handles it. Reading
`packages/next/src/withPayload/withPayload.js` @ `v3.87.0`, the wrapper injects into
`serverExternalPackages`: `graphql`, `drizzle-kit`, `drizzle-kit/api`, `sharp`, `libsql`,
`require-in-the-middle`, `json-schema-to-typescript`, `pino`; sets the equivalent webpack `externals`
on the legacy path; adds `outputFileTracingExcludes` for `drizzle-kit` and
`outputFileTracingIncludes` for `@libsql/client`; and ignores `pg-native` / `cloudflare:sockets` via
`IgnorePlugin`. In development it additionally externalises the db adapter entry points
(`@payloadcms/db-postgres`, `@payloadcms/db-sqlite`, `@payloadcms/db-vercel-postgres`, …).

**So: keep `next.config.ts` wrapped in `withPayload` and add no `serverExternalPackages` entry of your
own.** Manually listing `sharp` or `pg` is redundant. **[inferred]** The only reason to touch it is a
dependency *you* add that misbehaves when bundled — none in this project.

### Function limits that matter

**[documented]** <https://vercel.com/docs/functions/limitations>, with Fluid compute (default):

| | Value |
| --- | --- |
| Max duration | Hobby 300 s default & max; Pro/Ent 300 s default, 800 s max, 1800 s extended (beta) |
| Memory | Hobby 2 GB / 1 vCPU; Pro/Ent up to 4 GB / 2 vCPU |
| Bundle size (uncompressed) | 250 MB |
| Request/response body | 4.5 MB (§3) |
| File descriptors | 1,024 shared across concurrent executions |

**[documented]** Build Time per Deployment is capped at **45 minutes** on every plan
(<https://vercel.com/docs/limits>).

### Seeding: why it is a human-run step, not a build step

**How to run it:** the seed already exists as `pnpm seed` (→ `npx payload run src/seed/index.ts`, per
the map). Run it **from your machine with production env vars loaded** (`vercel env pull`, then point
`DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` at production). **[inferred]** It is a CLI process on your
laptop, so **no Vercel function timeout applies to it at all** — the 300 s default is irrelevant.

**Function timeout is only relevant if you do it the wrong way.** **[inferred]** If seeding were
exposed as a route handler (`/api/seed`) and invoked over HTTP, it would inherit the function's
duration: 300 s default, raisable to 800 s on Pro via `maxDuration`. A seed that uploads media and
writes several collections through the Local API is plausibly slow enough to make that a real risk.
That is an argument for not doing it over HTTP, not for raising the timeout.

**Why not at build time.** Five reasons, strongest first:

1. **[documented]** The build may not be able to reach the database at all. Payload documents this as
   "one of the most common problems when building a site for production" and offers
   `next build --experimental-build-mode compile` and `export const dynamic = 'force-dynamic'` as
   escapes (<https://payloadcms.com/docs/production/building-without-a-db-connection>). Relying on
   build-time DB access is fragile by Payload's own account.
2. **[inferred]** This project's seed is **destructive by design** — the map specifies "wipe seeded
   collections first, then insert". A build runs on **every** deployment, so build-time seeding would
   wipe and rewrite production content on every push. Idempotent is not the same as harmless: it makes
   re-running safe for *seeded* content while destroying any editorial change made through `/admin`
   since the last deploy.
3. **[inferred]** Every preview deployment builds too. Unless per-deployment database branching is on,
   previews share the production database and the production Blob store, so a preview build would wipe
   production. (Neon's branching would isolate the DB, but `BLOB_READ_WRITE_TOKEN` still points at the
   same store.)
4. **[inferred]** Builds are the wrong idempotency boundary generally: they are ephemeral, retried on
   failure, can be cached or skipped, and succeed independently of whether the deployment is ever
   promoted to production. Content mutation belongs to a deliberate, observable, once-only action.
5. **[inferred]** It costs build minutes against the 45-minute cap and is billed as Build CPU
   (<https://vercel.com/docs/limits>) for work that has nothing to do with compilation.

**What *does* belong in the build:** `payload migrate` — schema, not content; idempotent by
construction (Payload tracks which migrations have run); and fails the deployment loudly if it can't
complete. Hence `"ci": "payload migrate && pnpm build"` as the Build Command (§1).

### Other runtime notes

- **[documented]** Local disk is not an option in production: "If you rely on Payload's **Upload**
  functionality, make sure you either use a host with a persistent filesystem or have an integration
  with a third-party file host" (<https://payloadcms.com/docs/production/deployment>). Vercel's
  serverless filesystem is ephemeral, which is exactly why §2 is mandatory and not a nice-to-have.
- **[documented]** Payload's scripts wrap everything in `cross-env NODE_OPTIONS=--no-deprecation`;
  keep that in the `build`/`payload`/`ci` scripts.
- **[documented]** `@payloadcms/storage-vercel-blob` respects `STORAGE_VERCEL_BLOB_BASE_URL` as a base
  URL override (for the Vercel Blob emulator). Useful for local testing without a real store.

---

## 5. `sharp` and image resizing

**[documented]** Payload requires it explicitly: "Note that for image resizing to work, `sharp` must
be specified in your Payload Config." This covers `imageSizes`, `resizeOptions`, the focal-point
selector, and crop — and it is configured by default in projects created with `create-payload-app`
(<https://payloadcms.com/docs/upload/overview>). Payload's own website template pins `sharp@0.34.2`.

**[documented]** `withPayload` puts `sharp` in `serverExternalPackages` / webpack `externals` (§4), so
it is never bundled — Next.js output file tracing ships the installed copy into the function. This is
also what sharp's own docs recommend for bundlers: "webpack/esbuild: exclude sharp via
`externals`/`external` configuration" (<https://sharp.pixelplumbing.com/install/>).

**[documented]** sharp resolves platform-specific prebuilt binaries at install time: "At install time,
package managers will automatically select prebuilt binaries for the current OS platform and CPU
architecture, where available", with Linux x64 (glibc and musl) among the ready-compiled targets.

**[inferred]** Practical upshot for this deploy: **nothing to do.** `pnpm install` runs on Vercel's
Linux x64 build machine, so the `linux-x64` binary is what gets installed there, independently of the
`darwin-arm64` binary on your Mac. The lockfile carries the platform-conditional optional
dependencies. The only situations that need attention:

- Vendoring `node_modules` or installing for a foreign platform — then you need
  `npm install --cpu=x64 --os=linux --libc=glibc sharp`, or pnpm's `supportedArchitectures` so a single
  lockfile covers both.
- The binaries add tens of MB to the function bundle. Against the 250 MB uncompressed limit this is
  comfortable, but it is the single largest contributor.

**[inferred]** Two clarifications worth a README line each, because they get conflated:

- Vercel's **Image Optimization** (`next/image`) is a platform service and needs no `sharp` — that
  requirement is a self-hosting one. Payload's `imageSizes` are a *different thing*: derivative files
  generated at upload time and stored as real objects. They need `sharp` in the function.
- Resizing runs in the function **even with `clientUploads: true`**, because the server re-fetches the
  object (§3, step 6). If the media collection defines several `imageSizes`, each upload does one
  inbound fetch plus N sharp encodes plus N outbound writes to Blob, inside a single invocation
  bounded by the 300 s duration and 2 GB memory defaults. That is the one place large source images
  could bite after `clientUploads` has removed the 4.5 MB problem.

---

## Env var summary (README-ready)

| Variable | Source | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Neon (or other marketplace Postgres) integration — pooled | Passed to `postgresAdapter({ pool: { connectionString } })` |
| `DATABASE_URL_UNPOOLED` | Same integration — direct | Fallback for DDL/migrations if the pooler misbehaves |
| `PAYLOAD_SECRET` | You | Payload `secret`; long and high-entropy |
| `BLOB_READ_WRITE_TOKEN` | Vercel, on connecting a Blob store | `vercelBlobStorage({ token })`; also what mints client-upload tokens |
| `POSTGRES_*` | Neon integration, legacy compat | Only needed by `vercelPostgresAdapter()`, which we are not using |
| `BLOB_STORE_ID`, `VERCEL_OIDC_TOKEN` | Vercel, automatic | OIDC server-side Blob access; not used by the Payload adapter |

---

## Sources

**Vercel**
- Storage overview — <https://vercel.com/docs/storage>
- Marketplace storage — <https://vercel.com/docs/marketplace-storage>
- Functions limits (4.5 MB, duration, memory, bundle) — <https://vercel.com/docs/functions/limitations>
- Bypassing the body-size limit (KB) — <https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions>
- Client uploads with Vercel Blob — <https://vercel.com/docs/vercel-blob/client-upload>
- Supported Node.js versions — <https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>
- Platform limits (45-min build) — <https://vercel.com/docs/limits>
- `vercel:knowledge-update` skill (2026-02-27), which independently states "Vercel Postgres and Vercel KV are no longer offered"

**Payload**
- Postgres adapter — <https://payloadcms.com/docs/database/postgres>
- SQLite adapter — <https://payloadcms.com/docs/database/sqlite>
- Migrations — <https://payloadcms.com/docs/database/migrations>
- Storage adapters (Vercel Blob) — <https://payloadcms.com/docs/upload/storage-adapters>
- Upload overview (sharp) — <https://payloadcms.com/docs/upload/overview>
- Production deployment — <https://payloadcms.com/docs/production/deployment>
- Building without a DB connection — <https://payloadcms.com/docs/production/building-without-a-db-connection>

**Payload source, tag `v3.87.0`** (<https://github.com/payloadcms/payload/tree/v3.87.0>)
- `packages/storage-vercel-blob/src/index.ts` — options, `disableLocalStorage`, token fallback
- `packages/storage-vercel-blob/src/getClientUploadRoute.ts` — token minting, default `access`
- `packages/storage-vercel-blob/src/client/VercelBlobClientUploadHandler.ts` — browser-side `upload()`
- `packages/storage-vercel-blob/src/getFile.ts`, `src/adapter.ts` — static handler / read-back
- `packages/plugin-cloud-storage/src/types.ts` — `ClientUploadsConfig`, `ClientUploadsAccess`
- `packages/plugin-cloud-storage/src/utilities/initClientUploads.ts` — endpoint + provider registration
- `packages/plugin-cloud-storage/src/plugin.ts` — `upload.handlers` wiring
- `packages/ui/src/forms/Form/index.tsx` — `createFormData`, file→metadata substitution
- `packages/payload/src/utilities/addDataAndFileToRequest.ts` — server-side rehydration
- `packages/next/src/withPayload/withPayload.js` — `serverExternalPackages`, externals, tracing
- `packages/payload/package.json` — `engines`
- `templates/with-vercel-postgres/` — Payload's own Vercel template (`ci` script, adapter choice)

**npm registry** (checked 2026-08-05)
- `@vercel/postgres@0.10.0` — deprecation notice
- `@payloadcms/db-vercel-postgres@3.87.0` — depends on `@vercel/postgres@^0.10.0`
- `@payloadcms/{db-postgres,db-sqlite,storage-vercel-blob}@3.87.0` — current, not deprecated

**Neon**
- Vercel native integration (env vars) — <https://neon.com/docs/guides/vercel-native-integration>
- Vercel Postgres transition guide — <https://neon.com/docs/guides/vercel-postgres-transition-guide>

**sharp**
- Installation / prebuilt binaries / bundlers — <https://sharp.pixelplumbing.com/install/>
