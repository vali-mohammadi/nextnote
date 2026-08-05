# The field schemas the brief never specified

Type: grilling
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

What fields do the nine blocks have, and what is in the "SEO fields" group?

**HITL** — work this with `/grilling` and `/domain-modeling`, one question at a time. This is the largest genuine gap in the brief: it names the blocks but never their contents, and a blocks field is the hardest thing to change later (each block is its own table under SQLite + versioning).

1. **The nine blocks.** For each — Hero, LogoCloud, ServicesGrid, CaseStudyShowcase, TestimonialSlider, StatsBand, TwoColumnText, FAQ, CTABand — settle the field list, types, required-ness, and defaults. The recurring decisions to force:
   - **Curated vs. automatic.** Does ServicesGrid hold a relation array the editor picks, or auto-pull all services with a limit? Same question for CaseStudyShowcase and TestimonialSlider. This is the single most consequential call in the block system.
   - **How much layout control** to expose (alignment, background variant, image side, column count) versus keeping blocks opinionated so they can't be made ugly.
   - Which blocks carry an optional eyebrow/kicker, heading, subheading, and CTA, and whether a shared CTA field group should be factored out and reused.
   - StatsBand: fixed three stats or a variable array, and are values free-text strings (so "3.4×" and "40%" both work) or numbers with a unit field?
2. **The SEO group.** Fields (title, description, OG image, canonical, noindex?), whether it's a `group` or a `tab`, whether it lives only on `pages` or on all three draft-enabled collections, and what falls back to the document's own title/summary when left blank.
3. **`caseStudies` result metrics.** The brief says "3 result metrics (label + value)" — confirm exactly three via `minRows`/`maxRows` on an array, and whether the same shape should be shared with StatsBand.
4. **`services.icon`.** Now that `lucide-react` is approved, confirm this is a `select` with a curated option list (editor-safe, typed) rather than free text.
5. Slug generation — hand-typed with a unique index, or auto-derived from title with an override.

Record the resolved schemas concretely enough that the collections and blocks tickets can be written straight from the answer.

## Carried in from research — do not re-litigate these

From [Visual direction & brand invention](07-prototype-visual-direction.md), now resolved:

- **Sub-question 1's layout-control tension is already answered for three blocks.** `hero` takes `variant: centred | split`, `servicesGrid` takes `variant: ledger | grid`, `caseStudyShowcase` takes `variant: index | cards`. **The other six blocks stay single-form** — no `variant`, no alignment or background toggles. Grill the *remaining* fields, not whether variants should exist.
- The brand voice is settled (Halyard / Plainspoken), so field labels and admin descriptions should read in that register.

From [SQLite adapter with drafts + versions](02-research-sqlite-adapter-drafts-versions.md) — these are hard constraints on the schema you settle, not preferences:

- **All nine block slugs must be unique**, because block tables key on `{collection}_blocks_{slug}` with the field path absent — duplicates silently merge into one table instead of erroring.
- **Keep slugs short.** Payload enforces a 63-char identifier limit as a hard crash at init. Budget `snake(collection) + snake(block_slug) + snake(deepest_array_name) ≤ 51`. `case_study_showcase` on `_case_studies_v` already spends 42, so an array nested inside that block is the danger zone — relevant to whether StatsBand's shape is shared with `caseStudies` result metrics (sub-question 3).
- Single relationships are `ON DELETE SET NULL`, so **whatever you decide about curated-vs-automatic, every block must tolerate a null relation.**

## Answer

**Process note:** this was charted as a `grilling` (HITL) ticket. After the first question the user said the options weren't judgeable as framed, and then chose "just decide everything" over being asked six more. So this was resolved by decision rather than interview, with a one-line reason per call so any of it can be overruled. That is a deviation from the ticket's type, recorded deliberately.

### The root decision: hybrid sourcing

`servicesGrid`, `caseStudyShowcase` and `testimonialSlider` each take an **optional** `hasMany` relationship. **Empty means "pull everything automatically"; populated means "show exactly these, in this order."**

Reason beyond convenience: research 02 established single relations are `ON DELETE SET NULL`. Under curated-only, deleting a service leaves a visible hole in the block. Under hybrid, an emptied list degrades to auto-pull — it self-heals. Each block also gets a `limit` number (default 6 / 4 / 4) that applies only in the automatic case. Admin `description` on the field must say "leave empty to show all" or the behaviour is invisible.

### Two shared shapes, factored out

- **`metric`** — `{ label: text (required), value: text (required) }`. **`value` is free text, not a number**, so `3.4×`, `+40%` and `£2.1m` all work; a number-plus-unit pair would be fussier and less expressive. This one shape serves `hero.facts`, `statsBand.stats` **and** `caseStudies.results` — answering sub-question 3.
- **`link`** — `{ label: text, type: radio(reference|custom) default reference, reference: polymorphic relationship (condition: type=reference), url: text (condition: type=custom), newTab: checkbox }`. Used by `hero.links` and `ctaBand.links`.

A `sectionHeading` trio (`eyebrow` text optional, `heading` text required, `subheading` textarea optional) is reused by the section-level blocks rather than redeclared.

### The nine blocks

| slug | fields |
|---|---|
| `hero` | `variant` select `centred\|split` (default `split`) · `eyebrow` · `heading` **textarea** (needs manual line breaks for the display type) · `lede` textarea · `links` array of `link`, max 2 · `facts` array of `metric`, max 5, shown only when `variant=split` · `availability` text |
| `logoCloud` | `eyebrow` · `logos` array of `{ media upload (required), name text (required) }`, min 3 max 12 |
| `servicesGrid` | `variant` select `ledger\|grid` (default `ledger`) · `sectionHeading` · `services` relationship hasMany optional · `limit` number default 6 |
| `caseStudyShowcase` | `variant` select `index\|cards` (default `index`) · `sectionHeading` · `caseStudies` relationship hasMany optional · `limit` number default 4 |
| `testimonialSlider` | `sectionHeading` · `testimonials` relationship hasMany optional · `limit` number default 4 |
| `statsBand` | `eyebrow` · `stats` array of `metric`, min 2 max 4 |
| `twoColumnText` | `heading` text optional · `left` richText required · `right` richText required |
| `faq` | `sectionHeading` · `items` array of `{ question text, answer richText }`, min 2 |
| `ctaBand` | `heading` textarea required · `body` textarea optional · `links` array of `link`, max 2 |

**All nine slugs are unique** — required, since research 02 found block tables key on `{collection}_blocks_{slug}` with the field path absent, so duplicates silently merge.

**Identifier-length check** (the 63-char hard crash): longest generated name is `_pages_v_blocks_case_study_showcase` at **35 chars**, and that block has no nested array so nothing deeper is generated. Research 02 worried about `_case_studies_v_blocks_case_study_showcase` at 42 — **that never materialises**, because only `pages` carries the `layout` blocks field; `caseStudies.body` is richText. Worst array case is `_pages_v_blocks_logo_cloud_logos` at 32. Comfortable margin throughout.

**Layout control stays minimal.** Only the three blocks the approved prototype disagreed about get a `variant`. No alignment, background, or column-count toggles anywhere — six variant components total, not twenty-seven.

### SEO

A **tab**, not a group — keeps the edit view clean beside the blocks builder. Fields: `title` text · `description` textarea · `image` upload · `noIndex` checkbox. No canonical field; out of scope for a POC.

Applied to **`pages`, `posts`, `caseStudies` and `services`** — every collection with its own route. Not `team` or `testimonials`, which have no routes of their own.

Fallbacks when blank, resolved in `generateMetadata`: `title` → the document's own title (`clientName` for `caseStudies`); `description` → `blurb` / `summary`; `image` → `heroImage`.

### `services.icon`

A **`select`** with a curated option list, not free text — editor-safe and typed. Twelve values: `compass`, `target`, `type`, `layers`, `pen-tool`, `layout-grid`, `monitor`, `sparkles`, `route`, `git-branch`, `megaphone`, `boxes`.

**Rendered via an explicit hand-written map** from those twelve values to statically imported `lucide-react` components — *not* dynamic name resolution. This revises the intent behind the original approval: the scaffold resolved `lucide-react` to **1.28.0**, where `DynamicIcon` is `"use client"` and indexing the aggregate `icons` map server-side pulls all ~1600 icons into the bundle. A twelve-entry static map keeps it server-rendered, tree-shaken and type-checked. Still `lucide-react`, just statically.

### Slugs

`slug` text, `unique: true`, `index: true`, sidebar position, with a `beforeValidate` hook that slugifies `title` when `slug` is empty — auto-derived with a manual override. Applies to `pages`, `posts`, `services`, `caseStudies`.

### Three fog items closed while here

- **`posts` taxonomy: none.** No categories or tags. The brief specifies author, date, hero image and rich text; `/blog` stays flat. Three seeded posts do not need filtering.
- **Index ordering:** `services` and `caseStudies` each get an `order` number (sidebar, default 0), sorted ascending then `createdAt`. `posts` sorts by `publishedAt` descending.
- **`caseStudies.results`: exactly three**, enforced with `minRows: 3, maxRows: 3` on the shared `metric` array.

### Still not decided — deliberately out of this ticket

- **Contact form submission target.** Left in the map's fog. It is not a schema question and a real target would likely need a dependency, so it needs asking rather than deciding.
- **Rich-text renderer strategy**, which is gated on the `@tailwindcss/typography` dependency question.
