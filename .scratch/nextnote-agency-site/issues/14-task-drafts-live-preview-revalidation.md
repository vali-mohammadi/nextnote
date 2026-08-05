# Draft mode, live preview, and revalidation hooks

Type: task
Status: claimed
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
