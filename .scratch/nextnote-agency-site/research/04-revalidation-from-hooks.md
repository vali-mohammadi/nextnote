# Research: on-demand revalidation from Payload `afterChange` hooks

Resolves [04-research-revalidation-from-hooks](../issues/04-research-revalidation-from-hooks.md).
Researched 2026-08-05. Every claim below is tagged **[documented]** (official docs, framework
source, or Payload's own first-party template) or **[inferred]** (my reasoning from those
sources — verify at build time).

## Version reality check — read this first

**[documented]** The current first-party Payload templates (`templates/blank` and
`templates/website` on `payloadcms/payload@main`) pin **`next` 16.2.7**, `react` 19.2.6,
`eslint-config-next` 16.2.7. The Next.js docs site is serving **v16.3.0**.

- <https://raw.githubusercontent.com/payloadcms/payload/main/templates/blank/package.json>
- <https://raw.githubusercontent.com/payloadcms/payload/main/templates/website/package.json>

The map says "Next.js 15 App Router". Scaffolding with `create-payload-app@latest` today will
land **Next 16**, not 15. That changes two things in this ticket's scope:

1. `revalidateTag(tag)` with **one argument is deprecated** in Next 16 — it must be
   `revalidateTag(tag, 'max')` (or migrate to `updateTag` inside Server Actions).
2. `unstable_cache` is officially "replaced by `use cache`" in Next 16 — it still works and is
   still what Payload's own template uses, but it is on notice.

`revalidatePath(path, type?)` is **unchanged** — no new second/third argument, not deprecated.

**[documented]** Neither template enables `cacheComponents`, so the classic ISR + Full Route
Cache model applies (not the `'use cache'` / Cache Components model).
<https://raw.githubusercontent.com/payloadcms/payload/main/templates/blank/next.config.ts>

---

## 1. Mechanics — can `revalidatePath` be called directly inside `afterChange`?

### Answer: **Yes, directly, no wrapper — for writes that originate from an HTTP request.** It throws for writes that originate outside one (seed scripts, cron/`autoRun` jobs).

### Reference evidence: Payload's own website template does exactly this

**[documented]** `templates/website/src/collections/Pages/hooks/revalidatePage.ts`
(<https://github.com/payloadcms/payload/blob/main/templates/website/src/collections/Pages/hooks/revalidatePage.ts>):

```ts
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { Page } from '../../../payload-types'

export const revalidatePage: CollectionAfterChangeHook<Page> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    if (doc._status === 'published') {
      const path = doc.slug === 'home' ? '/' : `/${doc.slug}`

      payload.logger.info(`Revalidating page at path: ${path}`)

      revalidatePath(path)
      revalidateTag('pages-sitemap', 'max')
    }

    // If the page was previously published, we need to revalidate the old path
    if (previousDoc?._status === 'published' && doc._status !== 'published') {
      const oldPath = previousDoc.slug === 'home' ? '/' : `/${previousDoc.slug}`

      payload.logger.info(`Revalidating old page at path: ${oldPath}`)

      revalidatePath(oldPath)
      revalidateTag('pages-sitemap', 'max')
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    const path = doc?.slug === 'home' ? '/' : `/${doc?.slug}`
    revalidatePath(path)
    revalidateTag('pages-sitemap', 'max')
  }

  return doc
}
```

Direct top-level `import { revalidatePath } from 'next/cache'`, called synchronously in the hook
body. No `fetch` to a revalidate route, no dynamic import, no `try/catch`. Same shape in
`templates/website/src/collections/Posts/hooks/revalidatePost.ts` and in
`templates/with-vercel-website` and `templates/ecommerce`.

The identical pattern is also shipped in Payload's own agent skill reference,
`tools/claude-plugin/skills/payload/reference/HOOKS.md` (via context7 `/payloadcms/payload`).

### Why it works: hooks *do* run inside a request scope for admin/API writes

**[documented]** Next.js: "`revalidatePath` can be called in Server Functions and Route
Handlers." <https://nextjs.org/docs/app/api-reference/functions/revalidatePath>

**[documented]** A Payload document save from `/admin` is an HTTP `PATCH`/`POST` to Payload's
REST route handler, not an in-render call:

- `packages/ui/src/views/Edit/index.tsx` renders `<Form action={action} method={id ? 'PATCH' : 'POST'} …>`.
- `packages/ui/src/providers/DocumentInfo/index.tsx` builds that action as
  `` `${baseAPIPath}${docPath}${qs.stringify({ depth: 0, … })}` `` — i.e. `/api/<collection>/<id>`.
- That URL is served by the scaffold's own Route Handler,
  `src/app/(payload)/api/[...slug]/route.ts`, which is literally
  `export const PATCH = REST_PATCH(config)`.
  <https://github.com/payloadcms/payload/blob/main/templates/blank/src/app/(payload)/api/%5B...slug%5D/route.ts>

So the `afterChange` hook body executes inside a Route Handler's async context. The ticket's
premise ("hooks run inside the Next server but outside a request/render scope") is **only true
for non-HTTP writes**. For admin saves and REST/GraphQL writes the request scope is present.

### The failure mode, exactly

**[documented]** Next.js source, `packages/next/src/server/web/spec-extension/revalidate.ts`
at tag `v16.2.7` (the version the templates pin):

```ts
function revalidate(tags: string[], expression: string, profile?: string | CacheLifeConfig) {
  const store = workAsyncStorage.getStore()
  if (!store || !store.incrementalCache) {
    throw new Error(`Invariant: static generation store missing in ${expression}`)
  }

  const workUnitStore = workUnitAsyncStorage.getStore()
  if (workUnitStore) {
    if (workUnitStore.phase === 'render') {
      throw new Error(
        `Route ${store.route} used "${expression}" during render which is unsupported. …`
      )
    }
    switch (workUnitStore.type) {
      case 'cache':
      case 'private-cache':        // throws: inside "use cache"
      case 'unstable-cache':       // throws: inside unstable_cache(...)
      case 'generate-static-params': // throws
      …
      case 'request':
        break                      // ← the OK path (route handlers / server actions)
    }
  }
  …
}
```

<https://github.com/vercel/next.js/blob/v16.2.7/packages/next/src/server/web/spec-extension/revalidate.ts>

Two distinct errors, and they mean different things:

| Error string | Cause | Hits us when |
| --- | --- | --- |
| `Invariant: static generation store missing in revalidatePath /foo` | **No Next work store at all.** `workAsyncStorage.getStore()` is `undefined`. | `npx payload run src/seed/index.ts` — a plain tsx/Node process. Also any standalone script or external cron. |
| `Route /admin/[[...segments]] used "revalidatePath /foo" during render which is unsupported.` | Work store exists but `phase === 'render'`. | Payload's job queue (`jobs.autoRun`, `schedulePublish`) when it is triggered lazily off an admin page render. |

**[documented]** Both are real, reported, and currently **open** against Payload:

- payload#16392 (2026-04-27, open) "Cannot use `next/cache` revalidation like `revalidatePath()`
  in jobs" — reports exactly `Route /admin/[[...segments]] used "revalidatePath /feed/google"
  during render which is unsupported`, on payload 3.84.1. Reporter's own note: *"I think a
  workaround is to create an API endpoint for the revalidation and call that in the task."*
  <https://github.com/payloadcms/payload/issues/16392>
- payload#15388 (2026-01-28, open) "`schedulePublish` task fails with `revalidatePath` error when
  using `autoRun`". Root cause confirmed by source: Payload's own schedule task calls
  `req.payload.update({ … data: { _status } })` **without** `context`
  (`packages/payload/src/versions/schedule/job.ts`), so user revalidation hooks fire inside the
  cron job. <https://github.com/payloadcms/payload/issues/15388>
- payload#7073 (2024, closed) "revalidatePath in payload config does not purge cached data" —
  the reporter's own note is the useful part: *"Must build first and then start the server to
  replicate the issue."* <https://github.com/payloadcms/payload/issues/7073>

I found **no** Next.js issue claiming `revalidatePath` from a Route Handler is broken. The three
`vercel/next.js` hits for "static generation store missing" are all 2023-era and unrelated.

### Verdict + the accepted workaround

**No wrapper is needed for the admin editing loop.** Call `revalidatePath` directly.

The accepted workaround for the out-of-request cases, in the order Payload itself uses them:

1. **`context.disableRevalidate`** — a guard flag the caller sets. This is the only mechanism
   Payload's template uses, and it is what covers our seed. See §4.
2. **Defensive `try/catch`** around the revalidation block, logging at `warn`. Cheap insurance
   against `autoRun`/`schedulePublish`/future job code paths that we do not control and cannot
   pass `context` into. payload#15388 explicitly asks Payload to do this internally; it hasn't.
3. **Internal Route Handler + `fetch`** (payload#16392's suggestion) — only if we ever need
   revalidation from a genuine background job. **Not needed for this project.** It re-introduces
   the Payload-2-style HTTP hop and a shared secret for no gain here.

### `revalidatePath` vs `revalidateTag` + tagged fetches

This is not either/or — Payload's template uses **both, for different jobs**, and the reason is
structural.

**[documented]** Our frontend reads content through Payload's **Local API**
(`payload.find(...)`), not `fetch`. Look at the template's page:
`templates/website/src/app/(frontend)/[slug]/page.tsx` wraps its query in **`React.cache`**, not
`unstable_cache`:

```ts
const queryPageBySlug = cache(async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({ collection: 'pages', depth: 2, draft, limit: 1, … })
  return result.docs?.[0] || null
})
```

`React.cache` is per-request memoisation only. There is **no `fetch`, so there are no
`next: { tags: [...] }` tags** on page data. Consequently:

- **`revalidatePath` is the only mechanism that works out of the box** for page routes. It
  targets the route's Full Route Cache / ISR entry via Next's implicit path tags, which exist
  whether or not you tagged anything.
- **`revalidateTag` requires you to build the tag yourself** — wrap the Payload query in
  `unstable_cache(fn, keyParts, { tags })` (or `'use cache'` + `cacheTag` under
  `cacheComponents`). The template does this in exactly one place, for globals:

  **[documented]** `templates/website/src/utilities/getGlobals.ts`:
  ```ts
  import { unstable_cache } from 'next/cache'

  export const getCachedGlobal = <T extends Global>(slug: T, depth = 0) =>
    unstable_cache(async () => getGlobal<T>(slug, depth), [slug], {
      tags: [`global_${slug}`],
    })
  ```
  and `Header/hooks/revalidateHeader.ts` fires `revalidateTag('global_header', 'max')`.

| | `revalidatePath(path)` | `revalidateTag(tag, 'max')` |
| --- | --- | --- |
| Prerequisite | none — implicit path tags always exist | must wrap the read in `unstable_cache`/`cacheTag` |
| Granularity | one route (or a whole layout subtree) | one logical dataset, **across every page that read it** |
| Good for | "this document has one canonical URL" | "this data is embedded in unknown pages" (globals, block-embedded collections) |
| Semantics | invalidate; regenerate on next visit | mark stale; stale-while-revalidate on next visit |
| Deprecation risk in Next 16 | none | needs the `'max'` second arg; `unstable_cache` superseded by `use cache` |

**[documented]** `revalidateTag` "Applies across all pages that use those tags", and with
`profile="max"` gives stale-while-revalidate.
<https://nextjs.org/docs/app/api-reference/functions/revalidateTag>

**Recommendation for this project:** `revalidatePath` for canonical document routes (the bulk of
the map), plus a *small* set of `unstable_cache` tags for the three genuinely
position-unknowable datasets: `header`, `footer`, and `testimonials`. See §3.

### Route groups — a trap worth knowing

**[documented]** Next builds implicit tags from *two* sources
(`packages/next/src/server/lib/implicit-tags.ts` @ v16.2.7):

```ts
const getDerivedTags = (pathname: string): string[] => {
  const derivedTags: string[] = [`/layout`]
  …  // then `/foo/layout`, `/foo/bar/layout`, …
}

export async function getImplicitTags(page, pathname, fallbackRouteParams) {
  const derivedTags = getDerivedTags(page)     // ← route FILE path, includes (frontend)
  …
  if (pathname && …) { tags.add(`${NEXT_CACHE_IMPLICIT_TAG_ID}${pathname}`) }  // ← URL path
}
```

**[inferred, from that source]** Therefore, with our routes living in the `(frontend)` route group:

- `revalidatePath('/blog/my-post')` — **works**. Matches the `pathname` tag, which is the URL and
  contains no route group. All of our hook paths are literal like this. ✅
- `revalidatePath('/blog/[slug]', 'page')` — **would NOT match**; the derived tag is built from
  the route file path, so you would need `revalidatePath('/(frontend)/blog/[slug]', 'page')`. This
  matches the docs' own route-group example. Avoid pattern form entirely; we always know the slug.
- `revalidatePath('/', 'layout')` — **works globally**. `getDerivedTags` unconditionally seeds
  `/layout`, so `_N_T_/layout` is an implicit tag on **every** page regardless of route group.
  **[documented]** Docs confirm the intent: "This will purge the Client Cache, and invalidate all
  cached data for revalidation on the next page visit."

### Two practical gotchas for verification gate 5

**[documented]** In `next dev` there is no Full Route Cache to invalidate, so "republishing
updates the live route" is a *vacuous* test — pages re-render every request anyway. Next's own
guidance: "To verify your pages are cached and revalidated correctly in production, you can test
locally by running `next build` and then `next start`", and set `NEXT_PRIVATE_DEBUG_CACHE=1` to
log ISR hits/misses. The `x-nextjs-cache` response header reports `HIT` / `STALE` / `MISS` /
`REVALIDATED`. <https://nextjs.org/docs/app/guides/incremental-static-regeneration>

**Gate 5 must therefore be run as `pnpm build && pnpm start`**, not `pnpm dev`.

**[documented]** Also from that page: "`revalidatePath` invalidates the cache entries but
regeneration happens on the next request." So the sequence is: publish → hard-refresh the route →
fresh HTML. Not "publish → HTML changes on the server immediately".

### `draftMode()` does not break staticness (relevant to ticket 13 item 5)

Ticket 13 requires the routes to actually be static. Our routes will call `await draftMode()`.
**[documented]** From `packages/next/src/server/request/draft-mode.ts` @ v16.2.7:

- Under `case 'prerender' | 'prerender-ppr' | 'prerender-legacy'` it returns an **empty draft
  mode** (`isEnabled` → `false`) — it does not bail out of static generation.
- The `isEnabled` getter is a plain property read with **no** `trackDynamicDataInDynamicRender`
  call. Only `enable()` / `disable()` call `trackDynamicDraftMode`.
- Calling `draftMode()` inside `generateStaticParams` **throws**.

**[inferred]** So `const { isEnabled } = await draftMode()` in a page/layout keeps the route
prerenderable, and `revalidatePath` is therefore meaningful. Do **not** call
`draftMode().enable()` anywhere except the preview Route Handler.

---

## 2. Hook choice, and whether `afterChange` fires on draft saves

### `afterChange` **does** fire on draft saves. Guard on `_status`.

**[documented]** Payload source, `packages/payload/src/collections/operations/utilities/update.ts`
(the shared update path behind `payload.update` and `PATCH /api/<collection>/<id>`):

```ts
const isSavingDraft =
  Boolean(draftArg && hasDraftsEnabled(collectionConfig)) &&
  data._status !== 'published' && !publishAllLocales

if (isSavingDraft) {
  data._status = 'draft'
}
…
if (!isSavingDraft) {                       // ← main table row is ONLY written when not a draft
  dataToUpdate.updatedAt = new Date().toISOString()
  resultWithLocales = await req.payload.db.updateOne({ id, collection: …, data: dataToUpdate, … })
}

if (collectionConfig.versions) {
  resultWithLocales = await saveVersion({ …, draft: isSavingDraft, operation: 'update', … })
}
…
if (collectionConfig.hooks?.afterChange?.length) {   // ← runs unconditionally
  for (const hook of collectionConfig.hooks.afterChange) {
    result = (await hook({ collection: …, context: req.context, data, doc: result,
                           operation: 'update', overrideAccess, previousDoc: originalDoc, req })) || result
  }
}
```

Three facts fall out of that, and they are the whole answer to sub-question 2:

1. **`afterChange` runs on every save, draft included.** There is no draft short-circuit.
2. **A draft save does not touch the published row** (`if (!isSavingDraft)` guards
   `db.updateOne`) — so revalidating the public route on a draft save is not just wasteful, it is
   semantically wrong. The published HTML has not changed.
3. **`doc._status` is the discriminant.** `isSavingDraft` forces `data._status = 'draft'`, and
   `doc` is derived from the saved result, so `doc._status === 'draft'` on a draft save. This is
   exactly what the template's `if (doc._status === 'published')` gate keys off.

### `previousDoc` on drafts-enabled collections is the *latest version*, not the last published one

**[documented]** `updateByID.ts` fetches `docWithLocales` via `getLatestCollectionVersion(...)`,
and `previousDoc` (`originalDoc`) is read from it. `getLatestCollectionVersion` with `published`
falsy queries `{ parent: id, latest: true }` on the versions table
(`packages/payload/src/versions/getLatestCollectionVersion.ts`). So `previousDoc` is the latest
saved version — which may itself be a draft.

**[documented]** On create, `previousDoc` is literally `{}`
(`packages/payload/src/collections/operations/create.ts`: `previousDoc: {}`). **Always use
`previousDoc?._status`, never `previousDoc._status`** — the template is inconsistent about this
(`revalidatePage` uses `?.`, `revalidatePost` does not).

### The resulting truth table (drafts-enabled collection)

| Editor action | `previousDoc._status` | `doc._status` | Main row written? | Should revalidate public path? | Template behaviour |
| --- | --- | --- | --- | --- | --- |
| Create as draft | `undefined` (`{}`) | `draft` | no | **no** | no ✅ |
| Save draft on a never-published doc | `draft` | `draft` | no | **no** | no ✅ |
| Publish (first time) | `draft`/`undefined` | `published` | yes | **yes** — new path | yes ✅ |
| Republish (edit + publish) | `published` | `published` | yes | **yes** — same path | yes ✅ |
| Publish after slug change | `published` | `published` | yes | **yes — new *and* old path** | ⚠️ only new path (see below) |
| Unpublish | `published` | `draft` | yes | **yes** — path must 404/disappear | yes ✅ |
| Save draft **on a published doc** | `published` | `draft` | **no** | **no** | ⚠️ yes — false positive |
| Delete | n/a (`afterDelete`) | n/a | row gone | **yes** | yes ✅ |

Two deviations from the template worth fixing in our implementation:

- **Slug change on a published doc** (`previousDoc.slug !== doc.slug`, both published). The
  template's second branch only fires when the doc *left* published, so the **old URL is never
  revalidated** and keeps serving stale HTML. **[inferred]** Fix: revalidate the old path whenever
  `previousDoc?.slug && previousDoc.slug !== doc.slug`.
- **Draft-save-on-a-published-doc false positive.** `_status` alone cannot distinguish "saved a
  draft over a published doc" (`?draft=true`, main row untouched) from "unpublished"
  (`?draft=false`, `_status: 'draft'` written to the main row) — both give
  `previousDoc._status === 'published' && doc._status === 'draft'`. The `CollectionAfterChangeHook`
  args do **not** include the `draft` flag (args are `collection, context, data, doc, operation,
  overrideAccess, previousDoc, req` — <https://payloadcms.com/docs/hooks/collections>).
  - **Cost of the false positive is low**: revalidating a published path whose published content
    did not change just re-renders identical HTML on the next visit.
  - **[inferred]** If you want it exact, gate the old-path branch on `req.query?.draft !== 'true'`
    (the admin's unpublish PATCHes with `?draft=false`, a draft save with `?draft=true`). This is
    inferred from the admin action URL construction, **not documented** — verify it against a real
    request before relying on it. My recommendation: **ship the template behaviour** (accept the
    harmless extra revalidate) and leave a comment. It satisfies the ticket's real requirement,
    which is that a **draft-only save on a never-published document must not revalidate** — and
    the `doc._status === 'published'` gate guarantees that.

### `afterDelete`

**[documented]** `CollectionAfterDeleteHook` args are `collection, context, doc, id, req` — **no
`previousDoc`**, and `doc` is the document as it was before removal.
<https://payloadcms.com/docs/hooks/collections>

**[inferred]** So `afterDelete` should revalidate unconditionally (no `_status` gate): deleting a
draft is a no-op for the public cache, but the extra invalidation is harmless, and gating on
`doc._status` would silently skip the case where a published doc is deleted from a version state
you didn't predict.

### The `_status` trap for collections *without* drafts

**[inferred, high confidence]** Per ticket 10, drafts+versions are enabled on **`pages`, `posts`,
`caseStudies` only**. `services`, `team`, `testimonials`, `media` have **no `_status` field at
all**, so `doc._status` is `undefined` and a copy-pasted
`if (doc._status === 'published') { … }` gate would **never fire** — a silently dead hook. Those
four collections must guard on `context.disableRevalidate` only.

### Do not enable `schedulePublish` / `jobs.autoRun`

**[documented]** payload#15388 + `packages/payload/src/versions/schedule/job.ts`: the internal
schedule task calls `req.payload.update` without `context`, so our hooks run inside a cron job
with no request scope and throw. Ticket 10 doesn't ask for `schedulePublish`; keep it off. If it
is ever wanted, the defensive `try/catch` from §1 is the mitigation.

### Globals

**[documented]** `GlobalAfterChangeHook` from `'payload'`, args `doc, previousDoc, req, context,
global`. Globals have no `afterDelete`. <https://payloadcms.com/docs/hooks/globals>

---

## 3. The path map — finalised

Routes in play (ticket 13): `/`, `/services`, `/services/[slug]`, `/work`, `/work/[slug]`,
`/about`, `/blog`, `/blog/[slug]`, `/contact`.

The complication the ticket's proposal under-weights: **pages are composed from blocks, and three
of the nine blocks embed other collections** — `ServicesGrid` → `services`,
`CaseStudyShowcase` → `caseStudies`, `TestimonialSlider` → `testimonials`. A block can sit on
*any* page, so at hook time you cannot know which URLs a `services` or `testimonials` edit
affects. That is what tags are for.

### Confirmed / corrected map

| Collection / global | Drafts? | Revalidate | Verdict on the proposal |
| --- | --- | --- | --- |
| `pages` | yes | `doc.slug === 'home' ? '/' : '/' + doc.slug`; plus old path on slug change or unpublish | **Confirmed.** Identical to the template. |
| `posts` | yes | `/blog/${doc.slug}` **and** `/blog` | **Confirmed.** Note the template omits its index (`/posts`) — a real bug there; keep `/blog`. |
| `caseStudies` | yes | `/work/${doc.slug}` **and** `/work`; **plus** `revalidateTag('caseStudies','max')` | **Confirmed + extended** — `CaseStudyShowcase` can embed them on any page. |
| `services` | no | `/services/${doc.slug}` **and** `/services`; **plus** `revalidateTag('services','max')` | **Confirmed + extended.** The tag is what the ticket calls "any page embedding a ServicesGrid" — including `/` and `/work/[slug]`'s related-services strip. |
| `team` | no | `/about` | **Confirmed and narrowed.** Ticket 13 item 4 has `/about` read `team` directly, and there is no Team block among the nine — so a single literal path is exact. No tag needed. |
| `testimonials` | no | `revalidateTag('testimonials','max')` **only** | **Corrected.** Testimonials surface *only* via `TestimonialSlider`, which is block-placed. There is no canonical path to revalidate. Path-based revalidation here is either wrong or blunt; the tag is the right instrument. |
| `media` | no | `operation === 'update'` → `revalidatePath('/', 'layout')`; skip on create | **Newly specified** (ticket 14 asks for "every collection"). A freshly created upload is referenced by nothing. A replaced file at the same `/api/media/file/...` URL, or changed alt text, can appear anywhere. |
| `header`, `footer` globals | n/a | `revalidateTag('global_header','max')` / `revalidateTag('global_footer','max')` | **`revalidatePath('/', 'layout')` is *a* correct blunt instrument but not the right one.** See below. |

### Is `revalidatePath('/', 'layout')` the right blunt instrument for the globals?

**It works** — **[documented]** implicit tag `_N_T_/layout` is on every page, and the docs' own
"Revalidating all data" example is exactly `revalidatePath('/', 'layout')`, which "will purge the
Client Cache, and invalidate all cached data".

**But it is worse than the tag** for two reasons, and **[documented]** Payload's own template
chose the tag:

1. It invalidates **everything**, including the client-side Router Cache for users who weren't
   affected — a nav-label typo fix re-renders all nine routes.
2. The tag route is ~10 lines: read the globals through
   `unstable_cache(fn, [slug], { tags: [`global_${slug}`] })` in the frontend layout, then
   `revalidateTag('global_header', 'max')` in the hook. Precise, and matches upstream.

**Recommendation:** use the tags. Keep `revalidatePath('/', 'layout')` in the toolbox for `media`
updates and as a documented escape hatch, not as the globals mechanism.

### What the frontend must do to make the tags real

**[inferred, load-bearing]** The tags above are inert unless the reads are wrapped. Ticket 13 must
therefore route the four tagged datasets through `unstable_cache`:

```ts
// src/lib/cached.ts
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export const getCachedGlobal = <T extends 'header' | 'footer'>(slug: T, depth = 1) =>
  unstable_cache(
    async () => (await getPayload({ config: configPromise })).findGlobal({ slug, depth }),
    ['global', slug],
    { tags: [`global_${slug}`] },
  )

export const getCachedTestimonials = unstable_cache(
  async () => (await getPayload({ config: configPromise })).find({
    collection: 'testimonials', depth: 1, limit: 100, pagination: false, overrideAccess: false,
  }),
  ['testimonials'],
  { tags: ['testimonials'] },
)
// …same shape for 'services' and 'caseStudies' when read from a block
```

Two constraints on that wrapper, **[documented]**:

- `unstable_cache` bodies must not read `cookies()`/`headers()`
  (<https://nextjs.org/docs/app/api-reference/functions/unstable_cache>), and `draftMode()`
  `.enable()`/`.disable()` throw inside `unstable_cache`
  (`packages/next/src/server/request/draft-mode.ts`). Reading `isEnabled` is allowed. **So keep
  the draft-aware read path uncached and only cache the published read** — or accept that block
  data is always the published version, which for `services`/`testimonials`/`caseStudies` (no
  drafts on the first two) is fine.
- `unstable_cache` is superseded by `'use cache'` in Next 16. Leave a `TODO` next to it pointing
  at `cacheComponents`, mirroring the media/vercel-blob TODO convention already in the map.

### Complete example hook set

```ts
// src/collections/Pages/hooks/revalidatePage.ts
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { revalidatePath } from 'next/cache'

import type { Page } from '@/payload-types'

const pathFor = (slug?: null | string): string => (slug === 'home' ? '/' : `/${slug}`)

export const revalidatePage: CollectionAfterChangeHook<Page> = ({
  doc,
  previousDoc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }

  try {
    // Published now → refresh the live path.
    if (doc._status === 'published') {
      const path = pathFor(doc.slug)
      payload.logger.info(`Revalidating page at path: ${path}`)
      revalidatePath(path)
    }

    // Left published (unpublish), OR the slug moved while published → the OLD url is stale.
    const leftPublished = previousDoc?._status === 'published' && doc._status !== 'published'
    const slugMoved = Boolean(previousDoc?.slug) && previousDoc?.slug !== doc.slug

    if (previousDoc?._status === 'published' && (leftPublished || slugMoved)) {
      const oldPath = pathFor(previousDoc.slug)
      payload.logger.info(`Revalidating old page at path: ${oldPath}`)
      revalidatePath(oldPath)
    }
  } catch (err) {
    // Defensive: revalidate throws when there is no Next request scope (jobs, cron, CLI).
    // See payloadcms/payload#15388 and #16392.
    payload.logger.warn({ err, msg: 'Skipped revalidation — no Next.js request scope' })
  }

  return doc
}

export const revalidatePageDelete: CollectionAfterDeleteHook<Page> = ({
  doc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }
  try {
    revalidatePath(pathFor(doc?.slug))
  } catch (err) {
    payload.logger.warn({ err, msg: 'Skipped revalidation on delete' })
  }
  return doc
}
```

```ts
// src/collections/Services/hooks/revalidateService.ts
// NOTE: `services` has NO drafts — there is no `_status` field, so do NOT gate on it.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { revalidatePath, revalidateTag } from 'next/cache'

import type { Service } from '@/payload-types'

const revalidateService = (slug?: null | string) => {
  revalidatePath(`/services/${slug}`)
  revalidatePath('/services')
  // Any page can embed a ServicesGrid block, and /work/[slug] lists related services.
  revalidateTag('services', 'max') // second arg is REQUIRED in Next 16
}

export const revalidateServiceChange: CollectionAfterChangeHook<Service> = ({
  doc,
  previousDoc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }
  try {
    revalidateService(doc.slug)
    if (previousDoc?.slug && previousDoc.slug !== doc.slug) {
      revalidatePath(`/services/${previousDoc.slug}`)
    }
  } catch (err) {
    payload.logger.warn({ err, msg: 'Skipped service revalidation' })
  }
  return doc
}

export const revalidateServiceDelete: CollectionAfterDeleteHook<Service> = ({
  doc,
  req: { context, payload },
}) => {
  if (context.disableRevalidate) {
    return doc
  }
  try {
    revalidateService(doc?.slug)
  } catch (err) {
    payload.logger.warn({ err, msg: 'Skipped service revalidation on delete' })
  }
  return doc
}
```

```ts
// src/globals/Header/hooks/revalidateHeader.ts
import type { GlobalAfterChangeHook } from 'payload'
import { revalidateTag } from 'next/cache'

export const revalidateHeader: GlobalAfterChangeHook = ({ doc, req: { context, payload } }) => {
  if (context.disableRevalidate) {
    return doc
  }
  try {
    payload.logger.info('Revalidating header')
    revalidateTag('global_header', 'max')
  } catch (err) {
    payload.logger.warn({ err, msg: 'Skipped header revalidation' })
  }
  return doc
}
```

Wire-up (ticket 14 item 4):

```ts
hooks: {
  afterChange: [revalidatePage],
  afterDelete: [revalidatePageDelete],
}
```

Exact import paths, all **[documented]**:

| Symbol | From |
| --- | --- |
| `revalidatePath`, `revalidateTag`, `unstable_cache` | `'next/cache'` |
| `draftMode` | `'next/headers'` |
| `CollectionAfterChangeHook`, `CollectionAfterDeleteHook`, `GlobalAfterChangeHook`, `RequestContext`, `getPayload` | `'payload'` |
| Generated doc types (`Page`, `Post`, …) | `'@/payload-types'` |

---

## 4. Suppressing hooks during the seed

### The `context` argument, and how Payload's own seed uses it

**[documented]** `context` is a per-request bag shared across all hooks: "The `context` object is
used to share data across different Hooks. This persists throughout the entire lifecycle of a
request and is available within every Hook." It is settable on every Local API write, reachable
in hooks as `context` or `req.context`. <https://payloadcms.com/docs/hooks/context>

**[documented]** `context?: RequestContext` is on the local `create`, `update`, `delete`, and
`updateGlobal` option types (`packages/payload/src/collections/operations/local/delete.ts`,
`packages/payload/src/globals/operations/local/update.ts`, …), and
`RequestContext` is `interface RequestContext { [key: string]: unknown }`
(`packages/payload/src/index.ts`). So `context: { disableRevalidate: true }` type-checks with no
augmentation — but augment it anyway so the flag name is not a magic string:

```ts
// src/payload-context.d.ts  (or inline in payload.config.ts)
declare module 'payload' {
  export interface RequestContext {
    /** Set by the seed script to stop afterChange/afterDelete hooks calling next/cache. */
    disableRevalidate?: boolean
  }
}
```
**[documented]** Module-augmentation form is straight from <https://payloadcms.com/docs/hooks/context>.

**[documented]** Payload's own seed (`templates/website/src/endpoints/seed/index.ts`) does exactly
this:

```ts
await Promise.all(
  globals.map((global) =>
    payload.updateGlobal({
      slug: global,
      data: { navItems: [] },
      depth: 0,
      context: { disableRevalidate: true },
    }),
  ),
)
…
const post1Doc = await payload.create({
  collection: 'posts',
  depth: 0,
  context: { disableRevalidate: true },
  data: post1({ … }),
})
```

Its file header comment names the exact failure our seed would otherwise hit:

> `// Next.js revalidation errors are normal when seeding the database without a server running`
> `// i.e. running \`yarn seed\` locally instead of using the admin UI within an active app`

### Yes, the seed's bulk writes will fire the hooks — and will throw

**[inferred, high confidence]** `pnpm seed` = `npx payload run src/seed/index.ts`.
**[documented]** `payload run` "loads the environment variables the same way Next.js loads them"
and "initializes tsx" — it is a plain Node process, **not** the Next server
(<https://payloadcms.com/docs/local-api/outside-nextjs>). So `workAsyncStorage.getStore()` is
`undefined` and every `revalidatePath` call throws
`Invariant: static generation store missing in revalidatePath /…`. Unguarded, the seed dies (or
spews) on the first `payload.create`.

### Two mechanisms; use both

1. **`context: { disableRevalidate: true }` on every write** — `payload.create`,
   `payload.update`, `payload.delete`, `payload.updateGlobal`. Do not forget the second-pass
   relationship updates: **[documented]** the upstream template *itself* forgets them (its
   `relatedPosts` `payload.update` calls carry no `context`). Our seed does the same
   two-phase insert (ticket 15 item 4), so this is a live trap.
2. **The wipe phase needs nothing.** **[documented]** the template wipes with
   `payload.db.deleteMany({ collection, req, where: {} })` and
   `payload.db.deleteVersions({ … })` — direct database-adapter calls that bypass the collection
   operation layer entirely, so **no `afterDelete` hook runs at all**. That is a bonus reason to
   prefer `payload.db.deleteMany` over `payload.delete` for the idempotent wipe in ticket 15
   (it is also faster and sidesteps access control).

**[inferred]** A cleaner shape than repeating the literal at 30 call sites — one constant, one
spread:

```ts
// src/seed/index.ts
const NO_REVALIDATE = { context: { disableRevalidate: true } } as const

await payload.create({ collection: 'services', depth: 0, data: service1, ...NO_REVALIDATE })
```

3. **Belt and braces:** the `try/catch` in every hook (§1) means that even a missed
   `context` flag degrades to one `warn` line instead of a failed seed. Given `pnpm seed` must run
   clean **twice** for verification gate 2, this is worth the four lines per hook.

---

## Actions this hands to other tickets

- **Ticket 09 / 01 (scaffold):** the scaffold lands **Next 16**, not 15. Update the map note.
  Any `revalidateTag` call needs the `'max'` second argument.
- **Ticket 13 (routes):** route the four tagged datasets (`header`, `footer`, `testimonials`, and
  `services`/`caseStudies` where read from a block) through `unstable_cache`, or the tags in §3
  are inert. Keep `draftMode().isEnabled` reads in pages (safe) and `enable()` confined to the
  preview Route Handler.
- **Ticket 14 (revalidation):** implement §3's hook set. Verify gate 5 with
  `pnpm build && pnpm start` + `NEXT_PRIVATE_DEBUG_CACHE=1`, not `pnpm dev`.
- **Ticket 15 (seed):** `context: { disableRevalidate: true }` on **every** write including the
  relationship back-fill; wipe with `payload.db.deleteMany` / `deleteVersions`.
- **Ticket 10 (collections):** do **not** enable `versions.drafts.schedulePublish` or
  `jobs.autoRun` (payload#15388). Remember `services`/`team`/`testimonials`/`media` have no
  `_status`, so their hooks must not gate on it.

## Sources

**Next.js (official docs, v16.3.0 at time of research)**
- `revalidatePath` — <https://nextjs.org/docs/app/api-reference/functions/revalidatePath>
- `revalidateTag` — <https://nextjs.org/docs/app/api-reference/functions/revalidateTag>
- `unstable_cache` — <https://nextjs.org/docs/app/api-reference/functions/unstable_cache>
- `draftMode` — <https://nextjs.org/docs/app/api-reference/functions/draft-mode>
- ISR guide (dev-vs-prod verification, caveats) — <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- `revalidateTag` single-arg deprecation notice — <https://nextjs.org/docs/messages/revalidate-tag-single-arg>

**Next.js source, tag `v16.2.7`** (the version the Payload templates pin)
- `packages/next/src/server/web/spec-extension/revalidate.ts` — <https://github.com/vercel/next.js/blob/v16.2.7/packages/next/src/server/web/spec-extension/revalidate.ts>
- `packages/next/src/server/lib/implicit-tags.ts` — <https://github.com/vercel/next.js/blob/v16.2.7/packages/next/src/server/lib/implicit-tags.ts>
- `packages/next/src/server/request/draft-mode.ts` — <https://github.com/vercel/next.js/blob/v16.2.7/packages/next/src/server/request/draft-mode.ts>

**Payload docs**
- Collection hooks — <https://payloadcms.com/docs/hooks/collections>
- Global hooks — <https://payloadcms.com/docs/hooks/globals>
- Hook context — <https://payloadcms.com/docs/hooks/context>
- Local API outside Next.js / `payload run` — <https://payloadcms.com/docs/local-api/outside-nextjs>

**Payload first-party template (reference implementation)**
- `templates/website/src/collections/Pages/hooks/revalidatePage.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/collections/Pages/hooks/revalidatePage.ts>
- `templates/website/src/collections/Posts/hooks/revalidatePost.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/collections/Posts/hooks/revalidatePost.ts>
- `templates/website/src/Header/hooks/revalidateHeader.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/Header/hooks/revalidateHeader.ts>
- `templates/website/src/Footer/hooks/revalidateFooter.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/Footer/hooks/revalidateFooter.ts>
- `templates/website/src/utilities/getGlobals.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/utilities/getGlobals.ts>
- `templates/website/src/app/(frontend)/[slug]/page.tsx` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/app/(frontend)/%5Bslug%5D/page.tsx>
- `templates/website/src/endpoints/seed/index.ts` — <https://github.com/payloadcms/payload/blob/main/templates/website/src/endpoints/seed/index.ts>
- `templates/blank/src/app/(payload)/api/[...slug]/route.ts` — <https://github.com/payloadcms/payload/blob/main/templates/blank/src/app/(payload)/api/%5B...slug%5D/route.ts>
- `templates/blank/package.json`, `templates/website/package.json`, `templates/blank/next.config.ts`

**Payload source, `main`**
- `packages/payload/src/collections/operations/utilities/update.ts` (draft handling + afterChange)
- `packages/payload/src/collections/operations/updateByID.ts`
- `packages/payload/src/collections/operations/create.ts` (`previousDoc: {}`)
- `packages/payload/src/versions/getLatestCollectionVersion.ts`
- `packages/payload/src/versions/schedule/job.ts` (no `context` passed → payload#15388)
- `packages/payload/src/index.ts` (`interface RequestContext`)
- `packages/ui/src/views/Edit/index.tsx`, `packages/ui/src/providers/DocumentInfo/index.tsx` (admin save target)
- `tools/claude-plugin/skills/payload/reference/HOOKS.md` (via context7 `/payloadcms/payload`)

**Payload issues**
- #16392 (open) revalidation in jobs — <https://github.com/payloadcms/payload/issues/16392>
- #15388 (open) `schedulePublish` + `autoRun` — <https://github.com/payloadcms/payload/issues/15388>
- #13884 (closed) localization revalidation hook bug — <https://github.com/payloadcms/payload/issues/13884>
- #7073 (closed) `revalidatePath` "does not purge" (needs a prod build) — <https://github.com/payloadcms/payload/issues/7073>
