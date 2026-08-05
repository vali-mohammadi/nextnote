# Research: Draft Mode + Payload live preview wiring

Resolves [issue 03](../issues/03-research-draft-mode-live-preview.md). Consumed by [issue 14](../issues/14-task-drafts-live-preview-revalidation.md) (and issue 10 for the access helper).

Researched 2026-08-05 against primary sources only: Next.js docs at version **16.3.0**, Payload `main`, plus direct reads of `vercel/next.js` and `payloadcms/payload` source where the docs were ambiguous or wrong.

**Every claim below is labelled `[documented]`, `[source]` (read from library source code), or `[inferred]`.**

---

## TL;DR — the six answers

1. Route handler at `src/app/(frontend)/next/preview/route.ts`. Gate on **both** a shared `PREVIEW_SECRET` **and** a real Payload session via `payload.auth({ headers })`. `draftMode()` **is async** — confirmed in source, async since `v15.0.0-RC`.
2. `admin.livePreview.url` is `({ data, req, locale, collectionConfig, globalConfig, payload }) => string | null | undefined`. Collection-level `admin.preview` is a **different** signature: `(doc, { req, locale, token }) => string | null`. `documentInfo` was **removed in v3**.
3. **`overrideAccess: false` + an explicitly threaded `user`.** Never `overrideAccess: draft`. Payload rewrites the access `where` into `version._status` for the drafts query, so an anonymous request with `draft: true` provably cannot read drafts. Full mechanism + leak analysis in [Q3](#q3-reading-drafts-on-the-frontend--the-leak-critical-part).
4. **No route-segment hints needed.** Reading `draftMode().isEnabled` does **not** opt a route out of static rendering — at build time the provider is `null` and `isEnabled` is hard-coded `false`. Static + `generateStaticParams` + on-demand `revalidatePath` and draft mode coexist for free. Only `enable()`/`disable()` force dynamic, which is why they live in a route handler.
5. Yes, a client listener is needed for server-side live preview: `RefreshRouteOnSave` from **`@payloadcms/live-preview-react`** — a dependency **not** in the blank template, so it needs user approval. A ~25-line hand-rolled equivalent is given, since the protocol is trivial.
6. Exit route at `src/app/(frontend)/next/exit-preview/route.ts` calling `draft.disable()`.

**Three things the caller must action before implementation** — see [Flags](#flags--things-to-action) at the bottom:
- the map says Next 15, but the current blank template pins **Next 16.2.7**;
- `revalidateTag` gained a required second argument in Next 16;
- `@payloadcms/live-preview-react` is a new dependency.

---

## Q1. The preview route

### Is `draftMode()` async? Yes — confirmed at source level

`[documented]` <https://nextjs.org/docs/app/api-reference/functions/draft-mode>

> `draftMode` is an **asynchronous** function that returns a promise. You must use `async/await` or React's `use` function.

Version history table: `v15.0.0-RC` — "`draftMode` is now an async function." Same for `cookies()` and `headers()` (<https://nextjs.org/docs/app/api-reference/functions/cookies>, version history `v15.0.0-RC`).

`[source]` `vercel/next.js` — `packages/next/src/server/request/draft-mode.ts`, identical in `v15.5.4` and `canary`:

```ts
export function draftMode(): Promise<DraftMode> {
```

In Next 15 the returned promise is an "exotic" promise with `isEnabled`/`enable`/`disable` also defined directly on it for back-compat, and synchronous access logs a dev error. In canary that back-compat shim is gone (a plain `Promise` in prod, a warning `Proxy` in dev). **Always `await`.**

### Authentication: use both gates

The Payload template authenticates with a shared secret *and* a Payload session. Keep both:

- **`PREVIEW_SECRET`** — cheap rejection before doing any DB work. Note it is **not** a strong secret: it ends up in the preview button `href` / live-preview `iframe` `src` that is sent to the admin client. Treat it as a handshake token, not a credential.
- **`payload.auth({ headers })`** — the real gate. Reads the `payload-token` cookie off the incoming request.

`[source]` `packages/payload/src/auth/operations/auth.ts`:

```ts
export type AuthArgs = {
  canSetHeaders?: boolean
  headers: Request['headers']
  req?: Omit<PayloadRequest, 'user'>
}

export type AuthResult = {
  permissions: SanitizedPermissions
  responseHeaders?: Headers
  user: AuthenticatedUser | null
}
```

`headers` is required; **`req` is optional**. `[inferred]` The official template's `req: req as unknown as PayloadRequest` cast is therefore avoidable — pass `headers` alone and stay `any`-free, which the map requires.

> `[documented]` The docs page <https://payloadcms.com/docs/admin/preview> contains a **bug** in its route-handler snippet: `user = await payload.auth(...)` then `if (!user)`. `payload.auth` returns an *object*, so `user` is always truthy and the check never fires. The real template (`templates/website/src/app/(frontend)/next/preview/route.ts`) correctly does `user = authResult.user`. **Follow the template, not the docs page.**

### Open-redirect hardening

`[documented]` Next's guide is explicit: <https://nextjs.org/docs/app/guides/draft-mode>

> Redirect to the path from the fetched post, not from searchParams, to avoid open redirect vulnerabilities

`[inferred]` The Payload template only checks `path.startsWith('/')`. That still admits **`//evil.com`**, which browsers resolve as a protocol-relative absolute URL. Add an explicit `!path.startsWith('//')` check. This is a genuine gap in the upstream template.

### Complete route handler

```ts
// src/app/(frontend)/next/preview/route.ts
import { getPayload } from 'payload'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

import configPromise from '@payload-config'

export type PreviewSearchParams = {
  path: string
  previewSecret: string
}

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  const previewSecret = searchParams.get('previewSecret')

  const expectedSecret = process.env.PREVIEW_SECRET

  // Fail closed if the secret was never configured, rather than matching `null === null`.
  if (!expectedSecret || previewSecret !== expectedSecret) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!path) {
    return new Response('Insufficient search params', { status: 404 })
  }

  // Relative paths only. `//host` is protocol-relative and would be an open redirect.
  if (!path.startsWith('/') || path.startsWith('//')) {
    return new Response('This endpoint can only be used for relative previews', { status: 500 })
  }

  const draft = await draftMode()

  // The real gate: a valid Payload session on this request.
  let user: Awaited<ReturnType<typeof payload.auth>>['user'] = null

  try {
    const authResult = await payload.auth({ headers: req.headers })
    user = authResult.user
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying token for live preview')
    draft.disable()
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!user) {
    draft.disable()
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  draft.enable()

  redirect(path)
}
```

Notes:
- `redirect()` throws internally; it must be the last statement and must not sit inside the `try`.
- `draft.disable()` on the failure paths is deliberate: it clears a stale `__prerender_bypass` cookie from an expired session instead of leaving it live. This is the single most valuable line in the file — see Q3.
- `[documented]` `draft.enable()` sets a cookie named `__prerender_bypass`; "A new bypass cookie value will be generated each time you run `next build`."
- `[documented]` "To test Draft Mode locally over HTTP, your browser will need to allow third-party cookies and local storage access." Relevant because live preview renders the frontend in an `iframe`.

### Path generator (shared by `livePreview.url` and `preview`)

```ts
// src/utilities/generatePreviewPath.ts
import type { CollectionSlug } from 'payload'

import type { PreviewSearchParams } from '@/app/(frontend)/next/preview/route'

// Route prefixes for the collections that have drafts enabled.
const collectionPrefixMap = {
  pages: '',
  posts: '/blog',
  caseStudies: '/work',
} as const satisfies Partial<Record<CollectionSlug, string>>

type Args = {
  collection: keyof typeof collectionPrefixMap
  slug: string | undefined
}

export const generatePreviewPath = ({ collection, slug }: Args): null | string => {
  if (!slug) {
    return null // hides the preview button / live-preview iframe for unsaved docs
  }

  const prefix = collectionPrefixMap[collection]

  // `pages` with slug `home` lives at `/`, not `/home`.
  const path =
    collection === 'pages' && slug === 'home' ? '/' : `${prefix}/${encodeURIComponent(slug)}`

  const encodedParams = new URLSearchParams({
    path,
    previewSecret: process.env.PREVIEW_SECRET || '',
  } satisfies PreviewSearchParams)

  return `/next/preview?${encodedParams.toString()}`
}
```

`[inferred]` The `/blog` and `/work` prefixes and the `home` → `/` special case are this project's route shape (issue 13), not upstream. Reconcile with issue 13's final paths.

---

## Q2. Payload config side

### `admin.livePreview` — exact type

`[source]` `packages/payload/src/config/types.ts`, verbatim:

```ts
export type LivePreviewURLType = null | string | undefined

export type LivePreviewConfig = {
  /**
   Device breakpoints to use for the `iframe` of the Live Preview window.
   Options are displayed in the Live Preview toolbar.
   The `responsive` breakpoint is included by default.
   */
  breakpoints?: {
    height: number | string
    label: string
    name: string
    width: number | string
  }[]
  /**
   * When `true`, Live Preview opens automatically the first time a user views a document,
   * before they have manually toggled it on. Once the user toggles Live Preview on or off,
   * their stored preference takes precedence and this setting is ignored.
   * @default false
   */
  openByDefault?: boolean
  url?:
    | ((args: {
        collectionConfig?: SanitizedCollectionConfig
        data: Record<string, any>
        globalConfig?: SanitizedGlobalConfig
        locale: Locale
        /**
         * @deprecated
         * Use `req.payload` instead. This will be removed in the next major version.
         */
        payload: Payload
        req: PayloadRequest
      }) => LivePreviewURLType | Promise<LivePreviewURLType>)
    | LivePreviewURLType
}

export type RootLivePreviewConfig = {
  collections?: string[]
  globals?: string[]
} & LivePreviewConfig

export type ServerOnlyLivePreviewProperties = keyof Pick<RootLivePreviewConfig, 'url'>
```

Key facts:
- The `url` **argument is a single destructured object**: `{ collectionConfig, data, globalConfig, locale, payload, req }`.
- `collectionConfig` and `globalConfig` are **optional** — only one is populated depending on where live preview is running. Destructure defensively.
- `payload` is **deprecated**; use `req.payload`.
- **`documentInfo` no longer exists.** `[documented]` `docs/migration-guide/v3.mdx`:
  ```diff
  livePreview: ({
  -   documentInfo,
  +   collectionConfig,
  +   globalConfig
  }) => ''
  ```
  If a memory or a v2-era snippet suggests `documentInfo`, it is stale.
- `collections` / `globals` arrays exist **only at the root** (`RootLivePreviewConfig`). A collection's own `admin.livePreview` is plain `LivePreviewConfig` — no `collections` key.
- `url` may return `null`/`undefined` to conditionally hide live preview.
- `breakpoints` `width`/`height` accept `number | string`.
- `[documented]` A "Responsive" breakpoint (100% × 100%) is always present by default; you do not declare it.
- `[documented]` Perf caveat in the type's own doc comment: "this function may run often if autosave is enabled with a small interval."
- `ServerOnlyLivePreviewProperties` confirms the `url` **function** is stripped before the config reaches the client. `[inferred]` Its returned *string* is still sent to the client as the `iframe` `src`, so `PREVIEW_SECRET` is visible to authenticated admin users. Acceptable; not a public leak.

### `admin.preview` — a *different* signature

`[source]` same file:

```ts
type GeneratePreviewURLOptions = {
  locale: string
  req: PayloadRequest
  token: null | string
}

export type GeneratePreviewURL = (
  doc: Record<string, unknown>,
  options: GeneratePreviewURLOptions,
) => null | Promise<null | string> | string
```

`[source]` `packages/payload/src/collections/config/types.ts` and `packages/payload/src/globals/config/types.ts` — **both** collection `admin` and global `admin` expose:

```ts
livePreview?: LivePreviewConfig
preview?: GeneratePreviewURL
```

**How they differ:**

| | `admin.livePreview.url` | `admin.preview` |
|---|---|---|
| Signature | `({ data, req, locale, collectionConfig, globalConfig, payload }) => …` | `(doc, { req, locale, token }) => …` |
| Args | one destructured object | **two positional** args |
| Document arg | `data` (inside the object) | `doc` (**first positional**) |
| `locale` | `Locale` object (`locale.code`) | `string` |
| Extra | `collectionConfig`, `globalConfig` | `token` (the user's JWT) |
| UI | renders the frontend in an `iframe` inside the edit view | a "Preview" **button/link** that opens a new tab |
| Data freshness | unsaved form state, live via `postMessage` | whatever is saved when clicked |
| Return `null` | hides live preview | hides the preview button |

`[documented]` <https://payloadcms.com/docs/admin/preview> — `token` is the "JWT token of authenticated user", and `req` exists so you can build a fully-qualified URL:

```ts
preview: (doc, { req }) => `${req.protocol}//${req.host}/${doc.slug}`
```

**They are complementary, not alternatives** — the upstream template sets both on every drafted collection. Do the same.

### Config blocks to write

Root config (breakpoints only — per-collection `url` functions do the routing):

```ts
// src/payload.config.ts  (excerpt)
export default buildConfig({
  admin: {
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
    // ...
  },
  // ...
})
```

`[inferred]` 375px is the map's stated minimum responsive width, so it earns its place as a breakpoint.

Per-collection — identical shape for `pages`, `posts`, `caseStudies`:

```ts
// src/collections/Pages/index.ts  (excerpt)
import type { CollectionConfig } from 'payload'

import { authenticated } from '@/access/authenticated'
import { authenticatedOrPublished } from '@/access/authenticatedOrPublished'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'

export const Pages: CollectionConfig = {
  slug: 'pages',
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
  admin: {
    defaultColumns: ['title', 'slug', 'updatedAt'],
    useAsTitle: 'title',
    livePreview: {
      url: ({ data }) =>
        generatePreviewPath({ collection: 'pages', slug: data?.slug as string | undefined }),
    },
    preview: (data, { req: _req }) =>
      generatePreviewPath({ collection: 'pages', slug: data?.slug as string | undefined }),
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  fields: [
    /* ... */
  ],
}
```

Notes:
- **Both** callbacks return a *relative* URL. `[documented]` live-preview overview: relative URLs "are automatically completed using the browser's current protocol and domain." Since Payload and the frontend are the same Next app here, relative is strictly better than plumbing `NEXT_PUBLIC_SERVER_URL`, and it sidesteps the Vercel preview-domain problem entirely.
- Only reach for `req.protocol`/`req.host` if you later need absolute URLs (e.g. a separately-hosted frontend).
- `versions.drafts: true` is the plain form. The upstream template uses the object form with `autosave: { interval: 100 }` — see the autosave trade-off in Q5.
- `[documented]` `versions.drafts: true` injects a `_status` field (`'draft' | 'published'`) into the schema.

Globals (`header`, `footer`) support the same two properties, but the map gives them no drafts and no route of their own. `[inferred]` Skip live preview on globals; a global edit is picked up by the `revalidatePath('/', 'layout')`-style hook from issue 04.

---

## Q3. Reading drafts on the frontend — the leak-critical part

### The default is unsafe, and it is easy to miss

`[source]` `packages/payload/src/collections/operations/local/find.ts`:

```ts
  /**
   * Skip access control.
   * Set to `false` if you want to respect Access Control for the operation, for example when fetching data for the front-end.
   * @default true
   */
  overrideAccess?: boolean
```

`[documented]` <https://payloadcms.com/docs/local-api/overview>: "By default, all access control checks are disabled in the Local API."

**So a bare `payload.find({ collection: 'pages' })` from a server component bypasses access control and returns drafts to the public.** This is the naive leak issue 10 warns about, and it is a *default*, not a mistake you have to make. Every frontend read must pass `overrideAccess: false` explicitly.

### How to pass a user

`[source]` `local/find.ts`:

```ts
  /**
   * If you set `overrideAccess` to `false`, you can pass a user to use against the access control checks.
   */
  user?: null | User
```

`[source]` `packages/payload/src/utilities/createLocalReq.ts` — the threading actually happens:

```ts
  req.user = user || req?.user || null

  // Ensure user.collection is set for auth-related access control
  if (req.user && !req.user.collection) {
    req.user = { ...req.user, collection: payload.config.admin.user }
  }
```

`[source]` `packages/payload/src/auth/types.ts`: `export type AuthenticatedUser = AuthRuntimeFields & User`. So `payload.auth()`'s `user` is assignable to `find`'s `user?: null | User` with **no cast** — good for the map's no-`any` rule.

### Why `draft: true` + `overrideAccess: false` is provably safe

This is the mechanism the ticket asks to be pinned down. `[source]` `packages/payload/src/collections/operations/find.ts`:

```ts
    if (!overrideAccess) {
      accessResult = await executeAccess({ disableErrors, req }, collectionConfig.access.read)
      // ...
    }

    let fullWhere = combineQueries(where!, accessResult!)
    // ...
    if (hasDraftsEnabled(collectionConfig) && draftsEnabled) {
      fullWhere = appendVersionToQueryKey(fullWhere)
      // ...
      result = await payload.db.queryDrafts({ /* ... */ where: fullWhere })
    }
```

`[source]` `packages/payload/src/versions/drafts/appendVersionToQueryKey.ts`:

```ts
export const appendVersionToQueryKey = (query: Where = {}): Where => {
  return Object.entries(query).reduce((res, [key, val]) => {
    if (['AND', 'and', 'OR', 'or'].includes(key) && Array.isArray(val)) {
      return { ...res, [key.toLowerCase()]: val.map((subQuery) => appendVersionToQueryKey(subQuery)) }
    }
    if (key !== 'id') {
      return { ...res, [`version.${key}`]: val }
    }
    return { ...res, parent: val }
  }, {})
}
```

Trace it for an anonymous request with `draft: true`, `overrideAccess: false`:

1. `access.read` returns the where-constraint `{ _status: { equals: 'published' } }`.
2. `combineQueries` ANDs it with the caller's `where` (the slug lookup).
3. `appendVersionToQueryKey` rewrites **every key** — `_status` → `version._status`, `slug` → `version.slug`.
4. `queryDrafts` runs against the **versions** table with `version._status = 'published'`.
5. Draft versions carry `version._status = 'draft'`. They do not match. **Zero draft rows returned.**

The access constraint is not bypassed by the drafts path — it is *translated into* it. This is the load-bearing guarantee.

`findByID` has the same property. `[source]` `packages/payload/src/versions/drafts/replaceWithDraftIfAvailable.ts`:

```ts
  let versionAccessResult: undefined | Where

  if (hasWhereAccessResult(accessResult)) {
    versionAccessResult = appendVersionToQueryKey(accessResult)
  }

  const findVersionsArgs = {
    // ...
    where: combineQueries(queryToBuild, versionAccessResult!),
  }
```

`queryToBuild` already requires `version._status = 'draft'`. AND-ing the translated `version._status = 'published'` yields a contradiction, no version row is found, and the function returns the published `doc` unchanged. Anonymous `findByID({ draft: true, overrideAccess: false })` degrades safely to the published document.

**Conclusion: with `overrideAccess: false`, `draft: true` is safe to pass unconditionally.** The value of gating it is correctness of intent and query cost, not security.

### The actual leak vector: `overrideAccess: draft`

The upstream template does this `[source]` `templates/website/src/app/(frontend)/[slug]/page.tsx`:

```ts
const result = await payload.find({
  collection: 'pages',
  depth: 2,
  draft,
  limit: 1,
  pagination: false,
  overrideAccess: draft,   // <-- this
  where: { slug: { equals: slug } },
})
```

And the docs page repeats it as `overrideAccess: isDraftMode`.

**This makes the presence of the `__prerender_bypass` cookie sufficient to bypass all access control.** Why upstream does it: the page calls `getPayload()` and never establishes a user, so `req.user` is `null` even for a logged-in editor, and `authenticatedOrPublished` would hide the editor's own draft. `overrideAccess: true` is the shortcut around that.

The residual risk, precisely:

- The cookie is unguessable (regenerated per `next build`) and only obtainable through the authenticated `/next/preview` route, so this is **not** a trivially exploitable hole.
- But it is a **bearer token with no user binding and no expiry tied to the Payload session.** Once set it keeps working after the editor logs out of `/admin`, after their `payload-token` expires, and for anyone the browser profile is shared with. It is one value shared by every user of a given build. If it is ever captured — proxy logs, a shared or kiosk browser, a screenshot of devtools, a `Set-Cookie` in a CI log — the holder can read **every draft in every collection** for the life of that build.
- For a POC this is probably tolerable. It is nonetheless *strictly worse* than the alternative, for no benefit.

### The recommended shape: real user, `overrideAccess: false`

Resolve the Payload user in the page and thread it. Access control then does its job, and the draft is visible **iff** the request carries a live Payload session — which is exactly the project's rule.

```ts
// src/utilities/queryPageBySlug.ts
import { draftMode, headers as nextHeaders } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import configPromise from '@payload-config'
import type { Page } from '@/payload-types'

export const queryPageBySlug = cache(async (slug: string): Promise<null | Page> => {
  const payload = await getPayload({ config: configPromise })

  const { isEnabled: draftRequested } = await draftMode()

  // Only touch request headers when draft mode is actually on. At build time
  // `isEnabled` is hard-coded `false`, so this branch never runs during
  // prerender and the route stays statically generated. See Q4.
  let user: Awaited<ReturnType<typeof payload.auth>>['user'] = null

  if (draftRequested) {
    const authResult = await payload.auth({ headers: await nextHeaders() })
    user = authResult.user
  }

  // Draft content only for a request that carries BOTH the bypass cookie and a
  // live Payload session.
  const draft = Boolean(draftRequested && user)

  const result = await payload.find({
    collection: 'pages',
    depth: 2,
    draft,
    limit: 1,
    pagination: false,
    // Never `true`, and never derived from draft mode. This is the leak guard.
    overrideAccess: false,
    // `null` on public requests -> `authenticatedOrPublished` returns the
    // `_status: published` constraint -> drafts are filtered out in SQL.
    user,
    where: { slug: { equals: slug } },
  })

  return result.docs[0] ?? null
})
```

Properties of this shape:

| Request | `draftRequested` | `user` | `draft` | `overrideAccess` | Sees drafts? |
|---|---|---|---|---|---|
| Anonymous public visitor | `false` | `null` | `false` | `false` | No |
| Anonymous, stolen bypass cookie | `true` | `null` | `false` | `false` | **No** |
| Logged-in editor via `/next/preview` | `true` | user | `true` | `false` | Yes |
| Logged-in editor, no bypass cookie | `false` | `null` | `false` | `false` | No (published) |
| Build time (`generateStaticParams`) | `false` | `null` | `false` | `false` | No |

Row 2 is the whole point: a leaked bypass cookie now buys **nothing**. Even if the `draft` gate were removed and `draft: true` passed unconditionally, row 2 still sees no drafts, because of the `appendVersionToQueryKey` mechanism above. Two independent defences.

`generateStaticParams` must also be explicit:

```ts
export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })

  const pages = await payload.find({
    collection: 'pages',
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: { slug: true },
  })

  return pages.docs.filter((doc) => doc.slug !== 'home').map(({ slug }) => ({ slug }))
}
```

`[documented]` Do **not** call `draftMode()` inside `generateStaticParams`. `[source]` canary `draft-mode.ts` throws explicitly:

```
Route ${workStore.route} used `draftMode()` inside `generateStaticParams`. This is not
supported because `generateStaticParams` runs at build time without an HTTP request.
```

### The reusable access helper (feeds issue 10)

`[documented]` <https://payloadcms.com/docs/versions/drafts> gives this as the canonical draft-hiding rule; `[source]` `templates/website/src/access/authenticatedOrPublished.ts` is verbatim:

```ts
// src/access/authenticatedOrPublished.ts
import type { Access } from 'payload'

export const authenticatedOrPublished: Access = ({ req: { user } }) => {
  if (user) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
```

```ts
// src/access/authenticated.ts
import type { AccessArgs } from 'payload'

import type { User } from '@/payload-types'

export const authenticated = ({ req: { user } }: AccessArgs<User>): boolean => Boolean(user)
```

`[documented]` Drafts docs caveat: for collections that already have documents predating `drafts: true`, those rows have **no** `_status`, and a bare `_status equals published` hides them. Payload's docs suggest matching "where the status equals published *or* where it doesn't exist". `[inferred]` Greenfield project seeded from scratch with drafts enabled from day one, so every row gets a `_status` — the simple form is fine. Only revisit if drafts are ever enabled on a collection after it has data.

### Verification steps for issue 14 (item 3 says test it, don't assume)

1. Seed a `caseStudies` doc with `_status: 'draft'`.
2. `curl -s localhost:3000/work/<draft-slug>` with **no cookies** → expect 404 / not-found, never the draft body.
3. `curl -s 'localhost:3000/next/preview?path=/work/<slug>&previewSecret=<secret>'` with no cookies → expect **403**, and no `__prerender_bypass` in `Set-Cookie`.
4. Grab a valid `__prerender_bypass` from a real preview session, then replay step 2 sending **only** that cookie (no `payload-token`) → **still** expect not-found. This is the regression test that pins the fix; it fails on the upstream `overrideAccess: draft` shape and passes on the shape above.
5. `grep -rn 'overrideAccess' src/` → every frontend hit must be `false`. Any `true`, or any omission in a frontend read path, is a leak.

---

## Q4. Static rendering interaction

### Reading draft mode does *not* force dynamic rendering

The ticket assumes "Draft mode forces dynamic rendering". That is **too strong**, and the distinction is what makes the brief's goal achievable.

`[source]` `vercel/next.js` `packages/next/src/server/request/draft-mode.ts` — the `DraftMode` class, **byte-identical in `v15.5.4` and `canary`**:

```ts
class DraftMode {
  private readonly _provider: null | DraftModeProvider

  constructor(provider: null | DraftModeProvider) {
    this._provider = provider
  }
  get isEnabled() {
    if (this._provider !== null) {
      return this._provider.isEnabled
    }
    return false
  }
  public enable() {
    // We have a store we want to track dynamic data access to ensure we
    // don't statically generate routes that manipulate draft mode.
    trackDynamicDraftMode('draftMode().enable()', this.enable)
    if (this._provider !== null) {
      this._provider.enable()
    }
  }
  public disable() {
    trackDynamicDraftMode('draftMode().disable()', this.disable)
    if (this._provider !== null) {
      this._provider.disable()
    }
  }
}
```

Two decisive observations:

1. **`get isEnabled()` calls no tracking function at all.** Unlike `cookies()`/`headers()`, reading it registers no dynamic-data access, so it does not bail a route out of static generation.
2. Only `enable()` and `disable()` call `trackDynamicDraftMode`, whose own comment says it exists so "we don't statically generate routes that manipulate draft mode". That is precisely why those two live in a route handler and never in a page.

And during prerender the provider is `null`:

```ts
    case 'prerender':
    case 'prerender-ppr':
    case 'prerender-legacy':
      // Return empty draft mode
      return createOrGetCachedDraftMode(null, workStore)
```

`_provider === null` → `isEnabled` returns `false`. **At build time, draft mode is always off**, deterministically, with no error.

### What this buys

The page prerenders normally, taking the published branch. At request time, if `__prerender_bypass` is present, Next skips the cache and re-renders with `isEnabled === true`.

`[documented]` <https://nextjs.org/docs/app/guides/draft-mode>, "What Draft Mode does":

> * The page is excluded from the ISR response cache and is served with `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`.
> The effect applies **whether the page is statically generated, served from cache, or revalidated through ISR.**

That last clause is the direct answer: **draft mode is designed to layer on top of static + ISR, not to replace it.**

### Answer: no per-route hints needed

- **No `export const dynamic = 'force-dynamic'`.** It would defeat the entire static goal, and buys nothing — draft mode already bypasses the cache per-request via the cookie.
- **No `export const revalidate`.** The brief wants *on-demand* revalidation, and `revalidate` is *time-based*. Setting it would add pointless background regeneration. Absence of `revalidate` + presence of `generateStaticParams` = prerender once, then only ever change when something calls `revalidatePath`. That is exactly the brief.
- **No `export const dynamic = 'force-static'` either.** `[documented]` Next issue [#76311](https://github.com/vercel/next.js/issues/76311) records that the interaction of `draftMode` with `force-static` is *undocumented*. `[inferred]` Don't rely on undocumented behaviour — omitting the directive is both simpler and the well-trodden path.

So the whole story is: `generateStaticParams` + `revalidatePath` from Payload `afterChange`/`afterDelete` hooks (issue 04). Draft mode rides along for free.

### The one real constraint

Anything guarded by `isEnabled` must not perform build-time dynamic access **outside** that guard. This is exactly why `queryPageBySlug` above puts `await nextHeaders()` *inside* `if (draftRequested)`:

- `[documented]` `cookies()` — and by the same rule `headers()` — "is a Request-time API whose returned values cannot be known ahead of time. Using it in a layout or page will opt a route into dynamic rendering."
- At build time `draftRequested === false`, the branch is never entered, `headers()` is never called → route stays static.
- At request time with the bypass cookie, the work-unit store is `'request'`, so `headers()` is legal.

Calling `payload.auth({ headers: await nextHeaders() })` **unconditionally** would make every route dynamic and silently destroy the static build. `[inferred]` — but a direct consequence of the two documented facts above, and the reason the conditional is written the way it is rather than hoisted for tidiness. **Do not refactor that `if` away.**

### Preview banner

`[documented]` Next's guide renders the banner from the root layout. `[inferred]` For this project, put it in the `(frontend)` layout. Reading `isEnabled` there is free — per the source above it does not make the layout dynamic.

```tsx
// src/components/PreviewBanner/index.tsx
import { draftMode } from 'next/headers'

export async function PreviewBanner() {
  const { isEnabled } = await draftMode()

  if (!isEnabled) {
    return null
  }

  return (
    <aside
      role="status"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-accent px-4 py-2 text-sm text-black"
    >
      Draft preview{' '}
      <form action="/next/exit-preview" method="GET" className="inline">
        <button type="submit" className="underline">
          Exit
        </button>
      </form>
    </aside>
  )
}
```

---

## Q5. Does the live-preview iframe need a client listener?

**Yes, for server-side live preview.** Payload pushes `postMessage` events into the `iframe`; a server component cannot hear them, so a small client component must listen and call `router.refresh()`.

`[documented]` <https://payloadcms.com/docs/live-preview/server>:

> Server-side Live Preview works by making a roundtrip to the server every time your document is saved, i.e. draft save, autosave, or publish.

### The component

`[source]` `packages/live-preview-react/src/index.ts`:

```ts
export { RefreshRouteOnSave } from './RefreshRouteOnSave.js'
export { useLivePreview } from './useLivePreview.js'
```

`[source]` `packages/live-preview-react/src/RefreshRouteOnSave.tsx` — exact props:

```ts
export const RefreshRouteOnSave: React.FC<{
  apiRoute?: string
  depth?: number
  refresh: () => void
  serverURL: string
}> = (props) => { /* ... */ }
```

Only `refresh` and `serverURL` are required.

Wiring `[source]` `templates/website/src/components/LivePreviewListener/index.tsx`:

```tsx
// src/components/LivePreviewListener/index.tsx
'use client'

import { RefreshRouteOnSave as PayloadLivePreview } from '@payloadcms/live-preview-react'
import { useRouter } from 'next/navigation'
import React from 'react'

export const LivePreviewListener: React.FC = () => {
  const router = useRouter()
  return <PayloadLivePreview refresh={router.refresh} serverURL={getClientSideURL()} />
}
```

Rendered conditionally, so it never ships to public visitors:

```tsx
// src/app/(frontend)/[slug]/page.tsx  (excerpt)
export default async function Page({ params }: { params: Promise<{ slug?: string }> }) {
  const { isEnabled: draft } = await draftMode()
  const { slug = 'home' } = await params

  const page = await queryPageBySlug(decodeURIComponent(slug))

  if (!page) {
    notFound()
  }

  return (
    <article>
      {draft && <LivePreviewListener />}
      <RenderBlocks blocks={page.layout} />
    </article>
  )
}
```

`serverURL` must match the **origin of the admin panel** (the `postMessage` target/origin check). Same-origin app here, so deriving it from `window.location` is correct:

```ts
// src/utilities/getURL.ts
export const getClientSideURL = (): string => {
  if (typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location
    return `${protocol}//${hostname}${port ? `:${port}` : ''}`
  }
  return process.env.NEXT_PUBLIC_SERVER_URL || ''
}
```

### Zero-dependency alternative

`@payloadcms/live-preview-react` is **not** in the blank template (Flags below). The protocol is two messages, so a hand-rolled listener is ~25 lines. `[source]` `packages/live-preview/src/ready.ts` and `isDocumentEvent.ts`:

```ts
// ready(): child -> parent
windowToPostTo = window?.opener || window?.parent
windowToPostTo?.postMessage({ type: 'payload-live-preview', ready: true }, serverURL)

// isDocumentEvent(): parent -> child
event.origin === serverURL &&
  event.data &&
  typeof event.data === 'object' &&
  event.data.type === 'payload-document-event'
```

Faithful reimplementation:

```tsx
// src/components/LivePreviewListener/index.tsx  (no-new-dependency variant)
'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

export const LivePreviewListener: React.FC = () => {
  const router = useRouter()
  const hasSentReady = useRef(false)

  useEffect(() => {
    const { protocol, hostname, port } = window.location
    const serverURL = `${protocol}//${hostname}${port ? `:${port}` : ''}`

    const onMessage = (event: MessageEvent) => {
      if (
        event.origin === serverURL &&
        event.data &&
        typeof event.data === 'object' &&
        event.data.type === 'payload-document-event'
      ) {
        router.refresh()
      }
    }

    window.addEventListener('message', onMessage)

    if (!hasSentReady.current) {
      hasSentReady.current = true
      const parentWindow = window.opener || window.parent
      parentWindow?.postMessage({ type: 'payload-live-preview', ready: true }, serverURL)
      router.refresh()
    }

    return () => window.removeEventListener('message', onMessage)
  }, [router])

  return null
}
```

`[inferred]` This is a faithful port of the upstream component's behaviour (origin-checked listener, one-shot `ready`, refresh-after-ready), but it is our code, so it is our maintenance burden. Prefer the real package if the user approves the dependency.

### Server-side vs client-side, and the autosave question

`[documented]` The alternative is client-side live preview via `useLivePreview`, which subscribes to form state and updates **without saving** — genuinely real-time. Cost: the previewed subtree must become a client component and receive data as props, i.e. a second rendering path parallel to the server one.

`[inferred]` **Choose server-side.** The homepage is composed of blocks looked up from the `home` page (map destination); duplicating that renderer into a client tree to gain sub-second latency is a bad trade for a POC, and it would fight the "no `any`, use generated types" rule.

`[documented]` The server-side docs recommend pairing with autosave "to make the experience feel more responsive", and the upstream template uses `autosave: { interval: 100 }`. `[inferred]` Trade-off to decide in issue 14: autosave at 100ms means a DB write and a full server roundtrip per keystroke-ish, and the `livePreview.url` type comment explicitly warns the `url` function "may run often if autosave is enabled with a small interval". On SQLite, prefer either no autosave (refresh on explicit save/publish — perfectly adequate for the gate in issue 14) or a much lazier interval such as 800–1000ms. Recommend starting **without** autosave; add it only if the preview feels dead.

---

## Q6. Exit route

`[source]` `templates/website/src/app/(frontend)/next/exit-preview/route.ts`, verbatim upstream:

```ts
// src/app/(frontend)/next/exit-preview/route.ts
import { draftMode } from 'next/headers'

export async function GET(): Promise<Response> {
  const draft = await draftMode()
  draft.disable()
  return new Response('Draft mode is disabled')
}
```

`[documented]` Next's guidance, worth honouring:

- `POST` is semantically more correct than `GET`, since this mutates future requests. A Server Action is the idiomatic form.
- **If you keep `GET`, trigger it from a `<form method="GET">`, never a `<Link>`** — "Next.js prefetches `<Link>` components by default, which would clear the cookie before the editor clicks. Forms are not prefetched, regardless of method." The banner in Q4 uses a form for exactly this reason.
- `[documented]` "By default, the Draft Mode session ends when the browser is closed."

`[inferred]` Keep the `GET` route (upstream parity, trivially `curl`-able for the issue-14 verification) *and* drive it from a form. A Server Action variant if preferred:

```tsx
async function exitPreview() {
  'use server'
  const draft = await draftMode()
  draft.disable()
  redirect('/')
}
```

---

## Flags — things to action

### 1. Next.js version: the map says 15, the template pins 16

`[source]` `templates/blank/package.json` on `payloadcms/payload@main`:

```json
"next": "16.2.7",
"react": "19.2.6",
"react-dom": "19.2.6",
"typescript": "6.0.3",
"engines": { "node": ">=24.15.0", "pnpm": "^9 || ^10 || ^11" }
```

The map's Notes say "Next.js 15". Scaffolding today via `create-payload-app --template blank` will most likely produce **Next 16**. Everything in this document holds for both (the `draft-mode.ts` source is identical in `v15.5.4` and `canary`), but the map's note should be corrected and issue 01 should confirm the actual pinned version. Note also **TypeScript 6** and **Node ≥ 24.15**.

### 2. `revalidateTag` changed signature in Next 16 — affects issue 04/14

`[documented]` The current ISR guide writes `revalidateTag('posts', 'max')`, and the upstream Payload hook uses `revalidateTag('pages-sitemap', 'max')`. `[inferred]` The second argument is a Next 16 addition; Next 15's `revalidateTag` takes one argument. Copying upstream revalidation hooks verbatim onto Next 15 will break, and vice versa. `revalidatePath(path)` appears unchanged. Confirm against the installed version — this is issue 04's territory, flagged here because issue 14 implements both.

### 3. `@payloadcms/live-preview-react` is a new dependency

It appears in `templates/website/package.json` but **not** in `templates/blank/package.json`. The map's standing preference: "Ask the user before adding any dependency not implied by the brief." Live preview is in the brief; this specific package is not strictly required, given the hand-rolled listener in Q5. **Ask, with both options on the table.**

### 4. Two upstream bugs not to copy

- **`overrideAccess: isDraftMode`** in both the docs page and the website template — the leak analysed in Q3. Use `overrideAccess: false` + threaded `user`.
- **`user = await payload.auth(...)` then `if (!user)`** in <https://payloadcms.com/docs/admin/preview> — always truthy; the auth check silently never fires. The template gets this right; the docs page does not.

### 5. `strictDraftTypes` — opt-in, leave it off

`[source]` `packages/payload/src/collections/operations/local/find.ts` and `collections/config/types.ts`: there is a `PayloadTypes extends { strictDraftTypes: true }` flag which, when enabled, (a) changes `find`'s return type to `DraftTransformCollectionWithSelect` when `draft: true`, and (b) makes `draft?: never` on collections without drafts. **Default is off**, so `draft: true` returns the normal generated type and no extra narrowing is needed. Mentioned only so nobody enables it mid-build and is surprised by a wave of type errors.

### Not confirmed

- **Exact Next version `create-payload-app` will scaffold.** Read from the monorepo template, which is the dev-time source of truth; the published CLI may pin differently. Issue 01 should verify.
- **Whether `--template blank --db sqlite` still yields these pins.** The blank template in `main` lists `@payloadcms/db-mongodb`; the CLI swaps the adapter on `--db sqlite`. Not verified here — out of scope, belongs to issue 01/02.
- **`revalidateTag`'s Next 15 vs 16 signature** — inferred from the Next 16 docs using a second argument that Next 15's API did not have. Not verified against a Next 15 type definition.
- **`admin.preview`'s `token` argument** is documented as the user's JWT but is unused in the recommended design (session cookie auth covers it). If a future need arises to preview from a context without cookies, `token` is the hook for it.
- **`force-static` + draft mode** is explicitly undocumented upstream (Next issue [#76311](https://github.com/vercel/next.js/issues/76311)). Avoided rather than resolved.

---

## Sources

Next.js (docs version 16.3.0):
- <https://nextjs.org/docs/app/api-reference/functions/draft-mode>
- <https://nextjs.org/docs/app/guides/draft-mode>
- <https://nextjs.org/docs/app/api-reference/functions/cookies>
- <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- <https://github.com/vercel/next.js/issues/76311> — `draftMode` × `force-static` undocumented
- Source: `packages/next/src/server/request/draft-mode.ts` @ `v15.5.4` and `canary`

Payload:
- <https://payloadcms.com/docs/live-preview/overview>
- <https://payloadcms.com/docs/live-preview/server>
- <https://payloadcms.com/docs/admin/preview>
- <https://payloadcms.com/docs/versions/drafts>
- <https://payloadcms.com/docs/local-api/overview>
- Source, `payloadcms/payload@main`:
  - `packages/payload/src/config/types.ts` — `LivePreviewConfig`, `GeneratePreviewURL`
  - `packages/payload/src/collections/config/types.ts`, `packages/payload/src/globals/config/types.ts`
  - `packages/payload/src/collections/operations/find.ts`, `.../operations/local/find.ts`
  - `packages/payload/src/versions/drafts/appendVersionToQueryKey.ts`, `.../replaceWithDraftIfAvailable.ts`
  - `packages/payload/src/auth/operations/auth.ts`, `.../auth/types.ts`
  - `packages/payload/src/utilities/createLocalReq.ts`
  - `packages/live-preview-react/src/RefreshRouteOnSave.tsx`, `packages/live-preview/src/{ready,isDocumentEvent}.ts`
  - `templates/website/src/{app/(frontend)/next/preview,app/(frontend)/next/exit-preview}/route.ts`
  - `templates/website/src/app/(frontend)/[slug]/page.tsx`
  - `templates/website/src/collections/{Pages,Posts}/index.ts`
  - `templates/website/src/access/{authenticated,authenticatedOrPublished}.ts`
  - `templates/website/src/utilities/generatePreviewPath.ts`
  - `templates/website/src/components/LivePreviewListener/index.tsx`
  - `templates/blank/package.json`, `templates/website/package.json`
  - `docs/migration-guide/v3.mdx` — `documentInfo` removal
