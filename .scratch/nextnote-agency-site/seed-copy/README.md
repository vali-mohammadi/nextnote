# seed-copy — finished editorial content for the Halyard seed

Written for [ticket 15, the idempotent seed](../issues/15-task-seed-with-svg-placeholders.md).
Everything here is finished prose in the settled Plainspoken voice. There are no placeholders and
nothing is truncated. Lift it; do not rewrite it.

Brand facts it assumes, all settled in
[ticket 07](../issues/07-prototype-visual-direction.md): studio **Halyard**, a brand, product and
digital strategy studio, Copenhagen and London, established 2014, engagements 8–14 weeks,
positioning line *"You already have the thing. We make it legible."*

## Index

| File | Feeds | Contents |
| --- | --- | --- |
| `posts.md` | `posts` (+ three `users` rows) | 3 posts, ~500 words each, with `title`, `slug`, `publishedAt`, `author`, `excerpt`, `content` |
| `case-studies.md` | `caseStudies` | 5 case studies. **4 published, 1 (`sundgren`) `_status: draft`** for the draft-mode test. Each has exactly 3 `results` metrics and a 200–300 word `body` |
| `services.md` | `services` | The 6 services with `blurb`, `body`, `icon` and `order`. **Not in the original brief** — added because `services.body` had no copy anywhere |
| `team.md` | `team` (+ `users`) | 5 members, `name` / `role` / `bio` (40–70 words, no pronouns) |
| `testimonials.md` | `testimonials` | 4 quotes, one per published case study, each with a reservation in it |
| `pages.md` | `pages`, plus `header` / `footer` globals | Block-level copy for `home`, `about`, `services`, `contact`, including hero facts, StatsBand stats, two TwoColumnText pairs and two FAQs (5 + 4 items) |

## Conventions used throughout

- **British English.** Colour, organise, per cent, £.
- **Sentence case** for every heading, label and eyebrow.
- **RichText bodies are paragraph-only.** No bold, italic, lists or headings anywhere in
  `posts.content`, `caseStudies.body`, `services.body`, `twoColumnText.left` / `.right` or
  `faq.items[].answer`. A blank line means a new paragraph, so the Lexical conversion can be a flat
  paragraph mapper.
- Field names are the `###` headings, so entries lift mechanically. Metric arrays and link arrays
  are two-column or three-column tables.
- Multi-line values (`hero.heading`, `ctaBand.heading`) are in fenced blocks to preserve the manual
  line breaks the display type needs.

## Cross-file wiring, in seed order

1. **media** — SVG placeholders first. Needed by `caseStudies.heroImage`, `posts.heroImage`,
   `team.headshot` and the five `logoCloud.logos` rows.
2. **users** — three rows whose `name` matches the `author` values in `posts.md`: Maren Thygesen,
   Halima Sarr, Frankie Doyle. `posts.author` relates to `users`, not `team`, so those three people
   need a row in each collection. The seed adds a fourth, `dev@payloadcms.com`, as the admin-panel
   login; it authors nothing.
3. **services** — before case studies, which reference them.
4. **caseStudies** — `relatedServices` is given as service **titles**; resolve by title or slug.
5. **testimonials** — `relatedCaseStudy` is given as a case study **slug**.
6. **team**, then **pages**, then the globals.

`servicesGrid.services` and `testimonialSlider.testimonials` are deliberately left **empty** on
every page, which under the hybrid schema means "pull everything automatically up to `limit`". That
exercises the auto path and self-heals if a document is deleted.
`caseStudyShowcase.caseStudies` is **curated on the home page** and empty on the services page, so
the seed exercises both halves — see the correction below.

## Four things the seed ticket has to reconcile — as reconciled by ticket 15

1. **`hero.heading` expresses the accent with an `*asterisk*` marker, not by position.**
   ~~Every heading is written so the final line is the accent-worthy one.~~ Ticket 11 shipped a
   different convention: `src/blocks/text.tsx` splits `hero.heading` and `ctaBand.heading` on real
   newlines for line breaks and on one asterisk-wrapped run for the accent. `pages.md` has been
   corrected to carry the markers inline. Still no schema field, as required.
2. **There is no `team` block.** Still true, and still ticket 13's to solve — the five `team`
   records have nowhere to render inside `pages.layout`. The seed creates all five anyway, each
   with a headshot upload, so the About route can read `team` directly. No tenth block was added.
3. **All seeded, so they are now facts in the database rather than proposals.** Invented figures
   that later tickets must reuse rather than re-invent: the £60,000–£180,000
   fee range, the StatsBand numbers (118 engagements, 11 days, 41,000 words, 3 in 5 returning), the
   About stats (5 people, 3 or 4 at once, 6 in 10 declined), the address Vester Voldgade 83, the
   email `hello@halyard.studio`, and three invented social URLs that point nowhere.
4. **Invented names, now canon — the copy shipped:** team members **Maren Thygesen**, **Wren Ashby**,
   **Tobias Krag**, **Halima Sarr**, **Frankie Doyle**; testimonial authors **Henrik Dalgaard**,
   **Claire Nwosu**, **Rob Feeney**, **Asha Iyer**; and the fifth, draft-only client **Sundgren**
   (renewable energy). All fictional. The four published clients are the established Ostgard,
   Northwind, Harbor and Meridian, and their prototype metrics (+64%, 2.4×, +38%, +40%) are carried
   through unchanged.
