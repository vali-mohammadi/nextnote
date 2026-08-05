import type { CaseStudy, Footer, Header, Page, Post, Service, Team } from '@/payload-types'

import type { FrontendContext } from './context'

/**
 * EVERY read the nine routes perform, in one file.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS FILE EXISTS: `overrideAccess: false` is easy to forget once
 * ---------------------------------------------------------------------------
 * The Local API defaults `overrideAccess` to **`true`**, which skips access control
 * entirely — so the obvious spelling of a frontend read leaks every draft to the whole
 * internet, and it leaks silently, with a 200 and plausible-looking content. Ticket 10
 * measured that in both directions; the required call shape is the docblock in
 * `src/access/publishedOrAuthenticated.ts`.
 *
 * Forgetting it in one of nine route files is a plausible mistake. Forgetting it here is
 * a one-line diff in a file whose whole subject is that flag. So the routes never call
 * `payload.find` themselves: they call these functions, and each one passes
 * `overrideAccess: false` and the real `user`, unconditionally.
 *
 * Deliberately NOT generic over `CollectionSlug`. A `read<T>(collection, …)` wrapper
 * would be shorter and would hide which collection is draft-enabled and which is not —
 * and `draft` is meaningless on `services`/`team`, where passing it would imply a
 * version table that does not exist. Nine explicit functions, no cleverness, no `as`.
 *
 * ---------------------------------------------------------------------------
 * DEPTH
 * ---------------------------------------------------------------------------
 * Pages are fetched at **`depth: 2`**: one level to populate a block's relationship
 * list, a second so those documents' own uploads (a case study's `heroImage`) arrive
 * populated too. Blocks own their sourcing and are correct at any depth — depth 2 just
 * means most of them do not need a query. Do NOT hoist that sourcing up here; it would
 * be a second `blockType` switch, in a different file, drifting from the renderer's.
 *
 * Everything else is `depth: 1`, which is exactly enough to turn an upload id into a
 * `Media` document and a `relatedServices` id into a `Service`.
 */

/* ------------------------------------------------------------------ globals -- */

export async function findHeader({ payload }: FrontendContext): Promise<Header> {
  return payload.findGlobal({
    slug: 'header',
    depth: 1,
    overrideAccess: false,
    // Globals have no draft state and `read: anyone`, so there is no user to thread and
    // nothing an anonymous read could see that a logged-in one could not.
    user: null,
  })
}

export async function findFooter({ payload }: FrontendContext): Promise<Footer> {
  return payload.findGlobal({
    slug: 'footer',
    depth: 1,
    overrideAccess: false,
    user: null,
  })
}

/* -------------------------------------------------------------------- pages -- */

/**
 * The block-composed pages: `home`, `about`, `services`, `contact`.
 *
 * `home` is looked up exactly like the other three — the homepage is a document, so
 * editing it in `/admin` changes the site. Nothing about `/` is hardcoded.
 */
export async function findPage(context: FrontendContext, slug: string): Promise<null | Page> {
  const { docs } = await context.payload.find({
    collection: 'pages',
    depth: 2,
    draft: context.draft,
    limit: 1,
    overrideAccess: false,
    user: context.user,
    where: { slug: { equals: slug } },
  })

  return docs[0] ?? null
}

/* ----------------------------------------------------------------- services -- */

/** All of them, in `order`. `services` has no drafts, so `draft` would be a no-op. */
export async function findServices({ payload, user }: FrontendContext): Promise<Service[]> {
  const { docs } = await payload.find({
    collection: 'services',
    depth: 1,
    overrideAccess: false,
    pagination: false,
    user,
  })

  return docs
}

export async function findService(
  { payload, user }: FrontendContext,
  slug: string,
): Promise<null | Service> {
  const { docs } = await payload.find({
    collection: 'services',
    depth: 1,
    limit: 1,
    overrideAccess: false,
    user,
    where: { slug: { equals: slug } },
  })

  return docs[0] ?? null
}

/* ------------------------------------------------------------- case studies -- */

export async function findCaseStudies(context: FrontendContext): Promise<CaseStudy[]> {
  const { docs } = await context.payload.find({
    collection: 'caseStudies',
    depth: 1,
    draft: context.draft,
    overrideAccess: false,
    pagination: false,
    user: context.user,
  })

  return docs
}

export async function findCaseStudy(
  context: FrontendContext,
  slug: string,
): Promise<CaseStudy | null> {
  const { docs } = await context.payload.find({
    collection: 'caseStudies',
    depth: 1,
    draft: context.draft,
    limit: 1,
    overrideAccess: false,
    user: context.user,
    where: { slug: { equals: slug } },
  })

  return docs[0] ?? null
}

/* -------------------------------------------------------------------- posts -- */

/** Newest first — the collection's own `defaultSort: '-publishedAt'`. */
export async function findPosts(context: FrontendContext): Promise<Post[]> {
  const { docs } = await context.payload.find({
    collection: 'posts',
    depth: 1,
    draft: context.draft,
    overrideAccess: false,
    pagination: false,
    user: context.user,
  })

  return docs
}

export async function findPost(context: FrontendContext, slug: string): Promise<null | Post> {
  const { docs } = await context.payload.find({
    collection: 'posts',
    depth: 1,
    draft: context.draft,
    limit: 1,
    overrideAccess: false,
    user: context.user,
    where: { slug: { equals: slug } },
  })

  return docs[0] ?? null
}

/* --------------------------------------------------------------------- team -- */

/**
 * `/about` reads this **directly**, because there is deliberately no `team` block among
 * the nine — so the five bios have nowhere else to appear. Only the homepage is required
 * to be entirely block-composed.
 */
export async function findTeam({ payload, user }: FrontendContext): Promise<Team[]> {
  const { docs } = await payload.find({
    collection: 'team',
    depth: 1,
    overrideAccess: false,
    pagination: false,
    user,
  })

  return docs
}

/* ------------------------------------------------------------ static params -- */

/**
 * The prerendered path lists. Anonymous by construction (`buildContext`), so a
 * draft-only document — the seeded `sundgren` case study — gets no prerendered path and
 * no build-time HTML. It stays reachable at request time through draft preview, which is
 * exactly the intended split.
 */
export async function slugParams(
  context: FrontendContext,
  collection: 'caseStudies' | 'posts' | 'services',
): Promise<{ slug: string }[]> {
  const { docs } = await context.payload.find({
    collection,
    depth: 0,
    draft: false,
    overrideAccess: false,
    pagination: false,
    select: { slug: true },
    user: null,
  })

  return docs.map(({ slug }) => ({ slug }))
}
