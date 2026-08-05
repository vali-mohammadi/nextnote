import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { orderField, seoTab, slugField } from '../fields'
import { revalidateService, revalidateServiceDelete } from '../hooks/revalidate'

/**
 * The twelve curated `icon` values from ticket 08.
 *
 * Kept as an exported const so the frontend's icon map (ticket 12/13) can be typed
 * against exactly this list. Rendering is an **explicit hand-written map** to statically
 * imported `lucide-react` components — NOT dynamic name resolution: `lucide-react`
 * resolved to 1.28.0, where `DynamicIcon` is `"use client"` and indexing the aggregate
 * `icons` map server-side pulls ~1600 icons into the bundle.
 */
export const serviceIconValues = [
  'compass',
  'target',
  'type',
  'layers',
  'pen-tool',
  'layout-grid',
  'monitor',
  'sparkles',
  'route',
  'git-branch',
  'megaphone',
  'boxes',
] as const

export const Services: CollectionConfig = {
  slug: 'services',
  labels: {
    singular: 'Service',
    plural: 'Services',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'icon', 'order', 'updatedAt'],
    // No `livePreview`/`preview`: with no drafts there is nothing to preview — every save
    // is already live, and the Preview button would just be a link to the current page.
  },
  // `/services/<slug>`, `/services`, and every route: a `servicesGrid` block can list
  // services on any page and `/work/<slug>` renders a strip of related ones.
  // ⚠️ No `_status` gate in these hooks — this collection has no such field.
  hooks: {
    afterChange: [revalidateService],
    afterDelete: [revalidateServiceDelete],
  },
  // No drafts here, so every document is live and `anyone` is safe.
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  defaultSort: ['order', 'createdAt'],
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    slugField('title'),
    orderField,
    {
      name: 'icon',
      type: 'select',
      options: serviceIconValues.map((value) => ({ label: value, value })),
      admin: {
        position: 'sidebar',
        description: 'Lucide icon. Only these twelve are wired into the static icon map.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'blurb',
              type: 'textarea',
              admin: {
                description:
                  'One or two plainspoken sentences. Used by the servicesGrid block and as the SEO description fallback.',
              },
            },
            {
              name: 'body',
              type: 'richText',
            },
          ],
        },
        seoTab,
      ],
    },
  ],
}
