/**
 * Where a document lives on the public site — the single source of truth, shared by the
 * two things that need it and would otherwise drift apart:
 *
 *   * `admin.livePreview.url` / `admin.preview` on `pages`, `posts` and `caseStudies`,
 *     which have to send the editor to the right URL;
 *   * the `afterChange` / `afterDelete` revalidation hooks in `src/hooks/revalidate.ts`,
 *     which have to invalidate the right URL.
 *
 * A preview button that opens `/blog/x` while the hook revalidates `/posts/x` is exactly
 * the class of bug this file exists to make impossible.
 *
 * ⚠️ **No `next/*` imports here, ever.** This module is reachable from
 * `payload.config.ts`, which `payload run` (the seed, `generate:types`) imports in a plain
 * Node process. Keeping it Next-free is what lets `src/hooks/revalidate.ts` be the only
 * module in the config graph that touches `next/cache`.
 */

/** The collections whose documents own a public URL. `team`/`testimonials`/`media` do not. */
export type RoutedCollection = 'caseStudies' | 'pages' | 'posts' | 'services'

/**
 * Route prefix per collection. `pages` has none — its documents sit at the root.
 *
 * This deliberately mirrors `ROUTE` in `src/blocks/link.tsx`, which resolves the same
 * four collections for `reference` links. That file is the render surface (it pulls React)
 * and must not be imported into the Payload config, so the map is stated twice; both are
 * `satisfies`-checked against their own exhaustive union, so neither can silently gain a
 * collection the other lacks.
 */
const PREFIX = {
  caseStudies: '/work',
  pages: '',
  posts: '/blog',
  services: '/services',
} as const satisfies Record<RoutedCollection, string>

/**
 * The index route that lists a collection, or `null` where there is none.
 *
 * `pages` has no index: its four documents *are* `/`, `/about`, `/services` and
 * `/contact`. `/services` is itself one of them — the page whose `servicesGrid` block
 * lists the services collection — which is why `services` points at it and `pages` does
 * not need an entry of its own.
 */
const INDEX = {
  caseStudies: '/work',
  pages: null,
  posts: '/blog',
  services: '/services',
} as const satisfies Record<RoutedCollection, null | string>

/**
 * The public URL path of one document.
 *
 * `pages` + `home` is the one special case: the homepage is the `pages` document with
 * slug `home`, and it is served at `/`, not `/home`.
 *
 * A `pages` document with any *other* slug resolves to `/<slug>` — which only exists as a
 * route for `about`, `services` and `contact`. Ticket 13 built those three as explicit
 * route files rather than a `[slug]` catch-all, so a newly-authored fifth page has no
 * route yet and its preview URL will 404. That is honest: the path this function returns
 * is the path the page *would* live at, and inventing a different one would only hide the
 * missing route.
 */
export const documentPath = (collection: RoutedCollection, slug: string): string =>
  collection === 'pages' && slug === 'home' ? '/' : `${PREFIX[collection]}/${slug}`

/** The index route that must also be invalidated when a document of this collection changes. */
export const indexPath = (collection: RoutedCollection): null | string => INDEX[collection]

/* ------------------------------------------------------------------- preview -- */

/** The three draft-enabled collections — the only ones with anything to preview. */
export type PreviewableCollection = 'caseStudies' | 'pages' | 'posts'

/** The query string `src/app/(frontend)/next/preview/route.ts` parses back out. */
export type PreviewSearchParams = {
  path: string
  previewSecret: string
}

type PreviewArgs = {
  collection: PreviewableCollection
  /**
   * `unknown` on purpose. The two Payload callbacks that call this hand the document over
   * untyped — `admin.preview` gets `doc: Record<string, unknown>` and
   * `admin.livePreview.url` gets `data: Record<string, any>` — so narrowing here removes
   * a cast from all six call sites rather than repeating one at each.
   */
  slug: unknown
}

/**
 * The `href` for the admin's Preview button and the `src` for the live-preview `iframe`.
 *
 * Relative on purpose: Payload completes a relative live-preview URL with the browser's
 * own protocol and host, and the admin panel and the frontend are the same Next app here.
 * That sidesteps `NEXT_PUBLIC_SERVER_URL` entirely and works unchanged on a Vercel preview
 * domain, where the deployment URL is not known at build time.
 *
 * Returns `null` — which hides the button and the iframe rather than offering a broken one
 * — in the two cases where a preview cannot work:
 *
 *   * the document has no slug yet (an unsaved create);
 *   * `PREVIEW_SECRET` is not configured, so `/next/preview` would answer 403.
 *
 * Note the secret ends up in a URL sent to the admin client. It is a handshake token, not
 * a credential: the real gate on `/next/preview` is a live Payload session.
 */
export const generatePreviewPath = ({ collection, slug }: PreviewArgs): null | string => {
  if (typeof slug !== 'string' || slug.length === 0) {
    return null
  }

  const previewSecret = process.env.PREVIEW_SECRET

  if (!previewSecret) {
    return null
  }

  const params: PreviewSearchParams = {
    path: documentPath(collection, slug),
    previewSecret,
  }

  return `/next/preview?${new URLSearchParams(params).toString()}`
}
