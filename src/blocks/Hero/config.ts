import type { ArrayField, Block } from 'payload'

import { linkArray, metricArray } from '../../fields'

/**
 * The ledger of facts is only drawn by the `split` treatment, so hide it in the admin
 * when the editor picks `centred`. Built by spreading `metricArray` rather than
 * redeclaring the two metric fields — the shape has one home (`src/fields/metric.ts`).
 */
const facts = ((base: ArrayField): ArrayField => ({
  ...base,
  admin: {
    ...base.admin,
    condition: (_data, siblingData) => siblingData?.variant === 'split',
  },
}))(
  metricArray({
    name: 'facts',
    label: 'Facts',
    labels: { plural: 'Facts', singular: 'Fact' },
    description: 'The ledger beside the claim. Drawn by the split treatment only.',
    maxRows: 5,
  }),
)

/**
 * `hero` — the top of a page. Two approved treatments, no other layout control.
 *
 * `heading` is a **textarea**, not text: the display face is set at
 * `clamp(2.75rem, 8.5vw, 6.75rem)` with a 0.94 line-height, so where it wraps is an
 * editorial decision rather than something a max-width can be trusted with.
 */
export const Hero: Block = {
  slug: 'hero',
  interfaceName: 'HeroBlock',
  labels: {
    plural: 'Heroes',
    singular: 'Hero',
  },
  fields: [
    {
      name: 'variant',
      type: 'select',
      required: true,
      defaultValue: 'split',
      options: [
        { label: 'Split — the claim beside a ledger of facts', value: 'split' },
        { label: 'Centred — the sentence is the whole page', value: 'centred' },
      ],
      admin: {
        description: 'Both are approved. Centred suits a short page; split suits the homepage.',
      },
    },
    {
      name: 'eyebrow',
      type: 'text',
      admin: {
        description: 'Small line above the heading. Optional.',
      },
    },
    {
      name: 'heading',
      type: 'textarea',
      required: true,
      admin: {
        description:
          'Line breaks are honoured — break it where the display type should wrap. Wrap one word in *asterisks* to set that word in signal red.',
      },
    },
    {
      name: 'lede',
      type: 'textarea',
      admin: {
        description: 'One sentence under the claim. Optional.',
      },
    },
    linkArray({
      name: 'links',
      maxRows: 2,
      description: 'Up to two. The first is the accent button, the second the outlined one.',
    }),
    facts,
    {
      name: 'availability',
      type: 'text',
      admin: {
        description: 'One quiet line at the foot, e.g. "Two project slots open — March onward".',
      },
    },
  ],
}
