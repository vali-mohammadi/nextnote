import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { linkArray } from '../fields'
import { revalidateFooter } from '../hooks/revalidate'

export const Footer: GlobalConfig = {
  slug: 'footer',
  label: 'Footer',
  // See Header.ts: no preview surfaces (no drafts), and one site-wide hook because the
  // footer is in the layout on every route. Globals have no `afterDelete`.
  hooks: {
    afterChange: [revalidateFooter],
  },
  access: {
    read: anyone,
    update: authenticated,
  },
  fields: [
    {
      name: 'columns',
      type: 'array',
      label: 'Link columns',
      labels: { singular: 'Column', plural: 'Columns' },
      maxRows: 4,
      admin: {
        initCollapsed: false,
        description: 'Each column is a heading plus a stack of links.',
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
        },
        linkArray({
          name: 'links',
          maxRows: 8,
        }),
      ],
    },
    {
      name: 'socialLinks',
      type: 'array',
      label: 'Social links',
      labels: { singular: 'Social link', plural: 'Social links' },
      maxRows: 6,
      admin: {
        initCollapsed: false,
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          admin: {
            description: 'Platform name, e.g. LinkedIn.',
          },
        },
        {
          name: 'url',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'legalText',
      type: 'textarea',
      admin: {
        description: 'Copyright line and anything else legal. Plain text, one or two lines.',
      },
    },
  ],
}
