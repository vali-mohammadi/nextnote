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
    /**
     * The byline, and it points at `team` rather than `users` **on purpose** (ticket 17).
     *
     * `users.read` is `authenticated`, so under `overrideAccess: false` with no user
     * Payload declines to populate the relationship and hands the frontend a bare id —
     * every post on the public site was therefore bylineless. `team.read` is `anyone`, it
     * carries the `role` the byline wants, and on an agency site the person who wrote the
     * post is a team member rather than a login. The three authors already exist in both
     * collections; the `users` rows stay as the admin logins.
     *
     * ⚠️ Do NOT "fix" a missing byline by giving `users` a public `read` rule or by
     * reaching for `overrideAccess: true` — either publishes `email` and the password
     * `hash` to anyone who can read a post.
     *
     * ⚠️ A change here changes what `/blog` and `/blog/<slug>` render, so `team`'s
     * revalidation hook has to cover them. It does — see `revalidateTeam`.
     */
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'team',
      admin: {
        position: 'sidebar',
        description:
          'Publicly visible byline. Single relationships are ON DELETE SET NULL — remove the team member and the byline goes null.',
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
