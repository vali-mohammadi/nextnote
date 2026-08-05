import { revalidatePath } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  Payload,
  PayloadRequest,
  TypeWithID,
} from 'payload'

import { documentPath, indexPath, type RoutedCollection } from '../collections/paths'
import type { CaseStudy, Media, Page, Post, Service, Team, Testimonial } from '../payload-types'

/**
 * ===========================================================================
 * ON-DEMAND REVALIDATION — every `afterChange` / `afterDelete` hook in the project
 * ===========================================================================
 *
 * The nine frontend routes are prerendered (`generateStaticParams`, no `revalidate`
 * export, no `dynamic` export), so their HTML sits in Next's Full Route Cache until
 * something invalidates it. That something is this file.
 *
 * ---------------------------------------------------------------------------
 * WHY `revalidatePath` CAN BE CALLED HERE AT ALL
 * ---------------------------------------------------------------------------
 * Saving in `/admin` is an HTTP `PATCH` to `/api/<collection>/<id>`, served by
 * `src/app/(payload)/api/[...slug]/route.ts` — a Next Route Handler. So the hook body
 * runs inside a request scope, which is one of the call sites `revalidatePath` supports.
 * No wrapper, no internal `fetch`, no shared secret.
 *
 * It does NOT work outside an HTTP request. `payload run src/seed/index.ts` is a plain
 * Node process with no Next work store, and `revalidatePath` throws
 * `Invariant: static generation store missing` there. Two guards, both load-bearing:
 *
 *   1. **`context.disableRevalidate`** — the seed sets it on all 51 writes through a
 *      single `CONTEXT` constant. Every hook below checks it FIRST. Break that and
 *      `pnpm seed` starts failing, which is a green verification gate turning red.
 *   2. **A `try`/`catch` around the calls** (`flush` below) — insurance for any future
 *      write path we do not control and cannot pass `context` into. Payload's own
 *      `schedulePublish` task is exactly that (payloadcms/payload#15388), which is why
 *      it and `jobs.autoRun` stay off; the catch means a mistake there degrades to one
 *      `warn` line instead of a failed save.
 *
 * ---------------------------------------------------------------------------
 * WHY THERE ARE NO `revalidateTag` CALLS, AND WHY THAT IS NOT A SHORTCUT
 * ---------------------------------------------------------------------------
 * Research 04 proposed `revalidateTag('services'|'testimonials'|'global_header', 'max')`
 * for the datasets whose position on the site is unknowable — a `servicesGrid`,
 * `caseStudyShowcase` or `testimonialSlider` block can sit on any page. Tags are the
 * right instrument **only if the read is wrapped**, because a tag exists solely as a
 * property of an `unstable_cache` / `'use cache'` entry. Ours are not, and cannot
 * reasonably be:
 *
 *   * those reads live in `src/blocks/sourcing.ts`, and they are draft-aware — they take
 *     `draft` and a real `user`. `unstable_cache` may not read request state and would
 *     cache one visitor's view for the next, which is precisely the leak
 *     `src/access/publishedOrAuthenticated.ts` exists to prevent;
 *   * an unwrapped read given a tag-based hook is the worst outcome available: the hook
 *     runs, logs success, and invalidates nothing. A silent no-op is strictly worse than
 *     a blunt instrument that works.
 *
 * So the instrument here is `revalidatePath('/', 'layout')`, whose implicit `_N_T_/layout`
 * tag is attached to **every** route (route groups included — the derived tag is seeded
 * unconditionally, so `(frontend)` does not have to appear in the argument). It is
 * coarse: nine routes re-render on next visit instead of two. On a nine-route site that
 * is a trade worth making for an invalidation that provably happens.
 *
 * `revalidateTag` also took a **required** second argument in Next 16
 * (`revalidateTag(tag, 'max')`), so any hook copied from a Next 15 codebase would not
 * even compile here. Nothing below calls it.
 *
 * ---------------------------------------------------------------------------
 * NOT REVALIDATED, DELIBERATELY
 * ---------------------------------------------------------------------------
 *   * **`enquiries`** — no route renders one, and a hook there would fire on public
 *     traffic rather than on an admin save. See the docblock in `Enquiries.ts`.
 *   * **`users`** — nothing a `users` row holds reaches the public site. It once held the
 *     byline, but even then it was invisible: `users.read` is `authenticated`, so under
 *     `overrideAccess: false` with no user Payload declined to populate `posts.author` and
 *     the blog routes omitted it. Ticket 17 repointed `posts.author` at **`team`** (whose
 *     `read` is `anyone`), which is what made the byline public — and moved the
 *     invalidation duty onto `revalidateTeam` below, not onto a new `users` hook. A
 *     `users` row is now a login and nothing else, so there is still no published HTML for
 *     an edit to it to invalidate.
 */

/**
 * The seed's flag, named rather than left as a magic string on `RequestContext`'s
 * `[key: string]: unknown` index signature. Module augmentation is the form Payload's own
 * docs give for this.
 */
declare module 'payload' {
  export interface RequestContext {
    /**
     * Set by `src/seed/index.ts` on every write. `true` means "there is no Next request
     * scope here — do not touch `next/cache`".
     */
    disableRevalidate?: boolean
  }
}

/* ----------------------------------------------------------------- primitives -- */

type Revalidation = {
  /** Literal URL paths whose prerendered HTML is now wrong. */
  paths: Set<string>
  /**
   * `revalidatePath('/', 'layout')` — every route on the site. Used when the change can
   * surface somewhere this hook cannot enumerate: a block embedding the document, or a
   * `reference` link whose resolved `href` just moved or appeared.
   */
  siteWide: boolean
}

/**
 * Run the invalidation, log what happened, and never let a missing request scope break
 * the write that triggered it.
 */
const flush = (payload: Payload, subject: string, { paths, siteWide }: Revalidation): void => {
  if (!siteWide && paths.size === 0) {
    return
  }

  const targets = [...paths]

  try {
    for (const path of targets) {
      revalidatePath(path)
    }

    if (siteWide) {
      revalidatePath('/', 'layout')
    }

    payload.logger.info(
      `Revalidated ${subject} → ${[...targets, ...(siteWide ? ['* every route'] : [])].join(' ')}`,
    )
  } catch (err) {
    // No Next work store: a CLI script, a job, or any write that did not arrive over
    // HTTP. See payloadcms/payload#15388 and #16392.
    payload.logger.warn({ err }, `Skipped revalidation of ${subject} — no Next.js request scope`)
  }
}

/**
 * `true` when this save was an explicit **Save draft** over an already-published document,
 * as opposed to an **Unpublish**.
 *
 * The two are indistinguishable from `_status` alone — both leave
 * `previousDoc._status === 'published'` and `doc._status === 'draft'` — and the
 * `afterChange` args carry no `draft` flag. They differ in the request: the admin PATCHes
 * `?draft=true` for a draft save and `?draft=false` for an unpublish, because only the
 * latter writes `_status` to the live row.
 *
 * Getting this right is the difference between "a draft-only save must not revalidate the
 * public route" being true and being nearly true. Upstream's hooks do not distinguish
 * them and revalidate on every draft save over a published document.
 *
 * MEASURED, not inferred: `req.query` is `qs.parse`d by `createPayloadRequest`, and a real
 * admin PATCH arrives as `{"draft":true,"depth":2}` — a **boolean**, not the string the
 * URL suggests. Both spellings are accepted so a hand-rolled REST call behaves the same.
 *
 * Degrades safely: a write with no `draft` query param — every Local API call, including
 * the seed — reads as `false`, i.e. the conservative upstream behaviour of revalidating.
 */
const savedAsDraft = (req: PayloadRequest): boolean =>
  req.query.draft === true || req.query.draft === 'true'

/* ------------------------------------------- draft-enabled, routed collections -- */

/** What `pages`, `posts` and `caseStudies` have in common, as far as this file cares. */
type Drafted = TypeWithID & {
  _status?: ('draft' | 'published') | null
  slug: string
}

type Hooks<TDoc extends Drafted> = {
  afterChange: CollectionAfterChangeHook<TDoc>
  afterDelete: CollectionAfterDeleteHook<TDoc>
}

type DraftedOptions = {
  /**
   * `true` when a document of this collection can also appear inside a block on some
   * other page — a `caseStudyShowcase` puts case studies on `/` and `/services`. Blocks
   * are placed by editors, so the set of affected URLs is not knowable here.
   */
  embedded?: boolean
}

/**
 * The `afterChange` / `afterDelete` pair for a draft-enabled collection with a route.
 *
 * A factory rather than three hand-written files, because the three differ only in their
 * paths — and the two bugs in the upstream template they must not inherit are both
 * omissions that a factory cannot make on one collection and not another:
 *
 *   * **`posts` never revalidating its index.** Upstream's `revalidatePost` invalidates
 *     the post's own path only, so the blog index keeps its old list.
 *   * **A slug change while published never revalidating the old URL.** Upstream's second
 *     branch fires only when the document *leaves* published, so renaming a live page
 *     leaves the old URL serving its last published HTML indefinitely.
 */
function draftedRevalidation<TDoc extends Drafted>(
  collection: PreviewableRouted,
  { embedded = false }: DraftedOptions = {},
): Hooks<TDoc> {
  const addPathsFor = (slug: string, into: Set<string>): void => {
    into.add(documentPath(collection, slug))

    const index = indexPath(collection)

    if (index) {
      into.add(index)
    }
  }

  return {
    afterChange: ({ doc, previousDoc, req }) => {
      const { context, payload } = req

      if (context.disableRevalidate) {
        return doc
      }

      // A draft save writes the version table only — the live row, and therefore every
      // byte of published HTML, is untouched. Nothing to do, whatever came before.
      if (savedAsDraft(req) && doc._status !== 'published') {
        return doc
      }

      // ⚠️ `previousDoc` is literally `{}` on create, so every field on it is `undefined`
      // at runtime however confidently the generated type is spelled. Read through `?.`
      // into explicitly-optional locals and never dereference it directly.
      const wasStatus: Drafted['_status'] = previousDoc?._status
      const wasSlug: string | undefined = previousDoc?.slug

      const isPublished = doc._status === 'published'
      const wasPublished = wasStatus === 'published'
      const slugMoved = Boolean(wasSlug) && wasSlug !== doc.slug
      const paths = new Set<string>()

      if (isPublished) {
        addPathsFor(doc.slug, paths)
      }

      // The old URL is stale in two cases upstream conflates into one: the document left
      // published (its path must start 404ing and drop off the index), or its slug moved
      // while it stayed published (the old path is now an orphan).
      if (wasPublished && wasSlug && (!isPublished || slugMoved)) {
        addPathsFor(wasSlug, paths)
      }

      // A `reference` link resolves to `/<prefix>/<slug>` and renders nothing at all when
      // its target is not publicly readable — so a slug move, a publish and an unpublish
      // all change hrefs on pages this hook cannot name. `paths.size` gates it, so a save
      // with no public effect stays a complete no-op.
      //
      // ⚠️ `previousDoc` is the latest VERSION, not the last published state (measured:
      // publishing straight after a Save draft reports `previousDoc._status === 'draft'`).
      // So "draft save, then publish" reads as a publish transition and goes site-wide
      // even though the document was live throughout. That is over-invalidation in the
      // safe direction — nine routes re-render lazily — and there is no cheaper signal in
      // the hook args that distinguishes the two.
      const visibilityMoved = isPublished !== wasPublished
      const linkGraphMoved = slugMoved || visibilityMoved

      flush(payload, `${collection} "${doc.slug}"`, {
        paths,
        siteWide: paths.size > 0 && (embedded || linkGraphMoved),
      })

      return doc
    },

    // `afterDelete` gets no `previousDoc` and no reliable `_status`, and a deletion always
    // removes a document other pages may have linked to — so it invalidates
    // unconditionally. Deleting a draft costs one wasted re-render; missing a published
    // deletion serves a 404'd document's HTML forever.
    afterDelete: ({ doc, req: { context, payload } }) => {
      if (context.disableRevalidate) {
        return doc
      }

      const paths = new Set<string>()

      if (doc?.slug) {
        addPathsFor(doc.slug, paths)
      }

      flush(payload, `deleted ${collection} "${doc?.slug ?? doc?.id}"`, { paths, siteWide: true })

      return doc
    },
  }
}

/** The routed collections that also have drafts — `services` is routed but not drafted. */
type PreviewableRouted = Exclude<RoutedCollection, 'services'>

export const { afterChange: revalidatePage, afterDelete: revalidatePageDelete } =
  draftedRevalidation<Page>('pages')

export const { afterChange: revalidatePost, afterDelete: revalidatePostDelete } =
  draftedRevalidation<Post>('posts')

export const { afterChange: revalidateCaseStudy, afterDelete: revalidateCaseStudyDelete } =
  draftedRevalidation<CaseStudy>('caseStudies', { embedded: true })

/* ---------------------------------------------------------------- `services` -- */

/**
 * ⚠️ No `_status` gate anywhere below this line. `services`, `team`, `testimonials` and
 * `media` have **no drafts**, so `doc._status` is `undefined` on all of them and a
 * copy-pasted `if (doc._status === 'published')` would be a hook that never fires — the
 * silent-dead-hook failure mode research 04 flagged.
 */

const servicePaths = (slug: string): Set<string> =>
  new Set([documentPath('services', slug), '/services'])

export const revalidateService: CollectionAfterChangeHook<Service> = ({
  doc,
  previousDoc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  const paths = servicePaths(doc.slug)
  const wasSlug: string | undefined = previousDoc?.slug

  if (wasSlug && wasSlug !== doc.slug) {
    for (const path of servicePaths(wasSlug)) {
      paths.add(path)
    }
  }

  // Site-wide because a `servicesGrid` block can list services on any page, `/work/<slug>`
  // renders a "what it drew on" strip of them, and services are `reference`-linkable.
  flush(payload, `service "${doc.slug}"`, { paths, siteWide: true })

  return doc
}

export const revalidateServiceDelete: CollectionAfterDeleteHook<Service> = ({
  doc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  flush(payload, `deleted service "${doc?.slug ?? doc?.id}"`, {
    paths: doc?.slug ? servicePaths(doc.slug) : new Set<string>(),
    siteWide: true,
  })

  return doc
}

/* -------------------------------------------------------------------- `team` -- */

/**
 * `/about` is where a team member's bio renders — there is deliberately no team block
 * among the nine, so the collection is read directly there and nowhere else.
 *
 * Since ticket 17 that is no longer the whole story: `posts.author` relates to `team`, so
 * a member's **name and role are the public byline** on `/blog` and on every
 * `/blog/<slug>` they wrote. Renaming someone in `/admin` and revalidating `/about` alone
 * would leave three posts serving the old name from the Full Route Cache indefinitely.
 */
const TEAM_BIO_PATH = '/about'

/**
 * The `/blog/<slug>` paths whose HTML carries this team member's byline, plus the index
 * that lists them.
 *
 * The read is **`overrideAccess: false` with `user: null`** on purpose, and that is where
 * this hook's draft-awareness lives. `team` itself has no drafts — `doc._status` is
 * `undefined` on it, which is why there is no status gate above — but `posts` does, and an
 * unpublished post has no prerendered HTML to invalidate. Asking as the public asks is
 * what filters those out, via `publishedOrAuthenticated`; it is also the same shape
 * `slugParams` uses to decide which posts get built in the first place, so the two cannot
 * disagree about what exists.
 *
 * `depth: 0` and `select` keep it to one narrow query on an admin save.
 */
const authoredPostPaths = async (payload: Payload, author: number): Promise<string[]> => {
  const { docs } = await payload.find({
    collection: 'posts',
    depth: 0,
    draft: false,
    overrideAccess: false,
    pagination: false,
    select: { slug: true },
    user: null,
    where: { author: { equals: author } },
  })

  if (docs.length === 0) {
    return []
  }

  const index = indexPath('posts')

  return [
    ...(index ? [index] : []),
    ...docs.map((doc) => documentPath('posts', doc.slug)),
  ]
}

export const revalidateTeam: CollectionAfterChangeHook<Team> = async ({
  doc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  const paths = new Set<string>([TEAM_BIO_PATH])

  for (const path of await authoredPostPaths(payload, doc.id)) {
    paths.add(path)
  }

  flush(payload, `team member "${doc.name}"`, { paths, siteWide: false })

  return doc
}

/**
 * Deletion cannot enumerate, so it goes site-wide — the one case where the blunt
 * instrument is the only honest one.
 *
 * ⚠️ `posts.author` is ON DELETE SET NULL, and the constraint has already fired by the
 * time `afterDelete` runs: the posts this person wrote no longer point at them, so
 * `authoredPostPaths` would return an empty list and the hook would confidently
 * invalidate nothing. That is precisely the silent-dead-hook failure this file keeps
 * warning about. `siteWide: true` re-renders nine routes lazily instead; the alternative
 * is `/blog/<slug>` serving a deleted person's name until the next deploy.
 */
export const revalidateTeamDelete: CollectionAfterDeleteHook<Team> = ({
  doc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  const paths = new Set<string>([TEAM_BIO_PATH])
  const index = indexPath('posts')

  if (index) {
    paths.add(index)
  }

  flush(payload, `deleted team member "${doc?.name ?? doc?.id}"`, { paths, siteWide: true })

  return doc
}

/* ------------------------------------------------------------ `testimonials` -- */

/**
 * Site-wide and nothing else. A testimonial surfaces *only* through the
 * `testimonialSlider` block, which is block-placed, so there is no canonical path to
 * invalidate — a path-based hook here would either be wrong or be this.
 */
export const revalidateTestimonial: CollectionAfterChangeHook<Testimonial> = ({
  doc,
  req: { context, payload },
}) => {
  if (!context.disableRevalidate) {
    flush(payload, `testimonial by "${doc.authorName}"`, {
      paths: new Set<string>(),
      siteWide: true,
    })
  }

  return doc
}

export const revalidateTestimonialDelete: CollectionAfterDeleteHook<Testimonial> = ({
  doc,
  req: { context, payload },
}) => {
  if (!context.disableRevalidate) {
    flush(payload, `deleted testimonial "${doc?.authorName ?? doc?.id}"`, {
      paths: new Set<string>(),
      siteWide: true,
    })
  }

  return doc
}

/* ------------------------------------------------------------------- `media` -- */

/**
 * Only on update, and then site-wide.
 *
 * A freshly uploaded file is referenced by nothing — no rendered page can be stale
 * because of it, and revalidating on create would fire nine times during a seed-like
 * bulk import for no reason. A *replaced* file keeps its `/api/media/file/<name>` URL,
 * and changed alt text is rendered wherever the image is, so an update can change any
 * page: hero images, case-study heroes, logo clouds, headshots.
 */
export const revalidateMedia: CollectionAfterChangeHook<Media> = ({
  doc,
  operation,
  req: { context, payload },
}) => {
  if (!context.disableRevalidate && operation === 'update') {
    flush(payload, `media "${doc.filename ?? doc.id}"`, {
      paths: new Set<string>(),
      siteWide: true,
    })
  }

  return doc
}

export const revalidateMediaDelete: CollectionAfterDeleteHook<Media> = ({
  doc,
  req: { context, payload },
}) => {
  if (!context.disableRevalidate) {
    flush(payload, `deleted media "${doc?.filename ?? doc?.id}"`, {
      paths: new Set<string>(),
      siteWide: true,
    })
  }

  return doc
}

/* ----------------------------------------------------------------- globals -- */

/**
 * `header` and `footer` render in `src/app/(frontend)/layout.tsx`, i.e. on all nine
 * routes. Here the blunt instrument *is* the precise one: `revalidatePath('/', 'layout')`
 * invalidates exactly the set of pages a global affects, no more.
 *
 * Globals have no `afterDelete`.
 */
const globalRevalidation =
  (slug: string): GlobalAfterChangeHook =>
  ({ doc, req: { context, payload } }) => {
    if (!context.disableRevalidate) {
      flush(payload, `${slug} global`, { paths: new Set<string>(), siteWide: true })
    }

    return doc
  }

export const revalidateHeader = globalRevalidation('header')
export const revalidateFooter = globalRevalidation('footer')
