import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { populated, RichText } from '@/blocks'
import { Eyebrow, Heading, Lede, Link, Measure, Section } from '@/components'
import type { Media, User } from '@/payload-types'

import { buildContext, pageContext } from '../../lib/context'
import { formatDate } from '../../lib/format'
import { documentMetadata, notFoundMetadata } from '../../lib/metadata'
import { LONG_FORM } from '../../lib/prose'
import { findPost, slugParams } from '../../lib/queries'

/**
 * `/blog/[slug]` — one journal entry.
 *
 * The byline resolves to `null` for anonymous readers because `users.read` is
 * `authenticated` — see the long note in `../page.tsx`. It appears in draft preview, where
 * there is a real user. Do not reach for `overrideAccess: true` to force it.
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
  const author = populated<User>(post.author)
  const image = populated<Media>(post.heroImage)

  return (
    <>
      <Section>
        <Measure as="div">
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
            className="mt-14 aspect-[16/9] w-full bg-ink-850 object-cover"
            height={image.height ?? undefined}
            src={image.url}
            width={image.width ?? undefined}
          />
        ) : null}
      </Section>

      {post.content ? (
        <Section rule>
          <Measure as="article">
            <RichText className={LONG_FORM} data={post.content} />
          </Measure>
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
