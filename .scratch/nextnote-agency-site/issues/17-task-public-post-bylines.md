# Post bylines are invisible to the public

Type: task
Status: claimed
Blocked by: 14
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide — a blog whose posts have no visible author is incomplete against the brief, which specifies `posts` with an **author relation**.

Surfaced by [The nine frontend routes](13-task-frontend-routes.md) during verification, and it is the kind of defect only a real anonymous render exposes.

**The defect:** `posts.author` relates to `users`, whose `read` access is `authenticated`. So an anonymous request gets back a bare id (`"author": 4`) instead of a populated document, and the route correctly renders nothing rather than leaking. The byline is therefore invisible on the public site. Ticket 13 was right not to paper over it with `overrideAccess: true` — that would have exposed user emails and password hashes to render a name.

**The fix:** repoint `posts.author` at the **`team`** collection, which is publicly readable and is what a byline actually means on an agency site. The brief says "author relation" without naming a collection, so this is a correction, not a scope change. The seed already creates Maren Thygesen, Halima Sarr and Frankie Doyle as rows in **both** `users` and `team`, so the data is already there.

Steps:

1. Change `posts.author` `relationTo` from `users` to `team` in `src/collections/Posts.ts`. Keep it required.
2. `pnpm payload generate:types`.
3. Update `src/seed/` to point each post's `author` at the matching `team` id rather than the `users` id. The `users` rows stay — they are the admin logins.
4. Render the byline on `/blog` and `/blog/[slug]`, using the existing `Text` primitives. A role alongside the name is a reasonable touch since `team.role` is populated.
5. **Verify anonymously**, against `pnpm build && pnpm start` and not `pnpm dev`: fetch `/blog` and each post URL as an unauthenticated client and confirm the author's name is present in the HTML. That is the check whose absence caused this ticket.
6. Re-run `pnpm seed` twice and `npx payload run src/seed/verify.ts` to confirm gate 2 is still green, and extend `verify.ts` with an assertion that every post has a resolvable public author.

## Secondary tidy-up, same territory

`RichText`'s hand-written prose constant in `src/blocks/` outranks the `@tailwindcss/typography` plugin on the dozen elements it covers. It is **visually identical** because both point at the same `@theme` tokens, so this is dead weight rather than a bug. Ticket 13 could not touch `src/blocks/**`. Remove the redundant constant and let the plugin own those elements — then confirm the rendered prose is unchanged, since "identical" is a claim to verify rather than assume.

## Not in scope

Do not add a public-readable `read` rule to `users`, and do not denormalise an `authorName` string onto `posts`. Both were considered; the relation change is cleaner and the data already exists.
