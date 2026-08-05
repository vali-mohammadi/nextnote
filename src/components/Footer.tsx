import NextLink from 'next/link'
import React from 'react'

import { Link } from './Button'
import { cn } from './cn'
import { Container } from './Container'
import { Eyebrow } from './Text'

/**
 * PRESENTATIONAL ONLY — for now. Same story as <Header>: the prop types are
 * declared LOCALLY because the `footer` global is being authored in parallel
 * (ticket 10) and is not in `src/payload-types.ts` yet. Ticket 13 swaps the
 * literal in `(frontend)/layout.tsx` for `payload.findGlobal({ slug: 'footer' })`.
 */

export type FooterLink = {
  href: string
  label: string
}

export type FooterColumn = {
  label: string
  links: FooterLink[]
}

export type FooterProps = {
  /** The wordmark, repeated. */
  brand: string
  className?: string
  /** Grouped link lists — "Studio", "Elsewhere", etc. */
  columns?: FooterColumn[]
  /** Enquiries address. Rendered accented, as the one thing to click down here. */
  email?: string
  /** Copyright / address lines, each on its own line. */
  legal?: string[]
  /** One line under the wordmark. */
  tagline?: string
}

export function Footer({
  brand,
  className,
  columns = [],
  email,
  legal = [],
  tagline,
}: FooterProps) {
  return (
    <footer className={cn('border-t border-ink-800', className)}>
      <Container className="grid gap-10 py-section-tight sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <NextLink className="font-display text-h3 text-paper" href="/">
            {brand}
          </NextLink>
          {tagline ? <p className="mt-3 text-small text-muted">{tagline}</p> : null}
        </div>

        {columns.map((column) => (
          <div key={column.label}>
            <Eyebrow>{column.label}</Eyebrow>
            <ul className="mt-4 space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} variant="nav">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {email || legal.length > 0 ? (
          <div>
            {email ? (
              <>
                <Eyebrow>Enquiries</Eyebrow>
                <Link className="mt-4 break-words" href={`mailto:${email}`} variant="quiet">
                  {email}
                </Link>
              </>
            ) : null}
            {legal.length > 0 ? (
              <p className="mt-6 text-small text-faint">
                {legal.map((line, index) => (
                  <React.Fragment key={line}>
                    {index > 0 ? <br /> : null}
                    {line}
                  </React.Fragment>
                ))}
              </p>
            ) : null}
          </div>
        ) : null}
      </Container>
    </footer>
  )
}
