# Draft mode, live preview, and revalidation hooks

Type: task
Status: resolved
Blocked by: 03, 04, 13
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide once both research tickets have landed — wire the editing loop.

1. **Preview route.** Build the draft-mode entry handler per the research ticket: authenticate, `draftMode().enable()`, redirect to the document's route. Plus an exit route.
2. **Payload config.** Set `admin.livePreview` URLs and per-collection `preview` functions for `pages`, `posts`, `caseStudies`, with sensible breakpoints.
3. **Draft-aware fetching.** Routes read draft mode and pass `draft: true`. Confirm anonymous requests still cannot see drafts — test it, don't assume it; this is where the access rules and draft mode intersect and it is easy to leak.
4. **`afterChange` / `afterDelete` revalidation hooks** on every collection and both globals, using the path map from the research ticket. Handle unpublish and delete, not just publish.
5. **Suppress hooks during seeding** so `pnpm seed` doesn't thrash revalidation.
6. Add the live-preview refresh listener if the research ticket found one is needed.

Verify: the draft case study from the seed is viewable via preview and invisible on the public route; editing a page in `/admin` and republishing updates the live route — **verification gate 5**.

## Carried in from research

From [Draft Mode + live preview wiring](03-research-draft-mode-live-preview.md), which is resolved — read its findings file before starting:

- **Do not copy the upstream pattern.** `overrideAccess: isDraftMode` (used by both the Payload docs and the official website template) turns `__prerender_bypass` into an unbound bearer token that bypasses all access control. Use `overrideAccess: false` unconditionally + the real `user` from `payload.auth()`. The findings file has a replay test — send only `__prerender_bypass` with no `payload-token` and confirm no draft comes back.
- Keep `await headers()` **inside** `if (isDraft)`. Outside it, every route goes dynamic and the static build is lost silently — which would also invalidate gate 4's meaning.
- Reject `//`-prefixed redirect targets, not just non-`/` ones; upstream's check admits protocol-relative open redirects.
- The exit route must be triggered from a `<form>`, never a `<Link>` — prefetch would clear the cookie before the click.
- **`revalidateTag` gained a required second argument in Next 16.** If the scaffold really is on Next 16, upstream revalidation hooks copied from Next 15 code will not compile. Confirm against whatever [On-demand revalidation from afterChange hooks](04-research-revalidation-from-hooks.md) concludes.
- **Open dependency question:** the server-side live-preview listener normally comes from `@payloadcms/live-preview-react`, which is **not** in the blank template and so needs user approval per the map's Notes. A ~25-line zero-dependency hand-rolled equivalent is in the findings file; **default to that** — the user has not been asked, so do not install the package.

From [Idempotent seed](15-task-seed-with-svg-placeholders.md) and [Block configs](11-task-blocks-schema-renderer-contract.md), both resolved:

- **Your hooks MUST honour `req.context.disableRevalidate`.** The seed passes it on all 51 writes. If a hook ignores it, `pnpm seed` immediately starts throwing `Invariant: static generation store missing` and **verification gate 2 breaks** — you would be the thing that broke an already-passing gate. Re-run `pnpm seed` after adding hooks to prove you didn't.
- `RenderBlocks` takes `draft`/`user` as **props**; nothing inside a block reads cookies. That is what makes the same blocks safe on the public route and in draft preview. Preserve it — do not reach for `draftMode()` inside a block.
- The seeded draft case study is **`sundgren`**. Anonymous `find` returns 4 case studies without it; authenticated returns 5 with it at `_status: 'draft'`. That is your ready-made draft-mode test subject.
- Admin login for testing: `dev@payloadcms.com` / `halyard-dev` (overridable via `SEED_ADMIN_EMAIL` / `SEED_PASSWORD`).

## Answer

### Files

| Concern | File |
| --- | --- |
| Draft-mode entry | `src/app/(frontend)/next/preview/route.ts` → `GET /next/preview?path=…&previewSecret=…` |
| Draft-mode exit | `src/app/(frontend)/next/exit-preview/route.ts` → `GET /next/exit-preview` (307 → `/`) |
| Document → URL, one source of truth | `src/collections/paths.ts` (`documentPath`, `indexPath`, `generatePreviewPath`) |
| All revalidation hooks | `src/hooks/revalidate.ts` |
| Breakpoints (375 / 768 / 1440) | `src/payload.config.ts` → `admin.livePreview.breakpoints` |
| `livePreview.url` + `preview` | `src/collections/{Pages,Posts,CaseStudies}.ts` → `admin` |
| Hook wiring | `Pages`, `Posts`, `CaseStudies`, `Services`, `Team`, `Testimonials`, `Media`, `globals/Header`, `globals/Footer` |
| Live-preview listener (hand-rolled) | `src/app/(frontend)/lib/LivePreviewListener.tsx` |
| Draft banner + exit `<form>` | `src/app/(frontend)/lib/PreviewBanner.tsx`, rendered from `src/app/(frontend)/layout.tsx` |
| Env | `PREVIEW_SECRET` added to `.env` and `.env.example` |

Nothing installed. `@payloadcms/live-preview-react` is **not** a dependency — the ~25-line
hand-rolled `RefreshRouteOnSave` equivalent is used, and it needed no compromise.

`livePreview` and `preview` are set only on the three drafted collections. Both signatures
are used as documented: `livePreview.url: ({ data }) => …` (one destructured object) and
`preview: (doc) => …` (positional). Breakpoints are declared once at the root and reach the
collections through Payload's shallow merge in `getLivePreviewConfig` — **verified in the
rendered admin edit view**, which contains all three labels plus the handshake URL:

```
occurrences of the preview handshake URL in /admin/collections/caseStudies/5 : 3
    next/preview?path=%2Fwork%2Fsundgren&previewSecret=…
    Mobile — 375   Tablet — 768   Desktop — 1440
```

### Revalidation map (final)

| Collection / global | Drafts | Paths | Site-wide (`revalidatePath('/','layout')`) |
| --- | --- | --- | --- |
| `pages` | yes | `home → /`, else `/<slug>`; **+ old path** on unpublish *or* slug move | on publish/unpublish transition or slug move |
| `posts` | yes | `/blog/<slug>` **+ `/blog`**; + old path | same |
| `caseStudies` | yes | `/work/<slug>` + `/work`; + old path | **always** (`caseStudyShowcase` is block-placed) |
| `services` | no | `/services/<slug>` + `/services`; + old path on slug move | always (`servicesGrid`, `/work/<slug>` related strip) |
| `team` | no | `/about` | no |
| `testimonials` | no | — | always (only ever rendered by `testimonialSlider`) |
| `media` | no | — | on **update** and delete; **not** on create |
| `header`, `footer` | n/a | — | always (they are the layout, so this is exact, not blunt) |
| `enquiries`, `users` | n/a | **no hooks** | — |

`users` is deliberately excluded: `users.read` is `authenticated`, so under
`overrideAccess: false` Payload declines to populate `posts.author` and the byline is
absent from all published HTML — there is nothing to invalidate. **Ticket 17 changes
that** (see below).

**No `revalidateTag` anywhere.** Research 04 proposed tags for the block-embedded
datasets, but a tag exists only as a property of an `unstable_cache` entry and those reads
live in `src/blocks/sourcing.ts`, which is draft-aware (takes `draft` + a real `user`) and
therefore must not be cached across requests. An unwrapped read with a tag-based hook is a
hook that logs success and invalidates nothing. `revalidatePath('/', 'layout')` is used
instead and was **measured** to reach all nine routes through the `(frontend)` route group
(see below). Next 16's required second argument to `revalidateTag` is consequently moot.

Two upstream bugs avoided, both proven below: `posts` now revalidates `/blog`, and a slug
change on a live document revalidates the old URL.

### Gate 5 — proven against a real Full Route Cache

`pnpm build && npx next start -p 3070`, `NEXT_PRIVATE_DEBUG_CACHE=1`. Not `pnpm dev`.

Baseline — the cache is genuinely there:

```
/about  x-nextjs-cache: HIT      /work   x-nextjs-cache: HIT
/       x-nextjs-cache: HIT      /blog   x-nextjs-cache: HIT
```

**Publish** (`PATCH /api/pages/3?draft=false`, `_status: published`):

```
[INFO] Revalidated pages "about" → /about * every route
FileSystemCache: revalidateTag [ '_N_T_/about', '_N_T_/layout' ]
1st request after publish: x-nextjs-cache: MISS   <title>GATE-5 — published from /admin API</title>
2nd request              : x-nextjs-cache: HIT    <title>GATE-5 — published from /admin API</title>
```

**Draft-only save must not revalidate** (`?draft=true` over the same published page):

```
PATCH=200 → 0 revalidation lines in the log
public  /about  x-nextjs-cache: HIT   <title>About — Halyard</title>      (unchanged)
preview /about                        <title>DRAFT-ONLY-MUST-NOT-SHOW</title>
```

This required a measurement, not the upstream shape: `_status` alone cannot separate
"Save draft over a published doc" from "Unpublish". `req.query` on a real admin PATCH is
`{"draft":true,"depth":2}` — a **boolean**, not the string the URL suggests — and
`savedAsDraft()` keys off it, accepting both spellings and defaulting to the conservative
upstream behaviour when absent (every Local API write, including the seed).

**Slug change on a published document revalidates the old path:**

```
before  /work/harbor       http=200  x-nextjs-cache: HIT
PATCH   caseStudies/3 ?draft=false  {"slug":"harbor-quay","_status":"published"}
[INFO] Revalidated caseStudies "harbor-quay" → /work/harbor-quay /work /work/harbor * every route
after   /work/harbor       http=404
        /work/harbor-quay  http=200 , listed on /work
```

**Unpublish** → `200 → 404`, dropped from `/work`. **Delete** → `200 → 404`, dropped from
`/blog`. **Header global** → new CTA visible on `/contact`, `/work` and `/` at once.
**Service edit** → visible on `/services/naming`, `/services` and `/` (the `servicesGrid`
block). **Testimonial edit** → visible on `/` (the `testimonialSlider` block).

`revalidatePath('/', 'layout')` reach, measured — every route MISSes once, then HITs:

```
/ MISS   /work MISS   /blog MISS   /contact MISS   /services MISS
/work/harbor MISS   /blog/<slug> MISS   /services/naming MISS
```

### Draft preview and the leak test

```
                                       /work/sundgren   /work lists it
anonymous                                   404               0
__prerender_bypass ONLY (replayed)          404               0     ← the regression test
payload-token ONLY (no bypass)              404               —
__prerender_bypass + payload-token          200               1     + "Draft preview" banner
```

The 404 is a real 404 (`HTTP/1.1 404 Not Found`). Row 2 is the whole point: a captured
bypass cookie buys nothing, because reads pass `overrideAccess: false` and the real `user`,
never `overrideAccess: isDraftMode`. `grep -rn overrideAccess src` outside `access/` and
`seed/` is `false` at every one of the 13 call sites.

Route gates: `/next/preview` answers 403 with no secret, 403 with a wrong secret, 403 with
a valid secret but no session (and its `Set-Cookie` *clears* `__prerender_bypass` rather
than granting one), 400 for `//evil.com`, `/\evil.com` (raw and `%5C`-encoded), an absolute
URL and a non-`/` path — all before touching auth. `/next/exit-preview` returns 307 to `/`
with the clearing `Set-Cookie` intact, and is driven by a `<form method="GET">` so no
`<Link>` prefetch can fire it.

### Static build survived

```
┌ ○ /                    ○  (Static)   6 routes
├ ○ /_not-found          ●  (SSG)      3 routes
├ ○ /about               ƒ  frontend   0 routes
├ ○ /blog
├ ● /blog/[slug]          3 paths
├ ○ /contact
├ ○ /services
├ ● /services/[slug]      6 paths
├ ○ /work
└ ● /work/[slug]          4 paths  (sundgren absent — draft, as intended)
```

Frontend: **6 `○` + 3 `●`, zero `ƒ`.** The only new `ƒ` entries are the two route handlers,
`/next/preview` and `/next/exit-preview`, which must be dynamic — they are the only place
`draftMode().enable()/.disable()` is ever called. No `export const dynamic` or
`export const revalidate` was added anywhere, and `await headers()` stays inside the
`if (draft)` branch in `lib/context.ts`.

### The rest of the gates

```
pnpm seed  (run 1)  → done, no Invariant, no "Skipped revalidation"
pnpm seed  (run 2)  → done, identical output
npx payload run src/seed/verify.ts → 49 PASS / 0 FAIL, "all checks passed"
npx tsc --noEmit    → No errors found
```

The hooks honour `req.context.disableRevalidate` before anything else, and every
`revalidatePath` call additionally sits in a `try/catch` that logs a `warn` — belt and
braces for any future write path that cannot be handed a `context`.

`pnpm lint` is broken **pre-existing**: `eslint.config.mjs` imports `@eslint/eslintrc`,
which is not in `package.json`. Untouched (`package.json` is out of scope for this ticket).

### For tickets 16 and 17

- **Ticket 17** repoints `posts.author` from `users` to `team`. `team` (`read: anyone`)
  makes the byline public for the first time, so `revalidateTeam` /
  `revalidateTeamDelete` in `src/hooks/revalidate.ts` must grow beyond `/about` to cover
  `/blog` and every `/blog/<slug>`. There is a `⚠️` marker on the hook and in `Team.ts`.
  Nothing in this ticket assumes `posts.author` points at `users`.
- **Any new page route** must be added to `PREFIX`/`INDEX` in `src/collections/paths.ts`,
  which is `satisfies`-checked, and mirrored in `ROUTE` in `src/blocks/link.tsx`.
- `pages` documents other than `home`/`about`/`services`/`contact` have no route yet
  (ticket 13 used explicit route files, not a `[slug]` catch-all), so their preview URL
  will 404 until one exists. Documented on `documentPath`.
