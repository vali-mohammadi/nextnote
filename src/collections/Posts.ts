import type { CollectionConfig } from 'payload'

import { authenticated, publishedOrAuthenticated } from '../access'
import { seoTab, slugField } from '../fields'
import { revalidatePost, revalidatePostDelete } from '../hooks/revalidate'
import { generatePreviewPath } from './paths'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: {
    singular: 'Post',
    plural: 'Posts',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedAt', '_status', 'updatedAt'],
    // See Pages.ts on why both of these exist and why their signatures differ.
    livePreview: {
      url: ({ data }) => generatePreviewPath({ collection: 'posts', slug: data?.slug }),
    },
    preview: (doc) => generatePreviewPath({ collection: 'posts', slug: doc?.slug }),
  },
  // Unlike upstream's `revalidatePost`, this also invalidates `/blog` — the index lists
  // every post, so publishing one and leaving the index cached is a real bug there.
  hooks: {
    afterChange: [revalidatePost],
    afterDelete: [revalidatePostDelete],
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  // See Pages.ts on why `schedulePublish` stays off.
  versions: {
    drafts: true,
  },
  // No taxonomy: `/blog` stays flat (ticket 08). Newest first.
  defaultSort: '-publishedAt',
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    slugField('title'),
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
        description: 'Drives the /blog sort order, newest first.',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        description: 'Single relationships are ON DELETE SET NULL — the byline can go null.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'heroImage',
              type: 'upload',
              relationTo: 'media',
            },
            {
              name: 'excerpt',
              type: 'textarea',
              admin: {
                description: 'Shown on the /blog index. Also the SEO description fallback.',
              },
            },
            {
              name: 'content',
              type: 'richText',
            },
          ],
        },
        seoTab,
      ],
    },
  ],
}
