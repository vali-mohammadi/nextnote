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
 * | image         | `seo.image`       | `heroImage`, then the static site card          |
 * |               |                   | (`SITE_OG_IMAGE`)                              |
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

/**
 * The site's one static OpenGraph card — `public/og.png`, 1200×630, composed locally from
 * the palette and the Instrument Serif wordmark (generation transcript in ticket 06's
 * Answer). Relative on purpose: the layout's `metadataBase` absolutises it.
 *
 * It is the TERMINAL image fallback, and it must live here rather than in the layout's
 * `openGraph` default: Next merges metadata shallowly per top-level key, so any route that
 * returns its own `openGraph` (every route using `documentMetadata`) replaces the layout's
 * object wholesale — a layout-level default image would never reach them. Exported for the
 * two index routes (`/blog`, `/work`) whose metadata is static rather than document-driven.
 */
export const SITE_OG_IMAGE = {
  alt: 'Halyard — brand, product & digital strategy',
  height: 630,
  url: '/og.png',
  width: 1200,
}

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
      // The document's image when it has one, the static site card when it does not —
      // every route always ships an `og:image`. `siteName` is repeated here for the same
      // shallow-merge reason `SITE_OG_IMAGE` lives here: this object replaces the
      // layout's `openGraph` wholesale, so anything the layout declares must be restated.
      images: image?.url
        ? [
            {
              alt: image.alt,
              height: image.height ?? undefined,
              url: image.url,
              width: image.width ?? undefined,
            },
          ]
        : [SITE_OG_IMAGE],
      siteName: 'Halyard',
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
 * Misses now return a REAL 404 — the `noindex` stays as belt-and-braces
 * ---------------------------------------------------------------------------
 * History, measured on this repo: while the `[slug]` routes carried `loading.tsx` files,
 * every miss shipped HTTP 200 with a not-found body —
 *
 *     /work/nope  with work/[slug]/loading.tsx  →  HTTP 200   (not-found body)
 *     /work/nope  with that file removed        →  HTTP 404
 *
 * because a `loading.tsx` is a Suspense boundary: Next streams the shell — and commits the
 * status line — before the page runs `notFound()`. Moving `notFound()` into
 * `generateMetadata` does not help (metadata streams too; also measured 200). **A streamed
 * loading state and a hard 404 status are mutually exclusive** in the App Router.
 *
 * The three `loading.tsx` files were deleted for exactly that reason (these routes are
 * prerendered, so a loading state essentially never displayed), and misses have returned a
 * real 404 since. The `noindex, nofollow` below is kept anyway: it costs nothing, Next
 * doubles it on not-found renders of its own accord, and it guards the status regressing
 * silently if anyone ever reintroduces a Suspense boundary above these pages.
 */
export const notFoundMetadata: Metadata = {
  robots: { follow: false, index: false },
  title: 'Not found',
}
