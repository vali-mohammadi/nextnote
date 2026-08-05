import type { Metadata } from 'next'

import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { iconName, ordinal, pad2, RichText } from '@/blocks'
import { Body, Eyebrow, Heading, Icon, Lede, Link, Measure, Section } from '@/components'

import { buildContext, pageContext } from '../../lib/context'
import { documentMetadata, notFoundMetadata } from '../../lib/metadata'
import { LONG_FORM } from '../../lib/prose'
import { findService, findServices, slugParams } from '../../lib/queries'

/**
 * `/services/[slug]` — one discipline.
 *
 * `services` has no draft state, so this route is the simple case: `overrideAccess: false`
 * with the real user still matters (it is what makes the access rule run at all), but
 * every document is live and there is no version table in play.
 */

type RouteParams = { params: Promise<{ slug: string }> }

/**
 * Prerender all six. Anonymous by construction, which for this collection means "all of
 * them" — see `slugParams`.
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return slugParams(await buildContext(), 'services')
}

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params
  const service = await findService(await pageContext(), slug)

  if (!service) {
    return notFoundMetadata
  }

  return documentMetadata({
    // `blurb` is this collection's description fallback — see `src/fields/seo.ts`.
    fallbackDescription: service.blurb,
    fallbackTitle: service.title,
    seo: service.seo,
  })
}

export default async function ServicePage({ params }: RouteParams) {
  const { slug } = await params
  const context = await pageContext()

  // One list read serves both the lookup and the "other five" footer, and gives the
  // ordinal its denominator — cheaper than a find-by-slug plus a second list.
  const services = await findServices(context)
  const index = services.findIndex((candidate) => candidate.slug === slug)
  const service = index === -1 ? await findService(context, slug) : services[index]

  if (!service) {
    notFound()
  }

  const glyph = iconName(service.icon)
  const others = services.filter((candidate) => candidate.id !== service.id)

  return (
    <>
      <Section>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="flex items-center gap-3">
              {glyph ? <Icon className="text-signal" name={glyph} size={20} /> : null}
              <Eyebrow as="span">
                {index === -1
                  ? 'Service'
                  : `Service ${ordinal(index)} of ${pad2(services.length)}`}
              </Eyebrow>
            </div>

            <Heading as="h1" className="mt-8" size="h1">
              {service.title}
            </Heading>

            {service.blurb ? <Lede className="mt-8 max-w-measure">{service.blurb}</Lede> : null}
          </div>
        </div>
      </Section>

      {service.body ? (
        <Section rule>
          <Measure as="article">
            <RichText className={LONG_FORM} data={service.body} />
          </Measure>
        </Section>
      ) : null}

      <Section rule>
        <div className="flex flex-col gap-4 xs:flex-row xs:items-center">
          <Link href="/contact" variant="accent">
            Start a project
          </Link>
          <Link href="/work" variant="ghost">
            See the work
          </Link>
        </div>
      </Section>

      {others.length > 0 ? (
        <Section rule spacing="tight">
          <Eyebrow>The other {others.length}</Eyebrow>

          <ul className="mt-8 border-t border-ink-800">
            {others.map((other) => {
              const otherGlyph = iconName(other.icon)

              return (
                <li className="border-b border-ink-800" key={other.id}>
                  <NextLink
                    className="group grid gap-2 py-6 transition-colors hover:bg-ink-900 md:grid-cols-12 md:items-baseline md:gap-6"
                    href={`/services/${other.slug}`}
                  >
                    <span className="flex items-center gap-3 text-small text-faint md:col-span-1">
                      {otherGlyph ? <Icon name={otherGlyph} size={16} /> : null}
                    </span>
                    <Heading
                      as="h2"
                      className="transition-colors group-hover:text-signal md:col-span-4"
                      size="h3"
                    >
                      {other.title}
                    </Heading>
                    {other.blurb ? <Body className="text-small md:col-span-7">{other.blurb}</Body> : null}
                  </NextLink>
                </li>
              )
            })}
          </ul>
        </Section>
      ) : null}
    </>
  )
}
