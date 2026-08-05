import type { Field } from 'payload'

/**
 * The `sectionHeading` trio from ticket 08 — reused by the section-level blocks
 * (`servicesGrid`, `caseStudyShowcase`, `testimonialSlider`, `faq`) rather than
 * redeclared in each. Blocks themselves are ticket 11; this lives here so the shape
 * has one home.
 *
 * Stored flat on the block's own table (`eyebrow`, `heading`, `subheading` columns).
 */
export const sectionHeadingFields: Field[] = [
  {
    name: 'eyebrow',
    type: 'text',
    admin: {
      description: 'Small line above the heading. Optional.',
    },
  },
  {
    name: 'heading',
    type: 'text',
    required: true,
  },
  {
    name: 'subheading',
    type: 'textarea',
  },
]
