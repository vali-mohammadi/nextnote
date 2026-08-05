import type { Page } from '@/payload-types'

/**
 * Two of the nine routes are **hybrids**: a block-composed page document plus one section
 * the blocks cannot express.
 *
 *   * `/about` — there is deliberately no `team` block among the nine, so the five team
 *     bios are rendered directly from the `team` collection by the route.
 *   * `/contact` — the enquiry form is a server action and a client component, which is
 *     not something a `blocks` field can hold.
 *
 * Only the homepage is required to be *entirely* block-composed. These two may mix.
 *
 * ---------------------------------------------------------------------------
 * WHERE the route's own section goes
 * ---------------------------------------------------------------------------
 * Appending it after the layout puts it **below the closing CTA band**, which reads as a
 * section stranded after the end of the page. So the convention is: the route's section
 * sits *above the page's closing block*, i.e. `layout` is split into everything-but-last
 * and last.
 *
 * That is a positional convention, not a `blockType` inspection — this function never
 * looks at what the blocks are, so it cannot drift from the renderer the way a second
 * `switch` would. Reordering the page in `/admin` moves the seam with it, which is the
 * behaviour an editor would predict.
 *
 * One visual consequence, accepted: the closing block is rendered by a second
 * `<RenderBlocks>` call, so its `context.index` restarts at 0 and it wears no top
 * hairline. Both seeded closing blocks are `ctaBand`, which separates itself with
 * `bg-ink-900` — the hairline would be redundant there anyway.
 */
export type SplitLayout = {
  /** The final block, rendered after the route's own section. Empty when there isn't one. */
  closing: NonNullable<Page['layout']>
  /** Everything before it. */
  lead: NonNullable<Page['layout']>
}

export function splitAtClosingBlock(layout: Page['layout']): SplitLayout {
  const blocks = layout ?? []

  // Fewer than two blocks: there is no "closing" block to hold back, so the route's
  // section simply comes last.
  if (blocks.length < 2) {
    return { closing: [], lead: blocks }
  }

  return { closing: blocks.slice(-1), lead: blocks.slice(0, -1) }
}
