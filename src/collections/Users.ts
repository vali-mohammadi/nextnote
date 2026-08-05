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
    //
    // ⚠️ This used to be described as "Byline shown on posts." It is not, and has not
    // been since ticket 17: `posts.author` relates to `team`, not `users`, because
    // `users.read` is `authenticated` and an anonymous reader therefore got a bare id
    // instead of a populated byline. Public bylines come from `team.name` / `team.role`.
    // A person who both writes and logs in has a row in each collection.
    {
      name: 'name',
      type: 'text',
      admin: {
        description: 'Who this login belongs to. Shown in /admin only — not a public byline.',
      },
    },
  ],
}
