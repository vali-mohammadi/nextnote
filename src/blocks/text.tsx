import React from 'react'

import { Accent } from '@/components'

/**
 * Renders a plain-text heading the way the approved direction draws one.
 *
 * Two conventions, both carried in the field's own admin description rather than in
 * extra schema:
 *
 *   * **line breaks are honoured** — `hero.heading` and `ctaBand.heading` are textareas
 *     because the display face is `clamp(2.75rem, 8.5vw, 6.75rem)` at a 0.94
 *     line-height, so where the line turns is editorial, not something a `max-w` can be
 *     trusted with;
 *   * **one `*asterisked*` word becomes the accent** — the prototype's "We make it
 *     *legible*" needs one word in signal red, and a plain textarea cannot carry markup.
 *     A convention keeps the schema at one field instead of splitting the heading into
 *     before/accent/after, and degrades to literal asterisks rather than to a crash.
 *
 * Keys are positional on purpose: they index into a string the caller just split, and
 * the alternative — a block's `id` — has two different shapes in draft vs published.
 */
export function DisplayText({ text }: { text: string }): React.ReactNode {
  const lines = text.split('\n')

  return lines.map((line, lineIndex) => (
    <React.Fragment key={`line-${lineIndex}`}>
      {lineIndex > 0 ? <br /> : null}
      {accented(line, lineIndex)}
    </React.Fragment>
  ))
}

/** `split` with a capture group puts the captured words at the odd indices. */
const ACCENT = /\*([^*\n]+)\*/

function accented(line: string, lineIndex: number): React.ReactNode[] {
  return line.split(ACCENT).map((part, partIndex) =>
    partIndex % 2 === 1 ? (
      <Accent key={`accent-${lineIndex}-${partIndex}`}>{part}</Accent>
    ) : (
      <React.Fragment key={`part-${lineIndex}-${partIndex}`}>{part}</React.Fragment>
    ),
  )
}

/** Two-digit numeral for the ledger treatments: `01`, `02`, … */
export const pad2 = (value: number): string => String(value).padStart(2, '0')

/** The same, one-based, for a zero-based list index. */
export const ordinal = (index: number): string => pad2(index + 1)
