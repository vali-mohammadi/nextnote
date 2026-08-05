import React from 'react'

import { cn, Eyebrow, Heading, Lede } from '@/components'

export type SectionHeadingProps = {
  className?: string
  eyebrow?: null | string
  heading: string
  subheading?: null | string
  /**
   * Right-aligned counterweight on the eyebrow row — a count, a date range. The
   * prototype's "Services / Six" and "Selected work / 2019 — 2026" rows.
   */
  trailing?: React.ReactNode
}

/**
 * The `sectionHeading` trio (`src/fields/sectionHeading.ts`) rendered once, for the four
 * blocks that share it: `servicesGrid`, `caseStudyShowcase`, `testimonialSlider`, `faq`.
 *
 * Draws no hairline of its own — the list beneath it owns its rules, which is what keeps
 * a full-bleed row treatment (`caseStudyShowcase` `index`) from double-ruling.
 */
export function SectionHeading({
  className,
  eyebrow,
  heading,
  subheading,
  trailing,
}: SectionHeadingProps) {
  const hasEyebrowRow = Boolean(eyebrow) || trailing !== undefined

  return (
    <div className={cn(className)}>
      {hasEyebrowRow ? (
        <div className="flex items-baseline justify-between gap-4">
          <Eyebrow>{eyebrow}</Eyebrow>
          {trailing !== undefined ? <Eyebrow as="span">{trailing}</Eyebrow> : null}
        </div>
      ) : null}

      <Heading as="h2" className={hasEyebrowRow ? 'mt-6' : undefined} size="h2">
        {heading}
      </Heading>

      {subheading ? <Lede className="mt-5 max-w-measure">{subheading}</Lede> : null}
    </div>
  )
}
