import NextLink from 'next/link'
import React from 'react'

import { Body, Heading, Icon, Section } from '@/components'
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

      <ol className="mt-12 border-t border-ink-800">
        {services.map((service, index) => {
          const glyph = iconName(service.icon)

          return (
            <li className="border-b border-ink-800" key={service.id}>
              <NextLink
                className="group grid gap-3 py-8 transition-colors hover:bg-ink-900 md:grid-cols-12 md:items-baseline md:gap-6"
                href={`/services/${service.slug}`}
              >
                <span className="flex items-center gap-3 text-small text-faint md:col-span-2">
                  {glyph ? <Icon name={glyph} size={18} /> : null}
                  {ordinal(index)}
                </span>
                <Heading
                  as="h3"
                  className="transition-colors group-hover:text-signal md:col-span-4"
                  size="h2"
                >
                  {service.title}
                </Heading>
                {service.blurb ? (
                  <Body className="md:col-span-6">{service.blurb}</Body>
                ) : (
                  <span className="md:col-span-6" />
                )}
              </NextLink>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
