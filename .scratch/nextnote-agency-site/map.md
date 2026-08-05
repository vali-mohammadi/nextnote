# Map: nextnote agency site

Label: `wayfinder:map`
Effort slug: `nextnote-agency-site`

## Destination

A running, verified **nextnote** agency website in this repo — Next.js App Router + Payload CMS 3 on SQLite — where every one of the nine routes renders seeded content, the homepage is composed entirely of editable blocks looked up from the `home` page, drafts and live preview work from `/admin`, and all five of the brief's verification gates pass (`pnpm dev` + first admin user, `pnpm seed` clean twice, all routes render with no console errors, `pnpm build` passes, republishing a page updates the live route). Plus a README covering how to run it, the block system, where drafts/live preview are configured, and the Vercel deployment delta.

The map is done when nothing remains to decide **and** those gates are green.

## Notes

**Domain:** Next.js App Router, Payload CMS 3 (Payload runs *inside* the App Router — keep the scaffold's `(payload)` and `(frontend)` route groups), `@payloadcms/db-sqlite`, Tailwind, local-disk media. Admin at `/admin`.

> **Next major version — corrected to 16.2.7.** This map originally assumed Next 15. Two independent research tickets (Draft Mode + live preview wiring, and On-demand revalidation from afterChange hooks) both found the current templates pinning **Next 16.2.7**, plus TypeScript 6 and Node ≥ 24.15. Still worth a glance from Payload 3 scaffold surface against the real scaffold, but treat 16 as the working assumption. It matters concretely: `revalidateTag` gained a **required second argument** in Next 16, and `unstable_cache` is superseded by `'use cache'` — so upstream Payload hooks copied from a Next 15 codebase will not compile.

**This effort overrides wayfinder's "plan, don't do" default.** Execution is carried into the map itself: `task` tickets build the thing, not just decide about it. The brief is a build brief with acceptance gates, so the destination is working software, not a spec to hand off.

**Standing preferences for this effort** (from the brief, treat as settled — do not re-litigate):

- Scaffold via `npx create-payload-app@latest . --template blank --db sqlite`. If those flags are invalid on the current version, use the interactive prompts to pick blank + SQLite. SQLite is deliberate: zero infrastructure, no Docker, no Atlas.
- Run `pnpm payload generate:types` after **every** schema change, and use the generated types in the frontend. **No `any`.**
- Tailwind for styling. **No component library. No CMS plugins** beyond what's needed.
- Design: dark, confident, generous whitespace, **one** strong accent colour, real visual hierarchy. Should read as a studio that charges well, not a Bootstrap template. Responsive down to **375px**.
- Media: local disk for now, with a **TODO comment** showing how to swap in `@payloadcms/storage-vercel-blob`.
- Drafts + versions on `pages`, `posts`, `caseStudies`. Access control: anyone reads published; only authenticated users read drafts or write anything.
- Seed at `src/seed/index.ts`, runnable via `npx payload run src/seed/index.ts`, exposed as `pnpm seed`. **Idempotent** — wipe seeded collections first, then insert via the Local API.
- Placeholder images: generate simple SVG gradients **locally** and upload them through the media collection. Never hotlink an external image service.
- **Ask the user before adding any dependency** not implied by the brief.

**Dependency queue — needs the user's sign-off, do not install unasked.** Research keeps surfacing these; they are parked here rather than decided, since none is needed yet:

- `@payloadcms/live-preview-react` — the server-side live-preview refresh listener. A ~25-line zero-dependency hand-rolled equivalent exists in the Draft Mode findings and is the recorded default. Needed by ticket 14.
- `@tailwindcss/typography` — for styling the Lexical rich-text output. Needed by ticket 13 at the earliest. Payload's own website template uses it via a v4 `@config` escape hatch.

**Skills every session should consult:** `/grilling` and `/domain-modeling` for the HITL tickets; `/prototype` for the visual-direction ticket; `/research` subagents for `research` tickets; `/frontend-design` for the design-system and route work; `vercel:nextjs` and `plugin:context7:context7` for framework/library API facts (prefer these over memory — Payload 3 and Next both moved fast).

**Never resolve more than one ticket per session**, except `research` tickets which may be batched.

## Decisions so far

<!-- the index — one line per closed ticket: enough to judge relevance, then zoom the link for the detail -->

- **Icon rendering strategy** — `lucide-react` is approved as a dependency; `services.icon` stores a lucide icon name and is looked up dynamically. Decided directly by the user at charting time, so it never became a ticket. This is the *only* dependency approved beyond the brief's implied set — anything further still needs asking. See the **Dependency queue** in Notes for what has accumulated since.
- **Charting over building** — the user chose to chart this map rather than start the build, after being shown that the brief was ~90% specified. Recorded so a later session doesn't re-open the question.
- [Draft Mode + live preview wiring](issues/03-research-draft-mode-live-preview.md) — resolved. **Do not copy the upstream draft-mode pattern:** both the Payload docs and the official website template use `overrideAccess: isDraftMode`, which makes the `__prerender_bypass` cookie alone sufficient to bypass *all* access control — an unbound, non-expiring bearer token shared by every user of a build. Use `overrideAccess: false` unconditionally plus the real `user` from `payload.auth()`, verified safe at source. Also: `draftMode()` **is** async; draft mode does **not** force dynamic rendering, so no `dynamic`/`revalidate` exports are needed — but `await headers()` must stay *inside* the `if (isDraft)` branch or the static build is silently lost. `admin.livePreview.url` takes one destructured object (`documentInfo` was removed in v3); `admin.preview` is a different two-positional-arg signature.
- [Tailwind alongside the Payload admin panel](issues/05-research-tailwind-payload-admin-coexistence.md) — resolved. **Tailwind v4**, isolated by a **scoped stylesheet import** (`(frontend)/globals.css` imported from `(frontend)/layout.tsx` only) — not by disabling Preflight and not by content globs. The blank template ships **no** Tailwind at all, so there is nothing to un-wire. Dark-first means authoring dark values as the base palette with **zero `dark:` variants and no `dark` class**, plus `color-scheme: dark` on `:root`. Design tokens live in one `@theme` block, which is ticket 12's single source of truth. The real footgun: a top-level `src/app/layout.tsx` would defeat the isolation — grep for it. Also carries a fact for the scaffold ticket: `create-payload-app` downloads templates from the **`3.x` branch**, not `main` or a release tag.
- [On-demand revalidation from afterChange hooks](issues/04-research-revalidation-from-hooks.md) — resolved. **Direct `revalidatePath` inside `afterChange` works** for the admin editing loop, because an admin save is a `PATCH` to Payload's REST Route Handler and Next supports that call site. It does **not** work for writes originating outside an HTTP request — the seed script has no work store and throws — so `context: { disableRevalidate: true }` is required on **every** seed write, including relationship back-fills. `afterChange` **does** fire on draft saves, so gate on `doc._status === 'published'` and optional-chain `previousDoc` (it's `{}` on create). `revalidateTag` is not a drop-in alternative here: the frontend reads via the Local API, not `fetch`, so pages carry no tags. Two upstream template bugs to avoid: a slug change while published never revalidates the old URL, and `posts` never revalidates its index. **Do not enable `versions.drafts.schedulePublish` or `jobs.autoRun`** — Payload's internal schedule task passes no `context` and will throw. Finally: **verification gate 5 is vacuous under `pnpm dev`** (no Full Route Cache exists to invalidate) and must be run against `pnpm build && pnpm start`.
- [Vercel deployment delta](issues/06-research-vercel-deployment-delta.md) — resolved, README-ready. Use **`@payloadcms/db-postgres`** with Neon via `vercel install neon`, and **avoid `@payloadcms/db-vercel-postgres`** despite the obvious-looking name — it depends on the deprecated `@vercel/postgres`, and Payload's own `with-vercel-postgres` template is stale in this respect. `vercelBlobStorage` **disables itself and falls back to local disk when `BLOB_READ_WRITE_TOKEN` is unset**, and sets `disableLocalStorage` itself — so one media config serves both local and Vercel with no conditional, which makes the brief's TODO much cleaner than expected. The 4.5MB limit is a platform cap on a Function's request body (413 before any Payload code runs); `clientUploads: true` has the browser PUT bytes straight to Blob, but the server then **fetches the object back** so `imageSizes`/sharp still run in the function. No `serverExternalPackages` entry is needed — `withPayload` already injects `sharp`, `libsql`, `graphql`, `drizzle-kit`, `pino`. Current Payload is **3.87.0** (`main` is a 4.0 canary).
- [Payload 3 scaffold surface](issues/01-research-payload-scaffold-surface.md) — resolved, verified by actually scaffolding five throwaway probes rather than reading docs. **The brief's `DATABASE_URI` is wrong — the key is `DATABASE_URL`**, renamed mid-3.x, and the old spelling fails *silently* because it isn't in the recognised set. **The briefed scaffold command hangs**: it needs `--no-agent` and `--db-connection-string`, and it requires a **TTY** (`script -q /dev/null` wrapper in any piped shell) or it scaffolds nothing. Pin `create-payload-app@3.87.0`. Using `.` as the target slugifies to an empty package name, and the SQLite file is **not** gitignored. Confirms **no Tailwind in `blank`** and Next **16.2.6** / React 19.2.6, Node ≥ 20.9. SQLite needs no native build on darwin (prebuilt libSQL). The template also ships unrequested Playwright/Vitest/Dockerfile/docker-compose and a stray `my-route` to triage.
- [SQLite adapter with drafts + versions](issues/02-research-sqlite-adapter-drafts-versions.md) — resolved on attempt 2 (attempt 1 died mid-stream), verified against a real probe. **Ghost drafts are the headline:** `_pages_v.parent_id` is `ON DELETE SET NULL`, not CASCADE, so `payload.db.deleteMany` strands every version row with `latest = 1` — and `find({ draft: true })` then returns pages from the *previous* seed run, which draft mode would happily render. Seed with `PAYLOAD_DROP_DATABASE=true` (drops and re-pushes every table) or pair `deleteMany` with `deleteVersions`. This **refutes** attempt 1's unverified "zero orphans" hint. Second: the real schema ceiling is **Payload's hard-coded 63-char identifier guard** (Postgres-derived but enforced on SQLite, hard crash at `getPayload`), so budget `snake(collection) + snake(block_slug) + snake(deepest_array) ≤ 51`; `dbName` is not a reliable escape (payload#16116). Block tables are keyed by **(root collection × block slug), not field path**, so **all 9 block slugs must be unique** or two definitions silently merge. Column and bound-parameter ceilings are a non-issue on libSQL — the `limitedBoundParameters` issue family only affects the D1 adapter. Keep the default `push` posture with **no** migrations, add `busyTimeout: 5000`, and leave `autoIncrement: false` (a full wipe then resets integer PKs to 1, giving reproducible seeded IDs).
- [Visual direction & brand invention](issues/07-prototype-visual-direction.md) — resolved. Studio is **Halyard**, voice is the **Plainspoken** register (blunt, dry, no jargon), positioning *"You already have the thing. We make it legible."*, accent **signal red `#FF3B2F`**. The user liked all three prototype layouts, so **all three ship as block variants** rather than one winning: `hero` gets `centred | split`, `servicesGrid` gets `ledger | grid`, `caseStudyShowcase` gets `index | cards`. **The other six blocks stay single-form** — that's the deliberate answer to the layout-control tension, capping this at six components instead of 27 combinations. Full measured token table is on the ticket; two load-bearing findings: `--color-faint` moved to `#7A7A84` because `#67676F` failed AA at 3.53:1, and on a signal-red fill **dark text passes (5.58:1) while white fails (3.18:1)**, so accent buttons are dark-on-red.

## Not yet specified

<!-- in-scope fog: real, but not yet sharp enough to ticket. Graduates as the frontier advances. -->

<!-- GRADUATED: "Editorial substance of the seed content" cleared once Visual direction & brand invention
     settled the Halyard name and Plainspoken voice. It needed no ticket of its own — writing the
     copy in that voice is squarely ticket 15's job, and the voice is now recorded there. -->

- **Whether `posts` needs categories or tags.** The brief specifies author, published date, hero image, rich text — no taxonomy. `/blog` may want filtering once it exists; may equally stay flat.
- **Ordering of `services` and `caseStudies` on their index routes.** No sort field is specified. Manual `order` int, `createdAt`, or curated relation from a block — undecided until the index routes are real.
- **Contact route behaviour.** The brief lists `/contact` but never says the form submits anywhere. Static details vs. a real submission target (Payload collection? third-party?) is unresolved, and a real target would likely need a dependency, so it needs asking.
- **Rich-text renderer strategy.** Lexical is Payload 3's default editor; how its JSON maps to styled React on the frontend (and how much of the converter surface to hand-write) isn't pinned down. Likely graduates off the back of the field-schema grilling.
- **404 / not-found and loading states** across the dynamic routes. Implied by "no console errors" but never specified.

## Out of scope

<!-- ruled beyond the destination. Closed, never graduates. -->

- **Actually deploying to Vercel.** The brief asks only that the README *document* the delta. Deploying is a separate effort.
- **Migrating off SQLite to Neon / Vercel Postgres.** Documented in the README, not performed.
- **Wiring `@payloadcms/storage-vercel-blob`.** A TODO comment in the media collection is the whole ask.
- **Auth beyond Payload's default users collection.** No SSO, no roles matrix — the access rules are just published-vs-authenticated.
- **Analytics, i18n, sitemap/robots, OG image generation, and site search.** None are in the brief; all would widen the destination.
