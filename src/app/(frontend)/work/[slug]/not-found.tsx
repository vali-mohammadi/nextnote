import React from 'react'

import { Eyebrow, Heading, Lede, Link, Reveal, Section } from '@/components'

/**
 * The boundary `notFound()` renders when no `caseStudies` document has this slug.
 *
 * It is also what an anonymous visitor gets for a slug that exists but is still a **draft**
 * — the access rule filters it out of the read, so the route sees nothing and 404s. That
 * is the intended answer: "no such document" and "not published" are the same fact to
 * someone who is not logged in, and distinguishing them would leak the draft's existence.
 */
export default function CaseStudyNotFound() {
  return (
    <Section>
      <Reveal className="flex flex-col items-center text-center">
        <Eyebrow>404</Eyebrow>
        <Heading as="h1" className="mt-8" size="display">
          No such case study.
        </Heading>
        <Lede className="mt-6 max-w-measure">
          Either the link is wrong or the write-up is not published yet. The index has
          everything that is.
        </Lede>
        <div className="mt-12 flex flex-col items-center gap-4 xs:flex-row">
          <Link href="/work" variant="accent">
            All work
          </Link>
          <Link href="/" variant="quiet">
            Back to the front page &rarr;
          </Link>
        </div>
      </Reveal>
    </Section>
  )
}
