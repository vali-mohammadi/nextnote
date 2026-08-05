import type { TypedUser } from 'payload'

import type { Page } from '@/payload-types'

/**
 * One row of `pages.layout` — the **generated** discriminated union, not a hand-kept
 * copy of it. Everything in the renderer is derived from this type, which is what makes
 * "block config exists, component does not" a compile error rather than a blank section.
 */
export type LayoutBlock = NonNullable<Page['layout']>[number]

/** Every `blockType` literal the config knows about. */
export type LayoutBlockType = LayoutBlock['blockType']

/** Narrow the union to a single member by its discriminant. */
export type BlockOfType<TType extends LayoutBlockType> = Extract<LayoutBlock, { blockType: TType }>

/**
 * What a block knows about the page it is being rendered into. Threaded from
 * `<RenderBlocks>`, never fetched by a block.
 */
export type BlockContext = {
  /**
   * Draft mode. Passed straight into the automatic-sourcing queries so a preview shows
   * draft case studies. Ticket 13 owns deciding this from `draftMode()`.
   */
  draft: boolean
  /**
   * Position in the page's layout. `0` is the first block, which wears no top hairline —
   * every other block does, because stacked blocks are separated by a rule.
   *
   * This is the reason blocks do not guess ("a hero is always first"). It is also NOT
   * `block.id`: live block rows carry a TEXT uuid, version block rows an auto-increment
   * integer plus a `_uuid` column, so the same block has two different `id` shapes in
   * draft preview and published output. Never key a list or an anchor on it.
   */
  index: number
  /**
   * The authenticated user from `payload.auth({ headers })`, or `null`. Required
   * alongside `overrideAccess: false` on every automatic-sourcing query — see the
   * docblock in `src/access/publishedOrAuthenticated.ts`.
   */
  user: TypedUser | null
}

/** The uniform prop shape every block component takes. */
export type BlockProps<TBlock extends LayoutBlock> = {
  block: TBlock
  context: BlockContext
}
