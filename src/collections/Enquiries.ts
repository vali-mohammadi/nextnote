import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '../access'

/**
 * The one write the public performs — `/contact`'s form, through a server action.
 *
 * ---------------------------------------------------------------------------
 * ACCESS — the only collection in the project where `create` is not authenticated
 * ---------------------------------------------------------------------------
 * `create: anyone` is the point: an anonymous visitor submits the form. Everything
 * else is `authenticated`, so a submission is write-only from the outside — the
 * public can post an enquiry and can never read one back, its own included.
 *
 * `anyone` is safe on `create` here for the same reason it is safe on `read` for
 * `services`/`team`/`testimonials`: there is no draft state and nothing to leak. It
 * would NOT be safe on `read` — enquiries are third-party personal data.
 *
 * ⚠️ The server action still passes `overrideAccess: false` (see
 * `src/access/publishedOrAuthenticated.ts`). Without it the Local API skips access
 * control, which here would mean the rule below never runs at all — so a later
 * tightening of `create` would silently not apply to the only call site.
 *
 * ---------------------------------------------------------------------------
 * DELIBERATELY ABSENT
 * ---------------------------------------------------------------------------
 *   * **No drafts / versions.** A submission is not editorial content; there is
 *     nothing to publish and no preview to serve. This also keeps it out of the
 *     `publishedOrAuthenticated` story entirely.
 *   * **No revalidation hooks** (ticket 14: do not add any). No route renders
 *     enquiries, so there is no cached page for a submission to invalidate — and a
 *     hook here would fire on public traffic rather than on an admin save.
 *   * **No SEO tab and no slug.** It has no route of its own.
 */
export const Enquiries: CollectionConfig = {
  slug: 'enquiries',
  labels: {
    singular: 'Enquiry',
    plural: 'Enquiries',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'company', 'submittedAt'],
    description: 'Submissions from the /contact form. Read-only in practice — nobody replies here.',
    // Newest first: the useful view of an inbox.
    listSearchableFields: ['name', 'email', 'company'],
  },
  access: {
    create: anyone,
    read: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  defaultSort: '-submittedAt',
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      // `email` rather than `text`: Payload validates the address shape server-side, so
      // the field itself rejects `nope` even if a caller forgets to check. The server
      // action checks too — this is the backstop, not the validation.
      name: 'email',
      type: 'email',
      required: true,
    },
    {
      name: 'company',
      type: 'text',
      admin: {
        description: 'Optional — the form does not require it.',
      },
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
    },
    {
      name: 'submittedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
        description: 'Set by the server action, not by the browser.',
      },
    },
  ],
}
