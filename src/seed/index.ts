/**
 * The seed. `pnpm seed` → `payload run src/seed/index.ts`.
 *
 * ============================================================================
 * IDEMPOTENCY — the one hard requirement. It must run clean TWICE IN A ROW.
 * ============================================================================
 *
 * Three mechanisms, and all three are load-bearing:
 *
 * 1. **`PAYLOAD_DROP_DATABASE=true`, set below before `getPayload`.**
 *    `payload.db.deleteMany` is NOT enough, and this was measured rather than
 *    guessed (research 02): `_pages_v.parent_id` is `ON DELETE SET NULL`, not
 *    CASCADE, so deleting the live rows strands every version row — parentless
 *    but still `latest = 1`. `find({ draft: true })` then returns ghost pages
 *    from the previous run, which draft mode would happily render, and it
 *    compounds on every reseed. Dropping the tables is the only wipe that
 *    cannot leave a ghost behind, because there is nothing left to strand.
 *    The adapter reads the variable inside `connect()`, so setting it in this
 *    module body — which runs before `getPayload()` and after the (harmless,
 *    connection-free) config import — is early enough.
 *
 *    ⚠️ **It is set ONLY for a local `file:` database — see the guard below.**
 *    That is a change from when this file was written, and it means idempotency
 *    is a SQLite-only guarantee. The Postgres story is in the guard's docblock.
 *
 * 2. **The upload directory is cleared too.** `staticDir` resolves
 *    **cwd-relative**, not config-relative, whatever the docs imply. Files on
 *    disk survive a table drop, and Payload auto-suffixes duplicate filenames
 *    (`hero.svg` → `hero-1.svg`), so leaving them would drift every media URL
 *    on every run and make idempotency cosmetic only. Combined with
 *    `placeholders.ts` deriving filenames from a seed rather than a counter,
 *    the same run produces byte-identical files at identical URLs.
 *
 * 3. **`autoIncrement` stays `false`** (the default, in `payload.config.ts`).
 *    A dropped database restarts integer primary keys at 1, so a reseed is
 *    reproducible down to the ids.
 *
 * ============================================================================
 * OTHER MEASURED TRAPS
 * ============================================================================
 *
 * * **`context: { disableRevalidate: true }` on every single write.** No
 *   revalidation hooks exist yet — ticket 14 adds them — but the seed has to be
 *   safe for the moment they land. Outside an HTTP request there is no Next work
 *   store, so `revalidatePath` throws `Invariant: static generation store
 *   missing`, which fails the run rather than warning. Upstream's own seed
 *   forgets the flag on exactly one second-phase relationship update; there is
 *   no such phase here (see the page ordering below), and the flag is passed
 *   through a single `CONTEXT` constant so a future one cannot forget it.
 *
 * * **`slug` is passed explicitly everywhere.** It is `required: true` and
 *   filled by a field-level `beforeValidate` hook at runtime, which the
 *   generated types know nothing about, so `create` will not typecheck without
 *   it.
 *
 * * **Do not run this against a live `next dev` mid-schema-change.** Drizzle's
 *   schema push is not concurrency-safe: a second process pushing a freshly
 *   changed schema dies with `SQLITE_ERROR: index ... already exists`. It is a
 *   drizzle-kit diff bug, not a lock, so `busyTimeout` does not help.
 *
 * ============================================================================
 * ORDER
 * ============================================================================
 *
 * media → services → users → team → case studies → posts → testimonials →
 * pages → globals. Each step only references ids produced by an earlier one, so
 * there is no second-phase back-fill anywhere.
 *
 * `pages` deserves a note: `contact` is created **first** among the four,
 * because it is the only page whose links point at no other page. Everything
 * else links to it. Ordering the four that way is what removes the back-fill
 * entirely rather than making it safe.
 *
 * The editorial copy lives in `./copy/*`, lifted from
 * `.scratch/nextnote-agency-site/seed-copy/`. Prose belongs there, database
 * concerns belong here.
 */

/**
 * ============================================================================
 * THE DROP GUARD — read this before changing anything above or below it.
 * ============================================================================
 *
 * `PAYLOAD_DROP_DATABASE=true` used to be set here unconditionally. On SQLite
 * that is a table wipe. On Postgres it is **not**. Both implementations were
 * read out of the installed adapter, not the docs
 * (`@payloadcms/drizzle/dist/{sqlite,postgres}/dropDatabase.js`):
 *
 *   sqlite   → SELECT name FROM sqlite_master … → DROP TABLE IF EXISTS <each>
 *   postgres → drop schema if exists public cascade; create schema public;
 *
 * The Postgres branch destroys the whole schema — every table, sequence, index,
 * enum, function, Payload's and anyone else's — in one statement, in no
 * transaction, with no prompt. `payload_migrations` goes with it, which is what
 * makes the loss *invisible*: the next deploy's `payload migrate` finds no
 * history, replays every migration against the empty schema and goes green.
 *
 * So the drop is now gated on the database being a local `file:` one, and
 * seeding a non-`file:` database at all requires a deliberate opt-in.
 *
 * The check is on `DATABASE_URL`'s scheme rather than on the adapter, on
 * purpose: it is the same expression `payload.config.ts` uses to pick the
 * adapter, so the two cannot disagree, and it is answerable here — at module
 * scope, before the config import, before any connection exists.
 */
const isLocalFileDatabase = (process.env.DATABASE_URL ?? '').startsWith('file:')

if (!isLocalFileDatabase && process.env.SEED_ALLOW_REMOTE !== 'true') {
  throw new Error(
    [
      'Refusing to seed: DATABASE_URL is not a local `file:` database, so this is a real server.',
      '',
      'This seed wipes before it writes. The switch it uses, PAYLOAD_DROP_DATABASE=true, is a',
      'per-table DROP on SQLite but on Postgres it is:',
      '',
      '    DROP SCHEMA public CASCADE; CREATE SCHEMA public;',
      '',
      'That is the entire schema — all content, all users, all media rows, and the',
      'payload_migrations history too. Losing the history is what hides the damage: the next',
      'deploy re-runs every migration against the empty schema and the build goes green over it.',
      'Vercel Blob objects are not covered by any database restore, so the media rows die and',
      'the objects survive as orphans.',
      '',
      'If you really mean to seed this database, re-run with SEED_ALLOW_REMOTE=true.',
      'That opts you in to SEEDING, not to the drop — on a non-`file:` database the drop stays',
      'off permanently, because nothing would rebuild the tables behind it (Drizzle push is',
      'suppressed outside dev). Seed a remote database only when it is freshly migrated and',
      'empty; to start one over, run `pnpm payload migrate:fresh --force-accept-warning` first.',
    ].join('\n'),
  )
}

if (isLocalFileDatabase) {
  // ⚠️ Must be assigned before `getPayload()` opens the connection. See (1) above.
  process.env.PAYLOAD_DROP_DATABASE = 'true'
} else {
  /**
   * The remote path. Two things are true here that are not true locally.
   *
   * **No drop.** Deliberate, and not only for safety: the drop only works
   * locally *because* Drizzle push rebuilds the tables immediately behind it.
   * Outside dev there is no push, so a drop would leave the very next statement
   * querying a table that no longer exists. Remote seeding therefore requires an
   * already-migrated schema and is checked for emptiness below instead.
   *
   * **Push is suppressed explicitly.** `payload run` does not set `NODE_ENV`
   * (`payload/dist/bin/index.js`), so without this line a seed against Postgres
   * runs in dev mode and `pushDevSchema` writes a `batch: -1` row into
   * `payload_migrations`. That row is permanent, and it poisons every future
   * deploy: `payload migrate` sees it, opens an interactive "data loss will
   * occur, proceed?" prompt, and in a non-TTY build that prompt resolves to
   * `process.exit(0)` — **exit zero**, so `&& next build` continues and the
   * deployment goes green having applied no migrations at all.
   *
   * `PAYLOAD_MIGRATING` is the same escape hatch `payload migrate` itself sets,
   * and it is read in exactly one place: the push guard in the adapter's
   * `connect()` (`NODE_ENV !== 'production' && PAYLOAD_MIGRATING !== 'true' &&
   * push !== false`). Setting it here means the poisoning is unreachable from
   * this script whatever NODE_ENV happens to be — it does not depend on the
   * operator remembering to prefix the command.
   */
  process.env.PAYLOAD_MIGRATING = 'true'
}

import config from '@payload-config'
import fs from 'node:fs/promises'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'

import { caseStudyCopy } from './copy/caseStudies'
import { footerGlobal, headerGlobal } from './copy/globals'
import { aboutPage, contactPage, homePage, servicesPage, type PageRefs } from './copy/pages'
import { postCopy } from './copy/posts'
import { serviceCopy } from './copy/services'
import { adminUser, authorUsers, seedPassword, teamCopy } from './copy/team'
import { testimonialCopy } from './copy/testimonials'
import { paragraphs } from './lexical'
import { placeholderFile, type PlaceholderKind } from './placeholders'

/** Passed to every write. Not optional — see the header. */
const CONTEXT = { disableRevalidate: true } as const

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')

const log = (message: string): void => {
   
  console.log(`[seed] ${message}`)
}

/**
 * Wipe the upload directory, or report that there is no such thing.
 *
 * `staticDir` is read off the sanitised collection config rather than hard-coded, so if
 * `Media.ts` ever sets one this keeps working — and it is resolved against
 * `process.cwd()`, which is where Payload actually puts the files.
 *
 * Returns `null` when the Vercel Blob plugin is live. The plugin rewrites the collection
 * with `disableLocalStorage: true`, so no byte ever reaches this machine and `<cwd>/media`
 * is simply not where the files are. Clearing it anyway would succeed, do nothing, and
 * read in the log like the store had been reset — which is the failure mode worth
 * avoiding. Blob's own `put()` passes `allowOverwrite: true`, so the 18 deterministically
 * named objects are overwritten in place and need no clearing.
 */
async function clearUploads(payload: Payload): Promise<null | string> {
  const upload = payload.collections.media?.config.upload

  if (upload?.disableLocalStorage === true) {
    return null
  }

  const staticDir = upload?.staticDir ?? 'media'
  const directory = path.isAbsolute(staticDir) ? staticDir : path.resolve(process.cwd(), staticDir)

  await fs.rm(directory, { force: true, recursive: true })
  await fs.mkdir(directory, { recursive: true })

  return directory
}

/** Upload one deterministic SVG placeholder and hand back its id. */
async function upload(
  payload: Payload,
  seed: string,
  kind: PlaceholderKind,
  alt: string,
): Promise<number> {
  const doc = await payload.create({
    collection: 'media',
    context: CONTEXT,
    data: { alt },
    file: placeholderFile(seed, kind),
  })

  return doc.id
}

async function seed(): Promise<void> {
  const payload = await getPayload({ config })

  /**
   * The remote path's substitute for idempotency.
   *
   * Locally the drop makes "run it twice" safe. Remotely there is no drop, so a second
   * run would not overwrite — it would append, leaving two of every page, post and case
   * study, and no error. Refusing on a non-empty database is what keeps the promise in
   * this file's header honest on both dialects: SQLite gets it by wiping, Postgres by
   * insisting the schema is already clean.
   */
  if (!isLocalFileDatabase) {
    const existing = await payload.count({ collection: 'pages' })

    if (existing.totalDocs > 0) {
      await payload.destroy()

      throw new Error(
        [
          `Refusing to seed: this database already holds ${existing.totalDocs} page(s).`,
          '',
          'A remote seed drops nothing first, so it cannot overwrite — it would append, and',
          'you would end up with two of everything. Reset the schema first, then seed once:',
          '',
          '    pnpm payload migrate:fresh --force-accept-warning',
          '    NODE_ENV=production SEED_ALLOW_REMOTE=true pnpm seed',
          '',
          '`migrate:fresh` drops and replays every migration as batch 1, which leaves a correct',
          'payload_migrations history behind — unlike PAYLOAD_DROP_DATABASE, which erases it.',
        ].join('\n'),
      )
    }
  }

  const uploadDir = await clearUploads(payload)
  log(
    uploadDir === null
      ? 'uploads go to Vercel Blob (disableLocalStorage) — no local directory to clear'
      : `cleared upload directory ${uploadDir}`,
  )

  // ---------------------------------------------------------------- media ---
  // Eighteen placeholders: five case-study heroes, five client logos, three post
  // heroes, five headshots. Seeds are content slugs rather than a counter, which is
  // what keeps filenames — and therefore media URLs — stable across reseeds.
  const caseStudyHero = new Map<string, number>()
  const clientLogo = new Map<string, number>()

  for (const study of caseStudyCopy) {
    caseStudyHero.set(
      study.slug,
      await upload(
        payload,
        study.slug,
        'hero',
        `Abstract gradient placeholder for the ${study.clientName} engagement`,
      ),
    )
    clientLogo.set(
      study.slug,
      await upload(payload, study.slug, 'logo', `${study.clientName} wordmark placeholder`),
    )
  }

  const postHero = new Map<string, number>()

  for (const post of postCopy) {
    postHero.set(
      post.slug,
      await upload(payload, post.slug, 'hero', `Abstract gradient placeholder for "${post.title}"`),
    )
  }

  const headshot = new Map<string, number>()

  for (const member of teamCopy) {
    headshot.set(
      member.name,
      await upload(
        payload,
        slugify(member.name),
        'square',
        `Placeholder portrait standing in for ${member.name}`,
      ),
    )
  }

  log(`media: ${caseStudyHero.size + clientLogo.size + postHero.size + headshot.size} uploads`)

  // ------------------------------------------------------------- services ---
  // Before case studies, which relate to them by title.
  const serviceId = new Map<string, number>()

  for (const service of serviceCopy) {
    const doc = await payload.create({
      collection: 'services',
      context: CONTEXT,
      data: {
        blurb: service.blurb,
        body: paragraphs(service.body),
        icon: service.icon,
        order: service.order,
        slug: service.slug,
        title: service.title,
      },
    })

    serviceId.set(service.title, doc.id)
  }

  log(`services: ${serviceId.size}`)

  // ---------------------------------------------------------------- users ---
  // Logins only. Since ticket 17 `posts.author` relates to `team`, so nothing below
  // reads `userId` for a byline — the three author rows exist so those people can sign
  // into `/admin`, and the admin row is the conventional panel login from ticket 09.
  const userId = new Map<string, number>()

  for (const user of [adminUser, ...authorUsers]) {
    const doc = await payload.create({
      collection: 'users',
      context: CONTEXT,
      data: { email: user.email, name: user.name, password: seedPassword },
    })

    userId.set(user.name, doc.id)
  }

  log(`users: ${userId.size} (password "${seedPassword}")`)

  // ----------------------------------------------------------------- team ---
  // Before posts, because `posts.author` points here. `teamId` is the byline lookup.
  const teamId = new Map<string, number>()

  for (const member of teamCopy) {
    const doc = await payload.create({
      collection: 'team',
      context: CONTEXT,
      data: {
        bio: member.bio,
        headshot: headshot.get(member.name) ?? null,
        name: member.name,
        role: member.role,
      },
    })

    teamId.set(member.name, doc.id)
  }

  log(`team: ${teamId.size}`)

  // ---------------------------------------------------------- case studies ---
  // Four published plus one draft (`sundgren`). The draft is how draft mode gets
  // tested, so `_status` is passed explicitly rather than left to the field default.
  const caseStudyId = new Map<string, number>()

  for (const study of caseStudyCopy) {
    const doc = await payload.create({
      collection: 'caseStudies',
      context: CONTEXT,
      data: {
        _status: study.status,
        body: paragraphs(study.body),
        clientName: study.clientName,
        heroImage: caseStudyHero.get(study.slug) ?? null,
        industry: study.industry,
        order: study.order,
        relatedServices: study.relatedServices.map((title) => {
          const id = serviceId.get(title)

          if (id === undefined) {
            throw new Error(`Case study "${study.slug}" relates to unknown service "${title}"`)
          }

          return id
        }),
        results: study.results,
        slug: study.slug,
        summary: study.summary,
      },
    })

    caseStudyId.set(study.slug, doc.id)
  }

  const publishedCaseStudies = caseStudyCopy
    .filter((study) => study.status === 'published')
    .map((study) => caseStudyId.get(study.slug)!)

  log(`case studies: ${caseStudyId.size} (${publishedCaseStudies.length} published, 1 draft)`)

  // ---------------------------------------------------------------- posts ---
  for (const post of postCopy) {
    // ⚠️ `teamId`, not `userId`. The byline has to survive an anonymous read, and
    // `users.read` is `authenticated` — see the field docblock in `collections/Posts.ts`.
    const author = teamId.get(post.author)

    if (author === undefined) {
      throw new Error(`Post "${post.slug}" has no matching team row for "${post.author}"`)
    }

    await payload.create({
      collection: 'posts',
      context: CONTEXT,
      data: {
        _status: 'published',
        author,
        content: paragraphs(post.content),
        excerpt: post.excerpt,
        heroImage: postHero.get(post.slug) ?? null,
        publishedAt: post.publishedAt,
        slug: post.slug,
        title: post.title,
      },
    })
  }

  log(`posts: ${postCopy.length}`)

  // --------------------------------------------------------- testimonials ---
  for (const testimonial of testimonialCopy) {
    await payload.create({
      collection: 'testimonials',
      context: CONTEXT,
      data: {
        authorName: testimonial.authorName,
        authorRole: testimonial.authorRole,
        company: testimonial.company,
        quote: testimonial.quote,
        relatedCaseStudy: caseStudyId.get(testimonial.caseStudySlug) ?? null,
      },
    })
  }

  log(`testimonials: ${testimonialCopy.length}`)

  // ---------------------------------------------------------------- pages ---
  // `contact` first: it is the only page that references no other page, so creating it
  // ahead of the rest removes the need for a second-phase relationship back-fill.
  const contact = await payload.create({
    collection: 'pages',
    context: CONTEXT,
    data: { _status: 'published', ...contactPage() },
  })

  const refs: PageRefs = {
    contactId: contact.id,
    curatedCaseStudies: publishedCaseStudies,
    logos: caseStudyCopy.map((study) => ({
      media: clientLogo.get(study.slug)!,
      name: study.clientName,
    })),
  }

  const pageId: Record<'about' | 'contact' | 'home' | 'services', number> = {
    about: 0,
    contact: contact.id,
    home: 0,
    services: 0,
  }

  for (const build of [homePage, aboutPage, servicesPage]) {
    const input = build(refs)
    const doc = await payload.create({
      collection: 'pages',
      context: CONTEXT,
      data: { _status: 'published', ...input },
    })

    pageId[input.slug as 'about' | 'home' | 'services'] = doc.id
  }

  log(`pages: 4 (${Object.entries(pageId).map(([slug, id]) => `${slug}=${id}`).join(' ')})`)

  // -------------------------------------------------------------- globals ---
  await payload.updateGlobal({
    slug: 'header',
    context: CONTEXT,
    data: headerGlobal({ pageIds: pageId }),
  })

  await payload.updateGlobal({
    slug: 'footer',
    context: CONTEXT,
    data: footerGlobal({ pageIds: pageId }),
  })

  log('globals: header, footer')

  // A cheap self-check so a broken run is visible without a second command. The full
  // idempotency and draft-visibility gates live in `src/seed/verify.ts`.
  for (const collection of ['pages', 'posts', 'caseStudies'] as const) {
    const live = await payload.count({ collection })
    const drafts = await payload.find({ collection, draft: true, limit: 0, pagination: false })

    log(`${collection}: ${live.totalDocs} rows, ${drafts.totalDocs} via draft:true`)
  }

  if (uploadDir === null) {
    const stored = await payload.count({ collection: 'media' })
    log(`media: ${stored.totalDocs} objects in Vercel Blob (nothing on local disk)`)
  } else {
    const files = (await fs.readdir(uploadDir)).sort()
    log(`upload directory holds ${files.length} files`)
  }

  await payload.destroy()
  log('done')
}

await seed()
