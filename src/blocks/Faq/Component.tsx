import { ChevronDown } from 'lucide-react'
import React from 'react'

import { Heading, Section } from '@/components'
import type { FaqBlock } from '@/payload-types'

import { RichText } from '../RichText'
import { SectionHeading } from '../SectionHeading'
import type { BlockProps } from '../types'

/**
 * `faq` — questions and answers. No variant, and **no client JavaScript**: native
 * `<details>`/`<summary>` gives the disclosure for free, the same idiom the header's
 * mobile nav uses. `globals.css` already strips the UA marker for every `summary` on the
 * site, so the chevron below is the only affordance.
 *
 * No `name` attribute on the `<details>` (which would make the group exclusive): the
 * only stable per-block value to key it on would be `block.id`, and that has one shape
 * live and another under versions.
 *
 * THE OPEN/CLOSE ANIMATION is the header mobile nav's mechanism, expressed as
 * arbitrary-variant utilities because this block does not own `globals.css`:
 * `interpolate-size: allow-keywords` (inherited onto `::details-content`) lets
 * `height: 0 → auto` actually interpolate, and a discrete `content-visibility`
 * transition (`transition-discrete`) holds the answer in the tree while it fades
 * back out. Open takes `duration-base`, close `duration-fast` — the destination
 * state's transition times each direction, so dismissal is faster than arrival.
 *
 * Degradation is graceful at every tier, all with zero JS:
 *   * no `interpolate-size` (e.g. current Safari/Firefox): height snaps, the answer
 *     still fades in on open and snaps closed — the header's recorded fallback;
 *   * no `::details-content` at all: the selector is unknown, every rule here is
 *     dropped, and the block behaves exactly as before this ticket — including with
 *     JS disabled, where `<details>` is native browser behavior anyway;
 *   * `prefers-reduced-motion`: height is the one movement that cannot ride a length
 *     token, so it carries the recorded escape hatch (`transition-none`) — instant
 *     open/close, nothing withheld.
 */
export function Faq({ block, context }: BlockProps<FaqBlock>) {
  const items = block.items ?? []

  if (items.length === 0) {
    return null
  }

  return (
    <Section rule={context.index > 0}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <SectionHeading
            eyebrow={block.eyebrow}
            heading={block.heading}
            subheading={block.subheading}
          />
        </div>

        <div className="border-t border-ink-800 lg:col-span-7 lg:col-start-6">
          {items.map((item, index) => (
            <details
              className="group border-b border-ink-800 [interpolate-size:allow-keywords] [&::details-content]:h-0 [&::details-content]:overflow-y-clip [&::details-content]:opacity-0 [&::details-content]:transition-[height,opacity,content-visibility] [&::details-content]:transition-discrete [&::details-content]:duration-fast [&::details-content]:ease-out [&[open]::details-content]:h-auto [&[open]::details-content]:opacity-100 [&[open]::details-content]:duration-base motion-reduce:[&::details-content]:transition-none"
              key={`${index}-${item.question}`}
            >
              <summary className="flex items-baseline justify-between gap-6 py-6">
                <Heading as="span" className="text-paper" size="h3">
                  {item.question}
                </Heading>
                {/* Same half-turn as the header's nav chevron — the same affordance
                    wears the same motion: spring curve, instant under PRM (rotation
                    cannot ride a length token, so it takes the recorded escape). */}
                <ChevronDown
                  aria-hidden
                  className="mt-1 shrink-0 text-faint transition-transform duration-base ease-spring group-open:rotate-180 motion-reduce:transition-none"
                  height={18}
                  strokeWidth={1.5}
                  width={18}
                />
              </summary>
              <RichText className="pb-7" data={item.answer} />
            </details>
          ))}
        </div>
      </div>
    </Section>
  )
}
