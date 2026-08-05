# pages.md

Feeds the **`pages`** collection: `title`, `slug`, `layout` (blocks), `seo` tab.

Four pages: `home`, `about`, `services`, `contact`. Block order for `home` is the composition
settled in issue 07 and is not a suggestion. `about`, `services` and `contact` compositions are
proposed here and can be reordered freely.

Block field names follow issue 08's resolved schemas. `sectionHeading` is the shared trio
(`eyebrow` optional, `heading` required, `subheading` optional). `link` is the shared group
(`label` required, `type` = `reference` | `custom`, `reference`, `url`, `newTab`). `metric` is
`label` + free-text `value`.

Three things the seed should know before lifting this:

1. **`hero.heading` and `ctaBand.heading` carry the accent as an `*asterisk*` marker.**
   ~~Every heading is written so the final line is the accent-worthy one.~~ **Corrected in
   ticket 15 against the shipped renderer.** Ticket 11 did not implement "accent the last
   line"; `src/blocks/text.tsx` (`DisplayText`) splits the textarea on **real newlines** for
   the line breaks and on **one asterisk-wrapped run** for the accent, then wraps that run in
   `<Accent>`. So the accented word is marked inline, `*like this*`, and the headings in the
   fenced blocks below now carry the markers. It stays a renderer convention held in one
   field: **do not add a schema field for it.** An unmarked heading renders entirely plain,
   which is why `contact`'s closing band (`hello@halyard.studio`) is left unmarked — an
   accented fragment of an email address would be noise, and it exercises the no-marker path.
2. **`facts` only render when `hero.variant` is `split`.** The centred heroes below still carry
   `availability`, which is a separate field and renders in both.
3. **Relationship blocks are hybrid.** `servicesGrid.services` and
   `testimonialSlider.testimonials` are left **empty** everywhere below, meaning "pull
   everything automatically up to `limit`". That is deliberate: it exercises the auto path, and
   an empty list self-heals if a document is deleted. **One exception, added by ticket 15:**
   the **home** page's `caseStudyShowcase.caseStudies` is **curated** with the four published
   case studies, in `order`. An all-empty seed would only ever exercise half of the hybrid
   decision; the services page keeps its empty list, so one run tests both paths.

RichText fields (`twoColumnText.left` / `.right`, `faq.items[].answer`) are paragraph-only.
Blank line = new paragraph.

---

# Page 1 — home

### title

Home

### slug

home

### seo.title

Halyard — brand, product and digital strategy

### seo.description

A brand, product and digital strategy studio in Copenhagen and London. Most brand problems are
comprehension problems. We start there.

---

## Block 1 — hero

### variant

split

### eyebrow

Brand, product and digital strategy

### heading

```
You already
have the thing.
We make it
*legible*.
```

### lede

If your strategy needs a glossary, it isn't one.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| See the work | reference | the work index route |

### facts (metric array, max 5, split only)

| label | value |
| --- | --- |
| Established | 2014 |
| Studio | Copenhagen · London |
| Engagements | 8–14 weeks |
| Availability | March onward |
| Disciplines | Positioning, naming, brand identity, product design, design systems, websites |

### availability

Two project slots open, March onward

---

## Block 2 — statsBand

### eyebrow

The record

### stats (metric array, min 2 max 4)

| label | value |
| --- | --- |
| Engagements delivered since 2014 | 118 |
| Average time to a written positioning sentence | 11 days |
| Words removed from client sites last year | 41,000 |
| Clients who came back | 3 in 5 |

---

## Block 3 — logoCloud

### eyebrow

Selected clients

### logos (array of media + name, min 3 max 12)

| name |
| --- |
| Ostgard |
| Northwind |
| Harbor |
| Meridian |
| Sundgren |

Each row needs a `media` upload. Generate five distinct SVG placeholders. Sundgren is the draft
client — including the name here is fine, since `logoCloud` holds its own text rather than
relating to `caseStudies`, so nothing leaks the unpublished case study. Drop the row if you would
rather keep the two consistent.

---

## Block 4 — servicesGrid

### variant

ledger

### sectionHeading.eyebrow

What we do

### sectionHeading.heading

Six disciplines. One of them is working out which you need.

### sectionHeading.subheading

Most engagements use three. We would rather tell you that before you have paid for six.

### services

Empty — pull all automatically.

### limit

6

---

## Block 5 — caseStudyShowcase

### variant

index

### sectionHeading.eyebrow

Selected work

### sectionHeading.heading

The work, and what it moved.

### sectionHeading.subheading

Four engagements, with the numbers we can publish.

### caseStudies

**Curated** (changed by ticket 15): Ostgard, Northwind, Harbor, Meridian — the four published
studies, in `order`. The services page below keeps an empty list, so the seed exercises both
the curated and the automatic half of hybrid sourcing.

### limit

4

Ignored while the list above is populated. Kept at 4 so the block degrades correctly if the
curated list is ever emptied.

---

## Block 6 — testimonialSlider

### sectionHeading.eyebrow

Clients

### sectionHeading.heading

What it is like from the other side.

### sectionHeading.subheading

Not all of it flattering. We left that in.

### testimonials

Empty — pull all automatically.

### limit

4

---

## Block 7 — twoColumnText

### heading

How we work

### left (richText)

Nothing gets drawn in the first three weeks. We read what you have already written, sit in on sales calls, and speak to the customers who left as well as the ones who stayed. Most of what we need already exists inside the company. It is simply distributed across nine people who have never been in the same room, and it disagrees with itself.

Then we write one sentence and defend it in front of you. If it does not survive that meeting, it was not the sentence.

### right (richText)

The second half is making. Identity, product, design system, website, in whatever combination the first half proved you need. Often that is less than the brief assumed, and we will say so before you have spent the money rather than after.

Everything ships with the rules that stop it drifting, and with somebody on your side who can apply them. We would rather hand over something you can maintain than something you have to ring us about.

---

## Block 8 — ctaBand

### heading

```
Tell us what
isn't *landing*.
```

### body

One paragraph is enough to start. If we are not the right studio we will say so within two working days, and we will usually name someone who is.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| hello@halyard.studio | custom | mailto:hello@halyard.studio |

---

# Page 2 — about

### title

About

### slug

about

### seo.title

About — Halyard

### seo.description

Five people, two studios, three or four engagements at a time. What Halyard is, and what it is
not.

---

## Block 1 — hero

### variant

centred

### eyebrow

About the studio

### heading

```
Five people.
That is a
*decision*.
```

### lede

Established 2014, in Copenhagen, and since 2019 in London as well. The people you meet are the people who do the work.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| See the work | reference | the work index route |

### availability

Two project slots open, March onward

---

## Block 2 — twoColumnText

### heading

What we are, and what we are not

### left (richText)

We are five people. That is a decision rather than a stage. Five means the people in the first meeting are the people doing the work, and it means we run three or four engagements at a time and turn down about six enquiries in ten. There is no account layer, because there is nothing between you and us worth staffing.

We work in eight to fourteen weeks, fixed scope and fixed fee. Longer than that and the work starts serving the arrangement instead of the problem.

### right (richText)

We are not a marketing agency. We do not run your campaigns, buy your media or manage your channels, and the people who do that well are considerably better at it than we would be.

We are not a rebrand shop either, though we get asked for one most weeks. If six people describe your company six different ways, a new logo makes that more expensive rather than less. We tend to say so in the first meeting, at some cost to ourselves.

---

## Block 3 — statsBand

### eyebrow

The studio

### stats (metric array, min 2 max 4)

| label | value |
| --- | --- |
| People | 5 |
| Studios | Copenhagen and London |
| Engagements at once | 3 or 4 |
| Enquiries we turn down | 6 in 10 |

---

## Block 4 — ctaBand

### heading

```
Come and be
*disagreed* with.
```

### body

We will read a paragraph and reply with an actual answer. If your problem is not ours to solve, that reply will say so.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| Read the journal | reference | the blog index route |

**Note:** the nine blocks include no `team` block, so the five `team` records have nowhere to
render inside `layout`. Either the About route hard-codes a team section that reads `team`
directly, or the bios go unused. Worth resolving in the frontend-routes ticket rather than by
adding a tenth block.

---

# Page 3 — services

### title

Services

### slug

services

### seo.title

Services — Halyard

### seo.description

Positioning, naming, brand identity, product design, design systems and websites. Eight to
fourteen weeks, fixed scope, fixed fee.

---

## Block 1 — hero

### variant

centred

### eyebrow

Services

### heading

```
Six disciplines.
You probably
need *three*.
```

### lede

Which three is the first week of the engagement. Occasionally the answer is none of them, and we will tell you that too.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| See the work | reference | the work index route |

### availability

Two project slots open, March onward

---

## Block 2 — servicesGrid

### variant

grid

### sectionHeading.eyebrow

The six

### sectionHeading.heading

What we actually do all day.

### sectionHeading.subheading

In roughly the order they tend to happen.

### services

Empty — pull all automatically.

### limit

6

---

## Block 3 — caseStudyShowcase

### variant

cards

### sectionHeading.eyebrow

In practice

### sectionHeading.heading

The same six disciplines, applied.

### sectionHeading.subheading

Four engagements, and what each one was actually for.

### caseStudies

Empty — pull all published automatically.

### limit

4

---

## Block 4 — faq

### sectionHeading.eyebrow

Before you ask

### sectionHeading.heading

The five questions we get every week.

### sectionHeading.subheading

Answered here so you do not have to spend a call on them.

### items (min 2)

#### Item 1 — question

How long does an engagement take?

#### Item 1 — answer (richText)

Eight to fourteen weeks. Fourteen is a full positioning, identity and site build. Eight is a single discipline with a clear brief.

We do not sell six-week versions of fourteen-week work, and we do not sell retainers, because a retainer pays us for the problem lasting.

#### Item 2 — question

What does it cost?

#### Item 2 — answer (richText)

Most engagements land between £60,000 and £180,000, depending on how many of the six disciplines are in scope. Fixed fee against fixed scope.

You get the number in the second meeting, not the fifth. If it is the wrong number for you, both of us would rather know that in week one.

#### Item 3 — question

Can you just do the logo?

#### Item 3 — answer (richText)

Sometimes, and rarely. If the mark genuinely is the problem, we will take it on its own.

More often the mark is fine and the sentence underneath it is not. Drawing a new mark over an unclear proposition produces an expensive version of the same confusion. We will tell you which of the two we think you have before you commit to anything.

#### Item 4 — question

Do we need to be in Copenhagen or London?

#### Item 4 — answer (richText)

No. About half our clients are in neither.

We ask for two days in person at the start, because the awkward conversations go better in a room. After that most of it runs on calls and a shared document. We travel for the two days.

#### Item 5 — question

What happens when it ends?

#### Item 5 — answer (richText)

You get the files, the rules, and a half-day handover with whoever owns the words and the components after us.

No ongoing licence and no dependency by design. Three in five clients come back, and we would rather that stayed a choice than became a necessity.

---

## Block 5 — ctaBand

### heading

```
Start with the
problem, not
the *deliverable*.
```

### body

Tell us what is not landing and we will tell you which of the six it is. That conversation is free and takes about forty minutes.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| Start a project | reference | contact |
| See the work | reference | the work index route |

---

# Page 4 — contact

### title

Contact

### slug

contact

### seo.title

Contact — Halyard

### seo.description

One paragraph is enough to start. We reply within two working days, with an answer rather than an
acknowledgement.

---

## Block 1 — hero

### variant

centred

### eyebrow

Contact

### heading

```
Tell us what
isn't *landing*.
```

### lede

One paragraph is enough. No brief, no deck, no NDA at this stage.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| hello@halyard.studio | custom | mailto:hello@halyard.studio |
| See the work | reference | the work index route |

### availability

Two project slots open, March onward

---

## Block 2 — twoColumnText

### heading

What to send, and what happens next

### left (richText)

Write a paragraph. What you sell, what is not landing, and roughly when you need it not to be. That is genuinely enough to have a useful first conversation.

If you already have a written brief we will read it. We may also disagree with it, which is usually the more valuable half of the reply.

### right (richText)

We answer within two working days, with an answer rather than an acknowledgement. If we are not the right studio for the work we will say so, and we will usually name someone who is.

If it looks like a fit, the next step is forty minutes on a call with the two people who would actually run the engagement. No pitch deck, in either direction.

---

## Block 3 — faq

### sectionHeading.eyebrow

Enquiries

### sectionHeading.heading

Four things worth knowing first.

### items (min 2)

#### Item 1 — question

How quickly will you reply?

#### Item 1 — answer (richText)

Within two working days. Copenhagen hours, which is Central European Time, and London hours for anything Wren or Frankie is handling.

August is thinner than the rest of the year. Denmark takes July and we mostly follow it.

#### Item 2 — question

Will I speak to the people doing the work?

#### Item 2 — answer (richText)

Yes, in the first meeting and every one after it. There are five of us and no account layer.

That is the main reason we stay small, and the main reason we cannot take on more than three or four engagements at a time.

#### Item 3 — question

We are not sure what we need. Is that a problem?

#### Item 3 — answer (richText)

No. It is the normal starting position, and it is more honest than a confident brief for the wrong thing.

Working out which of the six disciplines you need is the first week of the engagement. Occasionally the answer is none of them, in which case we will say so and send you a shorter invoice.

#### Item 4 — question

Do you take on small projects?

#### Item 4 — answer (richText)

Some, and not many. A single naming engagement or a positioning sprint can run in six to eight weeks and works well on its own.

Below that we are usually the wrong shape. If the job is a fortnight of design, a good freelancer will do it better and for less, and we are happy to point at one.

---

## Block 4 — ctaBand

### heading

```
hello@halyard.studio
```

### body

Or Vester Voldgade 83, Copenhagen, if you are the sort of person who writes letters. Somebody does open them.

### links (max 2)

| label | type | target |
| --- | --- | --- |
| hello@halyard.studio | custom | mailto:hello@halyard.studio |
| LinkedIn | custom | https://www.linkedin.com/company/halyard-studio |

**Note:** the contact form submission target is still open fog in the map. Nothing in this page's
copy assumes a form exists — the CTA is an email address. If a form does land later, the lede and
the left column of `twoColumnText` are the copy for it.

---

# Reference — header and footer globals

Not part of the four pages, and not asked for in the copy brief. Recorded here so the seed does not
invent nav labels. All of it is lifted from `prototypes/07-visual-direction.html`.

## header

### navItems (link array, max 6)

| label | target |
| --- | --- |
| Work | the work index route |
| Services | services |
| About | about |
| Journal | the blog index route |

### cta (link group)

| label | target |
| --- | --- |
| Start a project | contact |

The prototype used **Enquire** for the compact header CTA and **Start a project** for the hero
button. Pick one for the global and stay with it; `Start a project` is the clearer of the two.

## footer

### columns (max 4, each `title` + `links` max 8)

| column title | links |
| --- | --- |
| Studio | Work, Services, About, Journal |
| Elsewhere | LinkedIn, Instagram, Are.na |
| Enquiries | hello@halyard.studio |

### socialLinks (label + url)

| label | url |
| --- | --- |
| LinkedIn | https://www.linkedin.com/company/halyard-studio |
| Instagram | https://www.instagram.com/halyard.studio |
| Are.na | https://www.are.na/halyard-studio |

### legalText

© 2026 Halyard Studio ApS · Vester Voldgade 83, Copenhagen

All three social URLs are invented and point nowhere real. Keep them, or drop `socialLinks`
entirely — the footer reads fine without it.
