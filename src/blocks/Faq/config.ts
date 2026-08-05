import type { Block } from 'payload'

import { sectionHeadingFields } from '../../fields'

/**
 * `faq` — questions and answers. Single-form: no variant.
 *
 * Rendered as native `<details>`/`<summary>`, so this block ships **no client
 * JavaScript** — same idiom as the header's mobile disclosure.
 */
export const Faq: Block = {
  slug: 'faq',
  interfaceName: 'FaqBlock',
  labels: {
    plural: 'FAQs',
    singular: 'FAQ',
  },
  fields: [
    ...sectionHeadingFields,
    {
      name: 'items',
      type: 'array',
      minRows: 2,
      labels: { plural: 'Questions', singular: 'Question' },
      admin: {
        initCollapsed: false,
        description: 'Two at minimum — one question is not a list.',
      },
      fields: [
        {
          name: 'question',
          type: 'text',
          required: true,
        },
        {
          name: 'answer',
          type: 'richText',
          required: true,
        },
      ],
    },
  ],
}
