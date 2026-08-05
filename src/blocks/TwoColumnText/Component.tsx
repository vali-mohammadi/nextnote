import React from 'react'

import { Heading, Section } from '@/components'
import type { TwoColumnTextBlock } from '@/payload-types'

import { RichText } from '../RichText'
import type { BlockProps } from '../types'

/**
 * `twoColumnText` — two columns of rich text. No variant, no client JavaScript.
 *
 * The columns collapse to one below `md`, in source order, so the left column is always
 * the one that reads first.
 */
export function TwoColumnText({ block, context }: BlockProps<TwoColumnTextBlock>) {
  return (
    <Section rule={context.index > 0}>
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
    </Section>
  )
}
