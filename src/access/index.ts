/**
 * The project's entire access-control surface. Three rules, no roles matrix.
 *
 * | Collection / global                        | read                        | create/update/delete |
 * | ------------------------------------------ | --------------------------- | -------------------- |
 * | `pages`, `posts`, `caseStudies` (drafts on) | `publishedOrAuthenticated`  | `authenticated`      |
 * | `services`, `team`, `testimonials`, `media` | `anyone`                    | `authenticated`      |
 * | `header`, `footer` (globals)               | `anyone`                    | `authenticated`      |
 * | `users`                                    | `authenticated`             | `authenticated`      |
 *
 * `anyone` is safe *only* on the collections with no draft state. The
 * published-or-authenticated rule is declared once, in `publishedOrAuthenticated`,
 * and referenced by all three draft-enabled collections — read that file before
 * touching any of this.
 */
export { anyone } from './anyone'
export { authenticated } from './authenticated'
export { publishedOrAuthenticated } from './publishedOrAuthenticated'
