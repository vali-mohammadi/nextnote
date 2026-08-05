import React from 'react'

import { Heading, Lede, Link, Section } from '@/components'

/** The boundary `notFound()` renders when no `posts` document has this slug. */
export default function PostNotFound() {
  return (
    <Section>
      <Heading as="h1" size="h1">
        No such entry.
      </Heading>
      <Lede className="mt-6 max-w-measure">
        We write these rarely enough that the index is quicker to scan than to search.
      </Lede>
      <Link className="mt-10" href="/blog" variant="accent">
        All journal entries
      </Link>
    </Section>
  )
}
