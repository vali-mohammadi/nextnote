import React from 'react'

import type { ServicesGridBlock } from '@/payload-types'

import { sourceServices } from '../sourcing'
import type { BlockProps } from '../types'
import { ServicesCards } from './Grid'
import { ServicesLedger } from './Ledger'

/**
 * `servicesGrid`. Hybrid sourcing: an empty `services` list shows everything up to
 * `limit`, a populated one shows exactly those in that order. See `../sourcing.ts` for
 * why that query lives in the block rather than in the route.
 *
 * The `switch` has no `default` and the return type excludes `undefined`, so adding a
 * third variant is a compile error here.
 */
export async function ServicesGrid({
  block,
  context,
}: BlockProps<ServicesGridBlock>): Promise<React.ReactElement | null> {
  const services = await sourceServices(block, context)

  if (services.length === 0) {
    return null
  }

  const rule = context.index > 0

  switch (block.variant) {
    case 'grid':
      return <ServicesCards block={block} rule={rule} services={services} />
    case 'ledger':
      return <ServicesLedger block={block} rule={rule} services={services} />
  }
}
