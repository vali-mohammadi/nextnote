import type { FieldHook } from 'payload'

/**
 * Lowercase, strip punctuation, collapse whitespace/underscores to single hyphens.
 * Deliberately ASCII-only and dependency-free.
 */
export const slugify = (input: string): string =>
  input
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')

/**
 * Field-level `beforeValidate` hook for a `slug` field: auto-derive from `sourceField`
 * when the editor leaves it blank, and slugify whatever they typed when they don't.
 *
 * `sourceField` is `title` everywhere except `caseStudies`, which uses `clientName`.
 */
export const formatSlug =
  (sourceField: string): FieldHook =>
  ({ data, originalDoc, value }) => {
    if (typeof value === 'string' && value.trim().length > 0) {
      return slugify(value)
    }

    const fallback = data?.[sourceField] ?? originalDoc?.[sourceField]

    if (typeof fallback === 'string' && fallback.trim().length > 0) {
      return slugify(fallback)
    }

    return value
  }
