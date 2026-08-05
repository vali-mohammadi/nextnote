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
      <div aria-live="polite">{slides[active]}</div>

      <div className="mt-12 flex items-center justify-between gap-6 border-t border-ink-800 pt-6">
        <p className="text-small text-faint tabular-nums">
          {String(active + 1).padStart(2, '0')}
          {' / '}
          {String(count).padStart(2, '0')}
        </p>

        <div className="flex items-center gap-2">
          {labels.map((label, index) => (
            <button
              aria-current={index === active}
              aria-label={`Show the testimonial from ${label}`}
              className={
                index === active
                  ? 'h-1.5 w-6 bg-signal transition-colors'
                  : 'h-1.5 w-6 bg-ink-700 transition-colors hover:bg-faint'
              }
              key={`${index}-${label}`}
              onClick={() => setActive(index)}
              type="button"
            />
          ))}
        </div>

        <div className="flex items-center gap-5 text-small">
          <button
            className="text-muted transition-colors hover:text-paper"
            onClick={() => step(-1)}
            type="button"
          >
            &larr; <span className="sr-only">Previous testimonial</span>
          </button>
          <button
            className="text-muted transition-colors hover:text-paper"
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
