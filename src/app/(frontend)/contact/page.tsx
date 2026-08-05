import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { RenderBlocks } from '@/blocks'
import { Eyebrow, Heading, Lede, Section } from '@/components'

import { splitAtClosingBlock } from '../lib/compose'
import { pageContext } from '../lib/context'
import { documentMetadata, notFoundMetadata } from '../lib/metadata'
import { findPage } from '../lib/queries'
import { EnquiryForm } from './EnquiryForm'

/**
 * `/contact` — the second **hybrid** route: the `contact` page document's blocks, plus a
 * working form the blocks cannot express (it needs a server action and a client component).
 *
 * The form sits above the page's closing block, the same convention `/about` uses for its
 * team grid — see `splitAtClosingBlock`.
 *
 * The write itself is `./actions.ts` → the `enquiries` collection, which is the one place
 * on this site where `create` access is `anyone`. Submissions are readable in `/admin`
 * only; nothing on the frontend reads them back.
 */
const CONTACT_SLUG = 'contact'

export async function generateMetadata(): Promise<Metadata> {
  const page = await findPage(await pageContext(), CONTACT_SLUG)

  if (!page) {
    return notFoundMetadata
  }

  return documentMetadata({ fallbackTitle: page.title, seo: page.seo })
}

export default async function ContactPage() {
  const context = await pageContext()
  const page = await findPage(context, CONTACT_SLUG)

  if (!page) {
    notFound()
  }

  const { closing, lead } = splitAtClosingBlock(page.layout)

  return (
    <>
      <RenderBlocks blocks={lead} draft={context.draft} user={context.user} />

      <Section id="enquire" rule>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <Eyebrow>Enquiries</Eyebrow>
            <Heading as="h2" className="mt-6" size="h2">
              Tell us the problem.
            </Heading>
            <Lede className="mt-5">
              A paragraph is enough. We read every one and reply properly, including when the
              answer is no.
            </Lede>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <EnquiryForm />
          </div>
        </div>
      </Section>

      <RenderBlocks blocks={closing} draft={context.draft} user={context.user} />
    </>
  )
}
