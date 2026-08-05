import type { CollectionConfig } from 'payload'

import { authenticated, publishedOrAuthenticated } from '../access'
import { layoutBlocks } from '../blocks/config'
import { seoTab, slugField } from '../fields'
import { revalidatePage, revalidatePageDelete } from '../hooks/revalidate'
import { generatePreviewPath } from './paths'

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: 'Page',
    plural: 'Pages',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    description: 'Composed entirely from blocks. The homepage is the page with slug "home".',
    // The two preview surfaces, and they are NOT alternatives — Payload's own template
    // sets both on every drafted collection:
    //   * `livePreview.url` renders the frontend in an iframe inside the edit view and
    //     re-requests it on every save. One destructured-object argument.
    //   * `preview` is the "Preview" button, which opens a new tab. TWO POSITIONAL
    //     arguments, `(doc, { req, locale, token })` — a different signature, and `doc`
    //     is the first positional rather than a `data` key.
    // Breakpoints live once on the root config (`payload.config.ts`); a collection-level
    // `livePreview` object is shallow-merged over the root's, so declaring only `url`
    // here keeps them.
    livePreview: {
      url: ({ data }) => generatePreviewPath({ collection: 'pages', slug: data?.slug }),
    },
    preview: (doc) => generatePreviewPath({ collection: 'pages', slug: doc?.slug }),
  },
  // On-demand revalidation of the Full Route Cache. Both hooks honour
  // `req.context.disableRevalidate`, which is what keeps `pnpm seed` working.
  hooks: {
    afterChange: [revalidatePage],
    afterDelete: [revalidatePageDelete],
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  // Drafts + versions: `pages`, `posts`, `caseStudies` only.
  // `schedulePublish` is deliberately NOT enabled — Payload's internal schedule task
  // passes no `context`, so the revalidation hooks (ticket 14) would throw
  // (payloadcms/payload#15388). Same reason `jobs.autoRun` stays off in payload.config.ts.
  versions: {
    drafts: true,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    slugField('title'),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'layout',
              type: 'blocks',
              // `layoutBlocks` MUST stay non-empty. An EMPTY blocks array is broken in
              // Payload 3.87.0 — measured on this repo, not guessed:
              //   * `buildConfig`, `payload generate:types` and the Drizzle schema push
              //     all accept it;
              //   * but `createClientField` (payload/dist/fields/config/client.js) only
              //     copies `blocks` onto the client field when `incomingField.blocks?.length`
              //     is truthy, so the client field carries neither `blocks` nor
              //     `blockReferences`;
              //   * and `buildClientFieldSchemaMap`'s `traverseFields` (@payloadcms/ui)
              //     then runs `(field.blockReferences ?? field.blocks).map(...)` and throws
              //     `TypeError: Cannot read properties of undefined (reading 'map')` on
              //     EVERY document view of this collection — create, edit and versions
              //     alike, while the routes still answer 200. So the breakage shows up only
              //     as a server-log stack trace and a form that fails to build.
              // If you ever need to remove the last block, delete this whole field instead.
              //
              // Imported from `blocks/config` and NOT from `blocks` (the barrel): the barrel
              // is the render surface and pulls React, `next/link` and a `"use client"`
              // module, none of which belong in the Payload config's module graph.
              blocks: layoutBlocks,
              admin: {
                description:
                  'The page, in order. Nine blocks available; three of them offer a choice of treatment.',
              },
            },
          ],
        },
        seoTab,
      ],
    },
  ],
}
