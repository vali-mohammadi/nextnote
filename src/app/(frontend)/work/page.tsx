import type { Metadata } from 'next'

import NextLink from 'next/link'
import React from 'react'

import { pad2 } from '@/blocks'
import { Body, Container, Eyebrow, Heading, Lede, Link, Section } from '@/components'

import { pageContext } from '../lib/context'
import { SITE_OG_IMAGE } from '../lib/metadata'
import { findCaseStudies } from '../lib/queries'

/**
 * `/work` — the case-study index.
 *
 * Unlike `/services`, `/about` and `/contact` there is **no `pages` document behind this
 * route**: it is a collection index, which is why the header and footer store `/work` as a
 * `custom` URL rather than a `reference`. So its heading is a literal here and its
 * metadata is a static export — there is no SEO tab to read.
 *
 * ---------------------------------------------------------------------------
 * THE DRAFT BOUNDARY
 * ---------------------------------------------------------------------------
 * `caseStudies` has drafts enabled and the seed ships one unpublished document
 * (`sundgren`). `findCaseStudies` passes `overrideAccess: false` with the real user, so an
 * anonymous request gets the `_status: 'published'` constraint applied by
 * `publishedOrAuthenticated` and sees four rows; a draft preview with a real Payload
 * session sees five. Nothing here filters on `_status` by hand — the access rule is the
 * filter, which is what makes it impossible to forget on one route out of nine.
 */
/** Restated for the same shallow-merge reason as `/blog` — see the note there. */
const WORK_DESCRIPTION =
  'Selected engagements: positioning, identity, product and websites. Fixed scope, fixed fee, eight to fourteen weeks.'

export const metadata: Metadata = {
  description: WORK_DESCRIPTION,
  openGraph: {
    description: WORK_DESCRIPTION,
    images: [SITE_OG_IMAGE],
    siteName: 'Halyard',
    title: 'Selected work — Halyard',
    type: 'website',
  },
  title: 'Selected work',
}

export default async function WorkIndexPage() {
  const context = await pageContext()
  const caseStudies = await findCaseStudies(context)

  return (
    <>
      {/* `contained={false}` + a Container per row is what lets the hairlines run edge to
          edge while the content still gets the page gutter at 375px. */}
      <Section contained={false} spacing="none">
        <Container className="pt-section">
          <div className="flex items-baseline justify-between gap-4">
            <Eyebrow>Selected work</Eyebrow>
            <Eyebrow as="span">{pad2(caseStudies.length)}</Eyebrow>
          </div>

          <Heading as="h1" className="mt-6" size="h1">
            Every engagement, and what changed.
          </Heading>

          <Lede className="mt-6 max-w-measure">
            Eight to fourteen weeks, fixed scope, fixed fee. The number at the end of each row
            is the one the client cared about.
          </Lede>
        </Container>

        {caseStudies.length === 0 ? (
          <Container className="py-section">
            <Body>Nothing published yet.</Body>
          </Container>
        ) : (
          <div className="mt-12 border-t border-ink-800">
            {caseStudies.map((caseStudy) => {
              const headline = caseStudy.results?.[0]

              return (
                <div className="border-b border-ink-800" key={caseStudy.id}>
                  <NextLink
                    className="group block transition-colors hover:bg-ink-900"
                    href={`/work/${caseStudy.slug}`}
                  >
                    <Container className="grid gap-2 py-9 md:grid-cols-12 md:items-baseline md:gap-6">
                      <Heading
                        as="h2"
                        className="transition-colors group-hover:text-signal md:col-span-4"
                        size="h1"
                      >
                        {caseStudy.clientName}
                      </Heading>
                      <p className="text-small text-faint md:col-span-2">
                        {caseStudy.industry ?? ''}
                      </p>
                      <Body className="md:col-span-4">{caseStudy.summary ?? ''}</Body>
                      <p className="text-small md:col-span-2 md:text-right">
                        {headline ? (
                          <>
                            <span className="text-signal">{headline.value}</span>{' '}
                            <span className="text-faint">{headline.label}</span>
                          </>
                        ) : null}
                      </p>
                    </Container>
                  </NextLink>
                </div>
              )
            })}
          </div>
        )}
      </Section>

      <Section rule spacing="tight">
        <div className="flex flex-col gap-4 xs:flex-row xs:items-center">
          <Link href="/contact" variant="accent">
            Start a project
          </Link>
          <Link href="/services" variant="ghost">
            The six services
          </Link>
        </div>
      </Section>
    </>
  )
}
