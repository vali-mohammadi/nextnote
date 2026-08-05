import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '../access'

export const Testimonials: CollectionConfig = {
  slug: 'testimonials',
  labels: {
    singular: 'Testimonial',
    plural: 'Testimonials',
  },
  admin: {
    useAsTitle: 'authorName',
    defaultColumns: ['authorName', 'company', 'relatedCaseStudy', 'updatedAt'],
  },
  // No drafts and no route of its own, so no SEO tab either (ticket 08).
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'quote',
      type: 'textarea',
      required: true,
      admin: {
        description: 'No surrounding quote marks — the component adds them.',
      },
    },
    {
      name: 'authorName',
      type: 'text',
      required: true,
    },
    {
      name: 'authorRole',
      type: 'text',
    },
    {
      name: 'company',
      type: 'text',
    },
    {
      name: 'relatedCaseStudy',
      type: 'relationship',
      relationTo: 'caseStudies',
      admin: {
        description:
          'Optional. Single relationships are ON DELETE SET NULL, so renderers must tolerate null here.',
      },
    },
  ],
}
