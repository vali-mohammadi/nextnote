# Run the five gates, then write the README

Type: task
Status: open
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

1. **Fill the one marked gap.** There is an explicit `<!-- TODO(ticket 14) -->` in the *Drafts and live preview* section. Complete it from ticket 14's answer: the preview and exit-preview route paths, where `admin.livePreview` and the per-collection `admin.preview` functions are configured, how routes read draft mode, and the revalidation hook file paths with their route mapping. Then **delete the TODO comment**.
2. **Fact-check every claim against the finished code**, don't assume. It was written partly ahead of tickets 13 and 14, so specifics may have drifted — the `pnpm seed` counts, the script table, the "adding a tenth block" steps, and the claim that `/` is not hardcoded are all falsifiable. Correct anything stale.
3. **Add `/contact`'s `enquiries` collection** to whatever section fits — it is a scope addition the README currently does not mention at all.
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
