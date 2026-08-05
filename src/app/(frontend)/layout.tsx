import type { Metadata } from 'next'

import React from 'react'

import { Footer, type FooterProps, Header, type HeaderProps } from '@/components'
import { fontClassNames } from '@/fonts'

/**
 * THE ONLY FILE IN THE REPO THAT MAY IMPORT globals.css.
 *
 * This scoped import is what keeps Tailwind's Preflight out of the Payload admin
 * panel. Do not import it from a page, a component, `(payload)/*`, or — worst of
 * all — a new top-level `src/app/layout.tsx`. See the banner in globals.css.
 */
import './globals.css'

export const metadata: Metadata = {
  description:
    'Halyard is a brand, product and digital strategy studio. You already have the thing. We make it legible.',
  title: {
    default: 'Halyard — brand, product & digital strategy',
    template: '%s — Halyard',
  },
}

/**
 * TODO(ticket 13): replace these literals with
 * `payload.findGlobal({ slug: 'header' })` / `{ slug: 'footer' }`.
 * The `header`/`footer` globals are being authored in ticket 10 and are not in
 * `src/payload-types.ts` yet, so <Header>/<Footer> are presentational and take
 * locally-typed props. Only this file needs to change.
 */
const HEADER: HeaderProps = {
  brand: 'Halyard',
  cta: { href: '/contact', label: 'Start a project' },
  nav: [
    { href: '/work', label: 'Work' },
    { href: '/services', label: 'Services' },
    { href: '/about', label: 'About' },
    { href: '/journal', label: 'Journal' },
  ],
}

const FOOTER: FooterProps = {
  brand: 'Halyard',
  columns: [
    {
      label: 'Studio',
      links: [
        { href: '/work', label: 'Work' },
        { href: '/services', label: 'Services' },
        { href: '/about', label: 'About' },
        { href: '/journal', label: 'Journal' },
      ],
    },
    {
      label: 'Elsewhere',
      links: [
        { href: 'https://www.linkedin.com', label: 'LinkedIn' },
        { href: 'https://www.instagram.com', label: 'Instagram' },
      ],
    },
  ],
  email: 'hello@halyard.studio',
  legal: ['© 2026 Halyard Studio ApS', 'Vester Voldgade 83, Copenhagen'],
  tagline: 'Brand, product and digital strategy.',
}

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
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

        <Header {...HEADER} />

        <main className="flex-1" id="main">
          {children}
        </main>

        <Footer {...FOOTER} />
      </body>
    </html>
  )
}
