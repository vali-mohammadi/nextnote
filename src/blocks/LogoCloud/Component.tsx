import React from 'react'

import { cn, Eyebrow, Reveal, Section } from '@/components'
import type { LogoCloudBlock } from '@/payload-types'

import { populated } from '../sourcing'
import type { BlockProps } from '../types'

/**
 * `logoCloud` — a quiet row of client marks. No variant, no bespoke client JavaScript
 * (the shared `<Reveal>` is the only client boundary it rides).
 *
 * Uses a plain `<img>`, not `next/image`, on purpose: the seeded placeholders are SVGs
 * (ticket 15) and Next's optimiser rejects SVG unless `dangerouslyAllowSVG` is set, so
 * `next/image` would 400 on exactly the content this site ships with. Sizes come from
 * the media document, so the row still reserves its space and does not shift on load.
 *
 * Entrance (ticket 04): the row staggers in at 40ms — a tighter step than the house
 * 60ms because the marks are small and numerous; 60ms across six logos reads as a
 * queue, 40ms reads as one gesture. The eyebrow leads in its own unit reveal and the
 * row waits one house step behind it. No marquee, ever — these are credentials, not
 * ambience. Hover stays the pre-existing mute→full (opacity 60→100 on the token
 * default transition): the row is quiet until you ask about a mark.
 *
 * A seeded placeholder is not a logo, so it is not drawn as one. The seed marks its
 * uploads by ending their alt text with "placeholder"; for those the client's name is
 * set as a plain wordmark instead. A real upload renders as the image it is.
 */
const isPlaceholder = (alt: string | null | undefined): boolean =>
  (alt ?? '').trim().toLowerCase().endsWith('placeholder')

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
      {block.eyebrow ? (
        <Reveal>
          <Eyebrow>{block.eyebrow}</Eyebrow>
        </Reveal>
      ) : null}

      <Reveal
        as="ul"
        className={cn('flex flex-wrap items-center gap-x-14 gap-y-6', block.eyebrow && 'mt-8')}
        delay={block.eyebrow ? 60 : 0}
        stagger={40}
      >
        {logos.map(({ index, media, name }) => (
          <li key={`${index}-${name}`}>
            {isPlaceholder(media.alt) ? (
              <span className="on-backdrop text-2xl font-medium tracking-tight text-paper/70 transition-colors hover:text-paper">
                {name}
              </span>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- see the docblock:
                 next/image cannot serve SVG uploads. */
              <img
                alt={media.alt || name}
                className="h-7 w-auto opacity-70 transition-opacity hover:opacity-100"
                height={media.height ?? undefined}
                src={media.url ?? undefined}
                width={media.width ?? undefined}
              />
            )}
          </li>
        ))}
      </Reveal>
    </Section>
  )
}
