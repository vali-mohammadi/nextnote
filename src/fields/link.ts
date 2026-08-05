import type { ArrayField, Field, GroupField } from 'payload'

/**
 * The collections a `link` may point at internally — the four with routes of their own.
 * Polymorphic, so the frontend resolver must switch on `relationTo`.
 */
export const linkReferenceCollections = ['pages', 'posts', 'caseStudies', 'services'] as const

/**
 * `link` — the second of the two shared shapes from ticket 08.
 *
 * `{ label, type: reference|custom, reference, url, newTab }`. `reference` is a
 * **polymorphic** relationship, so it lands in the parent's `*_rels` table rather than
 * as an FK column, and it is `ON DELETE` cascaded out of that table when the target is
 * deleted — i.e. **a link can lose its reference and still exist**. Every renderer must
 * treat a `type: 'reference'` link with a null `reference` as "render nothing" rather
 * than crashing.
 *
 * Used by `header.navItems` / `header.cta` / `footer.columns[].links` here, and by
 * `hero.links` / `ctaBand.links` in the block configs (ticket 11).
 */
export const linkFields: Field[] = [
  {
    name: 'label',
    type: 'text',
    required: true,
  },
  {
    name: 'type',
    type: 'radio',
    defaultValue: 'reference',
    options: [
      { label: 'Internal document', value: 'reference' },
      { label: 'Custom URL', value: 'custom' },
    ],
    admin: {
      layout: 'horizontal',
    },
  },
  {
    name: 'reference',
    type: 'relationship',
    relationTo: [...linkReferenceCollections],
    label: 'Document to link to',
    admin: {
      condition: (_data, siblingData) => siblingData?.type !== 'custom',
    },
  },
  {
    name: 'url',
    type: 'text',
    label: 'Custom URL',
    admin: {
      condition: (_data, siblingData) => siblingData?.type === 'custom',
      description: 'Absolute (https://…) or root-relative (/contact).',
    },
  },
  {
    name: 'newTab',
    type: 'checkbox',
    label: 'Open in a new tab',
  },
]

type LinkGroupArgs = {
  name: string
  label?: string
  description?: string
}

/** A single link, stored as flattened `<name>_*` columns on the parent table. */
export const linkGroup = ({ name, label, description }: LinkGroupArgs): GroupField => ({
  name,
  type: 'group',
  fields: linkFields,
  ...(label ? { label } : {}),
  ...(description ? { admin: { description } } : {}),
})

type LinkArrayArgs = {
  name: string
  label?: string
  labels?: { plural: string; singular: string }
  description?: string
  maxRows?: number
  minRows?: number
}

/** Several links, stored in a `<parent>_<name>` sub-table. */
export const linkArray = ({
  name,
  label,
  labels = { plural: 'Links', singular: 'Link' },
  description,
  maxRows,
  minRows,
}: LinkArrayArgs): ArrayField => ({
  name,
  type: 'array',
  fields: linkFields,
  ...(label ? { label } : {}),
  labels,
  ...(typeof maxRows === 'number' ? { maxRows } : {}),
  ...(typeof minRows === 'number' ? { minRows } : {}),
  admin: {
    initCollapsed: false,
    ...(description ? { description } : {}),
  },
})
