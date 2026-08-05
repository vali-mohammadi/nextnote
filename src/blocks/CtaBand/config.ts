import type { Block } from 'payload'

import { linkArray } from '../../fields'

/**
 * `ctaBand` — the statement close. Single-form: no variant, no background toggle (it is
 * always the elevated surface, which is what makes it read as the end of the page).
 */
export const CtaBand: Block = {
  slug: 'ctaBand',
  interfaceName: 'CtaBandBlock',
  labels: {
    plural: 'CTA bands',
    singular: 'CTA band',
  },
  fields: [
    {
      name: 'heading',
      type: 'textarea',
      required: true,
      admin: {
        description:
          'Line breaks are honoured. Wrap one word in *asterisks* to set that word in signal red.',
      },
    },
    {
      name: 'body',
      type: 'textarea',
      admin: {
        description: 'One or two sentences under the heading. Optional.',
      },
    },
    linkArray({
      name: 'links',
      maxRows: 2,
      description: 'Up to two. The first is the accent button, the second the outlined one.',
    }),
  ],
}
