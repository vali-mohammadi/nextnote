'use client'

import React, { useEffect, useRef, useState } from 'react'

/**
 * The scroll-reveal workhorse for blocks: fades content up the FIRST time it
 * enters the viewport, then never again.
 *
 * Same minimal-client pattern as the testimonial carousel — the ONE bit of
 * state here is "has this been seen", and the children arrive as already-
 * rendered server nodes, so no content and no design-system primitive crosses
 * into the client bundle. This file must keep importing nothing but React.
 *
 * The component owns only the IntersectionObserver and two data attributes;
 * every visual decision (distance, duration, curve, hidden state, no-JS and
 * print safety, reduced-motion fallback) lives in globals.css under
 * "MOTION", driven by the @theme tokens. Under `prefers-reduced-motion` the
 * reveal degrades to a plain fade because `--reveal-distance` is zeroed
 * there — no logic here, nothing for a caller to remember.
 *
 * Two modes:
 *
 *   Unit (default) — the wrapper rises as one piece:
 *
 *     <Reveal>
 *       <SectionHeading … />
 *     </Reveal>
 *
 *   Stagger — pass `stagger` (ms between children) and the wrapper stays put
 *   while its DIRECT children cascade. Make the Reveal itself the grid/list
 *   element via `as`/`className`, so the items are its direct children:
 *
 *     <Reveal as="ul" className="grid gap-6 sm:grid-cols-3" stagger={60}>
 *       {items.map((item) => <li key={item.id}>…</li>)}
 *     </Reveal>
 *
 *   Keep stagger steps in the 40–80ms band and groups small: the CSS ramp is
 *   enumerated to eleven steps, children twelve-plus share the last one.
 *
 * Restraint, per the map: entrances only, ≤24px of travel, nothing loops,
 * nothing blocks interaction — content is interactive while still fading.
 */

export type RevealElement = 'div' | 'section' | 'ul' | 'ol' | 'span'

export type RevealProps = {
  /** Rendered element. Default `div`. */
  as?: RevealElement
  children?: React.ReactNode
  className?: string
  /**
   * Extra delay in ms before the reveal starts, once in view. Default 0.
   *
   * This prop is exactly the `--reveal-delay` CSS variable, set inline — so a
   * delay that should only exist at some breakpoint is spelled through
   * `className` instead (e.g. `lg:[--reveal-delay:240ms]`, the split hero's
   * facts column). Same variable, same reduced-motion flattening (the PRM
   * block zeroes `transition-delay` itself); do not use both spellings on one
   * element — the inline prop would win at every width.
   */
  delay?: number
  /**
   * Gap in ms between direct children. Its presence switches to stagger mode;
   * omit it for the whole wrapper to reveal as one unit.
   */
  stagger?: number
  /**
   * IntersectionObserver threshold (0–1): how much of the element must be
   * visible before it fires. Default 0 — the built-in `-10%` bottom
   * rootMargin already keeps it from firing at the very first pixel. Keep it
   * small for tall elements; a block taller than the viewport can never reach
   * high fractions.
   */
  threshold?: number
}

/** React.CSSProperties has no index signature, so the two vars are typed in. */
type RevealStyle = React.CSSProperties & {
  '--reveal-delay'?: string
  '--reveal-stagger'?: string
}

export function Reveal({
  as = 'div',
  children,
  className,
  delay = 0,
  stagger,
  threshold = 0,
}: RevealProps) {
  const nodeRef = useRef<HTMLElement | null>(null)
  /**
   * State rather than a direct dataset write: live preview refreshes re-render
   * this tree, and state survives that where a mutated attribute would be
   * reset to "pending" — re-hiding content the visitor already saw.
   */
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = nodeRef.current

    if (shown || !node) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown(true)
      },
      // Fire once the element has cleared the bottom tenth of the viewport —
      // far enough in to be seen moving, early enough never to feel withheld.
      { rootMargin: '0px 0px -10% 0px', threshold },
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [shown, threshold])

  const Tag = as
  const style: RevealStyle = {}

  if (delay > 0) style['--reveal-delay'] = `${delay}ms`
  if (stagger !== undefined) style['--reveal-stagger'] = `${stagger}ms`

  return (
    <Tag
      className={className}
      data-reveal={shown ? 'shown' : 'pending'}
      data-reveal-stagger={stagger === undefined ? undefined : ''}
      ref={(node: HTMLElement | null) => {
        nodeRef.current = node
      }}
      style={style}
    >
      {children}
    </Tag>
  )
}
