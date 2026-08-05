import type { NumberField } from 'payload'

/**
 * Manual index ordering for `services` and `caseStudies` — both sort
 * `['order', 'createdAt']` ascending (see each collection's `defaultSort`).
 *
 * `posts` deliberately has no `order`; it sorts by `-publishedAt`.
 */
export const orderField: NumberField = {
  name: 'order',
  type: 'number',
  defaultValue: 0,
  admin: {
    position: 'sidebar',
    step: 1,
    description: 'Lower numbers come first on the index page. Ties fall back to creation date.',
  },
}
