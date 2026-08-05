import type { TypedUser } from 'payload'

import React from 'react'

import type { Page } from '@/payload-types'

import { CaseStudyShowcase } from './CaseStudyShowcase/Component'
import { CtaBand } from './CtaBand/Component'
import { Faq } from './Faq/Component'
import { Hero } from './Hero/Component'
import { LogoCloud } from './LogoCloud/Component'
import { ServicesGrid } from './ServicesGrid/Component'
import { StatsBand } from './StatsBand/Component'
import { TestimonialSlider } from './TestimonialSlider/Component'
import { TwoColumnText } from './TwoColumnText/Component'
import type { BlockContext, LayoutBlock } from './types'
import { UnknownBlock } from './UnknownBlock'

export type RenderBlocksProps = {
  blocks: Page['layout']
  /**
   * Draft mode, from `draftMode()` in the route. Threaded into the blocks that source
   * their own content so a preview can list unpublished case studies.
   */
  draft?: boolean
  /**
   * The authenticated user from `payload.auth({ headers })`. Required for the sourcing
   * queries, which run with `overrideAccess: false`.
   */
  user?: null | TypedUser
}

/**
 * `<RenderBlocks blocks={page.layout} />` — the whole of a block-composed page.
 *
 * Keyed on `index` + `blockType`, never on `block.id`: live block rows carry a TEXT
 * uuid while version block rows carry an auto-increment integer plus a separate `_uuid`
 * column, so the same block presents two different ids in draft preview and published
 * output. Keying on it would remount every block when the page switches between them.
 */
export function RenderBlocks({ blocks, draft = false, user = null }: RenderBlocksProps) {
  if (!blocks || blocks.length === 0) {
    return null
  }

  return (
    <>
      {blocks.map((block, index) => (
        <RenderBlock
          block={block}
          context={{ draft, index, user }}
          key={`${index}-${block.blockType}`}
        />
      ))}
    </>
  )
}

/**
 * One block. The `switch` is the type-level contract:
 *
 *   * every case narrows `block` to exactly one member of the generated union, so each
 *     component receives its own generated interface — no `any`, no `as`, no
 *     index-signature lookup that would accept anything;
 *   * once all nine cases are covered TypeScript narrows `block` to `never` in the
 *     `default` branch. Add a tenth block to `blocks/config.ts`, regenerate types, and
 *     `unknownBlockType(block)` stops compiling because the argument is no longer
 *     `never`. **A block config without a component is a compile error**, which is the
 *     one thing a `Record<blockType, Component>` lookup could not give us: it would
 *     satisfy the compiler and render a blank section.
 */
function RenderBlock({
  block,
  context,
}: {
  block: LayoutBlock
  context: BlockContext
}): React.ReactNode {
  switch (block.blockType) {
    case 'caseStudyShowcase':
      return <CaseStudyShowcase block={block} context={context} />
    case 'ctaBand':
      return <CtaBand block={block} context={context} />
    case 'faq':
      return <Faq block={block} context={context} />
    case 'hero':
      return <Hero block={block} context={context} />
    case 'logoCloud':
      return <LogoCloud block={block} context={context} />
    case 'servicesGrid':
      return <ServicesGrid block={block} context={context} />
    case 'statsBand':
      return <StatsBand block={block} context={context} />
    case 'testimonialSlider':
      return <TestimonialSlider block={block} context={context} />
    case 'twoColumnText':
      return <TwoColumnText block={block} context={context} />
    default:
      return <UnknownBlock blockType={unknownBlockType(block)} />
  }
}

/**
 * Reads a `blockType` off a value the type system believes is impossible.
 *
 * The parameter is `never`, which is what makes the caller's `default` branch a compile
 * error the moment a block config has no component. At runtime the value is a real row
 * from the database, so it is widened to `unknown` — an assignment, not an `as` — and
 * narrowed back with real checks.
 */
function unknownBlockType(block: never): string {
  const value: unknown = block

  if (typeof value === 'object' && value !== null && 'blockType' in value) {
    const { blockType } = value

    if (typeof blockType === 'string') {
      return blockType
    }
  }

  return 'unknown'
}
