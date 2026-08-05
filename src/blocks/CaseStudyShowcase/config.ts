import type { Block } from 'payload'

import { sectionHeadingFields } from '../../fields'
import { hybridSourceDescription, limitField } from '../sourcingFields'

/**
 * `caseStudyShowcase` — selected work, in either approved treatment.
 *
 * The slug is the longest in the set: `_pages_v_blocks_case_study_showcase` is 35 of
 * Payload's hard 63-char identifier budget, and its widest index
 * (`…_parent_id_idx`) lands at 49. **Do not add a nested array to this block** without
 * re-counting — that is where the budget runs out, and it is a hard crash at init, not
 * a warning.
 */
export const CaseStudyShowcase: Block = {
  slug: 'caseStudyShowcase',
  interfaceName: 'CaseStudyShowcaseBlock',
  labels: {
    plural: 'Case study showcases',
    singular: 'Case study showcase',
  },
  fields: [
    {
      name: 'variant',
      type: 'select',
      required: true,
      defaultValue: 'index',
      options: [
        { label: 'Index — full-bleed hairline rows', value: 'index' },
        { label: 'Cards — a two-across grid with images', value: 'cards' },
      ],
    },
    ...sectionHeadingFields,
    {
      name: 'caseStudies',
      type: 'relationship',
      relationTo: 'caseStudies',
      hasMany: true,
      admin: {
        description: hybridSourceDescription('case studies'),
      },
    },
    limitField(4),
  ],
}
