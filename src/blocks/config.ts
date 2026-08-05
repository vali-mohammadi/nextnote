import type { Block } from 'payload'

import { CaseStudyShowcase } from './CaseStudyShowcase/config'
import { CtaBand } from './CtaBand/config'
import { Faq } from './Faq/config'
import { Hero } from './Hero/config'
import { LogoCloud } from './LogoCloud/config'
import { ServicesGrid } from './ServicesGrid/config'
import { StatsBand } from './StatsBand/config'
import { TestimonialSlider } from './TestimonialSlider/config'
import { TwoColumnText } from './TwoColumnText/config'

/**
 * The CONFIG side of `src/blocks`. Import this from `payload.config.ts`'s graph
 * (i.e. from `collections/Pages.ts`) — never `./index.ts`, which pulls the React
 * components, `next/link` and a `"use client"` module into the Payload config.
 *
 * `src/blocks/index.ts` is the other half: the render surface, for the frontend.
 */
export const layoutBlocks: Block[] = [
  Hero,
  LogoCloud,
  ServicesGrid,
  CaseStudyShowcase,
  TestimonialSlider,
  StatsBand,
  TwoColumnText,
  Faq,
  CtaBand,
]

/**
 * Block tables are keyed `{collection}_blocks_{block_slug}` with the **field path
 * absent**, so two blocks sharing a slug do not error — they silently merge into one
 * table and corrupt each other's rows (research 02, observed). Payload will not check
 * this for us, so check it here, at config-build time.
 */
const slugs = layoutBlocks.map((block) => block.slug)
const duplicates = slugs.filter((slug, index) => slugs.indexOf(slug) !== index)

if (duplicates.length > 0) {
  throw new Error(
    `Duplicate block slug(s): ${duplicates.join(', ')}. Block tables key on the slug alone, so duplicates merge into one table instead of erroring.`,
  )
}

export {
  CaseStudyShowcase,
  CtaBand,
  Faq,
  Hero,
  LogoCloud,
  ServicesGrid,
  StatsBand,
  TestimonialSlider,
  TwoColumnText,
}
