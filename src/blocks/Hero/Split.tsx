import React from 'react'

import { Body, Eyebrow, Heading, Lede, Section } from '@/components'
import type { HeroBlock } from '@/payload-types'

import { BlockLinks } from '../link'
import { DisplayText } from '../text'

/**
 * The "Ledger" hero — the claim on the left, the studio's facts level with it on the
 * right. Layout lifted from the approved prototype (variant B) via the worked example
 * that shipped in `(frontend)/page.tsx`.
 */
export function HeroSplit({ block, rule }: { block: HeroBlock; rule: boolean }) {
  const facts = block.facts ?? []

  return (
    <Section rule={rule}>
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          {block.eyebrow ? <Eyebrow>{block.eyebrow}</Eyebrow> : null}

          <Heading as="h1" className={block.eyebrow ? 'mt-8' : undefined} size="display">
            <DisplayText text={block.heading} />
          </Heading>

          {block.lede ? <Lede className="mt-9 max-w-md">{block.lede}</Lede> : null}

          <BlockLinks className="mt-11" links={block.links} />

          {block.availability ? (
            <Body className="mt-10" tone="faint">
              {block.availability}
            </Body>
          ) : null}
        </div>

        {facts.length > 0 ? (
          <div className="lg:col-span-4 lg:col-start-9">
            <dl className="text-small">
              {facts.map((fact, index) => (
                /* Keyed on the label, not on `fact.id`: array rows under versions carry a
                   different id shape than live rows. Index disambiguates duplicates. */
                <div
                  className="flex justify-between gap-4 border-t border-ink-800 py-4"
                  key={`${index}-${fact.label}`}
                >
                  <dt className="text-faint">{fact.label}</dt>
                  <dd className="text-right">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
    </Section>
  )
}
