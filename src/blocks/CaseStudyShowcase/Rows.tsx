import NextLink from 'next/link'
import React from 'react'

import { Body, Container, Heading, Reveal } from '@/components'
import type { CaseStudy } from '@/payload-types'

/**
 * THE case-study row treatment — extracted (ticket 08, M1) so the block Index on `/`
 * and the `/work` collection index render the SAME rows, because they are the same
 * rows: one click apart, same data, and the review caught them behaving differently
 * for no reason a visitor could see (`/work` had no focus feedback, no title/metric
 * lean, no entrance).
 *
 * The interaction (from block motion pass B, kept verbatim):
 *   - the row surface lifts to ink-900 on hover AND on focus-within of its link;
 *   - the client name indents toward the metric while the metric leans back toward
 *     the name — each by `calc(var(--reveal-distance) / 2)`, so under
 *     `prefers-reduced-motion` the lean vanishes and only the color fades remain;
 *   - the metric's faint label AND the industry column (ticket 08, M4 — faint on the
 *     hovered ink-900 measured 4.47:1, under the AA floor) lift to `muted`;
 *   - every `group-hover:` has a `group-focus-visible:` twin — the house rule;
 *   - rows cascade in through `<Reveal>` stagger, the same entrance every listing
 *     on the site uses.
 *
 * Server component: nothing here crosses the client boundary except `<Reveal>`,
 * which both call sites already shipped.
 */
export type CaseStudyRowsProps = {
  caseStudies: CaseStudy[]
  /**
   * Document-outline level for the client name: `h3` under a block's own `h2`
   * section heading (the `/` showcase), `h2` under `/work`'s page `h1`. The visual
   * size is the same either way.
   */
  headingLevel: 'h2' | 'h3'
}

export function CaseStudyRows({ caseStudies, headingLevel }: CaseStudyRowsProps) {
  return (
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
                  as={headingLevel}
                  className="transition-[color,translate] duration-fast ease-in-out group-hover:translate-x-[calc(var(--reveal-distance)/2)] group-hover:text-signal group-focus-visible:translate-x-[calc(var(--reveal-distance)/2)] group-focus-visible:text-signal md:col-span-4"
                  size="h1"
                >
                  {caseStudy.clientName}
                </Heading>
                <p className="text-small text-faint transition-colors group-hover:text-muted group-focus-visible:text-muted md:col-span-2">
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
  )
}
