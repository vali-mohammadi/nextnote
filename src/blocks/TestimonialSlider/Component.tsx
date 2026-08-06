import React from 'react'

import { Heading, Link, Section } from '@/components'
import type { Testimonial, TestimonialSliderBlock } from '@/payload-types'

import { SectionHeading } from '../SectionHeading'
import { populated, sourceTestimonials } from '../sourcing'
import type { BlockProps } from '../types'
import { TestimonialCarousel } from './Carousel'

/**
 * `testimonialSlider` — one quote at a time. No variant.
 *
 * Server component. It sources the quotes, renders each slide to HTML here, and hands
 * the finished nodes to a client component that owns nothing but the active index. With
 * a single testimonial it skips the client component entirely.
 */
export async function TestimonialSlider({
  block,
  context,
}: BlockProps<TestimonialSliderBlock>) {
  const testimonials = await sourceTestimonials(block, context)

  if (testimonials.length === 0) {
    return null
  }

  const slides = testimonials.map((testimonial) => (
    <Slide key={testimonial.id} testimonial={testimonial} />
  ))

  return (
    <Section rule={context.index > 0}>
      <SectionHeading
        eyebrow={block.eyebrow}
        heading={block.heading}
        subheading={block.subheading}
      />

      <div className="mt-14">
        {slides.length === 1 ? (
          slides[0]
        ) : (
          <TestimonialCarousel
            labels={testimonials.map((testimonial) => testimonial.authorName)}
            slides={slides}
          />
        )}
      </div>
    </Section>
  )
}

/** One quote, entirely server-rendered. */
function Slide({ testimonial }: { testimonial: Testimonial }) {
  // `relatedCaseStudy` is a single relationship: ON DELETE SET NULL, so it can be gone.
  const caseStudy = populated(testimonial.relatedCaseStudy)

  const attribution = [testimonial.authorRole, testimonial.company].filter(Boolean).join(', ')

  return (
    <figure className="max-w-4xl">
      <blockquote>
        <Heading as="p" size="h2">
          &ldquo;{testimonial.quote}&rdquo;
        </Heading>
      </blockquote>

      <figcaption className="mt-9 text-small">
        <span className="text-paper">{testimonial.authorName}</span>
        {attribution ? <span className="text-faint">{` — ${attribution}`}</span> : null}
      </figcaption>

      {caseStudy?.slug ? (
        <Link className="mt-5" href={`/work/${caseStudy.slug}`} variant="quiet">
          {/* Explicit {' '} after the expression: SWC's JSX transform eats a plain
              space there (measured in the flight payload: "Meridian","case study" —
              rendered "Meridiancase study"). Same workaround as CaseStudyShowcase. */}
          Read the {caseStudy.clientName}
          {' '}case study &rarr;
        </Link>
      ) : null}
    </figure>
  )
}
