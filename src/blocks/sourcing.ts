import configPromise from '@payload-config'
import { getPayload } from 'payload'

import type {
  CaseStudy,
  CaseStudyShowcaseBlock,
  Service,
  ServicesGridBlock,
  Testimonial,
  TestimonialSliderBlock,
} from '@/payload-types'

import type { BlockContext } from './types'

/**
 * The RUNTIME half of hybrid sourcing — the answer to ticket 11's fetch-strategy
 * question, in one file.
 *
 * ---------------------------------------------------------------------------
 * DECISION: depth-first, query-as-fallback. Blocks own their own sourcing.
 * ---------------------------------------------------------------------------
 *
 * The page fetches with `depth: 2` and the *curated* case is then already populated —
 * no query. Two things still force a query into the block, so the block is where the
 * sourcing logic lives:
 *
 *  1. **`depth` cannot express automatic sourcing.** "Empty means show everything up to
 *     `limit`" is a `find`, not a population. Something has to run it. If the page ran
 *     it, the page would have to switch on `blockType` to know what to pull — a second
 *     exhaustive switch, in a different file, guaranteed to drift from the renderer's.
 *     Ticket 13 would then have to edit its route files every time a block is added.
 *  2. **`depth` is an optimisation, not a contract.** A curated list fetched at depth 0
 *     arrives as bare integer ids. Rather than render an empty section, the block
 *     resolves the missing ids itself and re-orders them back into the editor's order.
 *     So a block is *correct* at any depth and merely *cheaper* at depth 2.
 *
 * Cost is bounded: at most three blocks × one query, only for the cases above, and
 * ticket 13's routes are statically rendered (`generateStaticParams` + on-demand
 * revalidation), so these run at build/revalidate time rather than per request.
 *
 * What blocks explicitly do NOT do: fetch globals, fetch the page, or authenticate.
 * All three arrive as `BlockContext` from the route.
 */

/** Bare-integer relationship entries mean "not populated at this depth", not "missing". */
const isId = (entry: unknown): entry is number => typeof entry === 'number'

const clampLimit = (limit: number | null | undefined, fallback: number): number =>
  typeof limit === 'number' && limit > 0 ? Math.floor(limit) : fallback

/**
 * Shared find options. `overrideAccess: false` is not optional: the Local API defaults
 * it to `true`, which skips access control entirely and leaks drafts to the whole
 * internet. Never `overrideAccess: context.draft` — that turns the unsigned
 * `__prerender_bypass` cookie into a master key.
 */
const readOptions = (context: BlockContext) =>
  ({
    depth: 1,
    draft: context.draft,
    overrideAccess: false,
    pagination: false,
    user: context.user,
  }) as const

type HybridArgs<TDoc extends { id: number }> = {
  /** Resolve the ids a shallow `depth` left unpopulated. */
  byIds: (ids: number[]) => Promise<TDoc[]>
  /** The automatic case: everything, capped. */
  all: (limit: number) => Promise<TDoc[]>
  fallbackLimit: number
  limit: number | null | undefined
  picked: (number | TDoc)[] | null | undefined
}

/**
 * `picked` empty → automatic. `picked` populated → exactly those, in that order, with
 * any unpopulated ids resolved and slotted back into place. Documents that no longer
 * exist simply drop out, which is the null-tolerance requirement for `hasMany`
 * relationships: their rows are cascaded out of `pages_rels` on delete.
 */
async function resolveHybrid<TDoc extends { id: number }>({
  all,
  byIds,
  fallbackLimit,
  limit,
  picked,
}: HybridArgs<TDoc>): Promise<TDoc[]> {
  if (!picked || picked.length === 0) {
    return all(clampLimit(limit, fallbackLimit))
  }

  const missing = picked.filter(isId)

  if (missing.length === 0) {
    return picked.filter((entry): entry is TDoc => !isId(entry))
  }

  const resolved = await byIds(missing)
  const byId = new Map(resolved.map((doc) => [doc.id, doc]))

  return picked
    .map((entry) => (isId(entry) ? byId.get(entry) : entry))
    .filter((doc): doc is TDoc => doc !== undefined)
}

const client = async () => getPayload({ config: configPromise })

export async function sourceServices(
  block: ServicesGridBlock,
  context: BlockContext,
): Promise<Service[]> {
  const payload = await client()
  const options = readOptions(context)

  return resolveHybrid<Service>({
    all: async (limit) => (await payload.find({ ...options, collection: 'services', limit })).docs,
    byIds: async (ids) =>
      (
        await payload.find({
          ...options,
          collection: 'services',
          limit: ids.length,
          where: { id: { in: ids } },
        })
      ).docs,
    fallbackLimit: 6,
    limit: block.limit,
    picked: block.services,
  })
}

export async function sourceCaseStudies(
  block: CaseStudyShowcaseBlock,
  context: BlockContext,
): Promise<CaseStudy[]> {
  const payload = await client()
  const options = readOptions(context)

  return resolveHybrid<CaseStudy>({
    all: async (limit) =>
      (await payload.find({ ...options, collection: 'caseStudies', limit })).docs,
    byIds: async (ids) =>
      (
        await payload.find({
          ...options,
          collection: 'caseStudies',
          limit: ids.length,
          where: { id: { in: ids } },
        })
      ).docs,
    fallbackLimit: 4,
    limit: block.limit,
    picked: block.caseStudies,
  })
}

export async function sourceTestimonials(
  block: TestimonialSliderBlock,
  context: BlockContext,
): Promise<Testimonial[]> {
  const payload = await client()
  const options = readOptions(context)

  return resolveHybrid<Testimonial>({
    all: async (limit) =>
      (await payload.find({ ...options, collection: 'testimonials', limit })).docs,
    byIds: async (ids) =>
      (
        await payload.find({
          ...options,
          collection: 'testimonials',
          limit: ids.length,
          where: { id: { in: ids } },
        })
      ).docs,
    fallbackLimit: 4,
    limit: block.limit,
    picked: block.testimonials,
  })
}

/**
 * Narrow a single (non-`hasMany`) relationship or upload to its populated document.
 *
 * Single relationships are FK columns with `ON DELETE SET NULL`, so **every** one of
 * these can be `null` on a live document whose target was deleted — a `logoCloud` whose
 * media was removed, a case study whose `heroImage` is gone. A bare integer means the
 * same thing for rendering purposes: nothing to draw.
 */
export function populated<TDoc extends object>(
  value: number | TDoc | null | undefined,
): TDoc | null {
  return value === null || value === undefined || isId(value) ? null : value
}
