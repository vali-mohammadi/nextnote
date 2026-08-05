import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { linkArray, linkGroup } from '../fields'
import { revalidateHeader } from '../hooks/revalidate'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'Header',
  admin: {
    description: 'Site navigation and the header call to action.',
    // No `livePreview`/`preview`: the globals have no drafts and no route of their own,
    // so there is no unpublished state to look at. A header edit is live immediately and
    // the hook below is what makes the cached pages catch up.
  },
  // Globals have no `afterDelete`. The header renders in the (frontend) layout on all
  // nine routes, so `revalidatePath('/', 'layout')` — what the hook does — invalidates
  // exactly the pages a header edit affects, no more.
  hooks: {
    afterChange: [revalidateHeader],
  },
  // Globals have no drafts here, so `read: anyone` is safe; writes stay authenticated.
  access: {
    read: anyone,
    update: authenticated,
  },
  fields: [
    linkArray({
      name: 'navItems',
      label: 'Navigation',
      labels: { singular: 'Nav item', plural: 'Nav items' },
      description: 'Left-to-right order. Six is about the limit before the bar gets crowded.',
      maxRows: 6,
    }),
    linkGroup({
      name: 'cta',
      label: 'Call to action',
      description: 'The single accent button on the right of the header. Leave the label blank to hide it.',
    }),
  ],
}
