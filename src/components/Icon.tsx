import {
  Boxes,
  Compass,
  GitBranch,
  Layers,
  LayoutGrid,
  type LucideIcon,
  Megaphone,
  Monitor,
  PenTool,
  Route,
  Sparkles,
  Target,
  Type,
} from 'lucide-react'
import React from 'react'

import { cn } from './cn'

/**
 * The twelve curated icon names, and the ONLY twelve. This is the same closed
 * set that the `services.icon` select field offers.
 *
 * The union is declared locally rather than imported from `payload-types.ts` so
 * this primitive does not depend on generated types (and so it stays usable
 * before the collections land). Ticket 13 should assert the two agree — the
 * `satisfies` line below is the intended shape of that check.
 */
export const ICON_NAMES = [
  'compass',
  'target',
  'type',
  'layers',
  'pen-tool',
  'layout-grid',
  'monitor',
  'sparkles',
  'route',
  'git-branch',
  'megaphone',
  'boxes',
] as const

export type IconName = (typeof ICON_NAMES)[number]

/**
 * An EXPLICIT STATIC MAP — not `DynamicIcon`, not `icons[name]`.
 *
 * `lucide-react` here is 1.28.0 (a 1.x major, so most 0.x guidance is suspect).
 * `DynamicIcon` from `lucide-react/dynamic` is `"use client"`, and indexing the
 * aggregate `icons` export server-side pulls all ~1600 icons into the bundle.
 * Twelve named imports cost twelve icons. Keep it that way.
 *
 * `Record<IconName, LucideIcon>` makes the map exhaustive: adding a name to
 * ICON_NAMES without adding a component here is a type error.
 */
const GLYPHS: Record<IconName, LucideIcon> = {
  boxes: Boxes,
  compass: Compass,
  'git-branch': GitBranch,
  layers: Layers,
  'layout-grid': LayoutGrid,
  megaphone: Megaphone,
  monitor: Monitor,
  'pen-tool': PenTool,
  route: Route,
  sparkles: Sparkles,
  target: Target,
  type: Type,
}

export type IconProps = {
  className?: string
  /**
   * Accessible name. Omit for decorative icons (the default), which are then
   * `aria-hidden` so a screen reader reads only the adjacent label.
   */
  label?: string
  name: IconName
  /** Rendered px, applied to both axes. Default 24. */
  size?: number
  /** Default 1.5 — lucide's own default of 2 reads heavy at this type scale. */
  strokeWidth?: number
}

export function Icon({ className, label, name, size = 24, strokeWidth = 1.5 }: IconProps) {
  const Glyph = GLYPHS[name]

  return (
    <Glyph
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn('shrink-0', className)}
      height={size}
      role={label ? 'img' : undefined}
      strokeWidth={strokeWidth}
      width={size}
    />
  )
}
