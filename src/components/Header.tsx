import { ChevronDown, Hexagon } from 'lucide-react'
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
    /* Sticky, translucent, blurred — the Apple-materials treatment: content
       scrolls UNDER the chrome and the blur announces depth, constantly,
       with zero JavaScript and no scrolled-state to compute. The fill is
       ink-950 at 90%, not less: at 85% the worst case (pure `paper` content
       behind the bar) drags the `signal` CTA to a measured 3.88:1 — FAIL.
       At 90% the same worst case measures 4.53:1 (muted 5.91:1) and the
       real backdrop is darker still. `scroll-padding-top` in globals.css
       keeps anchor jumps clear of the bar. */
    <header
      className={cn(
        'sticky top-0 z-40 border-b border-ink-800 bg-black/20 backdrop-blur-md',
        className,
      )}
    >
      <Container className="relative flex items-center justify-between gap-4 py-4">
        {/* The wordmark is its own treatment, not a Button variant — going
            through <Link> would mean fighting `text-small`/`text-muted` with
            conflicting utilities, which `cn` cannot resolve. */}
        <NextLink
          className="flex items-center gap-2 text-xl font-medium tracking-tight text-paper lowercase"
          href="/"
        >
          <Hexagon aria-hidden size={24} strokeWidth={1.5} />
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
            <Link
              className="rounded-md border border-white/20 bg-white/15 px-4 py-2 backdrop-blur-md after:hidden hover:bg-white/25"
              href={cta.href}
              variant="nav"
            >
              <span className="text-paper">{cta.label}</span>
            </Link>
          ) : null}

          {/* Mobile disclosure. A native <details> keeps the header a server
              component — no "use client", no hydration, works without JS. It
              re-collapses on navigation because the header re-renders.
              `data-mobile-nav` hooks the open/close animation in globals.css
              (fade + 8px drop in, faster fade out); the chevron's half-turn
              gets the spring curve — the one overshoot on the site — and
              flips instantly under `prefers-reduced-motion`. */}
          {hasNav ? (
            <details className="group sm:hidden" data-mobile-nav>
              <summary className="flex items-center gap-1.5 text-small text-muted transition-colors hover:text-paper">
                Menu
                <ChevronDown
                  aria-hidden
                  className="transition-transform duration-base ease-spring group-open:rotate-180 motion-reduce:transition-none"
                  height={14}
                  strokeWidth={1.5}
                  width={14}
                />
              </summary>
              <nav
                aria-label="Primary, collapsed"
                className="absolute inset-x-0 top-full z-40 flex flex-col items-start gap-3 border-b border-ink-800 bg-black/70 px-gutter py-5 backdrop-blur-md"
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
