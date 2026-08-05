import React from 'react'

import {
  Accent,
  Body,
  Container,
  Eyebrow,
  Heading,
  Icon,
  type IconName,
  Lede,
  Link,
  Measure,
  Section,
} from '@/components'

/**
 * TEMPORARY — a design-system reference page, not the real homepage.
 *
 * Ticket 11 replaces this with the block-composed `home` page looked up from
 * Payload. It exists now for two reasons: it is the fixture the 375px
 * zero-overflow check was measured against, and it shows later tickets what each
 * primitive looks like in use. Every layout here comes from the approved
 * prototype (07-visual-direction.html) — split hero, ledger services, index
 * rows, statement CTA.
 *
 * It deliberately does NOT touch Payload: none of the collections or globals it
 * would read exist yet.
 */

const FACTS: { accent?: boolean; label: string; value: string }[] = [
  { label: 'Established', value: '2014' },
  { label: 'Studio', value: 'Copenhagen · London' },
  { label: 'Engagements', value: '8–14 weeks' },
  { accent: true, label: 'Availability', value: 'March onward' },
]

const SERVICES: { body: string; icon: IconName; title: string }[] = [
  {
    body: 'We find the one true sentence about your company, then we make everything else agree with it.',
    icon: 'compass',
    title: 'Positioning',
  },
  {
    body: 'Names are cheap to change now and expensive to change later. We do it once, properly.',
    icon: 'type',
    title: 'Naming',
  },
  {
    body: 'Not a logo. The whole apparatus — type, colour, voice, and the rules that stop it drifting.',
    icon: 'layers',
    title: 'Brand identity',
  },
  {
    body: "Interfaces that don't need a tour. If it needs onboarding, we didn't finish.",
    icon: 'pen-tool',
    title: 'Product design',
  },
  {
    body: 'Fewer decisions, made better, reused everywhere. It pays for itself by the third screen.',
    icon: 'layout-grid',
    title: 'Design systems',
  },
  {
    body: 'Fast, legible, and editable by the people who own the words.',
    icon: 'monitor',
    title: 'Websites',
  },
]

const WORK: { metric: string; sector: string; summary: string; title: string; unit: string }[] = [
  {
    metric: '+64%',
    sector: 'Industrial',
    summary: 'Eighty years of craft, hidden by the website.',
    title: 'Ostgard',
    unit: 'enquiries',
  },
  {
    metric: '2.4×',
    sector: 'Fintech',
    summary: 'Six value propositions became one.',
    title: 'Northwind',
    unit: 'trial-to-paid',
  },
  {
    metric: '+38%',
    sector: 'Logistics',
    summary: 'Eleven weeks on the category before we drew anything.',
    title: 'Harbor',
    unit: 'win rate',
  },
]

export default function HomePage() {
  return (
    <>
      {/* ---- hero: the "split" treatment ---- */}
      <Section>
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <Eyebrow>Brand · Product · Digital strategy</Eyebrow>
            <Heading as="h1" className="mt-8" size="display">
              You already have the thing. We make it <Accent>legible</Accent>.
            </Heading>
            <Lede className="mt-9 max-w-md">
              If your strategy needs a glossary, it isn&rsquo;t one.
            </Lede>
            <div className="mt-11 flex flex-col items-start gap-4 xs:flex-row xs:items-center">
              <Link className="w-full justify-center xs:w-auto" href="/contact" variant="accent">
                Start a project
              </Link>
              <Link className="w-full justify-center xs:w-auto" href="/work" variant="ghost">
                See the work
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <dl className="text-small">
              {FACTS.map((fact) => (
                <div
                  className="flex justify-between gap-4 border-t border-ink-800 py-4"
                  key={fact.label}
                >
                  <dt className="text-faint">{fact.label}</dt>
                  <dd className={fact.accent ? 'text-right text-signal' : 'text-right'}>
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Section>

      {/* ---- services: the "ledger" treatment ---- */}
      <Section rule>
        <div className="flex items-baseline justify-between gap-4 border-b border-ink-800 pb-5">
          <Eyebrow>Services</Eyebrow>
          <Eyebrow>Six</Eyebrow>
        </div>

        <ol>
          {SERVICES.map((service, index) => (
            <li className="border-b border-ink-800" key={service.title}>
              <div className="grid gap-3 py-8 md:grid-cols-12 md:items-baseline md:gap-6">
                <span className="flex items-center gap-3 text-small text-faint md:col-span-2">
                  <Icon name={service.icon} size={18} />
                  {String(index + 1).padStart(2, '0')}
                </span>
                <Heading as="h3" className="md:col-span-4" size="h2">
                  {service.title}
                </Heading>
                <Body className="md:col-span-6">{service.body}</Body>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {/* ---- selected work: the "index" treatment, full-bleed hairline rows ---- */}
      <Section contained={false} rule spacing="none">
        <Container className="flex items-baseline justify-between gap-4 pt-section-tight pb-5">
          <Eyebrow>Selected work</Eyebrow>
          <Eyebrow>2019 &mdash; 2026</Eyebrow>
        </Container>

        <div className="border-t border-ink-800">
          {WORK.map((entry) => (
            <div className="border-b border-ink-800" key={entry.title}>
              <Container className="grid gap-2 py-9 md:grid-cols-12 md:items-baseline md:gap-6">
                <Heading as="h3" className="md:col-span-4" size="h1">
                  {entry.title}
                </Heading>
                <p className="text-small text-faint md:col-span-2">{entry.sector}</p>
                <Body className="md:col-span-4">{entry.summary}</Body>
                <p className="text-small md:col-span-2 md:text-right">
                  <span className="text-signal">{entry.metric}</span>{' '}
                  <span className="text-faint">{entry.unit}</span>
                </p>
              </Container>
            </div>
          ))}
        </div>

        <Container className="py-section-tight">
          <Link href="/work" variant="quiet">
            All work &rarr;
          </Link>
        </Container>
      </Section>

      {/* ---- CTA band: the "statement" treatment, at the prose measure ---- */}
      <Section className="bg-ink-900" rule>
        <Measure className="text-center">
          <Heading as="h2" size="h1">
            Two project slots open &mdash; March onward.
          </Heading>
          <Lede className="mt-6">
            Most brand problems are comprehension problems. We start there, and we don&rsquo;t hand
            you a glossary.
          </Lede>
          <div className="mt-10 flex flex-col items-center gap-4 xs:flex-row xs:justify-center">
            <Link className="w-full justify-center xs:w-auto" href="/contact" variant="accent">
              Start a project
            </Link>
            {/* /admin lives in the other root layout: a plain <a> forces the full
                document load, so the frontend stylesheet is never carried over. */}
            <Link
              className="w-full justify-center xs:w-auto"
              external
              href="/admin"
              variant="ghost"
            >
              Admin panel
            </Link>
          </div>
        </Measure>
      </Section>
    </>
  )
}
