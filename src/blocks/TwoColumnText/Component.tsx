import React from 'react'

import { Heading, Reveal, Section } from '@/components'
import type { TwoColumnTextBlock } from '@/payload-types'

import { RichText } from '../RichText'
import type { BlockProps } from '../types'

/**
 * `twoColumnText` — two columns of rich text. No variant, no client JavaScript beyond the
 * shared `<Reveal>` boundary.
 *
 * The columns collapse to one below `md`, in source order, so the left column is always
 * the one that reads first.
 *
 * The entrance is ONE unit reveal at the top level — heading and both columns rise
 * together. Deliberately no stagger and nothing per-paragraph: this is a reading surface,
 * and text that moves while being read is text fighting its reader (ticket 06's rule for
 * `twoColumnText`/`richText` bodies).
 */
export function TwoColumnText({ block, context }: BlockProps<TwoColumnTextBlock>) {
  return (
    <Section rule={context.index > 0}>
      <Reveal>
        {block.heading ? (
          <Heading as="h2" className="max-w-measure" size="h2">
            {block.heading}
          </Heading>
        ) : null}

        <div
          className={
            block.heading
              ? 'mt-12 grid gap-x-14 gap-y-10 md:grid-cols-2'
              : 'grid gap-x-14 gap-y-10 md:grid-cols-2'
          }
        >
          <RichText data={block.left} />
          <RichText data={block.right} />
        </div>
      </Reveal>
    </Section>
  )
}
