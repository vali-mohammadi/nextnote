import React from 'react'

import { cn } from './cn'

export type ContainerWidth = 'page' | 'measure'

export type ContainerProps = {
  /** Element to render. Default `div`. */
  as?: 'div' | 'header' | 'footer' | 'nav' | 'section'
  children?: React.ReactNode
  className?: string
  id?: string
  /** `page` → 75rem (`max-w-page`). `measure` → 42rem prose measure. Default `page`. */
  width?: ContainerWidth
}

const WIDTH: Record<ContainerWidth, string> = {
  measure: 'max-w-measure',
  page: 'max-w-page',
}

/**
 * Horizontal frame: centres content and owns the page gutter
 * (`clamp(1.25rem, 4vw, 4rem)`). Nothing vertical — that's <Section>.
 *
 * The gutter is why nothing overflows at 375px: every full-bleed row still puts
 * its inner content through a Container.
 */
export function Container({ as = 'div', children, className, id, width = 'page' }: ContainerProps) {
  const Tag = as

  return (
    <Tag className={cn('mx-auto w-full px-gutter', WIDTH[width], className)} id={id}>
      {children}
    </Tag>
  )
}

export type MeasureProps = {
  as?: 'div' | 'article' | 'section'
  children?: React.ReactNode
  className?: string
}

/**
 * Prose measure (42rem), centred, with NO gutter of its own — for nesting
 * inside a `width="page"` Container that already supplies one.
 */
export function Measure({ as = 'div', children, className }: MeasureProps) {
  const Tag = as

  return <Tag className={cn('mx-auto w-full max-w-measure', className)}>{children}</Tag>
}
