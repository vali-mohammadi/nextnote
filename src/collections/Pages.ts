import type { CollectionConfig } from 'payload'

import { authenticated, publishedOrAuthenticated } from '../access'
import { seoTab, slugField } from '../fields'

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
    // TODO(ticket 11): prepend a `Content` tab holding the `layout` blocks field:
    //
    //   {
    //     label: 'Content',
    //     fields: [
    //       {
    //         name: 'layout',
    //         type: 'blocks',
    //         blocks: [Hero, LogoCloud, ServicesGrid, CaseStudyShowcase, TestimonialSlider,
    //                  StatsBand, TwoColumnText, FAQ, CTABand],
    //       },
    //     ],
    //   },
    //
    // The field is omitted rather than declared with `blocks: []`, because an EMPTY blocks
    // array is broken in Payload 3.87.0 — measured on this repo, not guessed:
    //   * `buildConfig`, `payload generate:types` and the Drizzle schema push all accept it;
    //   * but `createClientField` (payload/dist/fields/config/client.js) only copies `blocks`
    //     onto the client field when `incomingField.blocks?.length` is truthy, so the client
    //     field ends up carrying neither `blocks` nor `blockReferences`;
    //   * and `buildClientFieldSchemaMap`'s `traverseFields` (@payloadcms/ui) then runs
    //     `(field.blockReferences ?? field.blocks).map(...)` and throws
    //     `TypeError: Cannot read properties of undefined (reading 'map')` on EVERY document
    //     view of this collection — create, edit and versions alike.
    // The routes still answer 200, so the breakage shows up only as a server-log stack trace
    // and a form that fails to build. Nothing else in this collection needs to change when
    // the real field lands.
    {
      type: 'tabs',
      tabs: [seoTab],
    },
  ],
}
