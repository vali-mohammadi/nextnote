import type { Block } from 'payload'

import { sectionHeadingFields } from '../../fields'
import { hybridSourceDescription, limitField } from '../sourcingFields'

/**
 * `servicesGrid` — the services section, in either approved treatment.
 *
 * **Hybrid sourcing**: `services` left empty means "show everything, newest ordering
 * rules apply, capped by `limit`". Populated means "show exactly these, in this order".
 * The behaviour is invisible without the admin description, so the description is
 * load-bearing, not decoration.
 */
export const ServicesGrid: Block = {
  slug: 'servicesGrid',
  interfaceName: 'ServicesGridBlock',
  labels: {
    plural: 'Services grids',
    singular: 'Services grid',
  },
  fields: [
    {
      name: 'variant',
      type: 'select',
      required: true,
      defaultValue: 'ledger',
      options: [
        { label: 'Ledger — numbered hairline rows', value: 'ledger' },
        { label: 'Grid — cards, two or three across', value: 'grid' },
      ],
    },
    ...sectionHeadingFields,
    {
      name: 'services',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      admin: {
        description: hybridSourceDescription('services'),
      },
    },
    limitField(6),
  ],
}
