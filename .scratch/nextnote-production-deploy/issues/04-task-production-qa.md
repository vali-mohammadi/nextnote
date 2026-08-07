# Production QA — is it actually usable?

Type: task
Status: resolved
Blocked by: 03
Parent: [Map: nextnote production deploy](../map.md)

## Question

The user's goal in their words: *"test the functionalities on the production website — like editing contents and things like that."* A green deploy is not the destination; a working admin is.

Exercise each of these **against the live production URL**, with evidence:

1. **Public pages**: all nine routes render with seeded content, no console errors, at 375 and 1440. Images actually load (they now come from Blob, not local disk — a broken image here means the storage swap is wrong).
2. **Admin login** at `/admin` with the seeded credentials.
3. **Edit content and publish** — change a hero heading, publish, and confirm the live route updates. This is gate 5 in production, and it is the headline ask. Note: `x-nextjs-cache` behaves differently behind Vercel's CDN than behind `next start` — establish what the correct evidence *is* here (`x-vercel-cache`, age headers, a hard refresh) rather than copying the local method and mis-reading it.
4. **Upload an image** through the admin — this is the one that proves Blob and `clientUploads: true`. Confirm the resulting URL is a blob URL and the image renders on the public site.
5. **Contact form** — submit from the production site; confirm the row appears in the production admin. Record the id for cleanup.
6. **Draft preview** — set a document to draft, open it via the preview route, confirm it renders for an authenticated editor and 404s anonymously. The draft-leak defence must survive the adapter swap.
7. **Revalidation reach** — editing a team member should update `/blog`; editing a case study should update `/work`. Spot-check one.
8. Anything that behaves differently from local — record it, whether or not it is a defect.

Finish with an honest list of what passed, what failed, and what you could not verify. **A failure here is reported, not fixed** — the orchestrator decides.

**Owns:** this ticket file and production QA actions (including the test enquiry). Code READ-ONLY. No git commands. Never print a secret.

## Evidence log (live, https://nextnote-theta.vercel.app)

### 0. The handed-over admin credentials are WRONG — and the real ones are the public defaults

The credentials this ticket was launched with (`kave@axtiq.com` / a 20-char password) do not
exist in production. `POST /api/users/login` → **401** `"The email or password provided is
incorrect."` Not a typo and not a lockout: the account is absent.

Read-only `SELECT id, email, name, created_at FROM users` against Neon (env sourced from
`.env.production.local` in a subshell, never printed) returns **four** rows, all created
**2026-08-07T00:25:24–26Z** — i.e. by ticket 05's `migrate:fresh` + reseed, which wiped the
earlier seed the credentials came from:

| id | email | name |
| -- | ----- | ---- |
| 1 | `dev@payloadcms.com` | Halyard admin |
| 2 | `maren@halyard.studio` | Maren Thygesen |
| 3 | `halima@halyard.studio` | Halima Sarr |
| 4 | `frankie@halyard.studio` | Frankie Doyle |

`SEED_ADMIN_EMAIL` was **not** set on that final production seed, so `src/seed/copy/team.ts:69`
fell through to its default. `SEED_PASSWORD` was not set either:

```
POST /api/users/login  dev@payloadcms.com + <handed-over password> → 401
POST /api/users/login  dev@payloadcms.com + halyard-dev            → 200 {"message":"Authentication Passed","user":{"id":1,...}}
```

**Reported, not fixed (finding, and it is a security one).** The live public site's admin is
reachable with `dev@payloadcms.com` / `halyard-dev` — a credential pair printed verbatim in
this repo's own `README.md:39`. Ticket 06 plans to rotate "the `kave@axtiq.com` password";
that account does not exist, so as written ticket 06 would rotate nothing and leave the
default admin standing. All QA below uses the working credentials.

### 1. Admin login + dashboard inventory — PASS

`https://nextnote-theta.vercel.app/admin/login` → `/admin`, headless Chromium (Playwright 1.58.2,
the repo's own version, driven from a scratchpad script; no repo file was written).

Dashboard renders **all nine collections and both globals** — scraped from the dashboard's own
links, not from a screenshot:

```
/admin/collections/pages      /admin/collections/posts      /admin/collections/caseStudies
/admin/collections/services   /admin/collections/team       /admin/collections/testimonials
/admin/collections/enquiries  /admin/collections/media      /admin/collections/users
/admin/globals/header         /admin/globals/footer
```

Nav labels match the configured labels (`Case studies`, `Media`, `Enquiries`, …).
Console errors 0, page errors 0. One `net::ERR_ABORTED` on an `/admin?_rsc=…` prefetch — the
browser cancelling an in-flight RSC prefetch as the script closed the context, not a site error.

### 2. Edit content and publish — **PASS. This is the headline, and it works.**

#### What the correct evidence is behind Vercel's CDN, and why

`x-nextjs-cache` is not emitted by the Vercel edge at all — the header set on a prerendered
route here is `x-nextjs-prerender: 1` plus **`x-vercel-cache`** and **`age`**. So the local
gate-5 method (`HIT → publish → MISS → HIT`) does not transliterate; reading a `HIT` after a
publish and calling it a failure would be a misreading. What I used instead, and why each piece
is load-bearing:

1. **`x-vercel-cache: REVALIDATED`** — Vercel's own value for "the entry was invalidated, so this
   request re-rendered it". It is the CDN-side analogue of a local `MISS`, and it is the value
   that `revalidatePath` produces. A plain `MISS` would mean "never cached here"; `STALE` would
   mean a timer expired. `REVALIDATED` specifically means an invalidation was honoured.
2. **`age` resetting to 0 and the entry's `date` moving forward** — proves the *stored object was
   replaced*, not that a different PoP answered.
3. **The rendered HTML changing** — the only thing that actually matters to a reader, and the
   only evidence a cache header cannot fake.
4. **A pre-measured control that rules out a timer.** `x-nextjs-stale-time: 300` is on every
   response and would make "the content changed within 5 minutes" worthless as proof. So before
   editing anything I polled `/` every ~13 s from a cold entry and watched `age` climb
   **0 → 336 with `cache=HIT`, one unchanged etag and unchanged content the whole way**. Past 300
   with no refresh: there is no 5-minute ISR expiry, so nothing but an explicit invalidation can
   move this entry. (`x-nextjs-stale-time` is the client router-cache hint, not an ISR TTL.)

#### The measurement

Edited **`pages` → Home → `layout.0` (hero) → `lede`** in the live admin (real browser, real
session, typed into `#field-layout__0__lede`), then clicked **Publish changes**. The polling
continued across the click. Unedited log lines, `/` only:

```
00:46:37 age=336 cache=HIT         etag="28b44dcd32c5b660916e897381cf5ab2" lede=If your strategy needs a glossary, it isn't one.
00:46:40 age=339 cache=HIT         etag="28b44dcd32c5b660916e897381cf5ab2" lede=If your strategy needs a glossary, it isn't one.
00:46:53 age=0   cache=REVALIDATED etag="mhqoqzvdbe2bfj"                   lede=PRODUCTION QA MARKER 2026-08-07 — this sentence was typed in the live admin.
00:46:55 age=2   cache=HIT         etag="mhqoqzvdbe2bfj"                   lede=PRODUCTION QA MARKER …
00:47:54 age=61  cache=HIT         etag="mhqoqzvdbe2bfj"                   lede=PRODUCTION QA MARKER …
```

`age 339 → 0`, `HIT → REVALIDATED → HIT`, new etag, new body — inside a 13-second window
containing the Publish click, on an entry that had just proved it would not expire on its own.
Admin still reported `Status: Published`. No deploy was triggered (no git push, no `vercel
deploy`; the same deployment served both bodies).

#### Delta from local worth recording: **the save is a Server Action, not a REST PATCH**

`src/hooks/revalidate.ts:26-29` states the premise that lets `revalidatePath` be called from a
hook: *"Saving in `/admin` is an HTTP `PATCH` to `/api/<collection>/<id>`"*. Measured in
production on Payload 3.87, it is **not**: the save is `POST https://…/admin/collections/pages/2`
— a Next Server Action on the admin route. (Both observed POSTs then show `net::ERR_ABORTED`,
which is the browser cancelling the RSC stream as the form re-renders, not a failure.)
The conclusion the docblock draws still holds — a Server Action is also a valid `revalidatePath`
call site, and the invalidation demonstrably fired — but **the stated reason is wrong**, and
`savedAsDraft(req)` reads `req.query.draft`, which is a REST-shaped signal. Flagged, not fixed;
see item 5 for what that costs in practice.

#### Restore — PASS, and the restore propagated the same way

Same route, same method, edited back through the admin and republished:

```
00:48:42 age=109 cache=HIT         etag="mhqoqzvdbe2bfj" lede=PRODUCTION QA MARKER …
00:48:56 age=0   cache=REVALIDATED etag="a6x4x772wy2bcx" lede=If your strategy needs a glossary, it isn't one.
00:48:58 age=1   cache=HIT         etag="a6x4x772wy2bcx" lede=If your strategy needs a glossary, it isn't one.
```

Byte-level confirmation at the database, not just the edge —
`select lede from pages_blocks_hero where _parent_id = 2` → `If your strategy needs a glossary,
it isn't one.` — identical to the seed literal at `src/seed/copy/pages.ts:177`. **Content fully
restored.**

Residue, disclosed: the home page now carries **two extra versions** (Versions 1 → 3) from the
edit and the restore. Payload keeps version history by design and there is no clean way to
un-write it; the live and published state are correct.

### 3. Image upload through the admin — PASS, and it takes the real `clientUploads` path

Uploaded a 7,853-byte 64×64 PNG generated for this run (`qa-upload-probe.png`) via
`/admin/collections/media/create` in the browser. Created **media id 19**.

The network trace is the point — this is the browser path the seed never exercises:

```
POST https://nextnote-theta.vercel.app/api/vercel-blob-client-upload-route  → 200   (token mint)
PUT  https://vercel.com/api/blob/?pathname=qa-upload-probe.png             → 200   (browser → Blob, direct)
POST https://nextnote-theta.vercel.app/api/media?depth=0                   → 201   (metadata only)
GET  https://nextnote-theta.vercel.app/api/media/file/qa-upload-probe.png  → 200   (thumbnail)
```

The `PUT` goes to `vercel.com/api/blob` and **not** through a Vercel Function, which is exactly
what `clientUploads: true` is for (`src/collections/Media.ts:36-45`, the 4.5 MB function-body
cap). Only metadata reaches Payload. Admin thumbnail rendered for real (`img.complete &&
naturalWidth > 0`).

Object is genuinely in the store, asked authoritatively via the store's own list API
(`GET https://vercel.com/api/blob`, `x-api-version: 12` — the method `src/seed/blob.ts` argues
for) — **19 objects, 18 seeded + the new one at the exact byte count**:

```
qa-upload-probe.png  7853B  uploaded=2026-08-07T00:51:35.000Z
```

Served to an anonymous client from the live site's own media route, and byte-identical:

```
GET /api/media/file/qa-upload-probe.png → HTTP 200, content-type: image/png,
    content-length: 7853, x-vercel-cache: MISS (fresh from origin, not a warm edge)
sha256 downloaded == sha256 uploaded  (73e3d174…1532)
```

Row: `id=19 filename=qa-upload-probe.png mime=image/png filesize=7853 width=64 height=64`.

**Clarification on the ticket's wording, not a defect.** The ticket asks to "confirm the
resulting URL is a blob URL". It is not, and should not be: `media.url` is
`/api/media/file/qa-upload-probe.png`. `disablePayloadAccessControl` is deliberately unset, so
Payload proxies the object through its own route and `access.read` stays enforceable — the same
shape as all eighteen seeded files. The bytes live in Blob (proved by the store listing); the URL
is Payload's by design.

### 4. Contact form end to end — PASS. **Enquiry id `1` — delete this row in cleanup.**

Submitted from `https://nextnote-theta.vercel.app/contact` in a **fresh anonymous browser
context** (no admin cookie), so this is the public path through the server action.

- Form swapped to the success panel: *"RECEIVED — Thank you, Production QA T04-005311."*
  (screenshot `contact-submitted.png` in the run scratchpad).
- Row landed in Neon: `id=1`, `submitted_at=2026-08-07T00:53:13.966Z` — server-stamped, ~46 ms
  before `created_at`, i.e. the action's own `new Date()` and not a browser value.
- Visible in the **production admin** at `/admin/collections/enquiries` — "1-1 of 1" — and the
  detail view at `/admin/collections/enquiries/1` carries name, email, company and the full
  message. Console errors 0.

```
name       Production QA T04-005311
email      production-qa@example.invalid
company    Wayfinder ticket 04
message    Automated production QA submission, marker T04-005311. Safe to delete. …
```

**CLEANUP OWED: delete `enquiries` row id 1.** It is the only row in the collection.

Small observation, not a defect: `submittedAt` reads back as `null` in the admin *form control*
(`#field-submittedAt`) while the list column and the database both show the correct timestamp —
the field is `admin.readOnly`/date-picker rendered, so there is no plain input to scrape. Noted
only so the `null` above is not misread as data loss.

### 5. Draft preview — PASS, and the draft-leak defence survives on Vercel

Subject: the seeded `caseStudies` document `sundgren` (id 5, `Status: Draft`). Nothing was
changed — no need to draft something new, the seed already provides the case.

| # | What | Result |
| - | ---- | ------ |
| A1 | anonymous `GET /work/sundgren` | **404**, empty body |
| A2 | anonymous `GET /work` | 200, and the word "sundgren" appears **nowhere** in the rendered text |
| B2 | admin doc 5 renders a **Preview** button (`/next/preview?path=%2Fwork%2Fsundgren&previewSecret=…`) | present |
| B3 | authenticated editor follows that href | **200**, lands on `/work/sundgren` |
| B4 | the draft actually renders | `h1 = "Sundgren"`, 2,331 chars of body text, "Draft preview / Exit" banner visible (screenshot) |
| B5 | cookies after preview | `payload-token`, `__prerender_bypass` |
| C1 | **the same preview URL, secret and all, from a session-less browser** | **403** "You are not allowed to preview this page" |
| C2 | anonymous `GET /work/sundgren` again | **404** |

C1 is the one that matters: the `PREVIEW_SECRET` is in that URL and it is still refused. The
real gate — `payload.auth({ headers })` in `src/app/(frontend)/next/preview/route.ts` — is what
answers, exactly as its docblock claims, and it answers the same way behind Vercel's CDN as it
does locally. Console errors 0 on the rendered draft.

(The preview secret is not reproduced anywhere in this file. It appears in the admin's own
button href by design; it is a handshake token, not a credential.)

### 7. Console cleanliness on the live site at 375 and 1440 — PASS

All nine routes, real Chromium, `load` + a scripted full-page scroll to trigger every
`Reveal`/intersection effect, at **1440×900** and **375×812**:

```
                                              1440                375
/                                    200  0 err / 0 broken   200  0 err / 0 broken
/about                               200  0 err / 0 broken   200  0 err / 0 broken
/services                            200  0 err / 0 broken   200  0 err / 0 broken
/work                                200  0 err / 0 broken   200  0 err / 0 broken
/blog                                200  0 err / 0 broken   200  0 err / 0 broken
/contact                             200  0 err / 0 broken   200  0 err / 0 broken
/work/ostgard                        200  0 err / 0 broken   200  0 err / 0 broken
/blog/most-rebrands-…                200  0 err / 0 broken   200  0 err / 0 broken
/services/positioning                200  0 err / 0 broken   200  0 err / 0 broken
```

- **0 console errors, 0 uncaught page errors, 0 failed or 4xx/5xx subrequests** at both widths.
- **0 broken images** — every `<img>` reported `complete && naturalWidth > 0`, i.e. the Blob
  round-trip works in a real renderer, not just as a 200 from curl.
- **No horizontal overflow** at either width (`documentElement.scrollWidth <= innerWidth`).
- Only console output at all: Chrome's `"preloaded using link preload but not used"`
  **warnings** at 1440 on `/about`, `/work` and `/blog/<slug>`. These are Next's `<Link>`
  prefetching neighbouring routes' RSC payloads, whose preload hints then go unused because the
  visitor never navigates. **Not errors, and zero of them at 375** (the mobile viewport shows
  fewer links in-viewport, so fewer prefetches fire). Nothing to fix; recorded because the
  ticket asked for anything that differs.

### 6. Revalidation reach — PASS, and it is precise as well as reaching

Spot-check taken on the **harder** of the two options: `team` → `/blog` bylines, which crosses
collections (`posts.author` → `team`, `src/hooks/revalidate.ts:390-431`). Edited
`team` id 1 (Maren Thygesen) `role` → a marker string, in the admin, and watched four routes
including a control:

```
                                              BEFORE                          AFTER (same minute)
/about                              age=815 HIT  oldRole=1 marker=0   →  age=0   REVALIDATED  oldRole=0 marker=1
/blog                               age=800 HIT  oldRole=1 marker=0   →  age=0   REVALIDATED  oldRole=0 marker=1
/blog/most-rebrands-…               age=785 HIT  oldRole=1 marker=0   →  age=0   REVALIDATED  oldRole=0 marker=1
/            (control, unaffected)  age=455 HIT  marker=0             →  age=471 HIT          marker=0
```

Two things proved at once:

1. **Reach.** All three routes that carry this person's byline — the `/about` bio, the `/blog`
   index card, and the individual post — flipped in the same instant. `authoredPostPaths()`
   really does find her one authored post and invalidate its URL.
2. **Precision.** `/` did **not** move: its `age` kept climbing (455 → 471 → 480 → 491 → 505 →
   515) and it stayed `HIT` throughout both the edit and the restore. `revalidateTeam` passes
   `siteWide: false`, and that is observably true in production rather than merely asserted.

Restored to `Founder and strategy director` through the same admin form; all three routes went
`REVALIDATED` again with the original text back, `/` still untouched. Database confirms:
`team id=1 role='Founder and strategy director'`. Console errors 0 on every step.

### 8. Things that behave differently from local, or are otherwise worth recording

**a. `x-nextjs-cache` does not exist on Vercel; `x-vercel-cache: REVALIDATED` is the analogue.**
Already covered under item 2, restated here because it is the answer to the map's open question
*"What production QA can actually prove about revalidation."* It can prove it exactly, and the
value to look for is `REVALIDATED` alongside `age → 0`, with an `age`-past-`stale-time` control
run first so a timer cannot be mistaken for an invalidation.

**b. The admin save is a Next Server Action, not a REST `PATCH`.** Measured: the save POSTs to
`https://…/admin/collections/<slug>/<id>`, not `PATCH /api/<slug>/<id>`. The docblock at
`src/hooks/revalidate.ts:26-29` asserts the latter as the reason `revalidatePath` is legal in the
hook. Stale premise, sound conclusion. **Documentation defect, reported not fixed.**

**c. …but the `savedAsDraft` gate still works, which I checked because (b) put it in doubt.**
`savedAsDraft(req)` reads `req.query.draft`, a REST-shaped signal, so (b) made it plausible that
a **Save Draft over a published document** would now over-invalidate. Measured on `/`:

```
BEFORE          age=581 HIT   draft marker on public page=0   original present=1
Save Draft →    admin shows "Status: Changed — Revert to published"
+0s             age=593 HIT   marker=0  original=1
+10s            age=603 HIT   marker=0  original=1     ← age still climbing: NO revalidation fired
authenticated preview of that same draft → marker VISIBLE
```

`age` climbed straight through the draft save, so the gate held: a draft-only save neither
changed the public page nor wasted an invalidation, while the editor's own preview showed the
unpublished text. Then republished the original; status back to `Published`. **This is the
opposite of a defect and it is the harder half of the drafts story.**

**d. `net::ERR_ABORTED` is normal here and must not be read as breakage.** It appears on
`?_rsc=…` prefetches and on the admin's own save POST, and is Chromium cancelling an in-flight
RSC stream when the page re-renders or navigates. Every such request had a successful outcome.

**e. Chrome "preloaded but not used" warnings** — item 7. Next `<Link>` prefetch, 1440 only,
zero at 375. Warnings, not errors.

**f. All nine routes are still genuinely prerendered after the Postgres swap** — the map's
standing worry. Every one answers `x-nextjs-prerender: 1` with `x-vercel-cache: HIT`, including
the three dynamic-segment routes:

```
/  /about  /services  /work  /blog  /contact  /work/ostgard  /blog/<slug>  /services/<slug>
   → prerender=1, cache=HIT, 9/9
```

**g. `payload_migrations` is clean**: exactly one row, `batch 1: 20260806_223349_initial`. No
`batch: -1` poison row (ticket 05's trap). I ran no `payload` CLI against Neon; database access
was read-only `SELECT` throughout, except through the admin UI itself.

## Final state after QA — everything restored

| Thing | State |
| ----- | ----- |
| `pages` id 2 hero lede | `If your strategy needs a glossary, it isn't one.` — byte-identical to `src/seed/copy/pages.ts:177` |
| `pages` id 2 status | `published` |
| `team` id 1 role | `Founder and strategy director` — original |
| `caseStudies` ostgard / sundgren | `published` / `draft` — untouched |
| anonymous route sweep | `/ /about /services /work /blog /contact /work/ostgard /blog/<slug> /services/<slug> /admin` → **200 ×10**; `/work/sundgren` → **404**; `/work/nope` → **404** |
| draft leak | `/api/enquiries` → **403**; `/api/pages?draft=true` → 4 docs, all `published`; `/api/caseStudies?draft=true` → 4 docs, `sundgren` **absent** |
| migrations | 1 row, batch 1 |

**Residue left behind, deliberately, for the orchestrator to clear:**

1. **`enquiries` id 1** — the QA submission. Only row in the collection. **Delete it.**
2. **`media` id 19 / `qa-upload-probe.png`** (7,853 B in Blob) — the upload probe. Referenced by
   no document. Left in place because deleting it destroys the evidence for item 3; deleting the
   row from `/admin` also removes the Blob object via `revalidateMediaDelete`/the storage adapter.
3. **`pages` id 2 now has 5 version rows** instead of 1, from the edit / restore / draft-save /
   republish cycle. Content is correct; only history grew. Not removable cleanly.

## Answer

**The admin works in production.** Logged in, edited the home page, published, and watched the
live route change — then put it back. Nine collections, two globals, uploads, the public contact
form, draft preview and cross-collection revalidation all exercised against
`https://nextnote-theta.vercel.app` in a real browser.

### Passed (7 of 8 items, plus 3 extras)

| # | Item | Evidence |
| - | ---- | -------- |
| 1 | Admin login + dashboard | 9 collections + 2 globals enumerated from the dashboard's own links |
| 2 | **Edit content and publish** | `age 339 HIT` → `age 0 REVALIDATED` → `HIT`, new etag, new body, in a 13 s window around the Publish click, on an entry pre-proved not to expire on a timer (`age` reached 336 unchanged) |
| 2b | **Restore** | same transition in reverse; DB value byte-identical to the seed literal |
| 3 | Image upload | token-mint → **direct browser `PUT` to `vercel.com/api/blob`** → `POST /api/media` 201; store list shows **19 objects**, the new one at 7,853 B; anonymous GET of `/api/media/file/…` returns the same sha256 |
| 4 | Contact form | success panel, `enquiries` **id 1**, visible in the production admin |
| 5 | Draft preview | 404 anonymous → 200 for the authenticated editor via the admin's Preview button → **403 for the same URL without a session** → 404 anonymous again |
| 6 | Revalidation reach | `/about` + `/blog` + `/blog/<slug>` all `REVALIDATED` on one `team` edit; **`/` provably untouched** (`age` climbed 455→515 across both edit and restore) |
| 7 | Console cleanliness | 9 routes × 2 viewports: **0 errors, 0 page errors, 0 failed requests, 0 broken images, no horizontal overflow** |
| + | Save-draft gate | a draft-only save over a published document fired **no** invalidation (`age` climbed through it) while the editor's preview showed the draft |
| + | Still prerendered | `x-nextjs-prerender: 1` on 9/9 routes after the Postgres swap |
| + | Draft-leak defence | intact under the adapter swap — see the table above |

### Failed / needs a decision

1. **The admin credentials this effort believes in do not exist, and the ones that work are
   published defaults.** `kave@axtiq.com` is absent from `users`; the live admin opens with
   `dev@payloadcms.com` / `halyard-dev`, the pair printed in `README.md:39`. Ticket 05's
   `migrate:fresh` reseed ran without `SEED_ADMIN_EMAIL` / `SEED_PASSWORD`. **The site is public
   with default credentials, and ticket 06 as written would rotate an account that isn't there.**
2. **`src/hooks/revalidate.ts:26-29` states a premise that is false in production** — the admin
   save is a Server Action POST, not a REST `PATCH`. Conclusion still holds; the reasoning is
   stale. Documentation defect.

### Could not verify, and why

- **The uploaded image painted onto a *public* page.** Proved: it is in the Blob store, it
  renders as a real image in the admin (`naturalWidth > 0`), and the live site serves it
  anonymously from `/api/media/file/qa-upload-probe.png` byte-identically. **Not proved:** it
  attached to a published document and rendered inside a public template — that needed a further
  mutation of published content to set up and tear down, which I judged a worse trade than the
  marginal evidence. The template path itself is exercised by the 18 seeded images, all of which
  render at both viewports.
- **Whether `SEED_PASSWORD` was set and simply differs**, versus never set at all. Both defaults
  matched, which is strong, but I stopped after two login attempts to avoid tripping Payload's
  lockout on the only working admin account.
