import type { Metadata } from 'next'

import NextLink from 'next/link'
import React from 'react'

import { pad2, populated } from '@/blocks'
import { Body, Eyebrow, Heading, Lede, Reveal, Section } from '@/components'
import type { Media, Team } from '@/payload-types'

import { pageContext } from '../lib/context'
import { formatDate } from '../lib/format'
import { SITE_OG_IMAGE } from '../lib/metadata'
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
 * THE BYLINE, AND WHY IT READS `Team` RATHER THAN `User`
 * ---------------------------------------------------------------------------
 * `posts.author` pointed at `users` until ticket 17. `users.read` is **`authenticated`**
 * (see `src/access/index.ts`), so under `overrideAccess: false` with no user Payload
 * declined to populate it and handed back the bare id — measured, not inferred:
 *
 *     GET /api/posts?depth=1   (anonymous, before)  →  "author": 4
 *     GET /api/posts?depth=1   (anonymous, after)   →  "author": { "name": "…", … }
 *
 * `populated()` turned that bare id into `null`, so the public site rendered no byline at
 * all. The fix was the relation, not the access rule: `team.read` is `anyone`, and a
 * byline on an agency site means a team member. **Do not "fix" a missing byline with
 * `overrideAccess: true` or a public `read` on `users`** — either publishes `email` and
 * the password `hash` to anyone who can read a post.
 *
 * `author` is still nullable here: single relationships are ON DELETE SET NULL, so a
 * removed team member leaves the post standing with no byline rather than orphaning it.
 */
/**
 * `openGraph` is restated rather than inherited: Next merges metadata shallowly, so
 * WITHOUT this key the route would inherit the layout's whole `openGraph` object — the
 * site og:title under a "Journal" page title. Restating it means restating the image and
 * siteName too, since the layout's are replaced along with the rest.
 */
const BLOG_DESCRIPTION =
  'Notes from the studio on positioning, naming and design systems. Occasional, and about the work rather than about us.'

export const metadata: Metadata = {
  description: BLOG_DESCRIPTION,
  openGraph: {
    description: BLOG_DESCRIPTION,
    images: [SITE_OG_IMAGE],
    siteName: 'Halyard',
    title: 'Journal — Halyard',
    type: 'website',
  },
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
        /* The same listing grammar as `/work` and the `/` index rows (ticket 08, M2):
           rows cascade in at the house 60ms step, the row surface lifts to ink-900 on
           hover AND focus, and the title's signal commit has its focus twin. The
           surface fills the cell between the row's own hairlines exactly. */
        <Reveal as="ul" className="mt-14 border-t border-ink-800" stagger={60}>
          {posts.map((post) => {
            const date = formatDate(post.publishedAt)
            // `author` and `heroImage` are both single relationships — ON DELETE SET NULL —
            // so a byline or an image can be gone while the post lives.
            const author = populated<Team>(post.author)
            const image = populated<Media>(post.heroImage)

            return (
              <li className="border-b border-ink-800" key={post.id}>
                <NextLink
                  className="group grid gap-5 py-9 transition-colors hover:bg-ink-900 focus-visible:bg-ink-900 md:grid-cols-12 md:gap-8"
                  href={`/blog/${post.slug}`}
                >
                  {image?.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- the seeded
                       placeholders are SVGs, which Next's optimiser rejects with a 400. */
                    <img
                      alt={image.alt || post.title}
                      className="aspect-[4/3] w-full rounded-lg bg-ink-850 object-cover md:col-span-3"
                      height={image.height ?? undefined}
                      src={image.url}
                      width={image.width ?? undefined}
                    />
                  ) : null}

                  <div className={image?.url ? 'md:col-span-9' : 'md:col-span-12'}>
                    {/* Date · name · role, in the row's own faint small type. The name
                        steps up one tone to `muted` so the person reads as the subject of
                        the line rather than as more metadata; the role stays faint. Same
                        `·` separator the post page and `/work` use. */}
                    <p className="flex flex-wrap items-baseline gap-x-3 text-small text-faint">
                      {date ? <time dateTime={date.dateTime}>{date.label}</time> : null}
                      {date && author?.name ? <span aria-hidden>·</span> : null}
                      {author?.name ? <span className="text-muted">{author.name}</span> : null}
                      {author?.name && author.role ? <span aria-hidden>·</span> : null}
                      {author?.role ? <span>{author.role}</span> : null}
                    </p>

                    <Heading
                      as="h2"
                      className="mt-4 transition-colors group-hover:text-signal group-focus-visible:text-signal"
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
        </Reveal>
      )}
    </Section>
  )
}
