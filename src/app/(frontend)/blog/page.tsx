import type { Metadata } from 'next'

import NextLink from 'next/link'
import React from 'react'

import { pad2, populated } from '@/blocks'
import { Body, Eyebrow, Heading, Lede, Section } from '@/components'
import type { Media, User } from '@/payload-types'

import { pageContext } from '../lib/context'
import { formatDate } from '../lib/format'
import { findPosts } from '../lib/queries'

/**
 * `/blog` — the journal index. Newest first, from the collection's own
 * `defaultSort: '-publishedAt'`; the route does not re-sort.
 *
 * Like `/work` this is a collection index with no `pages` document behind it, which is why
 * the nav stores it as a `custom` URL (labelled "Journal") and why its metadata is a static
 * export. `posts` is draft-enabled, so the same access-rule boundary applies: an anonymous
 * request sees published posts only, and no code here filters on `_status`.
 *
 * No taxonomy — the index is deliberately flat (ticket 08).
 *
 * ---------------------------------------------------------------------------
 * THE BYLINE IS INVISIBLE TO THE PUBLIC, AND THAT IS THE ACCESS MATRIX WORKING
 * ---------------------------------------------------------------------------
 * `posts.author` points at `users`, whose `read` rule is **`authenticated`** (see
 * `src/access/index.ts`). Under `overrideAccess: false` with no user, Payload therefore
 * declines to populate it and hands back the bare id — measured, not inferred:
 *
 *     GET /api/posts?depth=1   (anonymous)  →  "author": 4
 *
 * `populated()` turns that into `null`, so the byline is simply omitted rather than
 * rendered half-built. **Do not "fix" this with `overrideAccess: true`** — it would
 * expose every field on the user document, `email` and password `hash` included, to
 * anyone who can read a post.
 *
 * The real fix, if public bylines are wanted, is a schema change this ticket does not own:
 * point the byline at `team` (whose `read` is `anyone`) or store a plain author name on the
 * post. Recorded for whoever picks that up.
 */
export const metadata: Metadata = {
  description:
    'Notes from the studio on positioning, naming and design systems. Occasional, and about the work rather than about us.',
  title: 'Journal',
}

export default async function BlogIndexPage() {
  const context = await pageContext()
  const posts = await findPosts(context)

  return (
    <Section>
      <div className="flex items-baseline justify-between gap-4">
        <Eyebrow>Journal</Eyebrow>
        <Eyebrow as="span">{pad2(posts.length)}</Eyebrow>
      </div>

      <Heading as="h1" className="mt-6" size="h1">
        Written down so we stop repeating it.
      </Heading>

      <Lede className="mt-6 max-w-measure">
        Notes on the parts of the work that come up every week. No newsletter, no cadence.
      </Lede>

      {posts.length === 0 ? (
        <Body className="mt-14">Nothing published yet.</Body>
      ) : (
        <ul className="mt-14 border-t border-ink-800">
          {posts.map((post) => {
            const date = formatDate(post.publishedAt)
            // `author` and `heroImage` are both single relationships — ON DELETE SET NULL —
            // so a byline or an image can be gone while the post lives.
            const author = populated<User>(post.author)
            const image = populated<Media>(post.heroImage)

            return (
              <li className="border-b border-ink-800" key={post.id}>
                <NextLink
                  className="group grid gap-5 py-9 transition-colors md:grid-cols-12 md:gap-8"
                  href={`/blog/${post.slug}`}
                >
                  {image?.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- the seeded
                       placeholders are SVGs, which Next's optimiser rejects with a 400. */
                    <img
                      alt={image.alt || post.title}
                      className="aspect-[4/3] w-full bg-ink-850 object-cover md:col-span-3"
                      height={image.height ?? undefined}
                      src={image.url}
                      width={image.width ?? undefined}
                    />
                  ) : null}

                  <div className={image?.url ? 'md:col-span-9' : 'md:col-span-12'}>
                    <p className="flex flex-wrap items-baseline gap-x-3 text-small text-faint">
                      {date ? <time dateTime={date.dateTime}>{date.label}</time> : null}
                      {date && author?.name ? <span aria-hidden>·</span> : null}
                      {author?.name ? <span>{author.name}</span> : null}
                    </p>

                    <Heading
                      as="h2"
                      className="mt-4 transition-colors group-hover:text-signal"
                      size="h2"
                    >
                      {post.title}
                    </Heading>

                    {post.excerpt ? (
                      <Body className="mt-4 max-w-measure">{post.excerpt}</Body>
                    ) : null}
                  </div>
                </NextLink>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
