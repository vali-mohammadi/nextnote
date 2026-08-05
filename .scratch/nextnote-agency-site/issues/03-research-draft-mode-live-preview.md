# Draft Mode + live preview wiring

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

What is the current, correct way to wire Next.js Draft Mode and Payload live preview together in Payload 3?

1. **The preview route.** Canonical shape of the `/api/draft` (or `/next/preview`) route handler: how the request is authenticated (preview secret? Payload session cookie?), how `draftMode().enable()` is called, and where it redirects. Note that `draftMode()` is async in current Next — confirm.
2. **Payload config side.** Exact shape of `admin.livePreview` (global) and per-collection `admin.livePreview` — the `url` function signature, what arguments it receives (`data`, `documentInfo`, `req`, `locale`), and `breakpoints`. Also the collection-level `admin.preview` function, and how it differs from `livePreview`.
3. **Reading drafts on the frontend.** How a server component detects draft mode and passes `draft: true` to `payload.find` / `payload.findByID`, plus the `overrideAccess` / `user` implications — drafts must stay unreadable to anonymous requests per the access rules.
4. **Static rendering interaction.** Draft mode forces dynamic rendering; confirm how that coexists with the brief's static-plus-on-demand-revalidation goal, and whether `export const dynamic` / `revalidate` hints are needed per route.
5. Whether the live-preview iframe needs a client-side listener (`RefreshRouteOnSave` or similar) and where that component comes from.
6. An exit route for leaving draft mode.

The drafts/live-preview task ticket executes off this, so record real code shapes, not prose.

## Answer

Full findings with complete copy-ready code: [03-draft-mode-live-preview.md](../research/03-draft-mode-live-preview.md).

1. **Preview route** `src/app/(frontend)/next/preview/route.ts`. Gate on `PREVIEW_SECRET` **and** a real session via `payload.auth({ headers: req.headers })` (`headers` required, `req` optional — no cast needed). `draftMode()` **is async**, confirmed in Next source; async since `v15.0.0-RC`. Reject non-relative paths *and* `//` (upstream only checks `/`, so it admits protocol-relative open redirects). Call `draft.disable()` on failure paths, then `draft.enable()` and `redirect(path)`.
2. **Config.** `admin.livePreview.url` is `({ data, req, locale, collectionConfig, globalConfig, payload }) => string | null | undefined` — one destructured object; `documentInfo` was **removed in v3**; `payload` is deprecated in favour of `req.payload`. Collection/global `admin.preview` is a *different* signature: `(doc, { req, locale, token }) => string | null` — two positional args. Both are set on every drafted collection; both return relative URLs. `breakpoints` at root; 375/768/1440.
3. **Drafts + access — the leak-critical answer.** Local API `overrideAccess` **defaults to `true`**, so a bare `payload.find` from a server component leaks drafts. Both the Payload docs *and* the official template use `overrideAccess: isDraftMode`, which makes the `__prerender_bypass` cookie alone sufficient to bypass all access control — an unbound, non-expiring bearer token shared by every user of a build. **Rejected.** Instead: `overrideAccess: false` always, plus the real `user` from `payload.auth()` threaded into `find` (`createLocalReq` sets `req.user = user`; `AuthenticatedUser` is assignable to `User`, no `any`). Verified at source that this is safe: `find` ANDs the access `where` into the query then `appendVersionToQueryKey` rewrites `_status` → `version._status`, so an anonymous `draft: true` query asks the versions table for `version._status = 'published'` and can never match a draft. `findByID` gets the same treatment via `replaceWithDraftIfAvailable`. Two independent defences — a stolen bypass cookie buys nothing.
4. **Static rendering.** The ticket's premise is too strong. `DraftMode.get isEnabled()` calls **no** dynamic-tracking function (only `enable()`/`disable()` do, which is why they live in a route handler), and during prerender the provider is `null` so `isEnabled` is hard-coded `false`. So **no `export const dynamic`, no `revalidate`, no `force-static`** — `generateStaticParams` + on-demand `revalidatePath` is the whole story and draft mode layers on top, excluded from the ISR cache per-request. One real constraint: `await headers()` must stay **inside** `if (isDraft)`, or every route goes dynamic and the static build is silently lost.
5. **Listener: yes** for server-side live preview — `RefreshRouteOnSave` from `@payloadcms/live-preview-react` (`{ refresh, serverURL, depth?, apiRoute? }`), rendered only when `draft`. That package is **not** in the blank template, so it needs approval; a faithful ~25-line hand-rolled equivalent is in the findings. Recommend server-side over `useLivePreview` (client-side would fork the block renderer), and starting **without** autosave rather than upstream's 100ms interval.
6. **Exit route** `src/app/(frontend)/next/exit-preview/route.ts` → `draft.disable()`. Must be triggered from a `<form>`, never a `<Link>` — prefetch would clear the cookie before the click.

**Carries out of this ticket:** the map says Next 15 but the blank template now pins **Next 16.2.7** (+ TS 6, Node ≥ 24.15) — issue 01 should confirm; and `revalidateTag` gained a required second arg in Next 16, which will break copied upstream hooks — issue 04/14 must check.
