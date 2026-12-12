import React from 'react'

import { cn } from './cn'

/* ---------------------------------------------------------------- Eyebrow -- */

export type EyebrowProps = {
  as?: 'p' | 'span' | 'div' | 'dt'
  children?: React.ReactNode
  className?: string
}

/**
 * The small tracked-out label above a section heading.
 * `--color-faint` is 4.66:1 on the page — the floor for AA small text. Do not
 * substitute a darker grey here.
 */
export function Eyebrow({ as = 'p', children, className }: EyebrowProps) {
  const Tag = as

  return <Tag className={cn('badge text-eyebrow uppercase', className)}>{children}</Tag>
}

/* ---------------------------------------------------------------- Heading -- */

export type HeadingSize = 'display' | 'h1' | 'h2' | 'h3'
export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div'

export type HeadingProps = {
  /**
   * The rendered element — chosen for document outline, independently of `size`.
   * Default `h2`.
   */
  as?: HeadingLevel
  children?: React.ReactNode
  className?: string
  id?: string
  /**
   * The type token. `display` is hero-only. Each size carries its own
   * line-height and tracking from the theme, so never pair it with
   * `leading-*`/`tracking-*`. Default `h2`.
   */
  size?: HeadingSize
}

const HEADING_SIZE: Record<HeadingSize, string> = {
  display: 'text-display',
  h1: 'text-h1',
  h2: 'text-h2',
  h3: 'text-h3',
}

/**
 * Display-face heading. Level and size are separate props on purpose: a visually
 * huge line is often not an `<h1>`, and an `<h1>` is often not display-sized.
 *
 * `text-balance` (ticket 08, responsive pass): measured against every route at nine
 * widths, it removes the one-word orphan from wrapping headings — post titles at 375
 * went 30% → 100% last-line fill, the `/services` FAQ heading 47% → 100% at 1024+ —
 * and is a no-op on the display heroes, whose line structure is authored. Unsupported
 * browsers simply ignore it.
 */
export function Heading({ as = 'h2', children, className, id, size = 'h2' }: HeadingProps) {
  const Tag = as

  return (
    <Tag
      className={cn('on-backdrop font-display font-normal text-balance', HEADING_SIZE[size], className)}
      id={id}
    >
      {children}
    </Tag>
  )
}

/* ------------------------------------------------------------------- Lede -- */

export type LedeProps = {
  as?: 'p' | 'div'
  children?: React.ReactNode
  className?: string
}

/**
 * The standfirst paragraph under a heading. Muted (7.27:1), body face.
 * `text-pretty` (ticket 08, responsive pass): ledes are short enough that their last
 * line is often one word — measured 11–23% last-line fill at phone widths across five
 * routes; `pretty` pulls a word down without ever changing the line count.
 */
export function Lede({ as = 'p', children, className }: LedeProps) {
  const Tag = as

  return <Tag className={cn('text-lede text-pretty text-muted', className)}>{children}</Tag>
}

/* ------------------------------------------------------------------- Body -- */

export type BodyProps = {
  as?: 'p' | 'div' | 'span' | 'dd'
  children?: React.ReactNode
  className?: string
  /** `muted` (default) for supporting copy, `paper` for primary, `faint` for captions. */
  tone?: 'muted' | 'paper' | 'faint'
}

const TONE = {
  faint: 'text-faint',
  muted: 'text-muted',
  paper: 'text-paper',
} as const

/** Ordinary running copy. `text-body` is already the <body> default; this is for tone. */
export function Body({ as = 'p', children, className, tone = 'muted' }: BodyProps) {
  const Tag = as

  return <Tag className={cn('text-body', TONE[tone], className)}>{children}</Tag>
}

/* ----------------------------------------------------------------- Accent -- */

export type AccentProps = {
  children?: React.ReactNode
  className?: string
}

/**
 * The one accented word inside a heading — "We make it *legible*".
 * Renders `<em>` for semantics but suppresses the italic, matching the approved
 * direction. Use it once per page at most; that is the whole point of one accent.
 */
export function Accent({ children, className }: AccentProps) {
  return <em className={cn('text-paper/60 not-italic', className)}>{children}</em>
}
