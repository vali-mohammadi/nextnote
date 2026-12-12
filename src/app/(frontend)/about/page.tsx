import type { Metadata } from 'next'

import { notFound } from 'next/navigation'
import React from 'react'

import { populated, RenderBlocks } from '@/blocks'
import { Body, Eyebrow, Heading, Section } from '@/components'
import type { Media, Team } from '@/payload-types'

import { splitAtClosingBlock } from '../lib/compose'
import { pageContext } from '../lib/context'
import { documentMetadata, notFoundMetadata } from '../lib/metadata'
import { findPage, findTeam } from '../lib/queries'

/**
 * `/about` — the one **hybrid** route among the four page documents.
 *
 * Its `layout` renders through `RenderBlocks` exactly like the homepage, and the team grid
 * is rendered **directly from the `team` collection by this route**. That is not a
 * shortcut: there is deliberately no `team` block among the nine (the brief's block list
 * is explicit and excludes one), so the five seeded bios have nowhere else to appear. Only
 * the homepage is required to be *entirely* block-composed.
 *
 * The grid sits above the page's closing block — see `splitAtClosingBlock` for why, and
 * for the one visual consequence that costs.
 */
const ABOUT_SLUG = 'about'

export async function generateMetadata(): Promise<Metadata> {
  const page = await findPage(await pageContext(), ABOUT_SLUG)

  if (!page) {
    return notFoundMetadata
  }

  return documentMetadata({ fallbackTitle: page.title, seo: page.seo })
}

export default async function AboutPage() {
  const context = await pageContext()
  const [page, team] = await Promise.all([findPage(context, ABOUT_SLUG), findTeam(context)])

  if (!page) {
    notFound()
  }

  const { closing, lead } = splitAtClosingBlock(page.layout)

  return (
    <>
      <RenderBlocks blocks={lead} draft={context.draft} user={context.user} />

      {team.length > 0 ? <TeamGrid team={team} /> : null}

      <RenderBlocks blocks={closing} draft={context.draft} user={context.user} />
    </>
  )
}

/**
 * The team, read straight from the collection.
 *
 * `team` has no drafts and no route of its own, so there is no slug to link to and no SEO
 * tab — a name, a role, a bio and a headshot is the whole document. Built from the same
 * primitives a block would use, so it sits in the stack without looking like an exception.
 */
function TeamGrid({ team }: { team: Team[] }) {
  return (
    <Section rule>
      <div className="flex items-baseline justify-between gap-4">
        <Eyebrow>The five</Eyebrow>
        <Eyebrow as="span">Copenhagen &amp; London</Eyebrow>
      </div>

      <Heading as="h2" className="mt-6" size="h2">
        The people you meet are the people who do the work.
      </Heading>

      <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((member) => {
          // `headshot` is ON DELETE SET NULL, so it can be gone while the person remains.
          const headshot = populated<Media>(member.headshot)

          return (
            <li key={member.id}>
              {headshot?.url ? (
                /* eslint-disable-next-line @next/next/no-img-element -- the seeded
                   headshots are SVG placeholders, which Next's image optimiser answers
                   400 on. Same reason the blocks use a plain <img>. */
                <img
                  alt={headshot.alt || member.name}
                  className="aspect-square w-full rounded-xl bg-ink-850 object-cover"
                  height={headshot.height ?? undefined}
                  src={headshot.url}
                  width={headshot.width ?? undefined}
                />
              ) : null}

              <Heading as="h3" className={headshot?.url ? 'mt-6' : undefined} size="h3">
                {member.name}
              </Heading>

              {member.role ? (
                <p className="mt-1 text-small text-signal">{member.role}</p>
              ) : null}

              {member.bio ? <Body className="mt-4 text-small">{member.bio}</Body> : null}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
