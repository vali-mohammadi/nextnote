import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { linkArray, linkGroup } from '../fields'

export const Header: GlobalConfig = {
  slug: 'header',
  label: 'Header',
  admin: {
    description: 'Site navigation and the header call to action.',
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
