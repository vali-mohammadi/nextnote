import type { CollectionConfig } from 'payload'

import { authenticated, publishedOrAuthenticated } from '../access'
import { metricArray, orderField, seoTab, slugField } from '../fields'
import { revalidateCaseStudy, revalidateCaseStudyDelete } from '../hooks/revalidate'
import { generatePreviewPath } from './paths'

export const CaseStudies: CollectionConfig = {
  // Slug is camelCase to match the brief and the rest of this effort's vocabulary, so
  // the API route is /api/caseStudies. It snake_cases to `case_studies` either way, so
  // the table names are identical to a kebab-case slug's.
  slug: 'caseStudies',
  labels: {
    singular: 'Case study',
    plural: 'Case studies',
  },
  admin: {
    useAsTitle: 'clientName',
    defaultColumns: ['clientName', 'industry', 'order', '_status', 'updatedAt'],
    // See Pages.ts on why both of these exist and why their signatures differ.
    livePreview: {
      url: ({ data }) => generatePreviewPath({ collection: 'caseStudies', slug: data?.slug }),
    },
    preview: (doc) => generatePreviewPath({ collection: 'caseStudies', slug: doc?.slug }),
  },
  // `/work/<slug>` and `/work`, plus every route — a `caseStudyShowcase` block puts case
  // studies on `/` and `/services`, and an editor can add one to any page.
  hooks: {
    afterChange: [revalidateCaseStudy],
    afterDelete: [revalidateCaseStudyDelete],
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  // See Pages.ts on why `schedulePublish` stays off.
  versions: {
    drafts: true,
  },
  defaultSort: ['order', 'createdAt'],
  fields: [
    {
      name: 'clientName',
      type: 'text',
      required: true,
    },
    slugField('clientName'),
    orderField,
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'industry',
              type: 'text',
            },
            {
              name: 'summary',
              type: 'textarea',
              admin: {
                description: 'Shown on the /work index. Also the SEO description fallback.',
              },
            },
            {
              name: 'heroImage',
              type: 'upload',
              relationTo: 'media',
            },
            // Exactly three, per the brief — enforced with minRows/maxRows on the shared
            // `metric` array rather than three hand-declared field pairs.
            metricArray({
              name: 'results',
              label: 'Result metrics',
              labels: { singular: 'Result', plural: 'Results' },
              description: 'Exactly three. Values are free text, so "3.4×" and "+40%" both work.',
              minRows: 3,
              maxRows: 3,
              required: true,
            }),
            {
              name: 'body',
              type: 'richText',
            },
            {
              name: 'relatedServices',
              type: 'relationship',
              relationTo: 'services',
              hasMany: true,
              admin: {
                description: 'Which services this engagement drew on.',
              },
            },
          ],
        },
        seoTab,
      ],
    },
  ],
}
