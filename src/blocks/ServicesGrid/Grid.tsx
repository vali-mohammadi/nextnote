import NextLink from 'next/link'
import React from 'react'

import { Body, Heading, Icon, Section } from '@/components'
import type { Service, ServicesGridBlock } from '@/payload-types'

import { iconName } from '../icon'
import { SectionHeading } from '../SectionHeading'

/**
 * The "Grid" services treatment — cards, two or three across. The alternative the
 * approved direction kept for pages where the ledger's full width is not available.
 *
 * `bg-ink-850` is the card surface from the token set; the hairline stays `ink-800` so
 * cards read as raised rather than outlined.
 */
export function ServicesCards({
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
      />

      <ul className="mt-12 grid gap-px border border-ink-800 bg-ink-800 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => {
          const glyph = iconName(service.icon)

          return (
            <li className="bg-ink-850" key={service.id}>
              <NextLink
                className="group flex h-full flex-col gap-4 p-7 transition-colors hover:bg-ink-900"
                href={`/services/${service.slug}`}
              >
                {glyph ? (
                  <Icon
                    className="text-faint transition-colors group-hover:text-signal"
                    name={glyph}
                    size={22}
                  />
                ) : null}
                <Heading
                  as="h3"
                  className="transition-colors group-hover:text-signal"
                  size="h3"
                >
                  {service.title}
                </Heading>
                {service.blurb ? <Body>{service.blurb}</Body> : null}
              </NextLink>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
