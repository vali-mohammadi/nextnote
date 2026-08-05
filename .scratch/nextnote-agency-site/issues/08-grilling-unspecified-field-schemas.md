# The field schemas the brief never specified

Type: grilling
Status: claimed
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
