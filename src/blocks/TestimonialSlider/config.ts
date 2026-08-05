import type { Block } from 'payload'

import { sectionHeadingFields } from '../../fields'
import { hybridSourceDescription, limitField } from '../sourcingFields'

/**
 * `testimonialSlider` — one quote at a time. Single-form: no variant.
 *
 * Hybrid sourcing, same rule as the other two: empty means show everything up to
 * `limit`, populated means show exactly these in this order.
 */
export const TestimonialSlider: Block = {
  slug: 'testimonialSlider',
  interfaceName: 'TestimonialSliderBlock',
  labels: {
    plural: 'Testimonial sliders',
    singular: 'Testimonial slider',
  },
  fields: [
    ...sectionHeadingFields,
    {
      name: 'testimonials',
      type: 'relationship',
      relationTo: 'testimonials',
      hasMany: true,
      admin: {
        description: hybridSourceDescription('testimonials'),
      },
    },
    limitField(4),
  ],
}
