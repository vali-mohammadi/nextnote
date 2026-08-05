import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { revalidateTeam, revalidateTeamDelete } from '../hooks/revalidate'

export const Team: CollectionConfig = {
  slug: 'team',
  labels: {
    singular: 'Team member',
    plural: 'Team',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'updatedAt'],
  },
  // Two surfaces, not one. `/about` reads this collection directly (there is no team block
  // among the nine, so a bio renders nowhere else), and since ticket 17 `posts.author`
  // relates to `team` — so a member's name and role are also the public byline on `/blog`
  // and on every `/blog/<slug>` they wrote. `revalidateTeam` queries for those posts and
  // invalidates each; `revalidateTeamDelete` goes site-wide because ON DELETE SET NULL has
  // already severed the link by the time it runs. See `src/hooks/revalidate.ts`.
  hooks: {
    afterChange: [revalidateTeam],
    afterDelete: [revalidateTeamDelete],
  },
  // No drafts and no route of its own, so no SEO tab either (ticket 08).
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'text',
    },
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'headshot',
      type: 'upload',
      relationTo: 'media',
    },
  ],
}
