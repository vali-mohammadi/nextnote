import type { HeroBlock, Page } from '../../payload-types'
import { paragraphs } from '../lexical'

/**
 * Lifted from `.scratch/nextnote-agency-site/seed-copy/pages.md`, with one deliberate
 * correction the copy file now carries too.
 *
 * ## The accent convention
 *
 * The copy was drafted assuming the renderer would accent a heading's **final line** by
 * convention. It does not. `src/blocks/text.tsx` (`DisplayText`) splits `hero.heading` and
 * `ctaBand.heading` on real newlines for the line breaks, and on a single asterisk-wrapped
 * run for the accent — one word between two asterisks is set in signal red, everything
 * else renders plain. That is the shipped contract, it needs no schema field, and it is
 * what the headings below use. `seed-copy/pages.md` has been updated to match rather than
 * left contradicting the code.
 *
 * The `contact` page's closing band is `hello@halyard.studio` — one line, no accent.
 * Accenting a word inside an email address would be noise, and leaving it plain also
 * exercises the no-marker path through `DisplayText`.
 *
 * ## Sourcing
 *
 * `servicesGrid.services` and `testimonialSlider.testimonials` are left empty
 * everywhere, which under the hybrid schema means "pull everything up to `limit`".
 * `caseStudyShowcase.caseStudies` is **curated on the home page** and empty on the
 * services page, so a single seed run exercises both halves of that decision.
 */

/** The `link` shape as generated. `hero.links` and `ctaBand.links` share it structurally. */
type LinkInput = NonNullable<HeroBlock['links']>[number]

/** What the runner has to resolve before these builders can run. */
export type PageRefs = {
  /** `{ media: id, name }` rows for the logo cloud, in order. */
  logos: { media: number; name: string }[]
  /** The four published case study ids, in `order`, for the curated showcase. */
  curatedCaseStudies: number[]
  /** The `contact` page's id. Created first because everything links to it. */
  contactId: number
}

export type PageInput = {
  title: string
  slug: string
  seo: NonNullable<Page['seo']>
  layout: NonNullable<Page['layout']>
}

const reference = (label: string, id: number): LinkInput => ({
  label,
  type: 'reference',
  reference: { relationTo: 'pages', value: id },
  newTab: false,
})

const custom = (label: string, url: string, newTab = false): LinkInput => ({
  label,
  type: 'custom',
  url,
  newTab,
})

const AVAILABILITY = 'Two project slots open, March onward'

/** `/work` and `/blog` are index routes with no page document, so they are custom URLs. */
const WORK_INDEX = '/work'
const BLOG_INDEX = '/blog'
const MAILTO = 'mailto:hello@halyard.studio'

/**
 * Built first: it is the only page whose links point at no other page, which is what
 * lets the other three reference it without a second-phase back-fill.
 */
export const contactPage = (): PageInput => ({
  title: 'Contact',
  slug: 'contact',
  seo: {
    title: 'Contact — Halyard',
    description:
      'One paragraph is enough to start. We reply within two working days, with an answer rather than an acknowledgement.',
  },
  layout: [
    {
      blockType: 'hero',
      variant: 'centred',
      eyebrow: 'Contact',
      heading: "Tell us what\nisn't *landing*.",
      lede: 'One paragraph is enough. No brief, no deck, no NDA at this stage.',
      links: [custom('hello@halyard.studio', MAILTO), custom('See the work', WORK_INDEX)],
      availability: AVAILABILITY,
    },
    {
      blockType: 'twoColumnText',
      heading: 'What to send, and what happens next',
      left: paragraphs(`
Write a paragraph. What you sell, what is not landing, and roughly when you need it not to be. That is genuinely enough to have a useful first conversation.

If you already have a written brief we will read it. We may also disagree with it, which is usually the more valuable half of the reply.
`),
      right: paragraphs(`
We answer within two working days, with an answer rather than an acknowledgement. If we are not the right studio for the work we will say so, and we will usually name someone who is.

If it looks like a fit, the next step is forty minutes on a call with the two people who would actually run the engagement. No pitch deck, in either direction.
`),
    },
    {
      blockType: 'faq',
      eyebrow: 'Enquiries',
      heading: 'Four things worth knowing first.',
      items: [
        {
          question: 'How quickly will you reply?',
          answer: paragraphs(`
Within two working days. Copenhagen hours, which is Central European Time, and London hours for anything Wren or Frankie is handling.

August is thinner than the rest of the year. Denmark takes July and we mostly follow it.
`),
        },
        {
          question: 'Will I speak to the people doing the work?',
          answer: paragraphs(`
Yes, in the first meeting and every one after it. There are five of us and no account layer.

That is the main reason we stay small, and the main reason we cannot take on more than three or four engagements at a time.
`),
        },
        {
          question: 'We are not sure what we need. Is that a problem?',
          answer: paragraphs(`
No. It is the normal starting position, and it is more honest than a confident brief for the wrong thing.

Working out which of the six disciplines you need is the first week of the engagement. Occasionally the answer is none of them, in which case we will say so and send you a shorter invoice.
`),
        },
        {
          question: 'Do you take on small projects?',
          answer: paragraphs(`
Some, and not many. A single naming engagement or a positioning sprint can run in six to eight weeks and works well on its own.

Below that we are usually the wrong shape. If the job is a fortnight of design, a good freelancer will do it better and for less, and we are happy to point at one.
`),
        },
      ],
    },
    {
      blockType: 'ctaBand',
      heading: 'hello@halyard.studio',
      body: 'Or Vester Voldgade 83, Copenhagen, if you are the sort of person who writes letters. Somebody does open them.',
      links: [
        custom('hello@halyard.studio', MAILTO),
        custom('LinkedIn', 'https://www.linkedin.com/company/halyard-studio', true),
      ],
    },
  ],
})

/**
 * The homepage. Block order is the composition settled in ticket 07 and is not a
 * suggestion: hero (split) → statsBand → logoCloud → servicesGrid (ledger) →
 * caseStudyShowcase (index) → testimonialSlider → twoColumnText → ctaBand.
 */
export const homePage = ({ contactId, curatedCaseStudies, logos }: PageRefs): PageInput => ({
  title: 'Home',
  slug: 'home',
  seo: {
    title: 'Halyard — brand, product and digital strategy',
    description:
      'A brand, product and digital strategy studio in Copenhagen and London. Most brand problems are comprehension problems. We start there.',
  },
  layout: [
    {
      blockType: 'hero',
      variant: 'split',
      eyebrow: 'Brand, product and digital strategy',
      heading: 'You already\nhave the thing.\nWe make it\n*legible*.',
      lede: "If your strategy needs a glossary, it isn't one.",
      links: [reference('Start a project', contactId), custom('See the work', WORK_INDEX)],
      facts: [
        { label: 'Established', value: '2014' },
        { label: 'Studio', value: 'Copenhagen · London' },
        { label: 'Engagements', value: '8–14 weeks' },
        { label: 'Availability', value: 'March onward' },
        {
          label: 'Disciplines',
          value: 'Positioning, naming, brand identity, product design, design systems, websites',
        },
      ],
      availability: AVAILABILITY,
    },
    {
      blockType: 'statsBand',
      eyebrow: 'The record',
      stats: [
        { label: 'Engagements delivered since 2014', value: '118' },
        { label: 'Average time to a written positioning sentence', value: '11 days' },
        { label: 'Words removed from client sites last year', value: '41,000' },
        { label: 'Clients who came back', value: '3 in 5' },
      ],
    },
    {
      blockType: 'logoCloud',
      eyebrow: 'Selected clients',
      logos,
    },
    {
      blockType: 'servicesGrid',
      variant: 'ledger',
      eyebrow: 'What we do',
      heading: 'Six disciplines. One of them is working out which you need.',
      subheading:
        'Most engagements use three. We would rather tell you that before you have paid for six.',
      // Empty — the automatic half of hybrid sourcing.
      services: [],
      limit: 6,
    },
    {
      blockType: 'caseStudyShowcase',
      variant: 'index',
      eyebrow: 'Selected work',
      heading: 'The work, and what it moved.',
      subheading: 'Four engagements, with the numbers we can publish.',
      // Curated — the other half of hybrid sourcing. The drafted copy left this empty
      // everywhere; one populated list is what gets the curated path tested.
      caseStudies: curatedCaseStudies,
      limit: 4,
    },
    {
      blockType: 'testimonialSlider',
      eyebrow: 'Clients',
      heading: 'What it is like from the other side.',
      subheading: 'Not all of it flattering. We left that in.',
      testimonials: [],
      limit: 4,
    },
    {
      blockType: 'twoColumnText',
      heading: 'How we work',
      left: paragraphs(`
Nothing gets drawn in the first three weeks. We read what you have already written, sit in on sales calls, and speak to the customers who left as well as the ones who stayed. Most of what we need already exists inside the company. It is simply distributed across nine people who have never been in the same room, and it disagrees with itself.

Then we write one sentence and defend it in front of you. If it does not survive that meeting, it was not the sentence.
`),
      right: paragraphs(`
The second half is making. Identity, product, design system, website, in whatever combination the first half proved you need. Often that is less than the brief assumed, and we will say so before you have spent the money rather than after.

Everything ships with the rules that stop it drifting, and with somebody on your side who can apply them. We would rather hand over something you can maintain than something you have to ring us about.
`),
    },
    {
      blockType: 'ctaBand',
      heading: "Tell us what\nisn't *landing*.",
      body: 'One paragraph is enough to start. If we are not the right studio we will say so within two working days, and we will usually name someone who is.',
      links: [
        reference('Start a project', contactId),
        custom('hello@halyard.studio', MAILTO),
      ],
    },
  ],
})

export const aboutPage = ({ contactId }: PageRefs): PageInput => ({
  title: 'About',
  slug: 'about',
  seo: {
    title: 'About — Halyard',
    description:
      'Five people, two studios, three or four engagements at a time. What Halyard is, and what it is not.',
  },
  layout: [
    {
      blockType: 'hero',
      variant: 'centred',
      eyebrow: 'About the studio',
      heading: 'Five people.\nThat is a\n*decision*.',
      lede: 'Established 2014, in Copenhagen, and since 2019 in London as well. The people you meet are the people who do the work.',
      links: [reference('Start a project', contactId), custom('See the work', WORK_INDEX)],
      availability: AVAILABILITY,
    },
    {
      blockType: 'twoColumnText',
      heading: 'What we are, and what we are not',
      left: paragraphs(`
We are five people. That is a decision rather than a stage. Five means the people in the first meeting are the people doing the work, and it means we run three or four engagements at a time and turn down about six enquiries in ten. There is no account layer, because there is nothing between you and us worth staffing.

We work in eight to fourteen weeks, fixed scope and fixed fee. Longer than that and the work starts serving the arrangement instead of the problem.
`),
      right: paragraphs(`
We are not a marketing agency. We do not run your campaigns, buy your media or manage your channels, and the people who do that well are considerably better at it than we would be.

We are not a rebrand shop either, though we get asked for one most weeks. If six people describe your company six different ways, a new logo makes that more expensive rather than less. We tend to say so in the first meeting, at some cost to ourselves.
`),
    },
    {
      blockType: 'statsBand',
      eyebrow: 'The studio',
      stats: [
        { label: 'People', value: '5' },
        { label: 'Studios', value: 'Copenhagen and London' },
        { label: 'Engagements at once', value: '3 or 4' },
        { label: 'Enquiries we turn down', value: '6 in 10' },
      ],
    },
    {
      blockType: 'ctaBand',
      heading: 'Come and be\n*disagreed* with.',
      body: 'We will read a paragraph and reply with an actual answer. If your problem is not ours to solve, that reply will say so.',
      links: [reference('Start a project', contactId), custom('Read the journal', BLOG_INDEX)],
    },
  ],
})

export const servicesPage = ({ contactId }: PageRefs): PageInput => ({
  title: 'Services',
  slug: 'services',
  seo: {
    title: 'Services — Halyard',
    description:
      'Positioning, naming, brand identity, product design, design systems and websites. Eight to fourteen weeks, fixed scope, fixed fee.',
  },
  layout: [
    {
      blockType: 'hero',
      variant: 'centred',
      eyebrow: 'Services',
      heading: 'Six disciplines.\nYou probably\nneed *three*.',
      lede: 'Which three is the first week of the engagement. Occasionally the answer is none of them, and we will tell you that too.',
      links: [reference('Start a project', contactId), custom('See the work', WORK_INDEX)],
      availability: AVAILABILITY,
    },
    {
      blockType: 'servicesGrid',
      variant: 'grid',
      eyebrow: 'The six',
      heading: 'What we actually do all day.',
      subheading: 'In roughly the order they tend to happen.',
      services: [],
      limit: 6,
    },
    {
      blockType: 'caseStudyShowcase',
      variant: 'cards',
      eyebrow: 'In practice',
      heading: 'The same six disciplines, applied.',
      subheading: 'Four engagements, and what each one was actually for.',
      // Left empty on purpose: the home page curates, this one pulls automatically.
      caseStudies: [],
      limit: 4,
    },
    {
      blockType: 'faq',
      eyebrow: 'Before you ask',
      heading: 'The five questions we get every week.',
      subheading: 'Answered here so you do not have to spend a call on them.',
      items: [
        {
          question: 'How long does an engagement take?',
          answer: paragraphs(`
Eight to fourteen weeks. Fourteen is a full positioning, identity and site build. Eight is a single discipline with a clear brief.

We do not sell six-week versions of fourteen-week work, and we do not sell retainers, because a retainer pays us for the problem lasting.
`),
        },
        {
          question: 'What does it cost?',
          answer: paragraphs(`
Most engagements land between £60,000 and £180,000, depending on how many of the six disciplines are in scope. Fixed fee against fixed scope.

You get the number in the second meeting, not the fifth. If it is the wrong number for you, both of us would rather know that in week one.
`),
        },
        {
          question: 'Can you just do the logo?',
          answer: paragraphs(`
Sometimes, and rarely. If the mark genuinely is the problem, we will take it on its own.

More often the mark is fine and the sentence underneath it is not. Drawing a new mark over an unclear proposition produces an expensive version of the same confusion. We will tell you which of the two we think you have before you commit to anything.
`),
        },
        {
          question: 'Do we need to be in Copenhagen or London?',
          answer: paragraphs(`
No. About half our clients are in neither.

We ask for two days in person at the start, because the awkward conversations go better in a room. After that most of it runs on calls and a shared document. We travel for the two days.
`),
        },
        {
          question: 'What happens when it ends?',
          answer: paragraphs(`
You get the files, the rules, and a half-day handover with whoever owns the words and the components after us.

No ongoing licence and no dependency by design. Three in five clients come back, and we would rather that stayed a choice than became a necessity.
`),
        },
      ],
    },
    {
      blockType: 'ctaBand',
      heading: 'Start with the\nproblem, not\nthe *deliverable*.',
      body: 'Tell us what is not landing and we will tell you which of the six it is. That conversation is free and takes about forty minutes.',
      links: [reference('Start a project', contactId), custom('See the work', WORK_INDEX)],
    },
  ],
})
