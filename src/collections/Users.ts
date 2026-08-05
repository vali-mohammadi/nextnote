import type { CollectionConfig } from 'payload'

import { authenticated } from '../access'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: true,
  // Authenticated-only across the board. This matches Payload's own default for a
  // collection with no `access` block, but is stated explicitly so the project's whole
  // access surface is readable in one pass. Creating the *first* user is unaffected:
  // /admin routes it through the `first-register` operation, which runs before any user
  // exists and does not consult `create`.
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    // Email and password are added by `auth: true`.
    {
      name: 'name',
      type: 'text',
      admin: {
        description: 'Byline shown on posts.',
      },
    },
  ],
}
