import React from 'react'

import { Container, Link, Section } from '@/components'
import type { CaseStudy, CaseStudyShowcaseBlock } from '@/payload-types'

import { SectionHeading } from '../SectionHeading'
import { pad2 } from '../text'
import { CaseStudyRows } from './Rows'

/**
 * The "Index" work treatment — full-bleed hairline rows, the work as a table of
 * contents. Approved prototype variant C, via the worked example that shipped in
 * `(frontend)/page.tsx`.
 *
 * `<Section contained={false} spacing="none">` is what lets the rules run edge to edge
 * while each row's content still passes through a `<Container>` and therefore still gets
 * the page gutter at 375px.
 *
 * The rows themselves — hover/focus lean, contrast lifts, reveal stagger — live in
 * `Rows.tsx`, shared verbatim with the `/work` collection index (ticket 08, M1): the
 * same rows one click apart must behave identically.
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

      <CaseStudyRows caseStudies={caseStudies} headingLevel="h3" />

      <Container className="py-section-tight">
        <Link href="/work" variant="quiet">
          All work &rarr;
        </Link>
      </Container>
    </Section>
  )
}
