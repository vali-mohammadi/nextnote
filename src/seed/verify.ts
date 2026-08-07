/**
 * The verification gate for the seed. `npx payload run src/seed/verify.ts`.
 *
 * Read-only. It asserts the four things the seed's idempotency requirement actually
 * exists for, and prints the numbers rather than claiming them:
 *
 *   1. **No ghosts.** `find({ draft: true })` on `pages`, `posts` and `caseStudies`
 *      returns exactly what was seeded, and the version tables carry no parentless rows.
 *      This is the check that catches a `deleteMany`-only wipe: `_pages_v.parent_id` is
 *      `ON DELETE SET NULL`, so a stranded version row stays `latest = 1` and shows up
 *      here as an extra draft document with no live parent.
 *   2. **Draft access.** The one draft case study is invisible to an anonymous read and
 *      visible to an authenticated one.
 *   3. **Every `media` row's bytes are actually there.** On local disk, by checksum, so
 *      two runs can be compared byte for byte; on Vercel Blob, by fetching every object
 *      and comparing its length to the row's `filesize`. **Whichever store is live, this
 *      section reads it.** Before ticket 05 the remote half of this was a `skip`, and the
 *      hole was exactly big enough for production to ship 18 rows against 1 object.
 *   4. **Content is where the routes will look for it** — slugs, block coverage, the
 *      curated relationship list, and both globals.
 *   5. **Every post has a byline the public can actually read.** Added by ticket 17. The
 *      defect it fixes was invisible to checks 1–4 and to `tsc`: `posts.author` related to
 *      `users`, whose `read` is `authenticated`, so an anonymous request got back a bare
 *      integer and `/blog` rendered no author at all. A byline is only real if it survives
 *      `overrideAccess: false` with `user: null`, so that is how it is asked for here.
 *
 * It must never drop the database, so the flag is cleared defensively in case the
 * environment inherited it from a seed run.
 *
 * ============================================================================
 * DIALECT: this is a SQLite gate that DEGRADES rather than lying.
 * ============================================================================
 *
 * **Section 1's raw SQL** cannot be answered off Postgres. It reaches into the
 * version tables directly because the Local API cannot express "a row whose
 * parent no longer exists". The queries are SQLite-shaped (`WHERE latest = 1`,
 * where Postgres types that column `boolean`) and they run through the libsql
 * `client`, which only the SQLite adapter has — Postgres has a `pool`.
 *
 * It is therefore **skipped, out loud, with the reason printed**, and the
 * summary at the bottom refuses to say "all checks passed" when anything was
 * skipped. Teaching this script both dialects was rejected: what section 1
 * actually gates is the *local* wipe strategy (a `deleteMany`-only seed
 * stranding version rows), and on a remote database there is no wipe to get
 * wrong. `src/seed/index.ts` refuses to seed a non-empty remote database at
 * all, so "ghosts from the previous run" is not a state that can exist there.
 *
 * **Section 3 used to be skipped too, and that was a mistake.** Its checksums
 * read bytes off local disk, and with the Vercel Blob plugin live there are no
 * bytes on this machine — so it said so and moved on. But "not on this machine"
 * is not "not verifiable": the objects are public and one `fetch` away. That
 * skip is why a seed which wrote 18 rows and 1 object passed every gate in this
 * file. Section 3 now reads whichever store is live, and skips nothing when the
 * uploads are remote.
 *
 * Everything else — draft access control, the content shape, and the public
 * byline — is pure Local API and runs identically on either dialect. So this
 * script is still worth pointing at a freshly seeded production database; just
 * read the summary line, which tells you exactly how much it proved.
 */

delete process.env.PAYLOAD_DROP_DATABASE

import config from '@payload-config'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { getPayload } from 'payload'

import { blobStoreConfigured, probeBlobObjects } from './blob'
import { adminUser, seedPassword } from './copy/team'

const failures: string[] = []
const skipped: string[] = []

let passes = 0

const check = (label: string, actual: unknown, expected: unknown): void => {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  const ok = a === e

  if (ok) {
    passes += 1
  } else {
    failures.push(`${label}: expected ${e}, got ${a}`)
  }


  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} = ${a}${ok ? '' : ` (expected ${e})`}`)
}

/** A check that cannot be answered here. Never silent — see the header. */
const skip = (label: string, reason: string): void => {
  skipped.push(label)


  console.log(`SKIP  ${label} — ${reason}`)
}

const note = (line: string): void => {
   
  console.log(`      ${line}`)
}

const heading = (line: string): void => {
   
  console.log(`\n== ${line} ==`)
}

const payload = await getPayload({ config })

/**
 * Can section 1 run? It needs the libsql `client`, which only the SQLite adapter has —
 * the Postgres adapter carries a `pg.Pool` and an `execute()` instead, so the cast in
 * `sql()` below would land on `undefined` and the script would die mid-run.
 *
 * Checked structurally rather than by sniffing `DATABASE_URL`, because this is the one
 * place in the repo that reaches past Payload's public surface: the cast is only sound
 * if the handle is genuinely there, so it is worth proving rather than assuming. (The
 * declared type of `payload.db.client` is libsql's `Config` — the `{ url }` options
 * object — not its `Client`, which is why a cast is needed at all.)
 */
const dbClient: unknown = payload.db.client
const rawSqlAvailable =
  typeof dbClient === 'object' &&
  dbClient !== null &&
  'execute' in dbClient &&
  typeof dbClient.execute === 'function'

/**
 * Are the uploaded bytes on this machine? False once the Vercel Blob plugin is live —
 * it rewrites the collection with `disableLocalStorage: true` and nothing is written to
 * `<cwd>/media`, so section 3's checksums have nothing to read.
 */
const mediaOnLocalDisk = payload.collections.media?.config.upload?.disableLocalStorage !== true

/** Raw SQL, for the version-table facts the Local API cannot express. SQLite only. */
const sql = async (query: string): Promise<Record<string, unknown>[]> => {
  const db = payload.db as unknown as {
    client: { execute: (q: string) => Promise<{ rows: Record<string, unknown>[] }> }
  }

  return (await db.client.execute(query)).rows
}

const scalar = async (query: string): Promise<number> => {
  const rows = await sql(query)

  return Number(Object.values(rows[0] ?? { n: 0 })[0])
}

// ----------------------------------------------------------------- 1. ghosts ---
heading('1. no ghost drafts (the reason PAYLOAD_DROP_DATABASE is used)')

const seeded = { caseStudies: 5, pages: 4, posts: 3 } as const
const versionTable = {
  caseStudies: '_case_studies_v',
  pages: '_pages_v',
  posts: '_posts_v',
} as const

for (const collection of ['pages', 'posts', 'caseStudies'] as const) {
  const live = await payload.count({ collection })
  const drafts = await payload.find({ collection, draft: true, limit: 0, pagination: false })
  const table = versionTable[collection]

  check(`${collection}: live rows`, live.totalDocs, seeded[collection])
  check(`${collection}: find({ draft: true })`, drafts.totalDocs, seeded[collection])

  if (rawSqlAvailable) {
    check(`${collection}: ${table} rows with latest = 1`, await scalar(
      `SELECT COUNT(*) FROM ${table} WHERE latest = 1`,
    ), seeded[collection])
    check(`${collection}: ${table} orphans (parent_id IS NULL)`, await scalar(
      `SELECT COUNT(*) FROM ${table} WHERE parent_id IS NULL`,
    ), 0)
    check(`${collection}: ${table} rows pointing at a missing parent`, await scalar(
      `SELECT COUNT(*) FROM ${table} v LEFT JOIN ${collection === 'caseStudies' ? 'case_studies' : collection} p ON p.id = v.parent_id WHERE p.id IS NULL`,
    ), 0)
  } else {
    for (const label of [
      `${collection}: ${table} rows with latest = 1`,
      `${collection}: ${table} orphans (parent_id IS NULL)`,
      `${collection}: ${table} rows pointing at a missing parent`,
    ]) {
      skip(label, 'needs the libsql client; these queries are SQLite-shaped (see the header)')
    }
  }
}

// -------------------------------------------------------- 2. draft visibility ---
heading('2. the draft case study, anonymous vs authenticated')

const anonymous = await payload.find({
  collection: 'caseStudies',
  depth: 0,
  overrideAccess: false,
  pagination: false,
  user: null,
})

check('anonymous find: docs', anonymous.totalDocs, 4)
check(
  'anonymous find: slugs',
  anonymous.docs.map((doc) => doc.slug).sort(),
  ['harbor', 'meridian', 'northwind', 'ostgard'],
)
check(
  'anonymous find: sundgren present',
  anonymous.docs.some((doc) => doc.slug === 'sundgren'),
  false,
)

const login = await payload.login({
  collection: 'users',
  data: { email: adminUser.email, password: seedPassword },
})

if (!login.user) {
  throw new Error(`Could not log in as ${adminUser.email} — the seed's users row is missing.`)
}

const user = login.user

const authenticated = await payload.find({
  collection: 'caseStudies',
  depth: 0,
  draft: true,
  overrideAccess: false,
  pagination: false,
  user,
})

check(`authenticated find (${user.email}): docs`, authenticated.totalDocs, 5)
check(
  'authenticated find: sundgren present',
  authenticated.docs.some((doc) => doc.slug === 'sundgren'),
  true,
)
check(
  'authenticated find: sundgren _status',
  authenticated.docs.find((doc) => doc.slug === 'sundgren')?._status,
  'draft',
)

const sundgrenId = authenticated.docs.find((doc) => doc.slug === 'sundgren')?.id ?? -1
let anonymousByIdThrew = false

try {
  await payload.findByID({
    collection: 'caseStudies',
    id: sundgrenId,
    overrideAccess: false,
    user: null,
  })
} catch {
  anonymousByIdThrew = true
}

check('anonymous findByID on the draft is refused', anonymousByIdThrew, true)

// ------------------------------------------------------------------ 3. media ---
heading('3. every media row has bytes behind it (local disk, or the Blob store)')

const staticDir = payload.collections.media?.config.upload?.staticDir ?? 'media'
const uploadDir = path.isAbsolute(staticDir) ? staticDir : path.resolve(process.cwd(), staticDir)
const mediaDocs = await payload.find({ collection: 'media', pagination: false, sort: 'filename' })

check('media rows', mediaDocs.totalDocs, 18)

if (mediaOnLocalDisk) {
  let missing = 0

  for (const doc of mediaDocs.docs) {
    const filename = doc.filename ?? ''
    const file = path.join(uploadDir, filename)

    try {
      const bytes = await fs.readFile(file)
      note(
        `${crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16)}  ${filename}  ${doc.width}×${doc.height}  ${doc.url}`,
      )
    } catch {
      missing += 1
      note(`MISSING  ${filename}`)
    }
  }

  check('media rows whose file is missing from disk', missing, 0)
  check(
    'files in the upload directory',
    (await fs.readdir(uploadDir)).filter((name) => name.endsWith('.svg')).length,
    18,
  )
} else {
  /**
   * Remote storage. This branch used to `skip` both checks and print filenames,
   * and that is precisely the hole production fell through: the seed wrote 18
   * `media` rows, one object reached the store, and every gate in this file was
   * either green or politely silent. "No bytes on this machine" was true and
   * completely beside the point — the store was one API call away.
   *
   * So the on-disk checksum is replaced by the store's own listing, matched row
   * by row on filename and size. There is nothing to degrade and nothing to
   * skip; see `blob.ts` for why it lists rather than fetching each object.
   */
  if (!blobStoreConfigured()) {
    skip(
      'media rows with a matching object in the Blob store',
      'remote storage is active but BLOB_READ_WRITE_TOKEN could not be parsed',
    )
  } else {
    const probes = await probeBlobObjects(mediaDocs.docs)
    const byFilename = new Map(probes.map((probe) => [probe.filename, probe]))

    for (const doc of mediaDocs.docs) {
      const probe = byFilename.get(doc.filename ?? '')
      note(
        `${probe?.ok ? `${probe.bytes}B` : `FAIL (${probe?.reason ?? 'not probed'})`}  ${doc.filename}  ${doc.width}×${doc.height}  ${doc.url}`,
      )
    }

    check(
      'media rows with NO matching object in the Blob store',
      probes.filter((probe) => !probe.ok).length,
      0,
    )
    check(
      'media objects listed in the Blob store at the row’s byte length',
      probes.filter((probe) => probe.ok).length,
      18,
    )
  }

  skip(
    'files in the upload directory',
    'uploads are in Vercel Blob (disableLocalStorage) — nothing is written to this machine',
  )
}

check(
  'media filenames carrying an auto-suffix (-1.svg etc.)',
  mediaDocs.docs.filter((doc) => /-\d+\.svg$/.test(doc.filename ?? '')).length,
  0,
)

// ---------------------------------------------------------------- 4. content ---
heading('4. content the routes will look for')

const pages = await payload.find({ collection: 'pages', depth: 0, pagination: false, sort: 'slug' })

check(
  'page slugs',
  pages.docs.map((doc) => doc.slug),
  ['about', 'contact', 'home', 'services'],
)

const home = pages.docs.find((doc) => doc.slug === 'home')

check(
  'home block order',
  (home?.layout ?? []).map((block) => block.blockType),
  [
    'hero',
    'statsBand',
    'logoCloud',
    'servicesGrid',
    'caseStudyShowcase',
    'testimonialSlider',
    'twoColumnText',
    'ctaBand',
  ],
)

const blockTypes = new Set<string>()
const variants: string[] = []

for (const page of pages.docs) {
  for (const block of page.layout ?? []) {
    blockTypes.add(block.blockType)

    if ('variant' in block) {
      variants.push(`${block.blockType}:${block.variant}`)
    }
  }
}

check('distinct block types across all pages', [...blockTypes].sort(), [
  'caseStudyShowcase',
  'ctaBand',
  'faq',
  'hero',
  'logoCloud',
  'servicesGrid',
  'statsBand',
  'testimonialSlider',
  'twoColumnText',
])
check('variant treatments seeded', [...new Set(variants)].sort(), [
  'caseStudyShowcase:cards',
  'caseStudyShowcase:index',
  'hero:centred',
  'hero:split',
  'servicesGrid:grid',
  'servicesGrid:ledger',
])

const showcases = pages.docs.flatMap((page) =>
  (page.layout ?? []).filter(
    (block): block is Extract<typeof block, { blockType: 'caseStudyShowcase' }> =>
      block.blockType === 'caseStudyShowcase',
  ),
)

check(
  'caseStudyShowcase: one curated list and one automatic',
  showcases.map((block) => (block.caseStudies ?? []).length).sort(),
  [0, 4],
)

const accentHeadings = pages.docs.flatMap((page) =>
  (page.layout ?? [])
    .filter((block) => block.blockType === 'hero' || block.blockType === 'ctaBand')
    .map((block) => ('heading' in block ? block.heading : '')),
)

check('hero + ctaBand headings', accentHeadings.length, 8)
check(
  'headings carrying an *accent* marker',
  accentHeadings.filter((heading) => /\*[^*\n]+\*/.test(heading)).length,
  7,
)
check(
  'headings carrying a real newline',
  accentHeadings.filter((heading) => heading.includes('\n')).length,
  7,
)

for (const collection of ['services', 'team', 'testimonials'] as const) {
  check(`${collection}: rows`, (await payload.count({ collection })).totalDocs, {
    services: 6,
    team: 5,
    testimonials: 4,
  }[collection])
}

const posts = await payload.find({ collection: 'posts', depth: 1, pagination: false })

check(
  'post word counts (content paragraphs joined)',
  posts.docs.map((doc) =>
    JSON.stringify(doc.content ?? {})
      .split(/\\n|\s+/)
      .filter((word) => /[a-z]/i.test(word)).length > 400,
  ),
  [true, true, true],
)

const caseStudies = await payload.find({ collection: 'caseStudies', depth: 0, draft: true, pagination: false })

check(
  'case studies with exactly three metrics',
  caseStudies.docs.filter((doc) => doc.results.length === 3).length,
  5,
)
check(
  'case studies with related services',
  caseStudies.docs.filter((doc) => (doc.relatedServices ?? []).length > 0).length,
  5,
)

const testimonials = await payload.find({ collection: 'testimonials', depth: 0, pagination: false })

check(
  'testimonials linked to a case study',
  testimonials.docs.filter((doc) => typeof doc.relatedCaseStudy === 'number').length,
  4,
)

const team = await payload.find({ collection: 'team', depth: 0, pagination: false })

check(
  'team members with a headshot',
  team.docs.filter((doc) => typeof doc.headshot === 'number').length,
  5,
)

const header = await payload.findGlobal({ slug: 'header', depth: 1 })
const footer = await payload.findGlobal({ slug: 'footer', depth: 1 })

check('header nav items', (header.navItems ?? []).length, 4)
check('header cta label', header.cta?.label, 'Start a project')
check(
  'header nav references that resolved',
  (header.navItems ?? []).filter(
    (item) => item.type === 'custom' || typeof item.reference?.value === 'object',
  ).length,
  4,
)
check('footer columns', (footer.columns ?? []).length, 3)
check('footer social links', (footer.socialLinks ?? []).length, 3)
check('footer legal text', typeof footer.legalText, 'string')

// ------------------------------------------------------- 5. the public byline ---
heading('5. every post has a byline an anonymous reader can see (ticket 17)')

/**
 * The name on a populated relationship, or `null` when Payload handed back a bare id.
 *
 * A bare id is exactly what the defect looked like: `"author": 4`, a 200, no error, and a
 * blog with no authors on it. Nothing above this line could see that, which is why the
 * whole section asks the way the public asks.
 */
const bylineOf = (author: unknown): null | string =>
  typeof author === 'object' &&
  author !== null &&
  'name' in author &&
  typeof author.name === 'string'
    ? author.name
    : null

const publicPosts = await payload.find({
  collection: 'posts',
  depth: 1,
  overrideAccess: false,
  pagination: false,
  user: null,
})

check('anonymous find on posts: docs', publicPosts.totalDocs, 3)
check(
  'anonymous posts whose author POPULATED (a bare id here is the defect)',
  publicPosts.docs.filter((doc) => bylineOf(doc.author) !== null).length,
  3,
)
check(
  'anonymous bylines, by name',
  publicPosts.docs.map((doc) => bylineOf(doc.author)).sort(),
  ['Frankie Doyle', 'Halima Sarr', 'Maren Thygesen'],
)

const teamIds = new Set(team.docs.map((doc) => doc.id))

check(
  'anonymous bylines resolving to a real team row',
  publicPosts.docs.filter(
    (doc) => typeof doc.author === 'object' && doc.author !== null && teamIds.has(doc.author.id),
  ).length,
  3,
)
check(
  'anonymous bylines carrying a role for the byline line to render',
  publicPosts.docs.filter(
    (doc) =>
      typeof doc.author === 'object' &&
      doc.author !== null &&
      typeof doc.author.role === 'string' &&
      doc.author.role.length > 0,
  ).length,
  3,
)

// The reason the relation moved instead of the access rule. A byline document that
// carried `email` or `hash` would mean `posts.author` had drifted back to `users`, or
// that someone had opened `users` up to the public to render a name.
check(
  'byline documents exposing an email or password field',
  publicPosts.docs.filter(
    (doc) =>
      typeof doc.author === 'object' &&
      doc.author !== null &&
      ('email' in doc.author || 'hash' in doc.author || 'salt' in doc.author),
  ).length,
  0,
)

let usersVisibleAnonymously = 0

try {
  const anonymousUsers = await payload.find({
    collection: 'users',
    depth: 0,
    overrideAccess: false,
    pagination: false,
    user: null,
  })

  usersVisibleAnonymously = anonymousUsers.totalDocs
} catch {
  // Refused outright rather than returning an empty page. Either is closed.
  usersVisibleAnonymously = 0
}

check('users rows an anonymous reader can see (must stay 0)', usersVisibleAnonymously, 0)
check(
  'users rows that still exist as admin logins',
  (await payload.count({ collection: 'users' })).totalDocs,
  4,
)

// --------------------------------------------------------------------- exit ---
heading('result')

if (failures.length > 0) {

  console.error(`${failures.length} check(s) failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`)
  await payload.destroy()
  process.exit(1)
}

if (skipped.length > 0) {
  // Deliberately NOT "all checks passed". Something was not asked, so saying so would be
  // a lie of exactly the kind this script exists to catch.

  console.log(
    `${passes} checks passed, ${skipped.length} skipped as inapplicable to this database:\n` +
      `${skipped.map((label) => `  - ${label}`).join('\n')}\n` +
      'The idempotency and on-disk guarantees were NOT verified — see this file’s header.',
  )
} else {

  console.log(`all ${passes} checks passed`)
}

await payload.destroy()
