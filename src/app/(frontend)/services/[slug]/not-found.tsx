import React from 'react'

import { Heading, Lede, Link, Section } from '@/components'

/**
 * The boundary `notFound()` renders when no `services` document has this slug.
 *
 * Segment-scoped on purpose: it keeps the site chrome (the layout is above it) and can
 * offer the one link that is actually useful from here, which a generic 404 cannot.
 */
export default function ServiceNotFound() {
  return (
    <Section>
      <Heading as="h1" size="h1">
        No such service.
      </Heading>
      <Lede className="mt-6 max-w-measure">
        We work in six disciplines and this is not one of them. The list is short enough to
        read in a minute.
      </Lede>
      <Link className="mt-10" href="/services" variant="accent">
        All six services
      </Link>
    </Section>
  )
}
