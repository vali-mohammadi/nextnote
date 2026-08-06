import React from 'react'

import { Body, cn, Eyebrow, Heading, Lede, Reveal, Section } from '@/components'
import type { HeroBlock } from '@/payload-types'

import { BlockLinks } from '../link'
import { DisplayText } from '../text'

/**
 * The "Statement" hero — centred, air, one affordance. Approved prototype variant A.
 *
 * `facts` is not drawn here at all; the field is hidden in the admin when the editor
 * picks this treatment, and ignoring it in the component is what makes that honest.
 *
 * Entrance: the ticket-02 `<Reveal>` in stagger mode — eyebrow → heading → lede →
 * CTAs → availability cascade in at the house 60ms step. Above the fold the observer
 * fires on load, which is the intended read: the page states its claim line by line.
 * A load-triggered CSS keyframe was considered and rejected — it would need literal
 * delays outside the token vocabulary and its own reduced-motion handling, and it
 * would replay on live-preview refreshes where <Reveal>'s state survives them. The
 * accent word gets NO treatment of its own: it rises with its line, once.
 */
export function HeroCentred({ block, rule }: { block: HeroBlock; rule: boolean }) {
  return (
    <Section rule={rule}>
      <Reveal className="text-center" stagger={60}>
        {block.eyebrow ? <Eyebrow>{block.eyebrow}</Eyebrow> : null}

        <Heading
          as="h1"
          className={cn('mx-auto max-w-4xl', block.eyebrow && 'mt-8')}
          size="display"
        >
          <DisplayText text={block.heading} />
        </Heading>

        {block.lede ? <Lede className="mx-auto mt-9 max-w-xl">{block.lede}</Lede> : null}

        <BlockLinks align="center" className="mt-11" links={block.links} />

        {block.availability ? (
          <Body className="mt-10" tone="faint">
            {block.availability}
          </Body>
        ) : null}
      </Reveal>
    </Section>
  )
}
