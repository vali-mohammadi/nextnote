import React from 'react'

import { Eyebrow, Heading, Lede, Link, Reveal, Section } from '@/components'

/**
 * The boundary `notFound()` renders when no `posts` document has this slug.
 *
 * Segment-scoped on purpose: it keeps the site chrome (the layout is above it) and can
 * offer the one link that is actually useful from here, which a generic 404 cannot.
 */
export default function PostNotFound() {
  return (
    <Section>
      <Reveal className="flex flex-col items-center text-center">
        <Eyebrow>404</Eyebrow>
        <Heading as="h1" className="mt-8" size="display">
          No such entry.
        </Heading>
        <Lede className="mt-6 max-w-measure">
          We write these rarely enough that the index is quicker to scan than to search.
        </Lede>
        <div className="mt-12 flex flex-col items-center gap-4 xs:flex-row">
          <Link href="/blog" variant="accent">
            All journal entries
          </Link>
          <Link href="/" variant="quiet">
            Back to the front page &rarr;
          </Link>
        </div>
      </Reveal>
    </Section>
  )
}
