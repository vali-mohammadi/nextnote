import React from 'react'

import type { HeroBlock } from '@/payload-types'

import type { BlockProps } from '../types'
import { HeroCentred } from './Centred'
import { HeroSplit } from './Split'

/**
 * `hero`, both approved treatments.
 *
 * The `switch` carries **no `default`** and the function's return type is
 * `React.ReactElement`, which excludes `undefined`. That pair is the variant-level
 * exhaustiveness check: add a third value to the `variant` select, regenerate types, and
 * this function stops compiling with "lacks ending return statement" rather than
 * silently rendering nothing. A lookup object keyed by variant would accept the new
 * value at compile time and fail at runtime — which is why this is a switch.
 */
export function Hero({ block, context }: BlockProps<HeroBlock>): React.ReactElement {
  const rule = context.index > 0

  switch (block.variant) {
    case 'centred':
      return <HeroCentred block={block} rule={rule} />
    case 'split':
      return <HeroSplit block={block} rule={rule} />
  }
}
