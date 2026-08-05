import type { TextField } from 'payload'

import { formatSlug } from '../hooks/formatSlug'

/**
 * The shared slug field: hand-typeable, but auto-derived from `sourceField` when left
 * blank. `unique` + `index` because every one of these is a route segment.
 *
 * Used by `pages`, `posts`, `services` (from `title`) and `caseStudies` (from `clientName`).
 */
export const slugField = (sourceField: string = 'title'): TextField => ({
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: `Leave blank to derive it from ${sourceField}. Typed values are slugified too.`,
  },
  hooks: {
    beforeValidate: [formatSlug(sourceField)],
  },
})
