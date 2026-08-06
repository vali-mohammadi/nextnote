import NextLink from 'next/link'
import React from 'react'

import { Body, Container, Heading, Link, Reveal, Section } from '@/components'
import type { CaseStudy, CaseStudyShowcaseBlock } from '@/payload-types'

import { SectionHeading } from '../SectionHeading'
import { pad2 } from '../text'

/**
 * The "Index" work treatment — full-bleed hairline rows, the work as a table of
 * contents. Approved prototype variant C, via the worked example that shipped in
 * `(frontend)/page.tsx`.
 *
 * `<Section contained={false} spacing="none">` is what lets the rules run edge to edge
 * while each row's content still passes through a `<Container>` and therefore still gets
 * the page gutter at 375px.
 *
 * THE ROW HOVER binds the row's two ends together: the client name indents toward the
 * metric while the metric leans back toward the name — each by
 * `calc(var(--reveal-distance) / 2)` — and the metric's faint label lifts to `muted` as
 * the title commits to `signal`. Hovering the name visibly claims the number it earned.
 * Both movements ride the ticket-02 length token, so under `prefers-reduced-motion` the
 * lean vanishes and only the color fades remain. Every `group-hover:` has a
 * `group-focus-visible:` twin. Rows cascade in through `<Reveal>` stagger.
 */
export function CaseStudyIndex({
  block,
  caseStudies,
  rule,
}: {
  block: CaseStudyShowcaseBlock
  caseStudies: CaseStudy[]
  rule: boolean
}) {
  return (
    <Section contained={false} rule={rule} spacing="none">
      <Container className="pt-section">
        <SectionHeading
          eyebrow={block.eyebrow}
          heading={block.heading}
          subheading={block.subheading}
          trailing={pad2(caseStudies.length)}
        />
      </Container>

      <Reveal className="mt-12 border-t border-ink-800" stagger={60}>
        {caseStudies.map((caseStudy) => {
          const headline = caseStudy.results?.[0]

          return (
            <div className="border-b border-ink-800" key={caseStudy.id}>
              <NextLink
                className="group block transition-colors hover:bg-ink-900 focus-visible:bg-ink-900"
                href={`/work/${caseStudy.slug}`}
              >
                <Container className="grid gap-2 py-9 md:grid-cols-12 md:items-baseline md:gap-6">
                  <Heading
                    as="h3"
                    className="transition-[color,translate] duration-fast ease-in-out group-hover:translate-x-[calc(var(--reveal-distance)/2)] group-hover:text-signal group-focus-visible:translate-x-[calc(var(--reveal-distance)/2)] group-focus-visible:text-signal md:col-span-4"
                    size="h1"
                  >
                    {caseStudy.clientName}
                  </Heading>
                  <p className="text-small text-faint md:col-span-2">
                    {caseStudy.industry ?? ''}
                  </p>
                  <Body className="md:col-span-4">{caseStudy.summary ?? ''}</Body>
                  <p className="text-small transition-[translate] duration-fast ease-in-out group-hover:-translate-x-[calc(var(--reveal-distance)/2)] group-focus-visible:-translate-x-[calc(var(--reveal-distance)/2)] md:col-span-2 md:text-right">
                    {headline ? (
                      <>
                        <span className="text-signal">{headline.value}</span>{' '}
                        <span className="text-faint transition-colors group-hover:text-muted group-focus-visible:text-muted">
                          {headline.label}
                        </span>
                      </>
                    ) : null}
                  </p>
                </Container>
              </NextLink>
            </div>
          )
        })}
      </Reveal>

      <Container className="py-section-tight">
        <Link href="/work" variant="quiet">
          All work &rarr;
        </Link>
      </Container>
    </Section>
  )
}
