# Idempotent seed with locally-generated SVG placeholders

Type: task
Status: claimed
Blocked by: 07, 11
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide once brand voice and block schemas have landed — write the seed. This ticket also consumes the editorial fog once it graduates.

`src/seed/index.ts`, runnable via `npx payload run src/seed/index.ts`, exposed as `pnpm seed`.

1. **Idempotent**: wipe the seeded collections first, then insert via the **Local API**. Must run clean **twice in a row** — verification gate 2. Watch for orphaned versions/blocks rows (see the SQLite research ticket) and for unique-slug collisions on the second run.
2. **Placeholder images**: generate simple SVG gradient placeholders **locally** and upload them through the `media` collection. No external image service, no hotlinking. Vary them enough that hero images aren't all identical.
3. Content, in the approved brand voice:
   - Header/footer globals with **working** nav that matches the real routes
   - The `home` page **fully composed from blocks**, plus About, Services and Contact pages
   - 6 services, 4 case studies with real-feeling metrics, 5 team members, 4 testimonials
   - 3 blog posts of **~500 words each — actual prose, not lorem ipsum**
   - **One draft case study** so draft mode is testable
4. Order the inserts so relations resolve — media before documents that reference it, services before case studies that relate to them, case studies before testimonials that link them.
5. Rich text must be valid Lexical JSON, not plain strings.
6. Suppress revalidation hooks during the run.

Verify: `pnpm seed && pnpm seed` both clean, and every route then has content.

## Carried in from research

From [On-demand revalidation from afterChange hooks](04-research-revalidation-from-hooks.md):

- **The seed process has no Next work store, so any hook calling `revalidatePath` will throw** — `Invariant: static generation store missing`. This is not a warning to suppress; it fails the run. Pass `context: { disableRevalidate: true }` on **every** write.
- **Including the relationship back-fill.** Upstream's own seed forgets `context` on exactly that second-phase update, and our ordered-insert approach has the same trap. If services are inserted then patched with case-study relations, that patch needs the context flag too.
- **The wipe is free**: `payload.db.deleteMany` / `deleteVersions` bypass hooks entirely, which also makes them the right tool for clearing orphaned versions rows.

From [SQLite adapter with drafts + versions](02-research-sqlite-adapter-drafts-versions.md) — this is the ticket's hardest requirement, and it was **observed**, not theorised:

- **`deleteMany` alone produces ghost drafts, which would break the draft-mode test.** `_pages_v.parent_id` is `ON DELETE SET NULL`, not CASCADE, so wiping with `deleteMany` strands every version row — parentless but still `latest = 1`. After one wipe-and-reseed the probe saw `find({ draft: true })` return **two** documents: the fresh page *and* a ghost from the previous run. Draft mode would render it, and it compounds every reseed. So "runs clean twice" is not just about errors — it's about this.
- **Recommended fix: run the seed with `PAYLOAD_DROP_DATABASE=true`**, which drops every table before `push` recreates them. Otherwise pair `deleteMany` with `payload.db.deleteVersions`. (`payload.delete({ where: {} })` is clean on its own but runs hooks — so it needs the `disableRevalidate` context — and is slow.)
- **The upload directory must be cleared too.** `db.deleteMany` leaves files on disk, and duplicate filenames auto-suffix (`hero.svg` → `hero-1.svg`), so seeded media URLs would drift on every run and idempotency would be cosmetic only. Note `staticDir` resolves **cwd-relative**, not config-relative as the docs claim.
- SVG placeholders are confirmed fine: width/height are parsed and no sharp rasterisation is attempted.
- With `autoIncrement: false` (the default), a full wipe resets integer PKs to 1 — so a dropped-and-reseeded DB yields **stable, reproducible IDs**. Do not enable `autoIncrement`.
- Seed order confirmed: **media → case studies / posts → pages**.

From [Visual direction & brand invention](07-prototype-visual-direction.md) — this ticket now owns the editorial content outright, since the voice is settled:

- **Studio is Halyard.** Voice is the **Plainspoken** register: blunt, dry, quietly funny, no jargon, short declaratives. Positioning line *"You already have the thing. We make it legible."* The prototype's copy is the tone reference — reuse it where it fits.
- **The `home` page block order is decided**: `hero` (`split`) → `statsBand` → `logoCloud` → `servicesGrid` (`ledger`) → `caseStudyShowcase` (`index`) → `testimonialSlider` → `twoColumnText` → `ctaBand`. Use `hero` with `variant: centred` on **About** and **Contact** so all three approved directions appear in the build.
- Seeded names already established in the prototype, worth staying consistent with: clients **Ostgard** (industrial), **Northwind** (fintech), **Harbor** (logistics), **Meridian** (healthtech); services **Positioning, Naming, Brand identity, Product design, Design systems, Websites**.
- The three ~500-word posts must be **actual prose in this voice** — a Plainspoken studio publishing lorem ipsum would be self-refuting.
- SVG gradient placeholders should use the settled palette (ink surfaces + signal red), not arbitrary colours.

From [Collections, globals, access control](10-task-collections-globals-access.md), resolved — two observed traps:

- **`payload.create` will not typecheck without an explicit `slug`.** It is `required: true` and filled by a `beforeValidate` hook at runtime, which the types don't know. Pass slugs explicitly rather than relying on the hook.
- **Schema push is not concurrency-safe.** A second process calling `getPayload` while `next dev` held a freshly-changed schema died with `SQLITE_ERROR: index payload_locked_documents_rels_order_idx already exists` — a drizzle-kit diff bug, *not* a lock, so `busyTimeout` does not help it. It stopped recurring once the schema settled. Another reason to run the seed with `PAYLOAD_DROP_DATABASE=true`, and not to run it against a live `next dev` mid-schema-change.
- `caseStudies` is the camelCase collection slug; the generated type is `CaseStudy`.
## The placeholder generator is written and verified — do not rewrite it

**`src/seed/placeholders.ts`** exists, typechecks, and is verified. Import it; do not write your own.

- `generatePlaceholderSvg(seed, kind)` → SVG string. `placeholderFile(seed, kind)` → `{ name, data, mimetype, size }`, ready to hand to `payload.create({ collection: 'media', file })`.
- Three kinds: `hero` 1600×900, `square` 800×800 (headshots), `logo` 320×120.
- **Deterministic** — output is a pure function of the seed (FNV-1a), so reseeds are byte-identical. **Never add `Math.random()` or `Date.now()`.** With `autoIncrement: false` that makes the whole reseeded database reproducible.
- Palette-bound to the settled tokens; verified that no off-palette hex can appear.
- Filenames derive from the seed, not a counter, because Payload auto-suffixes duplicates (`hero.svg` → `hero-1.svg`) which would drift media URLs on every rerun. **Stable names plus clearing the upload directory is what makes idempotency real** — you still must clear the directory.
- Verified: determinism per seed, all seeds distinct, correct dimensions per kind, on-palette only, unique gradient ids, and the file helper's byte-stability. Rendered contact sheet kept as evidence at [prototypes/placeholder-sheet.html](../prototypes/placeholder-sheet.html).
- Two design constraints are encoded deliberately, with comments saying why: heroes exclude the two quietest ramps (at size they were indistinguishable from flat near-black), and on a red ramp the accent form is **dark** rather than red (red-on-red went mushy and made the loud placeholders look alike). Don't "simplify" either away.

## The editorial copy is written — do not rewrite it

**All of it is drafted at `.scratch/nextnote-agency-site/seed-copy/`.** Read `README.md` there first; it maps each file to its collection and states the seed order. Seven files: `posts.md` (3 posts, bodies 533/529/541 words), `case-studies.md` (5 studies — 4 to publish, 1 draft — bodies 261–288 words, exactly 3 metrics each), `services.md` (the 6 service bodies), `team.md` (5 bios, all pronoun-free), `testimonials.md` (4 quotes, each carrying a mild reservation), `pages.md` (all block copy for home/about/services/contact plus the globals).

Lift it mechanically. It was written against the resolved field names, in the settled voice, and validated for British English and sentence case. Writing your own would waste it and drift the voice.

**Reconcile these, flagged by the copywriter:**

1. **`posts.author` points at `users`, not `team`.** Three people therefore need a row in **both** collections: Maren Thygesen, Halima Sarr, Frankie Doyle. Create the `users` rows before the posts.
2. **Names are canon now** — team: Maren Thygesen, Wren Ashby, Tobias Krag, Halima Sarr, Frankie Doyle. Testimonial authors: Henrik Dalgaard, Claire Nwosu, Rob Feeney, Asha Iyer. The draft-only fifth client is **Sundgren** (renewable energy). The four published clients keep their prototype metrics (+64%, 2.4×, +38%, +40%).
3. **Reuse the invented figures rather than inventing new ones**: fee range £60,000–£180,000; home StatsBand 118 / 11 days / 41,000 / 3 in 5; About stats 5 / 3 or 4 / 6 in 10; `hello@halyard.studio`; Vester Voldgade 83, Copenhagen.
4. **All richText in the copy is paragraph-only by design**, so the Lexical conversion can be a flat paragraph mapper. Do not over-engineer it.
5. **All six variant treatments have copy**: `hero` split (home) + centred (about/services/contact), `servicesGrid` ledger (home) + grid (services), `caseStudyShowcase` index (home) + cards (services). Seed all six so every component is exercised.
6. **The copy leaves every relationship list empty**, i.e. the auto-pull path, deliberately. **Change one of them** — populate `caseStudyShowcase.caseStudies` on the home page explicitly — so the seed exercises *both* halves of the hybrid decision rather than only the default. Otherwise the curated path ships untested.
7. **The accent-word convention changed after the copy was written — you must reconcile it.** The copywriter assumed the renderer would accent the *final line* of a heading. Ticket 11 instead implemented an explicit **`*asterisk*` marker** in `hero` and `ctaBand` headings, plus **real `\n` line breaks**. So the drafted headings in `seed-copy/pages.md` need asterisks added around the accent word and literal newlines inserted. Read what `src/blocks/Hero/` actually does and match it — do **not** add a schema field, and do not assume either convention without checking the code.
