import React from 'react'

import type { HeroBlock } from '@/payload-types'

import { HeroShell } from './Shell'

/**
 * The "Statement" hero: the shared shell with no facts. The field is hidden in the admin
 * for this treatment, and not drawing it here is what makes that honest.
 */
export function HeroCentred({ block, rule }: { block: HeroBlock; rule: boolean }) {
  return <HeroShell block={block} facts={[]} rule={rule} />
}
