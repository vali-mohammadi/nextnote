# Post bylines are invisible to the public

Type: task
Status: resolved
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

## Answer

### The schema change

`posts.author` `relationTo: 'users'` → `relationTo: 'team'` (`src/collections/Posts.ts`),
`pnpm payload generate:types` → `author?: (number | null) | Team`. `team.read` is `anyone`,
so an anonymous `find` at `depth: 1` under `overrideAccess: false` now populates it.

Measured, both sides of the change:

```
GET /api/posts?depth=1  (anonymous, before)  →  "author": 4
GET /api/posts?depth=1  (anonymous, after)   →  "author": { "name": "Maren Thygesen", "role": "Founder and strategy director", … }
```

**One correction to the brief:** the field was **never** `required: true` — the instruction
to "keep it required" describes a state that did not exist at `dd277f8`. It is left
optional, deliberately, and that is the honest reading of *keep*: single relationships are
`ON DELETE SET NULL`, ticket 13's render path is built around a null byline, and the
delete test below relies on a post surviving its author's removal. Say the word and it
becomes required in one line — but note that `required: true` plus SET NULL means deleting
a team member leaves their posts unsaveable until an editor picks a new author.

The four `users` rows stay untouched (verified: `users rows that still exist as admin
logins = 4`). No public `read` on `users`; no `authorName` string on `posts`; no
`overrideAccess: true` anywhere.

### The seed

`src/seed/index.ts` now collects a `teamId` map while creating `team` (which already ran
before `posts`, so no reordering) and resolves `post.author` against it. `userId` survives
as the login map only. Copy docblocks in `copy/posts.ts` and `copy/team.ts` corrected —
both still asserted the `users` relation. The throw on an unmatched author now names the
right collection.

### The byline treatment

Read off the surrounding routes, not invented. `/work`'s index uses a `text-small
text-faint` meta line; `/about` renders a team member's role in `text-small text-signal`
under their name. Both are reused:

* **`/blog`** — the existing `date · author` line extended to `date · name · role`, same
  `·` separator, same faint small type. The name alone steps to `text-muted` (7.27:1) so
  the person reads as the subject of the line rather than as more metadata.
* **`/blog/[slug]`** — the eyebrow row stays `date · NAME`; the role goes on its own line
  beneath in `mt-3 text-small text-signal`, exactly `/about`'s treatment. Keeping a long
  title ("Founder and strategy director") out of the tracked-out uppercase run is why it
  is not a third eyebrow segment.

Rendered markup, anonymous:

```html
<p class="flex flex-wrap items-baseline gap-x-3 text-small text-faint"><time dateTime="2025-11-04">4 November 2025</time><span aria-hidden="true">·</span><span class="text-muted">Maren Thygesen</span><span aria-hidden="true">·</span><span>Founder and strategy director</span></p>

Maren Thygesen</span></div><p class="mt-3 text-small text-signal">Founder and strategy director</p><h1 …>Most rebrands solve the wrong problem</h1>
```

### The grown revalidation map

| hook | before | after |
| --- | --- | --- |
| `revalidateTeam` | `/about` | `/about` + `/blog` + one `/blog/<slug>` per **published** post that member authored |
| `revalidateTeamDelete` | `/about` | `/about` + `/blog` + `siteWide` |

`revalidateTeam` is now `async` and runs one narrow query — `depth: 0`, `select: { slug:
true }`, `where: { author: { equals: doc.id } }`, `overrideAccess: false`, `user: null`.
That last pair is where the draft-awareness lives: `team` has no drafts (a `_status` gate
here would be the silent-dead-hook this file keeps warning about), but `posts` does, and
asking as the public asks is what excludes an unpublished post that has no prerendered
HTML. It is the same shape `slugParams` uses, so the hook and the build cannot disagree
about which posts exist. `context.disableRevalidate` is checked first, unchanged.

`revalidateTeamDelete` cannot enumerate and does not pretend to. `posts.author` is ON
DELETE SET NULL and **the constraint has already fired by the time `afterDelete` runs** —
the query would come back empty and the hook would log success having invalidated
nothing. `siteWide: true` instead. Proven below, not asserted.

Gate 5, re-run — `pnpm build && PORT=3080 pnpm start`, `NEXT_PRIVATE_DEBUG_CACHE=1`:

```
baseline   /about HIT   /blog HIT   /blog/most-rebrands… HIT   /blog/what-a-positioning… HIT

PATCH /api/team/1?depth=2  {"role":"GATE-17 founder and strategy director"}   → 200
[INFO] Revalidated team member "Maren Thygesen" → /about /blog /blog/most-rebrands-solve-the-wrong-problem
FileSystemCache: revalidateTag [ '_N_T_/about', '_N_T_/blog', '_N_T_/blog/most-rebrands-solve-the-wrong-problem' ]

1st request after the edit
  /about                                                 MISS   new role present
  /blog                                                  MISS   new role present
  /blog/most-rebrands-solve-the-wrong-problem            MISS   new role present
  /blog/what-a-positioning-sentence-has-to-survive       HIT    untouched   ← precision
  /blog/design-systems-pay-for-themselves-at-third-screen HIT   untouched   ← precision
  /work                                                  HIT    untouched
2nd request   /about HIT   /blog HIT   /blog/most-rebrands… HIT
```

Only the pages that actually carry that person's name moved. Delete, on the same server:

```
DELETE /api/team/4  (Halima Sarr, author of one post)   → 200
[INFO] Revalidated deleted team member "Halima Sarr" → /about /blog * every route
  /blog                                              MISS   "Halima Sarr" x0
  /blog/what-a-positioning-sentence-has-to-survive   MISS   "Halima Sarr" x0
  …and the post itself still renders: <h1>What a positioning sentence has to survive</h1>
```

That `/blog/<slug>` MISS is entirely the work of `siteWide` — it is not in the logged path
list, because by then there was nothing left to query. The database was reseeded after both
tests.

### Anonymous HTML evidence

`pnpm build && PORT=3080 pnpm start`, `curl` with no cookie and no session. The RSC flight
payload is stripped before grepping, so these are counts in **rendered HTML**:

```
/blog                                                     [200]  Maren Thygesen x1 · Founder and strategy director x1
                                                                 Halima Sarr x1    · Editorial director x1
                                                                 Frankie Doyle x1  · Design systems lead x1
/blog/most-rebrands-solve-the-wrong-problem               [200]  Maren Thygesen x1 · Founder and strategy director x1
/blog/what-a-positioning-sentence-has-to-survive          [200]  Halima Sarr x1    · Editorial director x1
/blog/design-systems-pay-for-themselves-at-the-third-screen [200] Frankie Doyle x1 · Design systems lead x1
```

Leak check on the same four responses: `maren@ / halima@ / frankie@halyard.studio`,
`dev@payloadcms.com`, `"hash"`, `"salt"`, `"loginAttempts"` → **0 occurrences**. The only
address in the HTML is `hello@halyard.studio`, the studio's own contact line in the footer
copy.

### Build table

Unchanged from `dd277f8` — 6 frontend `○` (+`/_not-found`), 3 `●`, and the only `ƒ`
frontend routes are the two preview handlers:

```
○  /  /_not-found  /about  /blog  /contact  /services  /work
●  /blog/[slug] (3)   /services/[slug] (6)   /work/[slug] (4)
ƒ  /next/preview  /next/exit-preview          ← the only frontend dynamics
ƒ  /admin/[[...segments]]  /api/[...slug]  /api/graphql  /api/graphql-playground   ← Payload's
```

`pnpm seed` clean twice. `npx payload run src/seed/verify.ts` → **56 PASS / 0 FAIL**
(49 before, minus the one check that asserted a `users` byline, plus eight new). The new
section 5 asks the way the public asks:

```
== 5. every post has a byline an anonymous reader can see (ticket 17) ==
PASS  anonymous find on posts: docs = 3
PASS  anonymous posts whose author POPULATED (a bare id here is the defect) = 3
PASS  anonymous bylines, by name = ["Frankie Doyle","Halima Sarr","Maren Thygesen"]
PASS  anonymous bylines resolving to a real team row = 3
PASS  anonymous bylines carrying a role for the byline line to render = 3
PASS  byline documents exposing an email or password field = 0
PASS  users rows an anonymous reader can see (must stay 0) = 0
PASS  users rows that still exist as admin logins = 4
```

`npx tsc --noEmit` clean. No `any`, no `as`, no `!` added anywhere.

### The prose constant was NOT redundant — it stays

The claim was that `RichText`'s hand-written `PROSE` constant is visually identical to
`@tailwindcss/typography` because both point at the same `@theme` tokens. **It is false**,
and every one of the thirteen element types it covers moves without it.

Measured, not reasoned: on the built CSS at
`/blog/most-rebrands-solve-the-wrong-problem`, two sibling wrappers were injected with
identical sample markup — one carrying the current class list (43 hand-written utilities +
`prose max-w-none`), one carrying `prose max-w-none` alone — and `getComputedStyle`
compared across 21 properties. The load-bearing differences:

| element | now | plugin alone |
| --- | --- | --- |
| `p` / body line-height | 26.4px (1.65) | 28px (1.75) |
| `h2` font-size | 25.6px (the `--text-h2` clamp) | 24px (the plugin's `1.5em`) |
| `h2` margin-top | 40px | 48px |
| `h3` font-size / line-height | 19px / 24.7px | 20px / 32px |
| `h4` margin-top / weight | 24px / 500 | 0px / 600 |
| `strong` weight | 500 | 600 |
| `ul`,`ol` margin-top / padding-left | 16px / 20px | 20px / 26px |
| `li` margin-top / padding-left | 6px / 4px | 8px / 6px |
| `blockquote` left rule | 1px ink-700 | 4px |
| inline `code` | ink-850 chip, 4px radius, 6px/2px padding, 13px | **no chip at all**, 14px |
| `hr` margins | 40px | 48px |
| `img` margin-top | 24px | 0px |

The body line-height alone re-typesets every article on the site; losing the inline-code
chip is the most visible single regression. The constant is not dead weight — it *is* the
Halyard type scale, and the plugin's own scale is what would replace it.

So the constant stays. Its docblock in `src/blocks/RichText.tsx` — which still claimed
`@tailwindcss/typography` was "NOT installed and parked in the dependency queue", untrue
since ticket 13 — has been rewritten to carry this measurement and the correct division of
labour: the constant owns the dozen elements the house scale names, the plugin owns the
long tail nobody hand-wrote (tables, `figure`/`figcaption`, `dl`, `kbd`, `pre`, `h1`,
`h5`/`h6`, `.lead`). Two systems on one element, deliberately.

Also worth stating: `TwoColumnText` and `Faq` call `<RichText>` with **no** `prose` class,
so for those two blocks the constant is the only prose styling that exists. A straight
deletion would have left them entirely unstyled — a second, independent reason the
"redundant" framing was wrong.

The one real follow-up, if anyone wants a single system: teach the `.prose` block in
`globals.css` the `@theme` type scale (`--text-body` line-height, the `--text-h2`/`h3`
clamps, weight 500, the code chip), then re-run the comparison above and delete the
constant only if it comes back empty. Not a one-liner, and out of scope here.

### Notes for whoever is next

* `src/app/(frontend)/lib/prose.ts` still carries a paragraph describing the constant as
  "a stopgap … left as a one-line follow-up". That is now wrong. The file is outside this
  ticket's ownership so it was left alone; it wants one paragraph replaced.
* `src/collections/Users.ts:28` still describes `users.name` as "Byline shown on posts."
  It is not a byline any more, it is the label on an admin login. One string, outside this
  ticket's ownership.
* `pnpm lint` is still broken for the pre-existing reason (`eslint.config.mjs` imports the
  uninstalled `@eslint/eslintrc`) and was not touched.
