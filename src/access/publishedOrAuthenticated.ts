import type { Access } from 'payload'

/**
 * The one read rule for every draft-enabled collection: `pages`, `posts`, `caseStudies`.
 *
 * "Anyone reads published documents; only authenticated users read drafts."
 *
 * Returns `true` for a logged-in user (they see drafts and published alike), and a
 * **query constraint** — not `false` — for everyone else. Returning a `Where` rather
 * than a boolean is what makes anonymous reads *filter* to published documents instead
 * of failing outright, and it is what a naive `read: () => true` gets wrong: `() => true`
 * makes `find({ draft: true })` and `findByID` on an unpublished document succeed for
 * the whole internet.
 *
 * Payload applies this constraint to the live table on a normal read, and to the
 * `_status` column of the version table when a read runs through `queryDrafts`
 * (`draft: true`), so both paths are covered by this single function.
 *
 * ---
 *
 * ⚠️ **This function is only half of the defence.** The Local API's `overrideAccess`
 * option defaults to **`true`**, which skips access control entirely. So a frontend
 * read written the obvious way:
 *
 *     await payload.find({ collection: 'pages' })              // ← drafts leak
 *
 * ...bypasses everything below. Every call site that serves anonymous traffic must
 * opt in explicitly:
 *
 *     await payload.find({
 *       collection: 'pages',
 *       draft: isDraftMode,
 *       overrideAccess: false,          // ← required, not optional
 *       user,                           // ← from `payload.auth({ headers })`
 *     })
 *
 * Do **not** reach for `overrideAccess: isDraftMode` (the pattern in Payload's own
 * docs and website template): that turns the unsigned, non-expiring
 * `__prerender_bypass` cookie into a master key over all access control. Pass
 * `overrideAccess: false` unconditionally and let the real `user` decide.
 * See `.scratch/nextnote-agency-site/research/03-draft-mode-live-preview.md`.
 *
 * Seed and other trusted server-side writes are the deliberate exception — they may
 * keep the `overrideAccess: true` default.
 */
export const publishedOrAuthenticated: Access = ({ req: { user } }) => {
  if (user) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
