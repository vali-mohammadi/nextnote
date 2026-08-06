'use client'

import React, { useState } from 'react'

/**
 * THE ONLY CLIENT COMPONENT IN `src/blocks`.
 *
 * Scope is deliberately one thing: which index is showing. Every slide arrives as an
 * already-rendered server node, so the quotes, the attributions and the case-study links
 * are all server-rendered HTML — none of that content, and none of the design-system
 * primitives, cross into the client bundle.
 *
 * Consequences of that choice, on purpose:
 *   * class names here are written out rather than imported from `@/components`, so this
 *     file pulls nothing but React into the client graph;
 *   * the server component renders a single testimonial WITHOUT this component at all,
 *     so a one-quote slider ships zero JavaScript.
 *
 * THE TRANSITION. Every slide stays mounted, stacked in the same grid cell, and the
 * active index only moves opacity/translate classes around — so:
 *   * the container's height is the tallest slide's height and never changes: no layout
 *     shift when quotes differ in length;
 *   * the swap is a CSS transition on persistent elements, so a click mid-flight
 *     retargets from the current computed values instead of restarting — interruptible
 *     by construction;
 *   * the exit (150ms) is faster than the entrance (250ms) — dismissal is the system
 *     responding, arrival is the content presenting itself — which also keeps the
 *     crossfade from reading as two overlapping quotes;
 *   * the entrance rises from `calc(var(--reveal-distance) / 2)` and the exit leaves
 *     along the same path (spatial consistency). The distance rides the ticket-02
 *     token, so under `prefers-reduced-motion` it is zeroed and the swap collapses to
 *     a plain crossfade — no logic here.
 *
 * Hidden slides are `inert` (React 19 boolean prop): their case-study links leave the
 * tab order and the accessibility tree, so keyboard and screen-reader users only ever
 * meet the visible quote. `aria-live` on the stack announces the swap.
 */
export function TestimonialCarousel({
  labels,
  slides,
}: {
  /** Author names, used for the dot controls' accessible labels. */
  labels: string[]
  slides: React.ReactNode[]
}) {
  const [active, setActive] = useState(0)
  const count = slides.length
  const step = (delta: number) => setActive((current) => (current + delta + count) % count)

  return (
    <div>
      <div aria-live="polite" className="grid">
        {slides.map((slide, index) => (
          <div
            className={
              index === active
                ? 'col-start-1 row-start-1 transition-[opacity,translate] duration-base ease-out'
                : 'pointer-events-none col-start-1 row-start-1 translate-y-[calc(var(--reveal-distance)/2)] opacity-0 transition-[opacity,translate] duration-fast ease-out'
            }
            inert={index !== active}
            key={`${index}-${labels[index]}`}
          >
            {slide}
          </div>
        ))}
      </div>

      <div className="mt-12 flex items-center justify-between gap-6 border-t border-ink-800 pt-6">
        <p className="text-small text-faint tabular-nums">
          {String(active + 1).padStart(2, '0')}
          {' / '}
          {String(count).padStart(2, '0')}
        </p>

        {/* Honest pagination: exactly one dot is long at a time, so the row's total
            width is constant — the length flows from the old dot to the new one as the
            slide actually changes, never ahead of it. Width is the one non-token length
            animated here, so it carries the recorded PRM escape hatch: under reduced
            motion only the color fades.

            HIT AREAS (ticket 08, M6): the dot VISUAL stays 10×6 (24×6 active) but the
            invisible `before:` pseudo extends every button to ≥24×24 CSS px — the WCAG
            2.5.8 floor, and the one audit holding `/` at 96. The `gap-3.5` (14px) is
            the geometric minimum that keeps the expanded hit boxes from overlapping:
            each extends 7px into the gap, so neighbours meet edge-to-edge with no dead
            zone and no ambiguous overlap. */}
        <div className="flex items-center gap-3.5">
          {labels.map((label, index) => (
            <button
              aria-current={index === active}
              aria-label={`Show the testimonial from ${label}`}
              className={
                index === active
                  ? 'relative h-1.5 w-6 bg-signal transition-[width,background-color] before:absolute before:-inset-x-1.75 before:-inset-y-2.25 motion-reduce:transition-[background-color]'
                  : 'relative h-1.5 w-2.5 bg-ink-700 transition-[width,background-color] before:absolute before:-inset-x-1.75 before:-inset-y-2.25 hover:bg-faint motion-reduce:transition-[background-color]'
              }
              key={`${index}-${label}`}
              onClick={() => setActive(index)}
              type="button"
            />
          ))}
        </div>

        {/* Same M6 treatment: the glyphs stay `text-small`, the pseudo takes each
            button from 14×20 to 30×36; the 20px gap leaves 4px between hit boxes. */}
        <div className="flex items-center gap-5 text-small">
          <button
            className="relative text-muted transition-colors before:absolute before:-inset-2 hover:text-paper"
            onClick={() => step(-1)}
            type="button"
          >
            &larr; <span className="sr-only">Previous testimonial</span>
          </button>
          <button
            className="relative text-muted transition-colors before:absolute before:-inset-2 hover:text-paper"
            onClick={() => step(1)}
            type="button"
          >
            <span className="sr-only">Next testimonial</span> &rarr;
          </button>
        </div>
      </div>
    </div>
  )
}
