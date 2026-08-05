import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { RenderBlocks } from '@/blocks'

import { pageContext } from '../lib/context'
import { documentMetadata, notFoundMetadata } from '../lib/metadata'
import { findPage } from '../lib/queries'

/**
 * `/services` — the `pages` document with slug `services`, block-composed like the
 * homepage.
 *
 * It lists the collection through its own `servicesGrid` block, whose `services` list is
 * left empty in the seed and therefore pulls all six automatically. That is why this
 * route needs no `findServices` call: hoisting the list up here would duplicate the
 * block's sourcing and then drift from it. Each row links to `/services/[slug]`.
 */
const SERVICES_SLUG = 'services'

export async function generateMetadata(): Promise<Metadata> {
  const page = await findPage(await pageContext(), SERVICES_SLUG)

  if (!page) {
    return notFoundMetadata
  }

  return documentMetadata({ fallbackTitle: page.title, seo: page.seo })
}

export default async function ServicesPage() {
  const context = await pageContext()
  const page = await findPage(context, SERVICES_SLUG)

  if (!page) {
    notFound()
  }

  return <RenderBlocks blocks={page.layout} draft={context.draft} user={context.user} />
}
