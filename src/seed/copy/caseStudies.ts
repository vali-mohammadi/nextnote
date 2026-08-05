import type { CaseStudy } from '../../payload-types'

/**
 * Lifted verbatim from `.scratch/nextnote-agency-site/seed-copy/case-studies.md`.
 *
 * Five entries: four published, one (`sundgren`) left as a draft so draft mode has
 * something to prove. `relatedServices` is given as service **titles** and resolved to
 * ids by the runner, which keeps this file free of database concerns.
 */
export type CaseStudyCopy = {
  clientName: string
  slug: string
  order: number
  industry: string
  summary: string
  status: NonNullable<CaseStudy['_status']>
  /** Exactly three, enforced by `minRows`/`maxRows` on the shared metric array. */
  results: { label: string; value: string }[]
  /** Service titles, resolved to ids by the runner. */
  relatedServices: string[]
  /** Paragraph-only. Blank line = new paragraph. */
  body: string
}

export const caseStudyCopy: CaseStudyCopy[] = [
  {
    clientName: 'Ostgard',
    slug: 'ostgard',
    order: 1,
    industry: 'Industrial',
    summary:
      "Eighty years of hand-finished engineering, hidden behind a website organised around the company's own org chart. We kept the wordmark and deleted almost everything else.",
    status: 'published',
    results: [
      { label: 'Enquiries, first six months', value: '+64%' },
      { label: 'Words on the homepage', value: '2,900 → 410' },
      { label: 'Clicks to a product specification', value: '4 → 1' },
    ],
    relatedServices: ['Positioning', 'Brand identity', 'Websites'],
    body: `
Ostgard has made hydraulic manifolds in the same workshop since 1946. Tolerances held to a thousandth of a millimetre, seals lapped by hand, four generations of people who can hear when a machine is wrong. None of that was on the website.

What was on the website was 340 pages arranged around Ostgard's internal divisions, which no customer has ever needed to know about. The one job a visitor actually arrived to do, find a specification for a part and check whether it fits, took four clicks and a guess. Procurement engineers were giving up and ringing competitors who published a PDF.

The craft was there, technically. It sat on a page called Our Values, three clicks deep, described entirely in adjectives: precision, dedication, quality. Adjectives are what you write when you have not been told the number. The number, in this case, was one thousandth of a millimetre, and it was more persuasive than every word on the page.

We did not touch the wordmark. It was drawn in 1958, it is unfashionable, and it is better than anything we would have produced. The brief said rebrand and the honest answer was that the mark had outlived three competitors and would outlive us.

Instead we reorganised the site around the one job, made specification sheets first-class pages that a search engine can find and a phone can read, and cut the homepage from 2,900 words to 410. We sent a photographer to the workshop for two days and threw away the stock photography of people shaking hands.

Enquiries rose 64 per cent over the following six months. The most common thing new customers now say on a first call is that they found the spec sheet themselves.
`,
  },
  {
    clientName: 'Northwind',
    slug: 'northwind',
    order: 2,
    industry: 'Fintech',
    summary:
      'Six value propositions, one per funding round, all on the same pricing page. We got it down to one sentence and the trial funnel stopped leaking.',
    status: 'published',
    results: [
      { label: 'Trial-to-paid conversion', value: '2.4×' },
      { label: 'Value propositions on the pricing page', value: '6 → 1' },
      { label: 'Tickets asking what the product does', value: '−71%' },
    ],
    relatedServices: ['Positioning', 'Product design', 'Websites'],
    body: `
Northwind reconciles card payments for finance teams at mid-market retailers. It does this well, quickly, and with less configuration than anything else on the market. That is one sentence, and it took eleven days to arrive at.

Before us, the pricing page carried six. Each had been added at a funding round, by a different person, none of whom had removed the previous one. Reconciliation. Cash visibility. Finance automation. Real-time treasury. An operating system for money. And, near the bottom, in smaller type, an accurate description of the product.

The cost was measurable. Trial sign-ups were healthy and conversion was not, because people arrived expecting six different products and found one. Support was fielding a steady volume of tickets that, stripped of politeness, asked what the software was for. The sales team had solved the problem privately by ignoring the website and saying something clearer on calls. Nobody had written that down.

So we wrote it down. We interviewed nine customers and asked what they had bought, not what they had been sold, and the answers converged fast. We rewrote the pricing page around the single claim, deleted the other five, and reworked the first-run experience so the product demonstrated the sentence within about ninety seconds instead of asserting it.

The two hardest conversations were internal, not customer-facing. Two of the deleted propositions belonged to people still at the company, and one of them was right about the future, just five years early. We put it in the roadmap document where it belongs, rather than on the page a stranger reads first.

Trial-to-paid conversion went up 2.4 times. Those support tickets fell by 71 per cent.
`,
  },
  {
    clientName: 'Harbor',
    slug: 'harbor',
    order: 3,
    industry: 'Logistics',
    summary:
      'Eleven weeks on the category before we drew anything. Harbor was losing tenders on price because it was selling the wrong thing accurately.',
    status: 'published',
    results: [
      { label: 'Win rate on competitive tenders', value: '+38%' },
      { label: 'Weeks of category research before the first sketch', value: '11' },
      { label: 'Average contract value', value: '£2.1m' },
    ],
    relatedServices: ['Positioning', 'Brand identity', 'Websites'],
    body: `
Harbor moves freight across the North Sea and, until recently, kept losing tenders to firms quoting less. The brief we were sent asked for a refreshed identity that would make Harbor look like a premium operator. We spent eleven weeks establishing that the identity was not the reason anyone was losing.

Eleven weeks is a long time to charge for research and it was a hard thing for Harbor's commercial director to defend to a board. Twice. What it bought was the finding: Harbor's customers were not buying freight movement. Freight movement is a commodity and price is the correct way to buy a commodity. They were buying the absence of a phone call at two in the morning. Harbor is unusually good at absorbing the failures that make that call happen, and its tender responses never mentioned this, because internally it was considered ordinary.

Once the category is drawn as reliability rather than haulage, the whole apparatus changes shape. Tender responses lead with incident data instead of route maps. The identity got quieter, not louder, because looking premium was never the goal and looking dependable is a different job. We rewrote the boilerplate that fifteen years of proposals had been inheriting, and built a site that a shipping manager can read on a phone in a yard.

Harbor still loses tenders. It loses them to firms that are genuinely cheaper, to buyers who genuinely want the cheapest option, and that is now a decision rather than an accident. Win rate on the tenders it does contest is up 38 per cent, and average contract value sits at £2.1m against £1.4m before.
`,
  },
  {
    clientName: 'Meridian',
    slug: 'meridian',
    order: 4,
    industry: 'Healthtech',
    summary:
      'A referral tool for community clinics, with a homepage written for investors. We deleted the word "synergistic" and sign-ups went up.',
    status: 'published',
    results: [
      { label: 'Sign-ups', value: '+40%' },
      { label: 'Instances of "synergistic" remaining', value: '0' },
      { label: 'Reading age of the homepage', value: '17 → 12' },
    ],
    relatedServices: ['Positioning', 'Product design', 'Websites'],
    body: `
Meridian routes patient referrals between GP surgeries and community clinics. The people who choose whether to adopt it are practice managers, who are busy, sceptical, and reading on a shared desktop between appointments. The homepage they landed on had been written for a Series A.

It described a synergistic care-coordination platform unlocking system-wide efficiencies. Every word of that is defensible in a board meeting and none of it survives a practice manager with four minutes. We measured the reading age of the page at around seventeen. The audience is university-educated and has no time, which is not the same audience as university-educated and curious.

The intervention on the homepage was almost entirely subtraction. We deleted the word synergistic, along with platform, unlock and ecosystem, and replaced the opening paragraph with what the software does: it sends a referral to the right clinic and tells you when it arrives. Reading age came down to about twelve. Nothing was dumbed down; the specifics went up, because once the abstractions were gone there was room for the actual numbers.

We also changed the sign-up flow, which had asked for a practice code that most practice managers do not know by heart and had no way to look up. That single field was costing more than the copy was.

Sign-ups rose 40 per cent. The clinical claims were reviewed properly, by people qualified to review them, and several of our first drafts came back correctly rejected. Meridian's chief executive remains mildly irritated that the fix was this small. We think that is the right response.
`,
  },
  {
    // The draft. Everything about draft mode is tested against this one document, so it
    // must stay unpublished — see `src/seed/verify.ts`.
    clientName: 'Sundgren',
    slug: 'sundgren',
    order: 5,
    industry: 'Renewable energy',
    summary:
      'A heat-pump installer network trading under four names in three countries. Naming and identity work, in progress.',
    status: 'draft',
    results: [
      { label: 'Names tested with installers', value: '34' },
      { label: 'Survivors of the legal search', value: '3' },
      { label: 'Weeks to a filed trademark', value: '7' },
    ],
    relatedServices: ['Naming', 'Brand identity'],
    body: `
Sundgren installs and services domestic heat pumps through a network of 240 engineers across Denmark, Sweden and northern Germany. It grew by acquiring five regional firms, and it is still trading under four of their names. A homeowner in Malmö and a homeowner in Aarhus can buy the same service, from the same company, with the same engineers, and have no way of knowing they are the same company.

The immediate cost is trust. Heat pumps are a large, unfamiliar purchase, and homeowners research them for months before ringing anyone. Four names means four thin reputations and four sets of reviews, none of them reaching the threshold where a search result looks like an established firm.

The less obvious cost is internal. Engineers describe themselves by the acquired brand they joined, which is loyal and understandable, and it means a customer in one region cannot be handed to a van in another without a confusing explanation.

We are eleven weeks into a naming and identity engagement. Thirty-four candidate names went to installers rather than to a marketing committee, on the grounds that the name has to be said out loud in a doorway forty times a week. Three survived the trademark search across all three markets, and one is now filed.

The harder half is the transition. Retiring a regional name that has been on a van for nineteen years is a conversation with people, not a design decision, and it is the part of this project most likely to go wrong.

This case study is not finished. Neither is the work.
`,
  },
]
