import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { RenderBlocks } from '@/blocks'

import { pageContext } from './lib/context'
import { documentMetadata, notFoundMetadata } from './lib/metadata'
import { findPage } from './lib/queries'

/**
 * `/` — the `pages` document with slug **`home`**, rendered through `RenderBlocks`.
 *
 * Nothing about this route is hardcoded: there is no literal copy, no fixed section
 * order, and no `blockType` knowledge here. Editing the Home page in `/admin` — adding a
 * block, reordering, switching a hero from `split` to `centred` — changes the homepage,
 * because the homepage *is* that document. This is the only route required to be
 * **entirely** block-composed, and it is.
 *
 * `depth: 2` comes from `findPage`. Blocks own their own sourcing, so they are correct at
 * any depth; depth 2 is simply the one at which most of them need no query of their own.
 */
const HOME_SLUG = 'home'

export async function generateMetadata(): Promise<Metadata> {
  const page = await findPage(await pageContext(), HOME_SLUG)

  if (!page) {
    return notFoundMetadata
  }

  return documentMetadata({ fallbackTitle: page.title, seo: page.seo })
}

export default async function HomePage() {
  const context = await pageContext()
  const page = await findPage(context, HOME_SLUG)

  // A missing `home` document is a content problem, not a routing one — but a 404 is the
  // honest answer, and it makes the failure loud instead of rendering an empty shell.
  if (!page) {
    notFound()
  }

  return <RenderBlocks blocks={page.layout} draft={context.draft} user={context.user} />
}
