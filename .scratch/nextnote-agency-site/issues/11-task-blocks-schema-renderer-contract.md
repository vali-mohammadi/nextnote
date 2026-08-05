# Block configs and the typed renderer contract

Type: task
Status: open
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
