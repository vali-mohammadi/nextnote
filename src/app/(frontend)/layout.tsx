import type { Metadata, Viewport } from 'next'

import React from 'react'

import { resolveLinkHref } from '@/blocks'
import {
  Backdrop,
  Footer,
  type FooterColumn,
  type FooterProps,
  Header,
  type HeaderNavItem,
  type HeaderProps,
} from '@/components'
import { fontClassNames } from '@/fonts'
import type { Footer as FooterGlobal, Header as HeaderGlobal } from '@/payload-types'

import { pageContext } from './lib/context'
import { LivePreviewListener } from './lib/LivePreviewListener'
import { SITE_OG_IMAGE } from './lib/metadata'
import { PreviewBanner } from './lib/PreviewBanner'
import { findFooter, findHeader } from './lib/queries'

/**
 * THE ONLY FILE IN THE REPO THAT MAY IMPORT globals.css.
 *
 * This scoped import is what keeps Tailwind's Preflight out of the Payload admin
 * panel. Do not import it from a page, a component, `(payload)/*`, or — worst of
 * all — a new top-level `src/app/layout.tsx`. See the banner in globals.css.
 */
import './globals.css'

const SITE_TITLE = 'Halyard — brand, product & digital strategy'
const SITE_DESCRIPTION =
  'Halyard is a brand, product and digital strategy studio. You already have the thing. We make it legible.'

export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  /**
   * Set so the relative media URLs the SEO tab produces (`/api/media/file/…`) and the
   * static `/og.png` resolve to absolute `og:image` URLs. `NEXT_PUBLIC_SERVER_URL` wins
   * when set; the fallback is the brand's placeholder production domain rather than a
   * localhost guess, because these URLs are shipped inside the prerendered HTML — a
   * crawler must never be handed `http://localhost:3000/og.png`. Swap the placeholder for
   * the real domain (or set the env var) at deploy time.
   */
  metadataBase: new URL(process.env.NEXT_PUBLIC_SERVER_URL ?? 'https://halyard.studio'),
  /**
   * Site-wide defaults, inherited AS A WHOLE by routes that do not declare their own
   * `openGraph` (the `/blog` and `/work` indexes restate theirs). Routes that go through
   * `documentMetadata` replace this object entirely — Next merges metadata shallowly per
   * top-level key — which is why the terminal image fallback lives in `lib/metadata.ts`
   * (`SITE_OG_IMAGE`), not only here.
   */
  openGraph: {
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
    locale: 'en_GB',
    siteName: 'Halyard',
    title: SITE_TITLE,
    type: 'website',
  },
  title: {
    default: SITE_TITLE,
    /** Routes that emit an authored `seo.title` opt out of this with `title.absolute`. */
    template: '%s — Halyard',
  },
  /**
   * Card type only: no route ever sets `twitter`, so this single key survives every
   * merge, and the crawler-side fallback fills the rest from `og:*` — declaring
   * `twitter.images` here WOULD be wrong, since it would pin the static card onto routes
   * whose `og:image` is their own hero.
   */
  twitter: {
    card: 'summary_large_image',
  },
}

/** `theme-color` is viewport territory since Next 14. Ink-950 — the page surface. */
export const viewport: Viewport = {
  themeColor: '#0a0a0b',
}

/* ------------------------------------------------------ globals → chrome props -- */

/**
 * The `header`/`footer` globals store their links as the shared `link` shape
 * (`type: 'reference' | 'custom'`), so this is a real transform rather than a
 * pass-through — and `resolveLinkHref` is the transform, reused from `@/blocks` so the
 * site has exactly one link resolver.
 *
 * It returns `null` for a link with nothing to point at (a `custom` link with an empty
 * URL, or a `reference` whose target was deleted — the polymorphic row is cascaded out of
 * the `_rels` table, leaving the link alive with a null reference). Those are dropped
 * rather than rendered as `href=""`.
 *
 * The seed stores `/work` and `/blog` as **custom** URLs on purpose: they are index
 * routes with no `pages` document, and a `reference` can only point at a document.
 */
type NavLink = NonNullable<HeaderGlobal['navItems']>[number]

const navItems = (links: NavLink[] | null | undefined): HeaderNavItem[] =>
  (links ?? []).flatMap((link) => {
    const href = resolveLinkHref(link)

    return href ? [{ href, label: link.label }] : []
  })

const headerProps = (header: HeaderGlobal): HeaderProps => {
  const cta = resolveLinkHref(header.cta)

  return {
    // The globals carry no wordmark field, so the brand stays a literal here — it is the
    // studio's name rather than editorial content.
    brand: 'Halyard',
    ...(cta && header.cta.label ? { cta: { href: cta, label: header.cta.label } } : {}),
    nav: navItems(header.navItems),
  }
}

const footerProps = (footer: FooterGlobal): FooterProps => {
  const columns: FooterColumn[] = (footer.columns ?? []).map((column) => ({
    label: column.title,
    links: navItems(column.links),
  }))

  return {
    brand: 'Halyard',
    columns,
    /**
     * `<Footer>`'s `email` prop is deliberately left unset: the seeded global expresses
     * enquiries as an "Enquiries" column holding a `mailto:` link, so passing it again
     * here would print the address twice. Same for `socialLinks`, which duplicate the
     * "Elsewhere" column — the columns are the authored surface.
     */
    legal: (footer.legalText ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
    tagline: 'Brand, product and digital strategy.',
  }
}

/* ----------------------------------------------------------------------- layout -- */

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
  // Two `findGlobal` reads, both `overrideAccess: false`. Globals have no drafts, so the
  // chrome is identical in draft preview and published output — and, because nothing here
  // touches a Dynamic API, this layout prerenders with every route.
  const context = await pageContext()
  const [header, footer] = await Promise.all([findHeader(context), findFooter(context)])

  return (
    /* No `dark` class and no `data-theme`: dark values ARE the base palette.
       `color-scheme: dark` on :root in globals.css does the UA-chrome half. */
    <html className={fontClassNames} lang="en">
      <body className="flex min-h-dvh flex-col bg-ink-950 font-sans text-body text-paper antialiased">
        <a
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-signal focus:px-5 focus:py-2.5 focus:text-small focus:font-medium focus:text-ink-950"
          href="#main"
        >
          Skip to content
        </a>

        <Backdrop />

        <Header {...headerProps(header)} />

        <main className="relative z-10 flex-1" id="main">
          {children}
        </main>

        <div className="relative z-10 bg-black/60 backdrop-blur-md">
          <Footer {...footerProps(footer)} />
        </div>

        {/* Draft-only, and gated here rather than inside the two components so the public
            build never renders them at all — `context.draft` is `false` during the
            prerender, so neither reaches the static HTML nor the initial client tree.
            One place, covering all nine routes, instead of a line in every page file. */}
        {context.draft ? (
          <>
            <PreviewBanner />
            <LivePreviewListener />
          </>
        ) : null}
      </body>
    </html>
  )
}
