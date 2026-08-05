import type { Access } from 'payload'

/**
 * Unrestricted read.
 *
 * Only ever use this for collections that have **no drafts** (`services`, `team`,
 * `testimonials`, `media`). Every document in those collections is, by definition,
 * live — there is no unpublished state to leak.
 *
 * For a draft-enabled collection this would be a security bug: use
 * `publishedOrAuthenticated` instead.
 */
export const anyone: Access = () => true
