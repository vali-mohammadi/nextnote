/**
 * The RENDER surface of `src/blocks`. Import from `@/blocks`:
 *
 *   import { RenderBlocks } from '@/blocks'
 *   …
 *   <RenderBlocks blocks={page.layout} draft={isDraft} user={user} />
 *
 * ⚠️ The Payload config must NOT import this file — it pulls React, `next/link` and a
 * `"use client"` module. `collections/Pages.ts` imports `blocks/config` instead, which is
 * the other half: the nine `Block` configs and nothing else.
 *
 * Nothing here is a client component except `TestimonialSlider`'s carousel, which is
 * reached only through `RenderBlocks` and only when a slider has two or more quotes.
 */

export { RenderBlocks } from './RenderBlocks'
export type { RenderBlocksProps } from './RenderBlocks'

/** For ticket 13's rich text (`posts.content`, `caseStudies.body`, `services.body`). */
export { RichText } from './RichText'
export type { RichTextProps, SerializedRichText } from './RichText'

/** For ticket 13's header/footer globals, whose `navItems` are the same `link` shape. */
export { BlockLinks, resolveLinkHref } from './link'
export type { BlockLink, BlockLinksProps } from './link'

export { SectionHeading } from './SectionHeading'
export type { SectionHeadingProps } from './SectionHeading'

/** The case-study row treatment, shared by the `/` showcase Index and `/work` (ticket 08, M1). */
export { CaseStudyRows } from './CaseStudyShowcase/Rows'
export type { CaseStudyRowsProps } from './CaseStudyShowcase/Rows'

/** `services.icon` → the design system's `IconName`, with a compile-time drift check. */
export { iconName } from './icon'

export { populated } from './sourcing'

export { DisplayText, ordinal, pad2 } from './text'

export type { BlockContext, BlockOfType, BlockProps, LayoutBlock, LayoutBlockType } from './types'
