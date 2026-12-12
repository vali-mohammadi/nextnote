import type { Metadata } from 'next'

import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { iconName, ordinal, populated, RichText } from '@/blocks'
import { Body, Eyebrow, Heading, Icon, Lede, Link, Measure, Reveal, Section } from '@/components'
import type { Media, Service } from '@/payload-types'

import { buildContext, pageContext } from '../../lib/context'
import { documentMetadata, notFoundMetadata } from '../../lib/metadata'
import { LONG_FORM } from '../../lib/prose'
import { findCaseStudy, slugParams } from '../../lib/queries'

/**
 * `/work/[slug]` — one engagement: the three result metrics with real hierarchy, the
 * write-up, and the services it drew on.
 */

type RouteParams = { params: Promise<{ slug: string }> }

/**
 * The four **published** case studies. `slugParams` reads anonymously, so the seeded
 * `sundgren` draft gets no prerendered path — it is reachable only through draft preview,
 * where `dynamicParams` (default `true`) renders it on demand.
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return slugParams(await buildContext(), 'caseStudies')
}

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params
  const caseStudy = await findCaseStudy(await pageContext(), slug)

  if (!caseStudy) {
    return notFoundMetadata
  }

  return documentMetadata({
    // On this collection the title fallback is `clientName`, not `title` — the document
    // has no `title` field at all. `summary` is the description fallback.
    fallbackDescription: caseStudy.summary,
    fallbackImage: caseStudy.heroImage,
    fallbackTitle: caseStudy.clientName,
    seo: caseStudy.seo,
  })
}

export default async function CaseStudyPage({ params }: RouteParams) {
  const { slug } = await params
  const context = await pageContext()
  const caseStudy = await findCaseStudy(context, slug)

  if (!caseStudy) {
    notFound()
  }

  // Both are relationships that survive their target's deletion (`ON DELETE SET NULL` for
  // the upload, a cascaded `_rels` row for the list), so both can be absent or arrive as
  // bare ids at a shallow depth. `populated` is the same narrowing the blocks use.
  const image = populated<Media>(caseStudy.heroImage)
  const results = caseStudy.results ?? []
  const services = (caseStudy.relatedServices ?? []).flatMap((entry) => {
    const service = populated<Service>(entry)

    return service ? [service] : []
  })

  return (
    <>
      <Section>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-9">
            {caseStudy.industry ? <Eyebrow>{caseStudy.industry}</Eyebrow> : null}

            <Heading as="h1" className={caseStudy.industry ? 'mt-8' : undefined} size="display">
              {caseStudy.clientName}
            </Heading>

            {caseStudy.summary ? (
              <Lede className="mt-9 max-w-measure">{caseStudy.summary}</Lede>
            ) : null}
          </div>
        </div>

        {image?.url ? (
          /* eslint-disable-next-line @next/next/no-img-element -- the seeded placeholders
             are SVGs and Next's optimiser answers 400 on those unless `dangerouslyAllowSVG`
             is set. The blocks use a plain <img> for the same reason; the site is
             consistent about it. Intrinsic size comes from the media document, so the
             layout reserves the space and does not shift on load. */
          <img
            alt={image.alt || caseStudy.clientName}
            className="mt-14 aspect-[16/9] w-full rounded-2xl border border-ink-800 bg-ink-850 object-cover"
            height={image.height ?? undefined}
            src={image.url}
            width={image.width ?? undefined}
          />
        ) : null}
      </Section>

      {/* ---- the three metrics: the hierarchy is value → label → ordinal ---- */}
      {results.length > 0 ? (
        <Section rule spacing="tight">
          <Eyebrow>What changed</Eyebrow>

          <dl className="mt-8 grid gap-x-8 md:grid-cols-3">
            {results.map((result, index) => (
              /* Keyed on the label, never on `result.id`: an array row under versions
                 carries a different id shape than a live row. */
              <div className="border-t border-ink-700 py-8" key={`${index}-${result.label}`}>
                {/* The ordinal lives INSIDE the <dd> (ticket 08, M7): a `<div>` child of a
                    <dl> may contain only dt/dd content, so a bare span here made the list
                    ill-formed — screen readers could mis-pair term and definition, and
                    Lighthouse's `definition-list` audit failed on it. `aria-hidden`
                    keeps it decorative; `block` + the moved `mt-4` keep the rendered
                    ordinal → value → label stack identical. */}
                <dd>
                  <span aria-hidden className="block text-eyebrow text-faint tabular-nums">
                    {ordinal(index)}
                  </span>
                  <Heading as="span" className="mt-4 block text-signal" size="h1">
                    {result.value}
                  </Heading>
                </dd>
                <dt className="mt-3 text-small text-faint">{result.label}</dt>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}

      {caseStudy.body ? (
        <Section rule>
          {/* ONE reveal for the whole write-up — a reading surface enters as a unit and
              then stays still; individual paragraphs never animate (ticket 06). */}
          <Reveal>
            <Measure as="article">
              <RichText className={LONG_FORM} data={caseStudy.body} />
            </Measure>
          </Reveal>
        </Section>
      ) : null}

      {services.length > 0 ? (
        <Section rule spacing="tight">
          <Eyebrow>What it drew on</Eyebrow>

          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const glyph = iconName(service.icon)

              return (
                <li className="rounded-xl border border-ink-800 bg-ink-900" key={service.id}>
                  <NextLink
                    className="group flex h-full flex-col gap-3 p-6 transition-colors hover:bg-ink-900"
                    href={`/services/${service.slug}`}
                  >
                    {glyph ? (
                      <Icon
                        className="text-faint transition-colors group-hover:text-signal"
                        name={glyph}
                        size={20}
                      />
                    ) : null}
                    <Heading
                      as="h2"
                      className="transition-colors group-hover:text-signal"
                      size="h3"
                    >
                      {service.title}
                    </Heading>
                    {service.blurb ? (
                      <Body className="text-small">{service.blurb}</Body>
                    ) : null}
                  </NextLink>
                </li>
              )
            })}
          </ul>
        </Section>
      ) : null}

      <Section rule spacing="tight">
        <div className="flex flex-col gap-4 xs:flex-row xs:items-center">
          <Link href="/contact" variant="accent">
            Start a project
          </Link>
          <Link href="/work" variant="ghost">
            All work
          </Link>
        </div>
      </Section>
    </>
  )
}
