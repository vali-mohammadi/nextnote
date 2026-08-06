import React from 'react'

import { cn, Eyebrow, Heading, Reveal, Section } from '@/components'
import type { StatsBandBlock } from '@/payload-types'

import type { BlockProps } from '../types'

/**
 * `statsBand` — two to four numbers set large, on hairlines. No variant, no bespoke
 * client JavaScript (the shared `<Reveal>` is the only client boundary it rides).
 *
 * Values are free text (`3.4×`, `+40%`, `£2.1m`), which is why they are typeset rather
 * than formatted. `tabular-nums` is deliberately absent: proportional figures sit better
 * in the display face at this size.
 *
 * Count-up was considered and REJECTED (ticket 04). Three reasons, each sufficient:
 * the values are free text, so a counter would need brittle prefix/suffix/decimal
 * parsing of editor-authored strings; layout stability would require `tabular-nums`,
 * which the line above records as deliberately absent from the display face — a
 * settled typographic call this ticket does not reopen; and it would mean a NEW
 * client component plus JS-side timing outside the CSS token vocabulary. Instead:
 * a two-step `<Reveal>` stagger — eyebrow, then the band as ONE piece. The band
 * cannot cascade per-cell: the hairlines are drawn by `gap-px` over the dl's
 * `bg-ink-800`, so a transparent (pending) cell would expose an ink-800 slab where
 * the number should be — hidden must mean invisible, and per-cell it would not be.
 */
export function StatsBand({ block, context }: BlockProps<StatsBandBlock>) {
  const stats = block.stats ?? []

  if (stats.length === 0) {
    return null
  }

  return (
    <Section rule={context.index > 0} spacing="tight">
      <Reveal stagger={60}>
        {block.eyebrow ? <Eyebrow>{block.eyebrow}</Eyebrow> : null}

        <dl
          className={cn(
            'grid gap-px border-t border-ink-800 bg-ink-800 sm:grid-cols-2',
            stats.length >= 3 && 'lg:grid-cols-4',
            block.eyebrow && 'mt-8',
          )}
        >
          {stats.map((stat, index) => (
            /* Keyed on the label, not on `stat.id` — array rows under versions carry a
               different id shape than live rows. */
            <div className="bg-ink-950 py-8 sm:pr-8" key={`${index}-${stat.label}`}>
              <dd>
                <Heading as="span" className="block text-signal" size="h1">
                  {stat.value}
                </Heading>
              </dd>
              <dt className="mt-3 text-small text-faint">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>
    </Section>
  )
}
