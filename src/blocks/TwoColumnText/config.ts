import type { Block } from 'payload'

/**
 * `twoColumnText` — two columns of rich text under an optional heading. Single-form.
 *
 * Both columns are required: one filled column is a `twoColumnText` pretending to be a
 * prose block, and the layout reads as a mistake rather than a choice.
 */
export const TwoColumnText: Block = {
  slug: 'twoColumnText',
  interfaceName: 'TwoColumnTextBlock',
  labels: {
    plural: 'Two column texts',
    singular: 'Two column text',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      admin: {
        description: 'Optional. Sits above both columns.',
      },
    },
    {
      name: 'left',
      type: 'richText',
      required: true,
      label: 'Left column',
    },
    {
      name: 'right',
      type: 'richText',
      required: true,
      label: 'Right column',
    },
  ],
}
