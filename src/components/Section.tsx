import React from 'react'

import { cn } from './cn'
import { Container, type ContainerWidth } from './Container'

export type SectionSpacing = 'default' | 'tight' | 'none'

export type SectionProps = {
  as?: 'section' | 'div' | 'header' | 'footer'
  children?: React.ReactNode
  /** Classes for the outer element (the full-bleed one). */
  className?: string
  /**
   * `false` skips the inner <Container>, so the section can run edge to edge —
   * for full-width hairline rows that put their own Container inside each row
   * (the "index" case-study treatment). Default `true`.
   */
  contained?: boolean
  /** Classes for the inner <Container>, when `contained`. */
  containerClassName?: string
  id?: string
  /** Hairline above the section. Blocks stack, so a top rule is the shared idiom. */
  rule?: boolean
  /**
   * `default` → `clamp(4.5rem, 11vh, 9rem)` block padding — the site's vertical
   * rhythm. `tight` → `clamp(2.5rem, 6vh, 4rem)`. `none` → no padding, for a
   * block that owns its own spacing.
   */
  spacing?: SectionSpacing
  /** Passed through to the inner <Container>. Default `page` (75rem). */
  width?: ContainerWidth
}

const SPACING: Record<SectionSpacing, string> = {
  default: 'py-section',
  none: '',
  tight: 'py-section-tight',
}

/**
 * The vertical unit of the page. One block = one <Section>.
 *
 * Owns the rhythm (`py-section`) and, unless `contained={false}`, the horizontal
 * frame too. The rhythm collapses on its own at 375px because it is a clamp
 * against `vh`, so there is no responsive-padding class to remember.
 */
export function Section({
  as = 'section',
  children,
  className,
  contained = true,
  containerClassName,
  id,
  rule = false,
  spacing = 'default',
  width = 'page',
}: SectionProps) {
  const Tag = as

  return (
    <Tag
      className={cn(SPACING[spacing], rule && 'border-t border-ink-800', className)}
      id={id}
    >
      {contained ? (
        <Container className={containerClassName} width={width}>
          {children}
        </Container>
      ) : (
        children
      )}
    </Tag>
  )
}
