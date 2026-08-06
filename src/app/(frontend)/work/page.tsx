import type { Metadata } from 'next'

import React from 'react'

import { CaseStudyRows, pad2 } from '@/blocks'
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

        {/* The rows are the SAME component the `/` showcase renders (ticket 08, M1):
            hover/focus surface, title/metric lean, contrast lifts and reveal stagger
            all come from `CaseStudyRows` — the two listings can no longer drift.
            `h2` here because this page's `h1` is the literal heading above. */}
        {caseStudies.length === 0 ? (
          <Container className="py-section">
            <Body>Nothing published yet.</Body>
          </Container>
        ) : (
          <CaseStudyRows caseStudies={caseStudies} headingLevel="h2" />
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
