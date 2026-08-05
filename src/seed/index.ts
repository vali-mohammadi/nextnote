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

// ⚠️ Must be assigned before `getPayload()` opens the connection. See (1) above.
process.env.PAYLOAD_DROP_DATABASE = 'true'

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
  // eslint-disable-next-line no-console
  console.log(`[seed] ${message}`)
}

/**
 * Wipe the upload directory. `staticDir` is read off the sanitised collection config
 * rather than hard-coded, so if `Media.ts` ever sets one this keeps working — and it is
 * resolved against `process.cwd()`, which is where Payload actually puts the files.
 */
async function clearUploads(payload: Payload): Promise<string> {
  const staticDir = payload.collections.media?.config.upload?.staticDir ?? 'media'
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

  const uploadDir = await clearUploads(payload)
  log(`cleared upload directory ${uploadDir}`)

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

  const files = (await fs.readdir(uploadDir)).sort()
  log(`upload directory holds ${files.length} files`)

  await payload.destroy()
  log('done')
}

await seed()
