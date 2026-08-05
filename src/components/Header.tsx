import { ChevronDown } from 'lucide-react'
import NextLink from 'next/link'
import React from 'react'

import { Link } from './Button'
import { cn } from './cn'
import { Container } from './Container'

/**
 * PRESENTATIONAL ONLY — for now.
 *
 * These prop types are declared LOCALLY on purpose. The `header` global is being
 * authored in parallel (ticket 10) and `src/payload-types.ts` does not carry it
 * yet, so importing `Header as HeaderGlobal` from the generated types would not
 * compile. Ticket 13 replaces the literal passed in from
 * `(frontend)/layout.tsx` with a real `payload.findGlobal({ slug: 'header' })`
 * and maps that document onto these props (or widens them to match).
 */

export type HeaderNavItem = {
  href: string
  label: string
}

export type HeaderProps = {
  /** The wordmark. Rendered in the display face. */
  brand: string
  /** The one accented call to action on the right. Optional. */
  cta?: HeaderNavItem
  className?: string
  /** Primary nav. Inline from `sm:` up; a CSS-only disclosure below that. */
  nav?: HeaderNavItem[]
}

export function Header({ brand, className, cta, nav = [] }: HeaderProps) {
  const hasNav = nav.length > 0

  return (
    <header className={cn('border-b border-ink-800', className)}>
      <Container className="relative flex items-center justify-between gap-4 py-6">
        {/* The wordmark is its own treatment, not a Button variant — going
            through <Link> would mean fighting `text-small`/`text-muted` with
            conflicting utilities, which `cn` cannot resolve. */}
        <NextLink className="font-display text-h3 text-paper" href="/">
          {brand}
        </NextLink>

        <div className="flex items-center gap-5 sm:gap-8">
          {hasNav ? (
            <nav aria-label="Primary" className="hidden items-center gap-8 sm:flex">
              {nav.map((item) => (
                <Link href={item.href} key={item.href} variant="nav">
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}

          {cta ? (
            <Link href={cta.href} variant="quiet">
              {cta.label}
            </Link>
          ) : null}

          {/* Mobile disclosure. A native <details> keeps the header a server
              component — no "use client", no hydration, works without JS. It
              re-collapses on navigation because the header re-renders. */}
          {hasNav ? (
            <details className="group sm:hidden">
              <summary className="flex items-center gap-1.5 text-small text-muted transition-colors hover:text-paper">
                Menu
                <ChevronDown
                  aria-hidden
                  className="transition-transform group-open:rotate-180"
                  height={14}
                  strokeWidth={1.5}
                  width={14}
                />
              </summary>
              <nav
                aria-label="Primary, collapsed"
                className="absolute inset-x-0 top-full z-40 flex flex-col items-start gap-3 border-b border-ink-800 bg-ink-900 px-gutter py-5"
              >
                {nav.map((item) => (
                  <Link href={item.href} key={item.href} variant="nav">
                    {item.label}
                  </Link>
                ))}
              </nav>
            </details>
          ) : null}
        </div>
      </Container>
    </header>
  )
}
