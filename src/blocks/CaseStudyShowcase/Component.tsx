import React from 'react'

import type { CaseStudyShowcaseBlock } from '@/payload-types'

import { sourceCaseStudies } from '../sourcing'
import type { BlockProps } from '../types'
import { CaseStudyCards } from './Cards'
import { CaseStudyIndex } from './Index'

/**
 * `caseStudyShowcase`. Hybrid sourcing, same rule as `servicesGrid`.
 *
 * The automatic query is the one place draft mode matters for this block: `caseStudies`
 * has drafts enabled, so `context.draft` decides whether a preview lists unpublished
 * work. That is threaded from the route, never read from cookies here.
 */
export async function CaseStudyShowcase({
  block,
  context,
}: BlockProps<CaseStudyShowcaseBlock>): Promise<React.ReactElement | null> {
  const caseStudies = await sourceCaseStudies(block, context)

  if (caseStudies.length === 0) {
    return null
  }

  const rule = context.index > 0

  switch (block.variant) {
    case 'cards':
      return <CaseStudyCards block={block} caseStudies={caseStudies} rule={rule} />
    case 'index':
      return <CaseStudyIndex block={block} caseStudies={caseStudies} rule={rule} />
  }
}
