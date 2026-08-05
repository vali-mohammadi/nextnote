import NextLink from 'next/link'
import React from 'react'

import { Body, Eyebrow, Heading, Link, Section } from '@/components'
import type { CaseStudy, CaseStudyShowcaseBlock } from '@/payload-types'

import { SectionHeading } from '../SectionHeading'
import { populated } from '../sourcing'

/**
 * The "Cards" work treatment — two across, with the hero image. The alternative to the
 * index rows for pages where the work needs to be seen rather than listed.
 *
 * Plain `<img>`, not `next/image`: the seeded placeholders are SVGs (ticket 15) and
 * Next's optimiser rejects SVG unless `dangerouslyAllowSVG` is set.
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

      <ul className="mt-12 grid gap-x-10 gap-y-14 sm:grid-cols-2">
        {caseStudies.map((caseStudy) => {
          // ON DELETE SET NULL, so the image can be gone while the case study lives.
          const image = populated(caseStudy.heroImage)
          const results = caseStudy.results ?? []

          return (
            <li key={caseStudy.id}>
              <NextLink className="group block" href={`/work/${caseStudy.slug}`}>
                {image?.url ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- see the
                     docblock: next/image cannot serve this site's SVG placeholders. */
                  <img
                    alt={image.alt || caseStudy.clientName}
                    className="aspect-[4/3] w-full bg-ink-850 object-cover"
                    height={image.height ?? undefined}
                    src={image.url}
                    width={image.width ?? undefined}
                  />
                ) : null}

                {caseStudy.industry ? (
                  <Eyebrow className={image?.url ? 'mt-7' : undefined}>
                    {caseStudy.industry}
                  </Eyebrow>
                ) : null}

                <Heading
                  as="h3"
                  className="mt-4 transition-colors group-hover:text-signal"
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
      </ul>

      <Link className="mt-14" href="/work" variant="quiet">
        All work &rarr;
      </Link>
    </Section>
  )
}
