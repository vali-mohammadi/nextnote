# Idempotent seed with locally-generated SVG placeholders

Type: task
Status: resolved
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

## Answer

`pnpm seed` → `payload run src/seed/index.ts`. Eleven files, 2,000 lines, no new
dependencies, no schema change. `npx tsc --noEmit` clean and `pnpm build` passes.

### Structure

```
src/seed/index.ts        the runner: reset, ordered inserts, a cheap self-check
src/seed/lexical.ts      flat paragraph mapper, plain text → Lexical JSON
src/seed/placeholders.ts unchanged, imported as-is (ticket 11's generator)
src/seed/verify.ts       the verification gate — read-only, 49 assertions
src/seed/copy/*.ts       the editorial copy, one module per seed-copy/ file
```

`copy/*` holds prose only; `index.ts` holds database concerns only. Nothing was
rewritten — every sentence is lifted from `seed-copy/`, which is why the split is
worth having: a copy fix is a one-file diff that never touches the runner.

**Insert order**: media → services → users → team → case studies → posts →
testimonials → pages → globals. Every step references only ids an earlier step
produced, so **there is no second-phase relationship back-fill at all**. The one
place that would have needed one is `pages`, because three of the four link to
`contact` — so `contact` is created **first** among the four. It is the only page
whose links point at no other page. That ordering removes the trap rather than
guarding it.

**Seeded**: 18 media (5 case-study heroes, 5 client logos, 3 post heroes,
5 headshots) · 6 services · 4 users (`dev@payloadcms.com` admin + the 3 post
authors) · 5 team · 5 case studies (4 published + `sundgren` draft) · 3 posts
(524/520/532 words, 9 paragraphs each) · 4 testimonials · 4 pages · both globals.
All nine block types appear, and all six variant treatments: `hero` split/centred,
`servicesGrid` ledger/grid, `caseStudyShowcase` index/cards.

### The idempotency mechanism, exactly

Three parts, all load-bearing:

1. **`process.env.PAYLOAD_DROP_DATABASE = 'true'`, assigned in the `index.ts`
   module body before `getPayload()`.** The adapter reads it inside `connect()`
   (`@payloadcms/db-sqlite/dist/connect.js`), and the config import is
   connection-free, so ESM hoisting the imports above the assignment is harmless.
   It is set in code rather than in the `pnpm seed` script so it cannot be lost by
   invoking the file directly. `dropDatabase` drops **every** table
   (`PRAGMA foreign_keys = OFF` + `DROP TABLE` per row of `sqlite_master`), then
   `pushDevSchema` recreates them.
2. **The upload directory is emptied** (`fs.rm` + `mkdir`), with `staticDir` read
   off `payload.collections.media.config.upload.staticDir` and resolved against
   `process.cwd()` — it is `'media'`, i.e. cwd-relative, confirmed at runtime.
3. **`autoIncrement: false`** (untouched default) so a dropped database restarts
   integer PKs at 1.

`context: { disableRevalidate: true }` is passed on **every** write through a single
`CONTEXT` constant — 18 media creates, 6 services, 4 users, 5 team, 5 case studies,
3 posts, 4 testimonials, 4 pages, 2 `updateGlobal`. There is no write in the file
that does not use it.

`slug` is passed explicitly on all 18 slugged documents.

### Why `deleteMany` alone is not enough — re-measured here, not quoted

A throwaway control ran `payload.db.deleteMany({ collection: 'pages', where: {} })`
against the seeded database:

```
before wipe:                       live=4 draftTrue=4 _pages_v.latest=1 -> 4 orphans -> 0
after payload.db.deleteMany only:  live=0 draftTrue=4 _pages_v.latest=1 -> 4 orphans -> 4
```

Four live pages gone, four version rows still `latest = 1` with `parent_id` NULL,
and `find({ draft: true })` still returning four documents that draft mode would
render. The research's claim reproduces exactly. The next `pnpm seed` healed it
completely (0 orphans), which is the property the drop-based reset buys.

### Twice-run evidence

Both runs clean, exit 0, no warnings beyond the standing "no email adapter" notice.

```
run 1 / run 2 — identical output:
[seed] media: 18 uploads
[seed] services: 6      [seed] users: 4      [seed] team: 5
[seed] case studies: 5 (4 published, 1 draft)
[seed] posts: 3         [seed] testimonials: 4
[seed] pages: 4 (about=3 contact=1 home=2 services=4)
[seed] pages: 4 rows, 4 via draft:true
[seed] posts: 3 rows, 3 via draft:true
[seed] caseStudies: 5 rows, 5 via draft:true
[seed] upload directory holds 18 files
```

Page ids are identical between runs (`contact=1 home=2 about=3 services=4`), which
is the `autoIncrement: false` reproducibility claim holding.

**The ghost check, after the second run** (`npx payload run src/seed/verify.ts`):

| collection | live rows | `find({ draft: true })` | version rows `latest = 1` | `parent_id IS NULL` | version rows with a missing parent |
| --- | --- | --- | --- | --- | --- |
| `pages` | 4 | **4** | 4 | **0** | **0** |
| `posts` | 3 | **3** | 3 | **0** | **0** |
| `caseStudies` | 5 | **5** | 5 | **0** | **0** |

No document appears twice, no version row is parentless, and `draft: true` returns
exactly the seeded count for all three draft-enabled collections.

**Draft visibility.** Anonymous `find` (`overrideAccess: false`, `user: null`)
returns 4 documents — `harbor, meridian, northwind, ostgard` — and `sundgren` is
absent; anonymous `findByID` on the draft's id is refused. Authenticated `find`
(`draft: true`, real `payload.login`) returns 5 including `sundgren` with
`_status: 'draft'`.

**Media stability.** 18 files, 18 rows, 0 missing, 0 filenames carrying an
auto-suffix. `shasum -a 256` over the whole directory is **byte-identical across
every run** (diffed run 1 vs run 2 vs a third pair after the deliberate
corruption). Dimensions are correct per kind — 1600×900 heroes, 800×800 headshots,
320×120 logos — and all 18 checksums are distinct, so nothing is a repeat.

The full verification output was also diffed between runs: identical apart from the
log timestamp. 49 PASS / 0 FAIL, three times over.

### What changed about the accent convention

The copy assumed the renderer would accent a heading's **final line**. It does not.
`src/blocks/text.tsx` (`DisplayText`, used by both `Hero/Split`, `Hero/Centred` and
`CtaBand`) splits on real `\n` for line breaks and on a single asterisk-wrapped run
for the accent, wrapping that run in `<Accent>`. Both field descriptions already say
so; the copy was written before that landed.

Reconciled by adding the markers inline and keeping the real newlines. No schema
field was added. As stored:

```
hero    split    You already\nhave the thing.\nWe make it\n*legible*.
hero    centred  Five people.\nThat is a\n*decision*.
hero    centred  Six disciplines.\nYou probably\nneed *three*.
hero    centred  Tell us what\nisn't *landing*.
ctaBand          Tell us what\nisn't *landing*.
ctaBand          Come and be\n*disagreed* with.
ctaBand          Start with the\nproblem, not\nthe *deliverable*.
ctaBand          hello@halyard.studio
```

Seven of the eight carry a marker and a newline. `contact`'s closing band is left
unmarked on purpose — accenting a fragment of an email address is noise, and it
exercises `DisplayText`'s no-marker path.

`seed-copy/pages.md` and `seed-copy/README.md` were updated to hold the corrected
headings and to strike the superseded convention, so the copy no longer contradicts
the code.

### Hybrid sourcing: both halves now ship tested

The drafted copy left every relationship list empty. Changed one, as instructed:
the **home** page's `caseStudyShowcase.caseStudies` is curated with the four
published ids, in `order`:

```
home | layout.4.caseStudies | 1,2,3,4 (order 1..4)
```

The **services** page's showcase stays empty, as do all `servicesGrid.services` and
`testimonialSlider.testimonials`. One seed run therefore exercises both the curated
and the automatic branch of `resolveHybrid`. `limit: 4` is kept on the curated block
so it degrades correctly if the list is ever emptied.

### For tickets 13, 14 and 16

* **`npx payload run src/seed/verify.ts`** is the gate, and it is reusable. 49
  assertions, read-only, exits 1 on failure, and it never sets
  `PAYLOAD_DROP_DATABASE` (it deletes the variable defensively). Ticket 16 should
  call it rather than re-deriving these checks. It is not in `package.json` —
  adding a `"verify:seed"` script is ticket 16's call, since this ticket owns no
  part of that file.
* **Admin login**: `dev@payloadcms.com` / `halyard-dev`. Overridable with
  `SEED_ADMIN_EMAIL` and `SEED_PASSWORD`. The three author users
  (`maren@`, `halima@`, `frankie@halyard.studio`) share the same password and are
  equally admins — there is no roles matrix.
* **Ticket 13 (routes)**: `/work` and `/blog` are seeded in the header/footer as
  **custom** URLs, not references — they are index routes with no `pages`
  document, and a `reference` link can only point at a document. The other nav
  targets are real `pages` references and all four resolved at `depth: 1`. The
  `services` page's slug is `services`, so `resolveLinkHref` maps it to `/services`
  — the same path `ROUTE.services` prefixes for individual services. `/work` must
  show 4 case studies anonymously and 5 in draft mode. The five `team` rows exist
  with headshots but still have no block to live in: the About route has to read
  `team` directly (unchanged from the copy's note; no tenth block was added).
* **Ticket 14 (revalidation)**: the seed is already safe for the hooks. Every write
  passes `context: { disableRevalidate: true }`, so the hooks must honour that flag
  — read it off `req.context`, not from an env check. If a hook ignores the context,
  `pnpm seed` will start throwing `Invariant: static generation store missing`,
  because there is no Next work store here.
* **Do not run the seed against a live `next dev` after a schema change.** Drizzle's
  push is not concurrency-safe (`SQLITE_ERROR: index ... already exists`), and
  `busyTimeout` does not help — it is a diff bug, not a lock.
* **`pnpm lint` is broken on `main` and was already broken before this ticket**:
  `eslint.config.mjs` imports `@eslint/eslintrc`, which is not installed. It fails
  at config load, so it fails identically on untouched files. Nothing was installed
  to fix it. Worth a ticket of its own.
* No dev server was needed: `(frontend)/page.tsx` is still ticket 11's static
  design-system reference page and reads nothing from the database, so there is no
  route yet that would render the seeded content. Ticket 13 is the first point at
  which a browser check means anything.
