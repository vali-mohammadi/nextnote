import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import path from 'path'
import { buildConfig, type DatabaseAdapterObj } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { CaseStudies } from './collections/CaseStudies'
import { Enquiries } from './collections/Enquiries'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Services } from './collections/Services'
import { Team } from './collections/Team'
import { Testimonials } from './collections/Testimonials'
import { Users } from './collections/Users'
import { Footer } from './globals/Footer'
import { Header } from './globals/Header'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * ============================================================================
 * THE ONE SEAM BETWEEN LOCAL AND PRODUCTION. Read this before changing it.
 * ============================================================================
 *
 * Production runs Postgres (Neon, via the Vercel marketplace). Local development,
 * `pnpm seed`, both test suites and GitHub Actions CI all run SQLite. That is a
 * decision, not drift, and this expression is the whole of it — there is no
 * `if (process.env.VERCEL)` anywhere in the codebase.
 *
 * **Why the key is `DATABASE_URL`'s scheme and not `process.env.VERCEL`:**
 *
 *   - CI needs no change. `DATABASE_URL: file:./ci.db` picks SQLite by itself,
 *     so no Neon credential ever has to become a GitHub secret.
 *   - `payload migrate:create` has to build the *Postgres* schema while running
 *     on a laptop. It takes no connection (`disableDBConnect`), so a placeholder
 *     `postgres://` URL that is never dialled is enough to select this branch.
 *     Keying on `VERCEL` would make generating a migration locally impossible.
 *   - Pointing a human at a real database for a one-off is a one-variable change
 *     with no code edit and no `VERCEL=1` lie.
 *
 * `startsWith('postgres')` covers both `postgres://` and `postgresql://`, and is
 * false for `file:./nextnote.db`. **`src/seed/index.ts` asks the identical
 * question the other way round (`startsWith('file:')`) to gate its destructive
 * drop.** If you change the test here, change it there too — that guard is the
 * only thing standing between `pnpm seed` and `DROP SCHEMA public CASCADE`.
 */
const usePostgres = (process.env.DATABASE_URL ?? '').startsWith('postgres')

/**
 * Annotated rather than inferred. Both adapters ship a `declare module 'payload'`
 * augmentation of `DatabaseAdapter` with mutually incompatible members (SQLite's
 * `beginTransaction` takes an `SQLiteTransactionConfig`, Postgres's a
 * `PgTransactionConfig`), so the inferred union of the two factory return types
 * is not a shape `buildConfig` will accept. Naming the supertype is the fix that
 * costs no `as`.
 */
const db: DatabaseAdapterObj = usePostgres
  ? postgresAdapter({
      // `pool` is a `pg.PoolConfig`, not a string — it is required by the type.
      // Neon's pooled DATABASE_URL already carries `?sslmode=require`, which
      // node-postgres parses out of the connection string, so no `ssl` key.
      pool: { connectionString: process.env.DATABASE_URL || '' },
      // Every Postgres target this project has is a managed Neon database that
      // already exists. Left at its default, a failed connect that looks like
      // "database ... does not exist" makes the adapter open a SECOND connection
      // to the `postgres` maintenance database to CREATE it — a privilege Neon
      // need not grant, and a silent recovery we do not want. Fail loudly.
      disableCreateDatabase: true,
      // No `push` key on purpose: it must stay undefined so that `push !== false`
      // holds and the NODE_ENV / PAYLOAD_MIGRATING guards inside `connect()` are
      // what decide. Production sets NODE_ENV=production, so push is off there by
      // construction; migrations are applied by `payload migrate` in the build.
      // `prodMigrations` is deliberately NOT set — it would re-check
      // payload_migrations on every serverless cold start.
      // `idType` stays at its default 'serial', so ids remain numbers and
      // payload-types.ts, the seed's Map<string, number> and the tests all hold.
    })
  : sqliteAdapter({
      client: {
        url: process.env.DATABASE_URL || '',
      },
      // Drizzle `push` stays at its default (on whenever NODE_ENV !== 'production' and
      // PAYLOAD_MIGRATING !== 'true'). `src/migrations` is Postgres-only — SQL is not
      // portable across dialects, so it must never receive a SQLite-generated migration,
      // and `payload migrate` is never run against this file. Payload's prohibition on
      // mixing push and migrations is per-DATABASE, not per-project, so local push mode
      // and production migrations coexist without touching each other.
      // `autoIncrement` also stays at its default `false`: a full wipe then resets integer
      // primary keys to 1, which is what makes a reseeded database produce reproducible IDs.
      //
      // busyTimeout: without it (default 0) a second connection fails immediately with
      // SQLITE_BUSY — i.e. `pnpm seed` while `next dev` holds the same file.
      busyTimeout: 5000,
    })

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    /**
     * Live-preview breakpoints, declared ONCE here rather than repeated on the three
     * drafted collections.
     *
     * Payload shallow-merges `{...root.admin.livePreview, ...collection.admin.livePreview}`
     * (`getLivePreviewConfig` in @payloadcms/ui), so a collection that declares only `url`
     * inherits these. Deliberately NO `collections: [...]` key here: live preview is
     * switched on by a collection having its own `admin.livePreview`, and listing
     * collections at the root as well would enable it for entities that have no `url`
     * function and nothing to show.
     *
     * 375 is the design system's stated minimum width, so it earns its place; 768 and
     * 1440 are the tablet and desktop columns the layouts are built against. A
     * "Responsive" (100% × 100%) option is always added by Payload and is not declared.
     */
    livePreview: {
      breakpoints: [
        { name: 'mobile', label: 'Mobile — 375', height: 667, width: 375 },
        { name: 'tablet', label: 'Tablet — 768', height: 1024, width: 768 },
        { name: 'desktop', label: 'Desktop — 1440', height: 900, width: 1440 },
      ],
    },
  },
  // `Enquiries` is the one collection the public writes to — see its docblock. It sits
  // last among the content collections so the admin sidebar keeps editorial first.
  collections: [Pages, Posts, CaseStudies, Services, Team, Testimonials, Enquiries, Media, Users],
  globals: [Header, Footer],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db,
  sharp,
  // No `jobs` block: enabling `jobs.autoRun` (and `versions.drafts.schedulePublish`,
  // which needs it) would run Payload's internal schedule task, which invokes hooks with
  // no `context` and would throw inside the revalidation hooks — payloadcms/payload#15388.
  plugins: [
    /**
     * Media storage. Unconditional on purpose — the plugin disables ITSELF.
     *
     * `isPluginDisabled = options.enabled === false || !options.token`, and when
     * that is true the plugin does `return incomingConfig` untouched
     * (`@payloadcms/storage-vercel-blob/dist/index.js:14,43,59`, read from the
     * installed package). So with `BLOB_READ_WRITE_TOKEN` unset — every local
     * machine, and CI — this line does nothing at all and uploads keep going to
     * `<cwd>/media` exactly as before. That self-disabling is precisely why
     * `Media.ts` needs no edit and why there is no `if (process.env.VERCEL)` here
     * either. Leave the token UNSET locally rather than setting it to `''`: the
     * `vercel_blob_rw_<store>_<random>` format check only runs when the plugin is
     * enabled, but "unset" says what is meant.
     *
     * Enabling it changes NO database columns, which is what lets one migration
     * serve both worlds: `disableLocalStorage` is read only by the upload
     * pipeline, and plugin-cloud-storage's `getFields` replaces `url` with a
     * same-named `text` field plus hooks. It adds a `prefix` field only when
     * `prefix` or `alwaysInsertFields` is set, and `sizes` only when the
     * collection has `imageSizes` — none of which apply here.
     *
     * ⚠️ `disablePayloadAccessControl` is deliberately NOT set. Setting it swaps
     * `media.url` to `https://<store>.public.blob.vercel-storage.com/…`, and
     * `next.config.ts` declares `images.localPatterns` with no `remotePatterns`,
     * so `next/image` would throw on an unconfigured host *during prerender* —
     * a hard build failure on every page that renders an image. Leaving it unset
     * keeps `media.url` at `/api/media/file/<filename>`. Serving bytes through a
     * function rather than straight off the CDN is the known cost of that; making
     * it direct is a PAIRED change (this flag AND `images.remotePatterns`).
     */
    vercelBlobStorage({
      collections: { media: true },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      /**
       * Not optional on Vercel for the RUNNING APP: a function's request body is
       * capped at 4.5 MB, so without client uploads any larger file 413s before
       * Payload sees it. The browser PUTs straight to Blob and Payload only
       * receives metadata. The token-minting route it registers gates on
       * `!!req.user`, which matches this collection's `create: authenticated`.
       *
       * ⚠️ **Unconditional, and it must stay that way.** This line briefly read
       * `process.env.SEED_ALLOW_REMOTE === undefined`, on the theory that the
       * flag also broke server-side `payload.create({ file })` — the seed was
       * writing eighteen `media` rows and landing one object in the store.
       *
       * That theory was wrong, and the disproof is a controlled 2×2 run against
       * the real store: with the flag OFF the seed still produced one object,
       * and with the flag ON and the seed's shared `context` object replaced by
       * a fresh one per call, every upload landed. The flag has no bearing on
       * the server-side path; the seed was aliasing one mutable `context`
       * object across every write and the cloud-storage plugin's
       * `skipCloudStorage` bookkeeping was leaking between them. The fix is in
       * `src/seed/index.ts` (`writeContext()`), where the bug actually was.
       *
       * Keying an app-wide plugin option off a seed-only environment variable
       * was also fragile in itself: `@payload-config` is an ESM import, so it is
       * evaluated before a single statement in the importing module's body, and
       * anything the config reads has to already be in the environment. Nothing
       * here reads seed state any more, so that ordering trap is gone.
       */
      clientUploads: true,
    }),
  ],
})
