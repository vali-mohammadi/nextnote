import React from 'react'

import { Body, Eyebrow, Heading, Lede, Reveal, Section } from '@/components'
import type { HeroBlock } from '@/payload-types'

import { BlockLinks } from '../link'
import { DisplayText } from '../text'

/**
 * The "Ledger" hero — the claim on the left, the studio's facts level with it on the
 * right. Layout lifted from the approved prototype (variant B) via the worked example
 * that shipped in `(frontend)/page.tsx`.
 *
 * Entrance: two ticket-02 `<Reveal>`s. The claim column staggers eyebrow → heading →
 * lede → CTAs → availability at the house 60ms step; the facts column follows as ONE
 * unit at a 240ms head-start — level with the CTAs' arrival, because the ledger is
 * read in parallel, not as a sixth line of the claim. Its rows do NOT cascade: one
 * motion idea per block. Above the fold both observers fire on load, which is the
 * intended read. The accent word gets no treatment of its own — it rises with its
 * line, once.
 *
 * The 240ms beat is scoped to `lg+` (ticket 08, L2): it choreographs the two-column
 * read, and below `lg` the facts stack UNDER the claim — there the delay was a dead
 * wait on scroll-entry (up to ~700ms of empty hairline rows on short phones). The
 * delay rides the `--reveal-delay` variable via className rather than the prop —
 * the prop is the same variable set inline, so it cannot carry a breakpoint — and
 * the reduced-motion block still flattens it to 0s at every width (it zeroes
 * `transition-delay` itself, not the variable).
 */
export function HeroSplit({ block, rule }: { block: HeroBlock; rule: boolean }) {
  const facts = block.facts ?? []

  return (
    <Section rule={rule}>
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
        <Reveal className="lg:col-span-7" stagger={60}>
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
        </Reveal>

        {facts.length > 0 ? (
          <Reveal className="lg:col-span-4 lg:col-start-9 lg:[--reveal-delay:240ms]">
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
          </Reveal>
        ) : null}
      </div>
    </Section>
  )
}
