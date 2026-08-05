import React from 'react'

import { cn, Eyebrow, Section } from '@/components'
import type { LogoCloudBlock } from '@/payload-types'

import { populated } from '../sourcing'
import type { BlockProps } from '../types'

/**
 * `logoCloud` — a quiet row of client marks. No variant, no client JavaScript.
 *
 * Uses a plain `<img>`, not `next/image`, on purpose: the seeded placeholders are SVGs
 * (ticket 15) and Next's optimiser rejects SVG unless `dangerouslyAllowSVG` is set, so
 * `next/image` would 400 on exactly the content this site ships with. Sizes come from
 * the media document, so the row still reserves its space and does not shift on load.
 */
export function LogoCloud({ block, context }: BlockProps<LogoCloudBlock>) {
  const logos = (block.logos ?? []).flatMap((row, index) => {
    // `media` is required in the schema but the FK is ON DELETE SET NULL, so a deleted
    // image leaves this row alive pointing at nothing. Drop it rather than crash.
    const media = populated(row.media)

    return media?.url ? [{ index, media, name: row.name }] : []
  })

  if (logos.length === 0) {
    return null
  }

  return (
    <Section rule={context.index > 0} spacing="tight">
      {block.eyebrow ? <Eyebrow>{block.eyebrow}</Eyebrow> : null}

      <ul
        className={cn('flex flex-wrap items-center gap-x-10 gap-y-8', block.eyebrow && 'mt-8')}
      >
        {logos.map(({ index, media, name }) => (
          <li key={`${index}-${name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- see the docblock:
                next/image cannot serve the SVG placeholders this site seeds. */}
            <img
              alt={media.alt || name}
              className="h-7 w-auto opacity-60 transition-opacity hover:opacity-100"
              height={media.height ?? undefined}
              src={media.url ?? undefined}
              width={media.width ?? undefined}
            />
          </li>
        ))}
      </ul>
    </Section>
  )
}
