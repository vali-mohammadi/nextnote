import React from 'react'

import { Eyebrow, Heading, Lede, Link, Reveal, Section } from '@/components'

/**
 * The route group's own not-found boundary. It catches the `notFound()` thrown by the four
 * `pages`-collection routes (`/`, `/about`, `/contact`, `/services`) when their backing
 * document is missing — misses that used to fall through to Next's unbranded default,
 * because no boundary existed between those pages and the root.
 *
 * Static on purpose: no data reads, no Dynamic APIs — it renders inside the frontend
 * layout, so it keeps the full site chrome. Note the limit: a URL that matches NO route at
 * all (`/nonsense`) never enters this group and still gets Next's default `/_not-found`;
 * branding that one needs a top-level `src/app/not-found.tsx`, which needs a top-level
 * root layout — the single most forbidden move in this repo (see the globals.css banner).
 */
export default function FrontendNotFound() {
  return (
    <Section>
      <Reveal className="flex flex-col items-center text-center">
        <Eyebrow>404</Eyebrow>
        <Heading as="h1" className="mt-8" size="display">
          No such page.
        </Heading>
        <Lede className="mt-6 max-w-measure">
          The address is wrong, or the thing it pointed at is gone. Either way, nothing
          lives here.
        </Lede>
        <div className="mt-12 flex flex-col items-center gap-4 xs:flex-row">
          <Link href="/" variant="accent">
            Back to the front page
          </Link>
          <Link href="/contact" variant="quiet">
            Tell us what you were after &rarr;
          </Link>
        </div>
      </Reveal>
    </Section>
  )
}
