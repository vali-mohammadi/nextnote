import type { Block } from 'payload'

import { metricArray } from '../../fields'

/**
 * `statsBand` — two to four numbers, set large. Single-form: no variant.
 *
 * Uses the shared `metric` shape, so a value is **free text**: `3.4×`, `+40%` and
 * `£2.1m` all work, which a number-plus-unit pair could not express.
 */
export const StatsBand: Block = {
  slug: 'statsBand',
  interfaceName: 'StatsBandBlock',
  labels: {
    plural: 'Stats bands',
    singular: 'Stats band',
  },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      admin: {
        description: 'Small line above the numbers. Optional.',
      },
    },
    metricArray({
      name: 'stats',
      label: 'Stats',
      labels: { plural: 'Stats', singular: 'Stat' },
      description: 'Two to four. Any more and none of them land.',
      minRows: 2,
      maxRows: 4,
      required: true,
    }),
  ],
}
