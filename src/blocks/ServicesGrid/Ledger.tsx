import NextLink from 'next/link'
import React from 'react'

import { Body, Heading, Icon, Reveal, Section } from '@/components'
import type { Service, ServicesGridBlock } from '@/payload-types'

import { iconName } from '../icon'
import { SectionHeading } from '../SectionHeading'
import { ordinal, pad2 } from '../text'

/**
 * The "Ledger" services treatment — numbered hairline rows. Approved prototype variant
 * B, via the worked example that shipped in `(frontend)/page.tsx`.
 *
 * Rows link through a plain `next/link`, not the `<Link>` primitive: `<Link>` carries
 * `inline-flex` and `text-small` from `buttonClassName`, and `cn` is a plain join, so a
 * `grid` passed through `className` would collide rather than win. Same reasoning as the
 * wordmark in `<Header>`.
 *
 * THE ROW HOVER changes the row's meaning, not just its brightness: the ordinal stays
 * anchored while the title indents by `calc(var(--reveal-distance) / 2)` and an arrow
 * slides in at the far edge along the direction of travel — the row visibly points at
 * where the click goes. All movement rides the ticket-02 length token, so under
 * `prefers-reduced-motion` the indent vanishes and the arrow simply fades. Every
 * `group-hover:` has a `group-focus-visible:` twin — keyboard focus gets the same row,
 * plus the global signal outline. The arrow lives on `md:` only, where hover exists;
 * stacked mobile rows keep their tap-whole-row behavior.
 *
 * Rows cascade in through `<Reveal>` stagger (60ms steps, the contract's band).
 */
export function ServicesLedger({
  block,
  rule,
  services,
}: {
  block: ServicesGridBlock
  rule: boolean
  services: Service[]
}) {
  return (
    <Section rule={rule}>
      <SectionHeading
        eyebrow={block.eyebrow}
        heading={block.heading}
        subheading={block.subheading}
        trailing={pad2(services.length)}
      />

      <Reveal as="ol" className="mt-12 border-t border-ink-800" stagger={60}>
        {services.map((service, index) => {
          const glyph = iconName(service.icon)

          return (
            <li className="border-b border-ink-800" key={service.id}>
              <NextLink
                className="group grid gap-3 py-8 transition-colors hover:bg-ink-900 focus-visible:bg-ink-900 md:grid-cols-12 md:items-baseline md:gap-6"
                href={`/services/${service.slug}`}
              >
                <span className="flex items-center gap-3 text-small text-faint transition-colors group-hover:text-muted group-focus-visible:text-muted md:col-span-2">
                  {glyph ? <Icon name={glyph} size={18} /> : null}
                  {ordinal(index)}
                </span>
                <Heading
                  as="h3"
                  className="transition-[color,translate] duration-fast ease-in-out group-hover:translate-x-[calc(var(--reveal-distance)/2)] group-hover:text-signal group-focus-visible:translate-x-[calc(var(--reveal-distance)/2)] group-focus-visible:text-signal md:col-span-4"
                  size="h2"
                >
                  {service.title}
                </Heading>
                {service.blurb ? (
                  <Body className="md:col-span-5">{service.blurb}</Body>
                ) : (
                  <span className="md:col-span-5" />
                )}
                <span
                  aria-hidden
                  className="hidden text-signal opacity-0 -translate-x-[calc(var(--reveal-distance)/2)] transition-[opacity,translate] duration-fast ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 md:col-span-1 md:flex md:justify-end"
                >
                  &rarr;
                </span>
              </NextLink>
            </li>
          )
        })}
      </Reveal>
    </Section>
  )
}
