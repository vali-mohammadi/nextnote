import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { populated, RichText } from '@/blocks'
import { Eyebrow, Heading, Lede, Link, Measure, Reveal, Section } from '@/components'
import type { Media, Team } from '@/payload-types'

import { buildContext, pageContext } from '../../lib/context'
import { formatDate } from '../../lib/format'
import { documentMetadata, notFoundMetadata } from '../../lib/metadata'
import { LONG_FORM } from '../../lib/prose'
import { findPost, slugParams } from '../../lib/queries'

/**
 * `/blog/[slug]` — one journal entry.
 *
 * The byline is a `team` document, not a `users` one, and that is what makes it visible to
 * an anonymous reader at all — see the long note in `../page.tsx`. Do not reach for
 * `overrideAccess: true` or a public `read` on `users` to render a name.
 */

type RouteParams = { params: Promise<{ slug: string }> }

/** The published posts. A draft post is reachable through preview only — see `slugParams`. */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return slugParams(await buildContext(), 'posts')
}

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params
  const post = await findPost(await pageContext(), slug)

  if (!post) {
    return notFoundMetadata
  }

  return documentMetadata({
    // `excerpt` is this collection's description fallback — see `src/fields/seo.ts`.
    fallbackDescription: post.excerpt,
    fallbackImage: post.heroImage,
    fallbackTitle: post.title,
    seo: post.seo,
  })
}

export default async function PostPage({ params }: RouteParams) {
  const { slug } = await params
  const context = await pageContext()
  const post = await findPost(context, slug)

  if (!post) {
    notFound()
  }

  const date = formatDate(post.publishedAt)
  const author = populated<Team>(post.author)
  const image = populated<Media>(post.heroImage)

  return (
    <>
      <Section>
        <Measure as="div">
          {/* Date · name in the eyebrow row, then the role on its own line in `signal` —
              the same accent `/about` gives a team member's role under their name. Keeping
              the role out of the tracked-out uppercase run stops a long title ("Founder and
              strategy director") from swamping the date it sits beside. */}
          <div className="flex flex-wrap items-baseline gap-x-3">
            {date ? (
              <Eyebrow as="span">
                <time dateTime={date.dateTime}>{date.label}</time>
              </Eyebrow>
            ) : null}
            {date && author?.name ? (
              <span aria-hidden className="text-eyebrow text-faint">
                ·
              </span>
            ) : null}
            {author?.name ? <Eyebrow as="span">{author.name}</Eyebrow> : null}
          </div>

          {author?.role ? <p className="mt-3 text-small text-signal">{author.role}</p> : null}

          <Heading as="h1" className="mt-8" size="h1">
            {post.title}
          </Heading>

          {post.excerpt ? <Lede className="mt-8">{post.excerpt}</Lede> : null}
        </Measure>

        {image?.url ? (
          /* eslint-disable-next-line @next/next/no-img-element -- SVG placeholders; see
             the note in `work/[slug]/page.tsx`. */
          <img
            alt={image.alt || post.title}
            className="mt-14 aspect-[16/9] w-full rounded-2xl border border-ink-800 bg-ink-850 object-cover"
            height={image.height ?? undefined}
            src={image.url}
            width={image.width ?? undefined}
          />
        ) : null}
      </Section>

      {post.content ? (
        <Section rule>
          {/* ONE reveal for the whole article — a reading surface enters as a unit and
              then stays still; individual paragraphs never animate (ticket 06). */}
          <Reveal>
            <Measure as="article">
              <RichText className={LONG_FORM} data={post.content} />
            </Measure>
          </Reveal>
        </Section>
      ) : null}

      <Section rule spacing="tight">
        <div className="flex flex-col gap-4 xs:flex-row xs:items-center">
          <Link href="/blog" variant="ghost">
            All journal entries
          </Link>
          <Link href="/contact" variant="quiet">
            Start a project &rarr;
          </Link>
        </div>
      </Section>
    </>
  )
}
