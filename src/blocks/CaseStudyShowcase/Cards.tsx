import NextLink from 'next/link'
import React from 'react'

import { Body, Eyebrow, Heading, Link, Reveal, Section } from '@/components'
import type { CaseStudy, CaseStudyShowcaseBlock } from '@/payload-types'

import { SectionHeading } from '../SectionHeading'
import { populated } from '../sourcing'

/**
 * The "Cards" work treatment — two across, with the hero image. The alternative to the
 * index rows for pages where the work needs to be seen rather than listed.
 *
 * Plain `<img>`, not `next/image`: the seeded placeholders are SVGs (ticket 15) and
 * Next's optimiser rejects SVG unless `dangerouslyAllowSVG` is set.
 *
 * THE IMAGE HOVER: the hero zooms to `calc(2 - var(--press-scale))` — the press token
 * mirrored across 1, i.e. 1.03 — inside an `overflow-hidden` frame, so the card's
 * footprint never moves; only the image leans in. Deriving the scale from the token
 * (never a literal, per the ticket-02 contract) means `prefers-reduced-motion` zeroes
 * it structurally: the token becomes 1, the calc becomes 1, and nothing moves. Title
 * color and zoom both have `group-focus-visible:` twins. Cards cascade in through
 * `<Reveal>` stagger.
 */
export function CaseStudyCards({
  block,
  caseStudies,
  rule,
}: {
  block: CaseStudyShowcaseBlock
  caseStudies: CaseStudy[]
  rule: boolean
}) {
  return (
    <Section rule={rule}>
      <SectionHeading
        eyebrow={block.eyebrow}
        heading={block.heading}
        subheading={block.subheading}
      />

      <Reveal as="ul" className="mt-12 grid gap-x-10 gap-y-14 sm:grid-cols-2" stagger={60}>
        {caseStudies.map((caseStudy) => {
          // ON DELETE SET NULL, so the image can be gone while the case study lives.
          const image = populated(caseStudy.heroImage)
          const results = caseStudy.results ?? []

          return (
            <li key={caseStudy.id}>
              <NextLink className="group block" href={`/work/${caseStudy.slug}`}>
                {image?.url ? (
                  <div className="overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- see the
                       docblock: next/image cannot serve this site's SVG placeholders. */}
                    <img
                      alt={image.alt || caseStudy.clientName}
                      className="aspect-[4/3] w-full bg-ink-850 object-cover transition-[scale] duration-base ease-out group-hover:scale-[calc(2_-_var(--press-scale))] group-focus-visible:scale-[calc(2_-_var(--press-scale))]"
                      height={image.height ?? undefined}
                      src={image.url}
                      width={image.width ?? undefined}
                    />
                  </div>
                ) : null}

                {caseStudy.industry ? (
                  <Eyebrow className={image?.url ? 'mt-7' : undefined}>
                    {caseStudy.industry}
                  </Eyebrow>
                ) : null}

                <Heading
                  as="h3"
                  className="mt-4 transition-colors group-hover:text-signal group-focus-visible:text-signal"
                  size="h2"
                >
                  {caseStudy.clientName}
                </Heading>

                {caseStudy.summary ? <Body className="mt-3">{caseStudy.summary}</Body> : null}

                {results.length > 0 ? (
                  <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-ink-800 pt-5 text-small">
                    {results.map((result, index) => (
                      <div key={`${index}-${result.label}`}>
                        <dd className="text-signal">{result.value}</dd>
                        <dt className="mt-1 text-faint">{result.label}</dt>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </NextLink>
            </li>
          )
        })}
      </Reveal>

      <Link className="mt-14" href="/work" variant="quiet">
        All work &rarr;
      </Link>
    </Section>
  )
}
