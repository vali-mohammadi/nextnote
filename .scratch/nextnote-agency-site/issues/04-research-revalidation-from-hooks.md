# On-demand revalidation from afterChange hooks

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

What is the correct pattern for calling `revalidatePath` from a Payload `afterChange` hook, and which paths should each collection revalidate?

1. **Mechanics.** Can `revalidatePath` from `next/cache` be called directly inside a Payload collection hook, given hooks run inside the Next server but outside a request/render scope? Any known "static generation store missing" class of error, and the accepted workaround if so. Compare with `revalidateTag` + tagged fetches as an alternative.
2. **Hook choice.** `afterChange` vs `afterDelete` — deletes and unpublishes must also invalidate. Also whether the hook fires on draft saves (it should *not* revalidate the public route for a draft-only save).
3. **Path mapping** — propose the concrete map, to be confirmed:
   - `pages` → `/${slug}`, plus `/` when `slug === 'home'`
   - `posts` → `/blog/${slug}` and `/blog`
   - `caseStudies` → `/work/${slug}` and `/work`
   - `services` → `/services/${slug}` and `/services`; also any page embedding a ServicesGrid block
   - `team`, `testimonials` → which routes actually embed them (`/about`, plus block-composed pages)
   - `header` / `footer` globals → every route, since they're in the shared layout. Is `revalidatePath('/', 'layout')` the right blunt instrument?
4. Whether the seed script's bulk writes will trigger these hooks and thrash revalidation — and how to suppress hooks during seeding (`context.disableRevalidate` pattern or similar).

Record the doc URLs and the exact import paths.

## Answer

Full findings, with sources: [research/04-revalidation-from-hooks.md](../research/04-revalidation-from-hooks.md).

1. **Mechanics — direct call works, no wrapper.** `import { revalidatePath } from 'next/cache'` called synchronously inside `afterChange` is exactly what Payload's own website template does (`templates/website/src/collections/Pages/hooks/revalidatePage.ts`). Admin saves are a `PATCH` to Payload's REST **Route Handler** (`src/app/(payload)/api/[...slug]/route.ts`), which is a documented-supported call site. The error class is real but only fires **outside** a request scope: `Invariant: static generation store missing in revalidatePath /x` when there is no Next work store (the `pnpm seed` CLI process), and `… used "revalidatePath /x" during render which is unsupported` for job/cron contexts (payload#16392, #15388, both open). Workaround = `context.disableRevalidate` + a defensive `try/catch`; a revalidate Route Handler is unnecessary here. `revalidateTag` is **not** an alternative for pages: we read via the Local API, not `fetch`, so there are no tags unless we wrap reads in `unstable_cache`. Use both — paths for canonical URLs, tags for block-embedded data.
2. **Draft saves.** `afterChange` **does** fire on draft saves, but a draft save never writes the main table row (`if (!isSavingDraft) db.updateOne(...)` in `operations/utilities/update.ts`). Gate on `doc._status === 'published'`; handle unpublish via `previousDoc?._status === 'published' && doc._status !== 'published'`. Always optional-chain — `previousDoc` is `{}` on create. Two fixes over the template: also revalidate the old path on a **slug change while published**, and know that `services`/`team`/`testimonials`/`media` have **no `_status` field**, so a copy-pasted status gate would be a silently dead hook.
3. **Path map — confirmed, with three changes.** `pages`, `posts`, `caseStudies`, `services` as proposed (plus `/blog`, `/work`, `/services` index paths). `team` narrows to `/about` only. `testimonials` gets **no path** — it only appears via `TestimonialSlider`, so it needs `revalidateTag('testimonials','max')`. `services`/`caseStudies` additionally need tags for pages embedding their blocks. `media` (unspecified before): blunt layout revalidate on update only. Globals: `revalidatePath('/', 'layout')` *does* work (implicit `_N_T_/layout` tag is on every page) but the tag approach is strictly better and is what upstream ships — use `revalidateTag('global_header'|'global_footer', 'max')` with `unstable_cache`-wrapped global reads.
4. **Seeding.** Yes, bulk writes fire the hooks and will **throw**, because `payload run` is a plain tsx process outside Next. Pass `context: { disableRevalidate: true }` to every `create`/`update`/`delete`/`updateGlobal` (upstream's own seed forgets it on its relationship back-fill — our two-phase insert has the same trap). The wipe phase is free: `payload.db.deleteMany`/`deleteVersions` bypass the hook layer entirely.

**Spillover for other tickets:** the scaffold now lands **Next 16.2.x, not 15** — `revalidateTag` requires its `'max'` second arg, and `unstable_cache` is superseded by `'use cache'`. Verification gate 5 must be run as `pnpm build && pnpm start` (no Full Route Cache exists under `pnpm dev`, so the test is vacuous there); `NEXT_PRIVATE_DEBUG_CACHE=1` and the `x-nextjs-cache` header make it observable. Do not enable `schedulePublish` or `jobs.autoRun`. `draftMode().isEnabled` reads are safe in static pages; only `enable()`/`disable()` force dynamic.
