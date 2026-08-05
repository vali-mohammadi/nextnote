# Run the five gates, then write the README

Type: task
Status: resolved
Blocked by: 06, 13, 14, 15, 17
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide — prove it works, then document it. **Do not report done on any gate without showing its actual output.**

The five gates from the brief:

1. `pnpm dev` starts, `/admin` loads, first admin user can be created
2. `pnpm seed` runs clean **twice in a row**
3. **Every** route renders with seeded content, **no console errors** — check the browser console on all nine, not just the server log
4. `pnpm build` passes
5. Editing a page in `/admin` and republishing updates the live route — **but see the carry-in below: this gate is meaningless under `pnpm dev`**

Also confirm: 375px responsive, no `any` in the frontend, `payload-types.ts` current with the schema.

Then the README:

- **How to run it** — prerequisites, install, env, `pnpm dev`, first admin user, `pnpm seed`
- **The block system** — the nine blocks, how `layout` composes a page, how `blockType` maps to a component, and how to add a tenth block end to end
- **Where drafts and live preview are configured** — the preview route, `admin.livePreview`, draft-aware fetching, and the revalidation hooks, with file paths
- **Deploying on Vercel** — from the Vercel research ticket: the Neon / Vercel Postgres adapter swap, `@payloadcms/storage-vercel-blob`, and the **4.5MB server upload limit with `clientUploads: true`**

Keep it short. When this closes, the map's destination is reached.

## The README is already drafted — finish it, don't rewrite it

`README.md` was written by the orchestrating session (which had reconciled every ticket and so had the fullest view) and replaces the scaffold's MongoDB boilerplate. **Three of the brief's four required sections are complete**: how to run it, the block system, and the Vercel deployment delta.

**What you must do:**

**Update:** the TODO gap has since been filled and a *Routes* section added covering `/contact` and the `enquiries` collection. **All four of the brief's required sections are now drafted.** What remains for you:

1. **Fact-check every claim against the finished code** — do not assume. Parts were written ahead of tickets 13, 14 and 17, so specifics may have drifted. Falsifiable claims to check specifically: the `pnpm seed` counts, the script table, the "adding a tenth block" steps, the claim that `/` is not hardcoded, the route/prerender description, and the whole revalidation description. Correct anything stale.
2. **Re-check the `team` revalidation description after ticket 17**, which extends team members' reach from `/about` to the blog bylines.
3. Add the **byline** to whatever the README says about posts, once ticket 17 lands.
4. Decide whether to add a `verify:seed` script to `package.json` for `src/seed/verify.ts` and document it if so.
5. Resolve or document the broken `pnpm lint` (see above) — the README should not silently ship a broken script.

## Carried in from research

From [On-demand revalidation from afterChange hooks](04-research-revalidation-from-hooks.md):

- **Gate 5 is vacuous under `pnpm dev`.** There is no Full Route Cache in dev, so "republishing updates the live route" passes trivially and proves nothing. Run it against `pnpm build && pnpm start`, and confirm the invalidation actually happened using `NEXT_PRIVATE_DEBUG_CACHE=1` or the `x-nextjs-cache` response header. Testing this in dev is the single easiest way to declare gate 5 green while the revalidation is in fact broken in production.
- **Gate 3 needs the browser console, not the server log.** Stated in the brief, repeated here because it is routinely skipped.
- While verifying, also confirm a **slug change on a published document** revalidates the *old* path — upstream's hook has that bug, so it is a live regression risk rather than a hypothetical.

From [Tailwind alongside the Payload admin panel](05-research-tailwind-payload-admin-coexistence.md):

- Confirm `/admin` is visually intact, and grep to confirm no top-level `src/app/layout.tsx` exists.

From [Block configs and the typed renderer contract](11-task-blocks-schema-renderer-contract.md):

- **`pnpm lint` is broken, and it is pre-existing** — `eslint.config.mjs` imports `@eslint/eslintrc`, which the scaffold never installed. Not one of the brief's five gates, but shipping a deliverable whose lint script throws is sloppy. The fix is a one-line devDependency, which is a **dependency addition and therefore needs the user's approval** — ask, don't just install. If they decline, say so in the README rather than leaving it silently broken.
From [Idempotent seed](15-task-seed-with-svg-placeholders.md), resolved:

- **`src/seed/verify.ts` already exists and is reusable as your gate** — 49 read-only assertions, exits 1 on failure. Run it with `npx payload run src/seed/verify.ts`. It is deliberately **not** in `package.json`; adding a `verify:seed` script is your call.
- Gate 2 is already green and was measured four times, including once independently by the orchestrating session. Your job is to confirm it still holds **after** ticket 14 adds revalidation hooks — that is the change most likely to break it.
- Admin login: `dev@payloadcms.com` / `halyard-dev`.

- Schema is at 62 tables / 241 indexes with the longest identifier at **49 of 63** — worth re-checking if anything later adds a deeply nested field, since the guard is a hard crash at init, not a warning.

## Answer

**All five gates pass.** Everything below is observed output, not assertion. Two of my own
check scripts reported false failures before I corrected them; both are recorded rather than
quietly dropped. Two real soft spots are listed at the bottom.

Repo at `73c192a`. Servers ran on **3090** and all were stopped. Four files changed:
`README.md`, `package.json`, `src/app/(frontend)/lib/prose.ts`, `src/collections/Users.ts`
(plus the regenerated `src/payload-types.ts`). No commit, no `git add`, `map.md` untouched.

---

### Gate 1 — `pnpm dev` starts, `/admin` loads, the first admin user can be created

Done **both** ways.

**a) Against the seeded database** (an admin already exists, so this is the login path):

```
▲ Next.js 16.2.6 (Turbopack)
- Local:         http://localhost:3090
✓ Ready in 252ms
```
```
PASS  /admin serves the login screen    http=200 emailField=1 createFirstUserScreen=false
PASS  login succeeds, dashboard lists every collection  missing=[]
```
Login as `dev@payloadcms.com` / `halyard-dev` reached the dashboard with all nine collections
and both globals listed.

**b) A true first run**, against a throwaway database at
`file:<scratchpad>/firstrun.db` — the seeded `nextnote.db` was never touched and the throwaway
was deleted afterwards:

```
http status                     : 200
final url                       : http://localhost:3090/admin/create-first-user
heading text                    : ["Welcome","","To begin, create your first user.","","Email","*"]
has "create first user" wording : true
confirm-password field present  : 1
after submit, url               : http://localhost:3090/admin
dashboard reached               : true
collections visible             : Pages, Posts, Case studies, Users
GET /api/users/me               : {"status":200,"email":"firstrun@example.test","id":1}
browser problems                : []
```

### Gate 2 — `pnpm seed` clean twice, then `verify.ts`

Two consecutive runs, byte-identical output, exit 0 both times:

```
[seed] media: 18 uploads          [seed] media: 18 uploads
[seed] services: 6                [seed] services: 6
[seed] users: 4                   [seed] users: 4
[seed] team: 5                    [seed] team: 5
[seed] case studies: 5 (4 published, 1 draft)   … identical …
[seed] posts: 3                   [seed] posts: 3
[seed] testimonials: 4            [seed] testimonials: 4
[seed] pages: 4 (about=3 contact=1 home=2 services=4)
[seed] globals: header, footer
[seed] upload directory holds 18 files
[seed] done
=== SEED RUN 1 exit: 0 ===       === SEED RUN 2 exit: 0 ===
```

`npx payload run src/seed/verify.ts` → **56 PASS / 0 FAIL**, `all checks passed`, exit 0.
Ticket 14's revalidation hooks did not break it — the `context: { disableRevalidate: true }`
guard holds on all 11 write call sites (51 documents).

Re-run **three further times** afterwards — after the gate-5 publishes, after the slug-change
test, and after the source edits — 56/0 every time, which is also how the restores were proven
complete.

### Gate 3 — every route renders, browser console clean

Headless Chromium via the installed Playwright. Watched `console.error`, `console.warning`,
`pageerror`, `requestfailed`, **and** every sub-resource response ≥ 400. Also asserted seeded
copy, decoded images, and measured every element's bounding box. Run at **1440 and 375**, in
**dev and against the production build**. `/admin` included, logged in.

Production build, 375px (1440px identical):

```
PASS  /                                           http=200 els=277/338 imgs=5 client=375 scroll=375 maxScrollX=0 overflow=0 console=0
PASS  /services                                   http=200 els=255/322 imgs=4 ... overflow=0 console=0
PASS  /services/positioning                       http=200 els=125/177 imgs=0 ... overflow=0 console=0
PASS  /work                                       http=200 els=99/147  imgs=0 ... overflow=0 console=0
PASS  /work/ostgard                               http=200 els=121/185 imgs=1 ... overflow=0 console=0
PASS  /about                                      http=200 els=135/195 imgs=5 ... overflow=0 console=0
PASS  /blog                                       http=200 els=94/143  imgs=3 ... overflow=0 console=0
PASS  /blog/most-rebrands-solve-the-wrong-problem http=200 els=80/142  imgs=1 ... overflow=0 console=0
PASS  /contact                                    http=200 els=148/209 imgs=0 ... overflow=0 console=0

PASS  /admin serves the login screen              http=200 emailField=1
PASS  login succeeds, dashboard lists every collection  missing=[]
PASS  /admin dashboard bounding boxes             client=375 scroll=375 maxScrollX=0 overflow=0
PASS  /admin pages/2 (home) renders its blocks field    blockRows=16 lexicalEditors=4
PASS  /admin posts/1 renders the lexical editor         editors=2
PASS  /admin carries zero Tailwind rules          rules=248 tailwindTokens=0 preflight=0
PASS  /admin: browser console clean               problems=0
ALL CHECKS PASSED @ 375px
```

**One dev-only console error, and it is not ours.** A cold `/admin` under `pnpm dev` logs
`Failed to execute 'measure' on 'Performance': '​Page' cannot have a negative time stamp`.
I chased the stack rather than waving it away:

```
at flushComponentPerformance   (…/chunks/…react-server-dom-turbopack_08…js:2184:45)
at flushComponentPerformance   (…:2156:31)
at flushInitialRenderPerformance (…:2346:74)
```

React 19's own RSC performance-track instrumentation inside Next's bundled
`react-server-dom-turbopack`, `__DEV__`-gated, no frame in our source. **Absent under
`pnpm build && pnpm start`** (`problems=0` above, both widths). Documented in the README's
Known issues rather than hidden.

**Two false failures my own script produced, corrected:** it asserted the wrong post author
(`most-rebrands…` is Maren Thygesen, not Frankie Doyle) and matched `Case Studies` case-
sensitively against Payload's sentence-case `Case studies`. Both were my assertions, not
defects; the pairings were checked against `/api/posts?depth=1`.

Also confirmed from the research carry-in: **no top-level `src/app/layout.tsx`** — `src/app/`
holds only `(frontend)/` and `(payload)/`, so the Tailwind isolation is structurally intact,
and `/admin` enumerates 248 rules with `tailwindTokens=0 preflight=0`.

### Gate 4 — `pnpm build` passes, no regression

Exit 0. Route table, verbatim, and **identical before and after my source edits**:

```
Route (app)
┌ ○ /                              ├ ○ /blog
├ ○ /_not-found                    ├ ● /blog/[slug]           (3 paths)
├ ○ /about                         ├ ○ /contact
├ ƒ /admin/[[...segments]]         ├ ƒ /next/exit-preview
├ ƒ /api/[...slug]                 ├ ƒ /next/preview
├ ƒ /api/graphql                   ├ ○ /services
├ ƒ /api/graphql-playground        ├ ● /services/[slug]        (6 paths)
                                   ├ ○ /work
                                   └ ● /work/[slug]            (4 paths)
```

Counted against the expectation: **6 frontend `○`** (`/ /about /blog /contact /services /work`)
**+ `/_not-found`**; **3 `●`**; frontend `ƒ` is **exactly** `/next/preview` and
`/next/exit-preview`. The remaining four `ƒ` are the `(payload)` admin and API routes, which
must be. **No regression.**

### Gate 5 — republishing updates the live route

Run against `pnpm build && pnpm start` with `NEXT_PRIVATE_DEBUG_CACHE=1`, never `pnpm dev`.
The edit was made through the real admin UI in a browser.

```
== before the edit ==
  GET /about (prime)      200 cache=HIT  h1="Five people. That is a decision ."
  GET /about (baseline)   200 cache=HIT  h1="Five people. That is a decision ."

published. form heading now: "Five people.\nEdited at 1785972802845."

== after publishing ==
  GET /about (expect MISS) 200 cache=MISS h1="Five people. Edited at 1785972802845."
  GET /about (expect HIT)  200 cache=HIT  h1="Five people. Edited at 1785972802845."

== untouched routes stay cached ==
  GET /work  200 cache=HIT     GET /blog  200 cache=HIT     GET /  200 cache=HIT

== restored ==
  GET /about 200 cache=MISS h1="Five people. That is a decision ."
  GET /about 200 cache=HIT
  restored to seeded copy: true
```

Server log for the same moment:

```
[02:33:22] INFO: Revalidated pages "about" → /about
FileSystemCache: revalidateTag [ '_N_T_/about' ] undefined
pending revalidates promise finished for: /api/pages/3?depth=0
FileSystemCache: expired tags [ '_N_T_/layout', '_N_T_/(frontend)/layout',
  '_N_T_/(frontend)/about/layout', '_N_T_/(frontend)/about/page', '_N_T_/about' ]
FileSystemCache: set /about
```

**A first attempt looked like a failure and taught me something worth recording.** I first
edited only `pages.title`. The cache invalidated correctly (HIT → MISS → HIT) but `<title>`
never moved, because `/about` passes `page.title` to `documentMetadata` as
`fallbackTitle` **behind** `seo.title`, which the seed populates. The gate was re-run against
an observable that actually renders. Worth knowing: **`pages.title` is not a live-route
observable on any of the four page routes** unless the SEO tab is empty.

**Slug-change carry-in, re-measured** (the upstream bug this was flagged for):

```
== before ==            /work/harbor         200 cache=HIT
                        /work/harbor-renamed 404
== after the slug change ==
  OLD path              /work/harbor         404 cache=MISS
  NEW path              /work/harbor-renamed 200 cache=MISS
  index /work           200 cache=MISS   links harbor-renamed: true   still links /work/harbor: false
== restored ==          /work/harbor 200 · /work/harbor-renamed 404
```

The old path really does go from cached-200 to 404. Not a regression.

### The three extra confirmations

- **375px, zero horizontal overflow** — measured, not eyeballed. Every element's
  `getBoundingClientRect` against `documentElement.clientWidth`, across all nine routes plus
  `/admin`, in dev and production: `client=375 scroll=375 maxScrollX=0 overflow=0`, 143–338
  elements per route.
  One nuance worth stating: `/admin` has two Payload-owned elements (`.nav__header`,
  `.nav__header-content`) whose rects exceed the viewport. They are **clipped by two ancestors**
  (`.nav__scroll{overflow-x:auto}` inside `aside.nav{overflow:hidden,width:275}`), and the
  page cannot scroll sideways — `scrollWidth == clientWidth`, `scrollMaxX = 0`, and
  `window.scrollTo(9999,0)` leaves `scrollX = 0`. My first script counted them as offenders;
  it now walks the ancestor chain. Not ours, and not an overflow.
- **No `any` / `as` / `!` added** — `git diff` over `src/` produces zero matches for any of the
  three. Repo-wide, `any` appears only in prose comments; every `as` is `as const`,
  `as const satisfies`, or an import alias, except two pre-existing assertions in the
  **seed/verify scripts** (`placeholders.ts:110`, `verify.ts:67`), neither in the frontend.
  **Zero non-null assertions anywhere.**
- **`payload-types.ts` current** — regenerating is a no-op. It did legitimately change by one
  line, because `admin.description` flows into the generated JSDoc and I edited `Users.name`'s
  description; regenerating twice more is stable. `npx tsc --noEmit` clean before and after.

---

### README changes

Every falsifiable claim was checked against the code. Corrected:

1. **"`.env` needs two keys"** → three; it already listed three. Added what happens when
   `PREVIEW_SECRET` is unset (preview disabled, not open — `generatePreviewPath` returns
   `null` at `paths.ts:118`).
2. **First-run wording** — now says `/admin` redirects to `/admin/create-first-user`, which is
   what gate 1b observed.
3. **Seed counts** — added the **4 admin users** and **both globals** (they were missing),
   totalled at **51 documents**, and noted all nine block types and all six variants are seeded.
   The other counts were correct.
4. **`verify.ts` 49 → 56 assertions.** Stale since ticket 17.
5. **Added `verify:seed` to `package.json`** (`payload run src/seed/verify.ts`) and to the
   script table; tested — `pnpm verify:seed` → 56 PASS / 0 FAIL.
6. **Script table** — added `pnpm verify:seed` and `pnpm lint` with its broken marker.
7. **Adding a tenth block** — the four steps were accurate and stayed. Added that there is no
   union to hand-maintain (`LayoutBlock = NonNullable<Page['layout']>[number]`, which is *why*
   step 3 forces step 4), that `blocks/index.ts` needs no per-block export, and the
   **duplicate-slug guard** that `blocks/config.ts` throws at config-build time. Named the
   actual 49-char identifier (`_pages_v_blocks_case_study_showcase_parent_id_idx`) — re-measured
   from the live schema, still 49 of 63 across 63 tables.
8. **Routes / prerender** — replaced the vague "only dynamic routes are…" with the counted
   table (6 frontend `○` + `/_not-found`, 3 `●`, 2 frontend `ƒ`) and said why it is the
   *precondition* for gate 5 rather than a nice-to-have.
9. **Post bylines added** — `posts.author` → `team`, rendered on `/blog` and `/blog/[slug]`,
   with the reason (`users.read` is `authenticated`, so an anonymous `overrideAccess: false`
   read returns a bare id) and the warning not to "fix" it by opening up `users`.
10. **Revalidation rewritten**. The old text implied one rule for everything. It now separates
    the drafted collections (status-gated) from `services`/`team`/`testimonials`/`media`, which
    have **no** `_status` and where a copy-pasted gate would be a dead hook — as a reach table.
    **The `team` row is the ticket's ask and is now correct post-17**: `/about` **plus** `/blog`
    **plus** one `/blog/<slug>` per *published* post that person authored, enumerated with
    `overrideAccess: false, user: null` so unpublished posts filter out; and **delete falls
    back site-wide on purpose** because `ON DELETE SET NULL` has already fired by `afterDelete`.
    Slug-change behaviour restated with what I measured.
11. **New `## Known issues`** — `pnpm lint`, and the dev-only `/admin` console error.

Spot-checked and left alone as accurate: version pins (`tailwindcss@4.3.3`,
`lucide-react@1.28.0`, `@tailwindcss/typography@0.5.20` all confirmed installed), the
`DATABASE_URL`-not-`URI` warning, the seed's byte-identical claim, `/` not hardcoded, the block
list and its order against `layoutBlocks`, the three variant pairs, hybrid sourcing, split
barrels, `depth: 2`, the `/contact` form and 403, every file path in the drafts table (all 14
exist), the 375/768/1440 breakpoints, `services` having neither `livePreview` nor `preview`,
the `overrideAccess` and `Where`-constraint security notes, and the whole Vercel section
against `src/collections/Media.ts`'s TODO.

### The three fixes

1. **`src/app/(frontend)/lib/prose.ts`** — the "stopgap … one-line follow-up" claim replaced
   with the ticket-17 measurement: all 13 element types differ, body line-height 26.4 → 28px,
   `h2` loses its `--text-h2` clamp, blockquote rule 1px → 4px, inline `code` loses its chip,
   and `TwoColumnText`/`Faq` pass no `prose` class so the constant is their only styling.
   Points at `RichText.tsx` (already corrected by 17) for the full table.
2. **`src/collections/Users.ts:28`** — `'Byline shown on posts.'` →
   `'Who this login belongs to. Shown in /admin only — not a public byline.'`, with a comment
   explaining that bylines come from `team`. This flows into `payload-types.ts` JSDoc, hence the
   one-line regeneration.
3. **`pnpm lint` — diagnosed, not fixed, nothing installed.**
   ```
   Oops! Something went wrong! :(
   ESLint: 9.39.5
   Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@eslint/eslintrc'
     imported from /Users/kave/Repos/nextnote-poc/eslint.config.mjs
   eslint exit code: 2
   ```
   Pre-existing and scaffold-inherited. `eslint.config.mjs:3` imports it for `FlatCompat`;
   it is **not** in `package.json`. It *is* in `node_modules/.pnpm/@eslint+eslintrc@3.3.6` as a
   transitive dependency of `eslint`, and pnpm's strict layout correctly refuses to resolve an
   undeclared package — so it looks installed and is not.
   **Exact one-line fix: `pnpm add -D @eslint/eslintrc`.** It downloads nothing —
   `@eslint/eslintrc@3.3.6` is already resolved in `pnpm-lock.yaml` (lines 812, 5078, 7177).
   Recorded in the README's Known issues, with the no-new-dependency alternative noted
   (rewrite `eslint.config.mjs` against `eslint-config-next/core-web-vitals` and
   `eslint-config-next/typescript`, dropping `FlatCompat` — a real rewrite, not a one-liner).
   Nothing else depends on it: `pnpm build` runs its own TypeScript check and `tsc --noEmit`
   is clean.

---

### Did not pass, or could not verify

Nothing failed. These are the honest soft spots.

- **`pnpm lint` still throws.** Deliberate — it is a dependency decision the user is being
  asked separately — but it *is* a shipped script that exits 2. Documented, not fixed.
- **The dev-only `/admin` console error is a real console error under `pnpm dev`.** It is
  React's, it is `__DEV__`-gated, and it is gone in production — but if the gate is read as
  "zero browser-console errors in dev", `/admin` does not meet it. I could not reproduce it
  deterministically in isolation (a fresh page hitting an already-compiled `/admin` was clean),
  so I cannot state its exact trigger, only its origin frame and that production is clean.
- **Gate 5 was proven on `pages` (`/about`) and `caseStudies` (slug change on `/work/harbor`).**
  `posts` and the four undrafted collections were **not** individually re-driven through the
  admin UI this session; their hook code was read and ticket 14/17 measured them. The `team`
  precision claim in the README is ticket 17's measurement, not mine.
- **Contact form end-to-end was not re-run this session.** `/contact` renders clean and the
  `enquiries` 403 is asserted by ticket 13's script, which I did not re-execute. The form's
  submit path is therefore inherited evidence, not fresh.
- **`pnpm test` / `test:int` / `test:e2e` were never run** — the scaffold's Playwright/Vitest
  harness is not one of the gates and is not wired to this project's content. It is also not in
  the README's script table, which now looks like a deliberate omission but is not documented
  as one. Worth a decision from the orchestrating session: wire it, delete it, or say why.
- **Schema drift note, not a defect.** The live schema reads **63 tables / 223 indexes**
  (`sqlite_master`) against the map's "62 tables / 241 indexes" from ticket 11 — `enquiries`
  added the table, and the index delta is an accounting difference (`sqlite_master` excludes
  auto-indexes). The number that matters is unchanged: **longest identifier 49 of 63**.
- **`nextnote.db` differs byte-for-byte from its pre-session backup.** Expected — it was
  reseeded twice plus driven through publishes and restores. Content equivalence is proven by
  `verify:seed` 56/0, not by a file checksum.
