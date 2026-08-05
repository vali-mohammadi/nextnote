/**
 * Lifted verbatim from `.scratch/nextnote-agency-site/seed-copy/testimonials.md`.
 *
 * One per published case study. Every quote carries a reservation on purpose — four
 * uniformly glowing quotes read as invented, and the studio's whole claim is that it says
 * the unflattering thing.
 *
 * `caseStudySlug` is resolved to an id by the runner, which is why case studies are
 * seeded first.
 */
export type TestimonialCopy = {
  quote: string
  authorName: string
  authorRole: string
  company: string
  caseStudySlug: string
}

export const testimonialCopy: TestimonialCopy[] = [
  {
    quote:
      "They deleted two thirds of our website and I argued about nearly all of it. I was wrong about most of that. What settled it was watching a procurement engineer find a spec sheet in one click, on a phone, in a car park, without ringing us first. The new photography still isn't quite how I would have it.",
    authorName: 'Henrik Dalgaard',
    authorRole: 'Managing director',
    company: 'Ostgard',
    caseStudySlug: 'ostgard',
  },
  {
    quote:
      'The first presentation was one sentence on one slide and I genuinely thought we had been short-changed. It took me a fortnight to understand that the sentence was the expensive part. Conversion has more than doubled since. They are not the cheapest studio we spoke to and they made no attempt to pretend otherwise.',
    authorName: 'Claire Nwosu',
    authorRole: 'VP product',
    company: 'Northwind',
    caseStudySlug: 'northwind',
  },
  {
    quote:
      'Eleven weeks of research before anybody drew anything is a difficult thing to defend to a board, and I had to defend it twice. Then we started winning tenders we had been losing on price, because we were finally selling the thing we actually do. I would still like that first phase to be shorter.',
    authorName: 'Rob Feeney',
    authorRole: 'Commercial director',
    company: 'Harbor',
    caseStudySlug: 'harbor',
  },
  {
    quote:
      'We asked for a rebrand. They told us the problem was two paragraphs on the homepage and one field in the sign-up form, and that we would not need most of the budget. Nobody has ever tried to sell me less. Sign-ups are up 40 per cent and I remain faintly annoyed about how small the fix turned out to be.',
    authorName: 'Asha Iyer',
    authorRole: 'Chief executive',
    company: 'Meridian',
    caseStudySlug: 'meridian',
  },
]
