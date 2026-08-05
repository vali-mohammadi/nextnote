import type { Metadata } from 'next'

import { populated } from '@/blocks'
import type { Media, Page } from '@/payload-types'

/**
 * `generateMetadata` for the four collections that carry the SEO tab, in one place.
 *
 * The tab is `src/fields/seo.ts` — every field optional, with the fallbacks fixed by
 * ticket 08 and implemented here and nowhere else:
 *
 * | tag           | authored          | falls back to                                  |
 * | ------------- | ----------------- | ---------------------------------------------- |
 * | title         | `seo.title`       | the document's own title (`clientName` on a     |
 * |               |                   | case study)                                    |
 * | description   | `seo.description` | `summary` (case studies) / `excerpt` (posts) /  |
 * |               |                   | `blurb` (services); pages have no third field   |
 * | image         | `seo.image`       | `heroImage`                                    |
 * | robots        | `seo.noIndex`     | indexable                                      |
 *
 * ---------------------------------------------------------------------------
 * `absolute` vs the layout's template — the one non-obvious choice
 * ---------------------------------------------------------------------------
 * `(frontend)/layout.tsx` sets `title.template = '%s — Halyard'`. The seeded SEO titles
 * are already complete sentences ("Contact — Halyard"), so feeding one through the
 * template yields "Contact — Halyard — Halyard".
 *
 * So an **authored** `seo.title` is emitted as `{ absolute }` — it wins outright, which
 * is the whole reason an editor filled the field in — while a **fallback** title goes
 * through the template, so "Ostgard" becomes "Ostgard — Halyard" without anyone having
 * to type the suffix five times.
 */

/**
 * The generated shape of the `seo` tab, taken off a real generated interface rather than
 * re-declared — `pages`, `posts`, `caseStudies` and `services` all get the identical
 * structure from `seoTab`, so one of them types all four.
 */
type Seo = NonNullable<Page['seo']>

export type DocumentMetadataArgs = {
  /** `summary` / `excerpt` / `blurb`, per the table above. */
  fallbackDescription?: null | string
  /** The document's `heroImage`, where it has one. */
  fallbackImage?: (number | null) | Media
  /** The document's own title. `clientName` for a case study, `title` for everything else. */
  fallbackTitle: string
  seo?: Seo
}

const trimmed = (value: null | string | undefined): string | undefined => {
  const text = value?.trim()

  return text && text.length > 0 ? text : undefined
}

export function documentMetadata({
  fallbackDescription,
  fallbackImage,
  fallbackTitle,
  seo,
}: DocumentMetadataArgs): Metadata {
  const authoredTitle = trimmed(seo?.title)
  const description = trimmed(seo?.description) ?? trimmed(fallbackDescription)

  // Both are single relationships — ON DELETE SET NULL — so either can be a bare id at a
  // shallow depth or gone entirely. `populated` is the same narrowing the blocks use.
  const image = populated<Media>(seo?.image) ?? populated<Media>(fallbackImage)

  return {
    description,
    openGraph: {
      description,
      images: image?.url
        ? [
            {
              alt: image.alt,
              height: image.height ?? undefined,
              url: image.url,
              width: image.width ?? undefined,
            },
          ]
        : undefined,
      title: authoredTitle ?? fallbackTitle,
      type: 'website',
    },
    // `noIndex` is a checkbox, so `false` and `null` both mean "index it".
    robots: seo?.noIndex ? { follow: false, index: false } : undefined,
    title: authoredTitle ? { absolute: authoredTitle } : fallbackTitle,
  }
}

/**
 * Metadata for a document that could not be found — `generateMetadata` runs for the miss
 * too, so it needs an answer.
 *
 * ---------------------------------------------------------------------------
 * THE `noindex` IS LOAD-BEARING, because the 404 ships with a 200 status
 * ---------------------------------------------------------------------------
 * Measured on this repo, in dev and against `next start` alike:
 *
 *     /work/nope  with work/[slug]/loading.tsx  →  HTTP 200   (not-found body)
 *     /work/nope  with that file removed        →  HTTP 404
 *
 * A `loading.tsx` is a Suspense boundary, so Next streams the shell — and commits the
 * status line — before the page component runs and calls `notFound()`. Moving the
 * `notFound()` up into `generateMetadata` does not help either: since Next 15 metadata is
 * itself streamed into the head rather than blocking the shell (also measured: still 200).
 * So **a streamed loading state and a hard 404 status are mutually exclusive** in the App
 * Router, and this ticket was asked for the loading state.
 *
 * Hence this: the miss is served with `noindex, nofollow` so a crawler is told plainly not
 * to keep it, which is what the 404 status would otherwise have said. Next adds its own
 * `<meta name="robots" content="noindex">` to not-found renders as well, so the mitigation
 * is doubled. Deleting the three `loading.tsx` files is the one-line way to trade the
 * loading state back for a real 404 if that is ever preferred.
 */
export const notFoundMetadata: Metadata = {
  robots: { follow: false, index: false },
  title: 'Not found',
}
