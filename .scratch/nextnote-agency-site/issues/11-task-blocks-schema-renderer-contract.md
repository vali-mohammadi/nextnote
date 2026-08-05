# Block configs and the typed renderer contract

Type: task
Status: resolved
Blocked by: 08, 10
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide once the grilling has landed — build the nine blocks and the mechanism that renders them.

1. Author the nine block configs from the resolved schemas: Hero, LogoCloud, ServicesGrid, CaseStudyShowcase, TestimonialSlider, StatsBand, TwoColumnText, FAQ, CTABand. One file per block, colocated with its React component so the pairing is obvious.
2. Regenerate types. Each block gets a generated interface with a `blockType` literal — the discriminant.
3. **Build the renderer.** A `<RenderBlocks blocks={page.layout} />` that maps `blockType` → component. Requirements:
   - **Exhaustive and typed.** Use the generated union so adding a block config without a component is a *type error*, not a silent blank section. No `any`, no `as`, no index-signature escape hatch.
   - Graceful unknown-block fallback for the runtime case where content outlives code.
   - Each component receives its own generated prop type, narrowed from the union.
4. Decide and record: do blocks fetch their own relations (server components doing their own queries) or does the page pass fully-populated data down via `depth`? This is a real architectural call — record the reasoning, since every block component depends on it.
5. Server vs client components: TestimonialSlider and FAQ likely need interactivity. Keep the client boundary as small as possible and note where it sits.

Record the renderer's shape and the fetch-strategy decision.

## Carried in from research

From [SQLite adapter with drafts + versions](02-research-sqlite-adapter-drafts-versions.md) — all observed against a real probe, not inferred:

- **All 9 block slugs must be unique.** Block tables are keyed by `{collection}_blocks_{block_slug}`, with the *field path absent* — so two different block definitions sharing a slug would silently merge into one table rather than erroring. Verify uniqueness deliberately.
- **Keep slugs short.** Payload hard-codes a 63-char identifier guard (Postgres-derived, still enforced on SQLite) and it is a **hard crash at init**, not a warning. Budget: `snake(collection) + snake(block_slug) + snake(deepest_array_name) ≤ 51`. `case_study_showcase` on `_case_studies_v` already spends 42 of it, so a nested array inside that block is where this bites. `dbName` will not save you — payload#16116 shows it doesn't propagate to nested sub-tables under versions.
- **Every block component must tolerate a `null` relationship.** Single relationships are FK columns with `ON DELETE SET NULL`, so deleting a service leaves a ServicesGrid block alive pointing at nothing. This is the null-safety requirement that the curated-vs-automatic decision interacts with.
- **Do not key React lists or anchors on a block's `id`.** Live block rows use the TEXT block UUID; version block rows use an auto-increment INTEGER and add a `_uuid` column. A component that renders both draft-preview and published content would see different `id` shapes for the same block.
- Nested blocks-in-arrays-in-blocks do work and cost no extra tables, so the schema shape is not a reason to flatten the design.

From [Visual direction & brand invention](07-prototype-visual-direction.md):

- **Three blocks carry a `variant` field; the other six do not.** `hero` → `centred | split`, `servicesGrid` → `ledger | grid`, `caseStudyShowcase` → `index | cards`. Six variant components total.
- **The variant union must be exhaustive too.** The same discriminated-union discipline that makes a missing block component a type error should make a missing *variant* branch a type error. A `variant` field typed as a string union with a `switch` that has no `default` fallthrough is the shape to aim for — do not reach for a lookup object with an index signature, which silently accepts anything.
- The prototype at [prototypes/07-visual-direction.html](../prototypes/07-visual-direction.html) is the reference for all six treatments. Read the markup rather than reinventing the layouts — the token names in its `@theme` block match ticket 12's.

## Carried in from the completed build

From [Collections, globals, access control](10-task-collections-globals-access.md), resolved:

- **The `layout` blocks field does not exist yet — you must add it.** An empty `blocks: []` was tried and it **silently breaks every `pages` document view** in `/admin`: it passes `buildConfig`, `generate:types` and the schema push, then throws `TypeError: Cannot read properties of undefined (reading 'map')`, while routes still return 200. Cause, read from 3.87.0 source: `createClientField` only copies `blocks` when `blocks?.length` is truthy, so the client field carries neither `blocks` nor `blockReferences`, and `buildClientFieldSchemaMap`'s `traverseFields` then does `(field.blockReferences ?? field.blocks).map(...)`. **`src/collections/Pages.ts` has a `TODO(ticket 11)` with the exact tab+field snippet** — add the `Content` tab **before** the `seo` tab.
- **Shared field shapes are already built and waiting, unused**: `sectionHeadingFields`, `linkGroup`/`linkArray`, and `metricArray` in `src/fields/`. Use them; do not redeclare.
- **`caseStudies` has the camelCase slug `'caseStudies'`** (so `/api/caseStudies`) and the generated type is `CaseStudy` singular.
- Schema currently sits at 30 tables / 130 indexes, longest identifier `_case_studies_v_version_results` at 31 of 63 — plenty of headroom for the nine block tables.

From [Design system and layout shell](12-task-design-system-layout-shell.md), resolved:

- **Primitives exist**: `Container`, `Section`, `Text`, `Button`, `Icon`, `Header`, `Footer`, plus `cn`, all exported from `src/components/`. Read that directory before writing a single block component.
- **`src/app/(frontend)/page.tsx` is a temporary primitives showcase and it is yours to replace.** It was built only from the primitives and demonstrates the split hero, ledger services, index rows and statement CTA — **read it as the worked example** for the four treatments the prototype defined.
- **`cn` is a plain join, not `tailwind-merge`.** Overriding a variant's colour via `className` will silently collide rather than win. Pass variant props instead. `Button`/`Link` gained a fourth `nav` variant beyond the briefed accent+ghost for exactly this reason.
- `Icon` declares `ICON_NAMES`/`IconName` **locally**. Now that `payload-types.ts` exists, **assert that union agrees with the generated `services.icon` type** rather than leaving two hand-maintained lists to drift.
- Column and bound-parameter limits are a non-issue here (9 blocks × 3 versioned collections ≈ 107 tables, widest 13 columns, against a 2000-column ceiling). Do **not** reach for `blocksAsJSON: true` — it is a D1 workaround and it kills in-block querying.

## Answer

All nine blocks are built, the `layout` field is wired into `pages`, and the renderer's
three exhaustiveness guards were each **negative-tested** (deliberately broken, error
observed, reverted) rather than assumed.

### The shape of `src/blocks`

Two barrels, and the split matters:

- **`src/blocks/config.ts`** — the nine `Block` configs plus `layoutBlocks`. This is what
  `collections/Pages.ts` imports. It reaches nothing but `payload` types and `src/fields`.
- **`src/blocks/index.ts`** — the render surface (`RenderBlocks`, `RichText`,
  `resolveLinkHref`, `BlockLinks`, `SectionHeading`, `iconName`, `populated`,
  `DisplayText`, the `Block*` types). **The Payload config must never import this**: it
  pulls React, `next/link` and a `"use client"` module into the config's module graph.

There is also a deliberate split *inside* hybrid sourcing, for the same reason:
`sourcingFields.ts` (config-side: `limitField`, `hybridSourceDescription`) is separate
from `sourcing.ts` (runtime: the queries), because a block config importing the runtime
file would close the cycle config → Pages → block config → sourcing → `@payload-config`.

Per block: `<Block>/config.ts` + `<Block>/Component.tsx`, with variant treatments in
their own sibling files (`Hero/Split.tsx`, `Hero/Centred.tsx`,
`ServicesGrid/Ledger.tsx`, `ServicesGrid/Grid.tsx`, `CaseStudyShowcase/Index.tsx`,
`CaseStudyShowcase/Cards.tsx`) — six variant components, as briefed.

### The renderer

`<RenderBlocks blocks={page.layout} draft={isDraft} user={user} />` maps over the array
and delegates to an internal `RenderBlock`, which is a **`switch` on `block.blockType`**
over `NonNullable<Page['layout']>[number]` — the generated union, not a hand-kept copy.

**Guard 1 — a block config without a component is a compile error.** Once all nine cases
are covered TypeScript narrows the `default` branch to `never`, and that branch calls
`unknownBlockType(block: never)`. Add a tenth block, regenerate types, and the call stops
compiling. Verified: deleting the `faq` case produced
`TS2345: Argument of type 'FaqBlock' is not assignable to parameter of type 'never'`.

A `Record<blockType, Component>` lookup was rejected: it *does* catch a missing key, but
it destroys the correlation between the narrowed block and the component's prop type, so
the props end up `never` and need an `as` to pass. The switch gives exhaustiveness **and**
correlated props with no assertion anywhere. There is no `any`, no `as` and no index
signature in `src/blocks`.

**Guard 2 — a missing `variant` branch is a compile error.** The three variant-bearing
components declare a return type that excludes `undefined`
(`React.ReactElement`, or `Promise<React.ReactElement | null>` for the async ones) and
switch with **no `default`**. A missing branch means the function can fall off the end.
Verified: deleting the `centred` case produced `TS2366: Function lacks ending return
statement and return type does not include 'undefined'`. All three `variant` selects are
`required: true`, so the generated unions are non-nullable and the switch is genuinely
closed.

**Guard 3 — the icon lists cannot drift.** `src/blocks/icon.ts` declares
`type Assert<Actual extends Expected, Expected> = Actual` and instantiates it in both
directions between `NonNullable<Service['icon']>` and the design system's `IconName`,
plus an `iconName()` narrowing helper that only compiles while they agree. Verified:
adding a phantom `'anchor'` to the generated side produced `TS2344`. The assertion lives
in `src/blocks/`, not in `src/components/Icon.tsx` — a design-system primitive should not
import `payload-types.ts`, and that directory was not this ticket's to edit.

**Unknown blocks at runtime.** `UnknownBlock` renders a visible development-only notice
and `null` in production. `unknownBlockType` widens the `never` to `unknown` by
assignment (not `as`) and narrows it back with real `typeof`/`in` checks, so the guard is
a compile-time contract *and* a working runtime read.

**Keys.** Every list is keyed on content or on a *collection document's* id, never on a
block's or an array row's `id`, and no block emits an anchor. Confirmed empirically on the
smoke-test page: `pages_blocks_hero.id` is the TEXT uuid `6a73a923…`, while
`_pages_v_blocks_hero.id` is INTEGER `1` with a separate TEXT `_uuid`. `RenderBlocks`
keys on `` `${index}-${blockType}` ``.

### Fetch strategy: depth-first, query-as-fallback, sourcing owned by the block

**Decision: the page fetches with `depth: 2`; blocks own the queries `depth` cannot
express.** Reasoning, in the order it decided the call:

1. **Automatic sourcing is a query, not a population.** "Empty means show everything up to
   `limit`" cannot be expressed by `depth` at all — something has to run a `find`. If the
   route ran it, the route would have to switch on `blockType` to know *what* to pull:
   a second exhaustive switch, in a different file, with no compiler link to the first,
   and ticket 13 editing its route files every time a block is added. That is the wrong
   seam; the renderer's whole point is that a block is self-describing.
2. **`depth` is therefore already only an optimisation, so it should not also be a
   contract.** A curated list fetched at `depth: 0` arrives as bare integers. Rather than
   render an empty section, `resolveHybrid` resolves the missing ids itself and slots them
   back into the editor's order. A block is *correct* at any depth and merely *cheaper* at
   depth 2. Ticket 13 cannot break a block by getting `depth` wrong.
3. **Cost is bounded.** At most three blocks × one query, only in the automatic or
   shallow-depth cases, and ticket 13's routes are static (`generateStaticParams` +
   on-demand revalidation), so they run at build/revalidate time, not per request.
4. **What blocks explicitly do NOT do**: fetch the page, fetch globals, or authenticate.
   `draft` and `user` arrive as `BlockContext` from the route. Every sourcing query runs
   `overrideAccess: false` with the threaded `user` — never `overrideAccess: draft`.

`BlockContext` also carries `index`, so a block knows whether it is first and can wear the
shared top hairline (`rule={context.index > 0}`) instead of guessing that a hero is always
at the top.

Ten runtime checks were run against the real database through the Local API (script kept
out of the repo): automatic-with-limit, `limit: null` and `limit: 0` both clamping to the
per-block default, curated order preserved with `limit` correctly ignored, curated
resolved from bare ids at depth 0 in the same order, a curated list containing a deleted
id degrading to the survivors instead of throwing, empty collections returning `[]` (so
the block renders `null`), and an anonymous `find({ draft: true })` returning **0**
documents for an unpublished page.

### Client boundaries

**One client component in the entire directory**:
`src/blocks/TestimonialSlider/Carousel.tsx`. It owns exactly one piece of state — the
active index — and receives already-rendered server nodes as `slides`. Quotes,
attributions and case-study links are all server HTML. It imports nothing but React (its
class names are written out rather than imported from `@/components`) so it pulls no
design-system code into the client bundle. A slider with a **single** testimonial skips
the component altogether and ships zero JavaScript.

**`faq` needs no client component at all** — native `<details>`/`<summary>`, the same
idiom as the header's mobile nav, and `globals.css` already strips the UA marker
site-wide. It carries no `name` attribute (which would make the group exclusive) because
the only per-block value to key that on would be `block.id`.

Rich text is also server-only: `@payloadcms/richtext-lexical/react`'s `RichText` has no
`"use client"`.

### Field lists — deviations from ticket 08

Built exactly as ticket 08's table specified, with these deliberate additions, all small:

- **`hero.heading` is `required: true`.** The block renders nothing useful without it, and
  every other heading-bearing block already requires its heading via `sectionHeadingFields`.
- **`faq.items.question` and `faq.items.answer` are `required: true`.** An array row with
  neither is an empty accordion row.
- **`hero.facts` gained `admin.condition` on `variant === 'split'`** (built by spreading
  `metricArray`, not by redeclaring it), so the ledger fields disappear when the editor
  picks `centred`. The `centred` component ignores `facts` entirely, which keeps that
  honest.
- **`limit` gained `min: 1, max: 24`.** Payload treats `limit: 0` as "no limit"; the
  runtime clamps it to the per-block default as well, so this is belt and braces.
- **A `*asterisk*` accent convention on `hero.heading` and `ctaBand.heading`**, carried in
  the fields' own admin descriptions rather than in extra schema. The approved direction
  needs one word in signal red ("We make it *legible*") and a plain textarea cannot carry
  markup; splitting the heading into before/accent/after fields would have been worse.
  Implemented in `src/blocks/text.tsx` (`DisplayText`), which also turns newlines into
  `<br>`. It degrades to literal asterisks, never to a crash. **Ticket 15's seed copy must
  use it** to reproduce the prototype's hero.
- `sectionHeadingFields`, `linkArray`, `metricArray` are all imported, never redeclared.
  `metric` now has its third home as promised (`hero.facts`, `statsBand.stats`,
  `caseStudies.results`).

All nine slugs are unique, asserted at config-build time in `blocks/config.ts` — Payload
will not check this for us and duplicates merge silently into one table.

### Schema

**30 tables / 130 indexes → 62 tables / 241 indexes.** The 32 new tables are 15 live block
tables + their 15 version twins, **plus `pages_rels` and `_pages_v_rels`, which are new**:
`pages` previously had no relationship of any kind, and the polymorphic `link.reference`
plus the three `hasMany` relationships create them.

Longest **new** Payload-generated identifier: `_pages_v_blocks_case_study_showcase_parent_id_idx`
at **49 of 63** — level with the pre-existing worst case
(`_case_studies_v_version_seo_version_seo_image_idx`, also 49) and comfortably clear.
Note the earlier "31 of 63" figure counted *table* names only; index names are the real
constraint. **`caseStudyShowcase` has no nested array and must not gain one** without
re-counting: its table is already 35 chars before Payload appends a sub-table name.

### Verification

- `pnpm payload generate:types` exit 0, and idempotent (re-running produces no diff).
- `npx tsc --noEmit` clean.
- Schema pushed on `next dev -p 3030` with no identifier crash; dev server stopped again.
- `pnpm build` passes. Note it only **type-checks** `src/blocks` — nothing bundles it yet,
  because no route imports it (that is ticket 13).
- **`/admin` document view confirmed in a real browser**, not just by status code: the
  `Layout` builder renders all nine rows on the seeded page, the `Content` tab sits before
  `SEO`, the "Add Layout" drawer offers exactly the nine blocks, adding one appends a
  working row with its lexical editors, and the create view, edit view, versions view and
  API view all render with **no `TypeError: Cannot read properties of undefined` in the
  server log** — the precise silent failure the empty-`blocks` array produced.
- `pnpm lint` is broken **before** this ticket: `eslint.config.mjs` imports
  `@eslint/eslintrc`, which is not installed. Not fixable here (no installs).

### What tickets 13, 14 and 15 must know

**Ticket 13 (routes)**

- `import { RenderBlocks } from '@/blocks'` and call
  `<RenderBlocks blocks={page.layout} draft={isDraft} user={user} />`. Fetch pages at
  **`depth: 2`** (page → curated relationship → that document's `heroImage`). Lower depth
  still renders correctly, it just costs the blocks an extra query.
- **`src/blocks` is type-checked but has never been rendered**, because nothing imports it
  into a route yet. Your first render is its first runtime exercise — in particular the
  server→client `slides: React.ReactNode[]` prop on the testimonial carousel.
- **`resolveLinkHref` is exported from `@/blocks`** and already handles the polymorphic
  `link` shape (including a reference cascaded to null and a reference unpopulated at
  depth 0). Reuse it for the `header`/`footer` globals rather than writing a second
  resolver. It fixes the route map as `pages → /<slug>` (`home → /`),
  `posts → /blog/<slug>`, `caseStudies → /work/<slug>`, `services → /services/<slug>`; the
  table `satisfies` the generated `relationTo` union, so adding a linkable collection
  without a route is a compile error there.
- **`RichText` is exported from `@/blocks`** and is the interim rich-text renderer for
  `posts.content`, `caseStudies.body` and `services.body` too — do not write a second
  converter. `@tailwindcss/typography` is **still not installed and still parked**; the
  `PROSE` constant in `src/blocks/RichText.tsx` is the hand-written fallback against the
  `@theme` tokens and is the single place to replace if the plugin is ever approved.
- **Blocks use a plain `<img>`, not `next/image`.** Next's optimiser rejects SVG unless
  `dangerouslyAllowSVG` is set, and ticket 15 seeds SVG placeholders — `next/image` would
  400 on exactly this site's content. Width/height come from the media document so nothing
  shifts on load. Either follow suit or take the `next.config.ts` decision to the user.
- Row-level links inside blocks use `next/link` directly rather than the `<Link>`
  primitive, for the reason `<Header>` already documented: `buttonClassName` carries
  `inline-flex`/`text-small`, and `cn` is a plain join, so a `grid` passed via `className`
  would collide rather than win.
- Blocks return `null` when they have nothing to show (no logos, no sourced documents, an
  empty `faq`). A page whose blocks are all empty renders an empty `<main>` — worth a
  glance when `/services` or `/about` looks blank.
- `pages.layout` is optional in the generated type; `RenderBlocks` handles `null` and `[]`.

**Ticket 14 (drafts / live preview)**

- `draft` and `user` reach the sourcing queries only through `RenderBlocks`' props. If a
  preview shows published-only case studies in an auto-pulled `caseStudyShowcase`, the
  missing piece is the route not threading them — nothing in the block reads cookies.
- Draft previews and published pages present **different `id` shapes for the same block**
  (measured above). Nothing in the renderer keys on them; keep it that way.

**Ticket 15 (seed)**

- Seed copy must use the `*asterisk*` convention for the hero and CTA accent word, and
  real `\n` line breaks in `hero.heading` / `ctaBand.heading` — those fields are textareas
  precisely so the display type's wrap is editorial.
- **Leave the three hybrid relationship lists empty** on the homepage to exercise the
  automatic path (and to prove the admin description is doing its job); curate at least one
  block explicitly so both paths ship.
- `statsBand.stats` is `required` with `minRows: 2, maxRows: 4`; `logoCloud.logos` needs
  **at least three** rows, each with a real `media` upload; `faq.items` needs at least two;
  `twoColumnText.left`/`right` and `faq.items[].answer` are **required Lexical JSON**.
- **The dev database currently holds disposable fixtures created only to verify this
  ticket** — a `pages` document `Block smoke test` (slug `block-smoke-test`, published,
  containing all nine block types), three throwaway `services`, one SVG `media` doc
  (`media/mark.svg`), and the admin user `dev@payloadcms.com` (the credential the repo's
  own `tests/helpers/seedUser.ts` already uses). Your `PAYLOAD_DROP_DATABASE=true` run
  clears all of it; nothing depends on it. The uploaded file needs removing from
  `media/` along with the rest.
- No block needed a custom admin component, so `importMap.js` is unchanged and
  `generate:importmap` was not run.
