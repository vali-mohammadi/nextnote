import NextLink from 'next/link'
import React from 'react'

import { Body, Heading, Icon, Reveal, Section } from '@/components'
import type { Service, ServicesGridBlock } from '@/payload-types'

import { iconName } from '../icon'
import { SectionHeading } from '../SectionHeading'

/**
 * The "Grid" services treatment — cards, two or three across. The alternative the
 * approved direction kept for pages where the ledger's full width is not available.
 *
 * `bg-ink-850` is the card surface from the token set; the hairline stays `ink-800` so
 * cards read as raised rather than outlined.
 *
 * THE CARD HOVER is the "border" half of border/translate, deliberately: the cards
 * share hairlines through the `gap-px` mosaic, so translating one card would shear it
 * off the ruled sheet — a border treatment keeps the mosaic intact. On hover/focus the
 * card surface lifts to `ink-900`, a 1px inset ring fades in at `ink-700` (the stronger
 * hairline — the card outlines itself), and the icon and title commit to `signal`. No
 * shadows: on ink-950 a dark shadow is invisible and a light one reads as a glow.
 * Everything here is a color/box-shadow fade at the 150ms default, which is already
 * PRM-safe. Cards cascade in through `<Reveal>` stagger.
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

      <Reveal
        as="ul"
        className="mt-12 grid gap-px border border-ink-800 bg-ink-800 sm:grid-cols-2 lg:grid-cols-3"
        stagger={60}
      >
        {services.map((service) => {
          const glyph = iconName(service.icon)

          return (
            <li className="bg-ink-850" key={service.id}>
              <NextLink
                className="group flex h-full flex-col gap-4 p-7 inset-ring inset-ring-transparent transition-[background-color,box-shadow] hover:bg-ink-900 hover:inset-ring-ink-700 focus-visible:bg-ink-900 focus-visible:inset-ring-ink-700"
                href={`/services/${service.slug}`}
              >
                {glyph ? (
                  <Icon
                    className="text-faint transition-colors group-hover:text-signal group-focus-visible:text-signal"
                    name={glyph}
                    size={22}
                  />
                ) : null}
                <Heading
                  as="h3"
                  className="transition-colors group-hover:text-signal group-focus-visible:text-signal"
                  size="h3"
                >
                  {service.title}
                </Heading>
                {service.blurb ? <Body>{service.blurb}</Body> : null}
              </NextLink>
            </li>
          )
        })}
      </Reveal>
    </Section>
  )
}
