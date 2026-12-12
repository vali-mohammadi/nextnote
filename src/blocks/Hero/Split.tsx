import React from 'react'

import type { HeroBlock } from '@/payload-types'

import { HeroShell } from './Shell'

/** The "Ledger" hero: the shared shell, with the studio's facts in the top-left list. */
export function HeroSplit({ block, rule }: { block: HeroBlock; rule: boolean }) {
  return <HeroShell block={block} facts={block.facts ?? []} rule={rule} />
}
