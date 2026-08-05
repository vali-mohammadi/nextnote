import type { NumberField } from 'payload'

/**
 * The **config half** of hybrid sourcing. Deliberately separate from `sourcing.ts`:
 * that file imports `@payload-config` to run the automatic query, and a block config
 * importing it would close a cycle (config → block config → sourcing → config).
 * Nothing in this file may import Payload runtime.
 *
 * ---
 *
 * Hybrid sourcing, settled in ticket 08: `servicesGrid`, `caseStudyShowcase` and
 * `testimonialSlider` each take an **optional** `hasMany` relationship.
 *
 *   * left EMPTY     → the block pulls everything itself, capped by `limit`
 *   * POPULATED      → exactly those documents, in that order, `limit` ignored
 *
 * The reason it is hybrid rather than curated-only is null-safety, not convenience:
 * single relationships are `ON DELETE SET NULL` and `hasMany` rows are cascaded out of
 * `pages_rels`, so a curated-only list silently shrinks as documents are deleted. An
 * emptied list degrades to "show everything" instead of to an empty section.
 */

/** The admin description that makes the empty-means-everything rule visible. */
export const hybridSourceDescription = (plural: string): string =>
  `Leave empty to show all ${plural}, capped by the limit below. Pick some to show exactly those, in this order.`

/**
 * `limit` — how many to pull in the automatic case. Ignored when the editor curated a
 * list, which is why the description says so.
 */
export const limitField = (defaultValue: number): NumberField => ({
  name: 'limit',
  type: 'number',
  defaultValue,
  min: 1,
  max: 24,
  admin: {
    description: 'How many to show when the list above is empty. Ignored when you pick your own.',
    step: 1,
  },
})
