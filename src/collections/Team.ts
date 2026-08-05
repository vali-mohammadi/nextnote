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
  // Exactly one path. There is no team block among the nine, so `/about` — which reads
  // this collection directly — is the only route that can render a bio.
  // ⚠️ Ticket 17 repoints `posts.author` from `users` to `team`. When it lands, a team
  // member's name becomes the public byline on `/blog` and `/blog/<slug>`, and this hook
  // must grow to cover them.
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
