import React from 'react'

import { Heading, Lede, Measure, Reveal, Section } from '@/components'
import type { CtaBandBlock } from '@/payload-types'

import { BlockLinks } from '../link'
import { DisplayText } from '../text'
import type { BlockProps } from '../types'

/**
 * `ctaBand` — the statement close, at the prose measure on the elevated surface. No
 * variant and no background toggle: always `bg-ink-900`, which is what makes it read as
 * the end of the page rather than as another section.
 *
 * Layout from the worked example in `(frontend)/page.tsx`.
 *
 * Entrance (ticket 04): heading → body → CTAs on the house 60ms `<Reveal>` stagger —
 * the same cadence as the hero, so the page closes the way it opened. The ink-900
 * surface itself never hides or moves (the Reveal sits INSIDE the Section): the
 * destination is stable, the words arrive. The pills' hover/press feedback is entirely
 * inherited from the ticket-02 Button work via <BlockLinks>; nothing bespoke here.
 */
export function CtaBand({ block, context }: BlockProps<CtaBandBlock>) {
  return (
    <Section className="bg-ink-900" rule={context.index > 0}>
      <Measure className="text-center">
        <Reveal stagger={60}>
          <Heading as="h2" size="h1">
            <DisplayText text={block.heading} />
          </Heading>

          {block.body ? <Lede className="mt-6">{block.body}</Lede> : null}

          <BlockLinks align="center" className="mt-10" links={block.links} />
        </Reveal>
      </Measure>
    </Section>
  )
}
