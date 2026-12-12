import React from 'react'

import { Body, Eyebrow, Heading, Reveal, Section } from '@/components'
import type { HeroBlock } from '@/payload-types'

import { BlockLinks } from '../link'
import { DisplayText } from '../text'

/**
 * The one hero layout both treatments share: a full viewport laid over the backdrop,
 * with a quiet top row and the claim at the bottom.
 *
 *   top left      the first three facts, as a short tracked list (`split` only);
 *                 the list is a glance, so a fourth and later fact is not drawn here
 *   top right     the lede
 *   bottom left   the eyebrow badge, then the heading
 *   bottom right  a glass card holding availability and the calls to action
 *
 * `min-h` subtracts the sticky header so the bottom row sits on the fold.
 */
export function HeroShell({
  block,
  facts,
  rule,
}: {
  block: HeroBlock
  facts: NonNullable<HeroBlock['facts']>
  rule: boolean
}) {
  const hasCard = Boolean(block.availability) || (block.links ?? []).length > 0

  return (
    <Section
      containerClassName="flex min-h-[calc(100svh-4.5rem)] flex-col justify-between gap-16 py-10 md:py-14"
      rule={rule}
      spacing="none"
    >
      <div className="flex flex-col justify-between gap-8 sm:flex-row">
        <Reveal className="flex flex-col gap-2" stagger={120}>
          {facts.slice(0, 3).map((fact, index) => (
            /* Keyed on the label, not on `fact.id`: array rows under versions carry a
               different id shape than live rows. Index disambiguates duplicates. */
            <p
              className="on-backdrop text-xs tracking-[0.15em] text-paper/90 uppercase"
              key={`${index}-${fact.label}`}
            >
              / {fact.label} <span className="text-paper/60">{fact.value}</span>
            </p>
          ))}
        </Reveal>

        {block.lede ? (
          <Reveal className="max-w-xs sm:text-right" delay={300}>
            <p className="on-backdrop text-lg leading-relaxed text-paper sm:text-xl">{block.lede}</p>
          </Reveal>
        ) : null}
      </div>

      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <Reveal stagger={130}>
          {block.eyebrow ? <Eyebrow className="mb-5">{block.eyebrow}</Eyebrow> : null}

          <Heading as="h1" size="display">
            <DisplayText text={block.heading} />
          </Heading>
        </Reveal>

        {hasCard ? (
          <Reveal className="shrink-0 rounded-xl bg-ink-850 p-4 md:max-w-sm" delay={420}>
            {block.availability ? (
              <Body className="text-small" tone="paper">
                {block.availability}
              </Body>
            ) : null}

            <BlockLinks className={block.availability ? 'mt-4' : undefined} links={block.links} />
          </Reveal>
        ) : null}
      </div>
    </Section>
  )
}
