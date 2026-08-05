import React from 'react'

import { Body, Section } from '@/components'

/**
 * The runtime half of the renderer's contract: content outlives code.
 *
 * A `pages` row can hold a `blockType` this build has no component for — a block removed
 * from the config, or a published document restored from a version written by an older
 * deploy. The type system cannot help there, because the row is already in the database.
 *
 * Loud in development, silent in production. A visitor should never see scaffolding, and
 * a developer should never have to diff the database to notice a missing component.
 */
export function UnknownBlock({ blockType }: { blockType: string }) {
  if (process.env.NODE_ENV === 'production') {
    return null
  }

  return (
    <Section rule spacing="tight">
      <Body tone="faint">
        {`No component for block type "${blockType}". This notice is development-only; in production the block renders nothing.`}
      </Body>
    </Section>
  )
}
