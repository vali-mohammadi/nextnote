/**
 * Lifted verbatim from `.scratch/nextnote-agency-site/seed-copy/posts.md`.
 *
 * `author` is the author's **name**, resolved by the runner to a **`team`** id.
 * `posts.author` related to `users` until ticket 17, which repointed it at `team` so the
 * byline survives an anonymous read (`users.read` is `authenticated`; `team.read` is
 * `anyone`). Maren Thygesen, Halima Sarr and Frankie Doyle still carry a `users` row too
 * — that is their `/admin` login, not their byline. See `copy/team.ts`.
 */
export type PostCopy = {
  title: string
  slug: string
  /** ISO instant. `publishedAt` drives the `/blog` sort, newest first. */
  publishedAt: string
  /** Matches a `team.name`, resolved to an id by the runner. */
  author: string
  excerpt: string
  /** Paragraph-only. Blank line = new paragraph. */
  content: string
}

export const postCopy: PostCopy[] = [
  {
    title: 'Most rebrands solve the wrong problem',
    slug: 'most-rebrands-solve-the-wrong-problem',
    publishedAt: '2025-11-04T09:00:00.000Z',
    author: 'Maren Thygesen',
    excerpt:
      'A company calls about a logo. Nine times out of ten the logo is fine and nobody outside the building can say what the company does. Here is the test we run before anyone opens a sketchbook.',
    content: `
A company calls in March. Sales are flat, the deck looks dated, and the logo was drawn by the founder's brother-in-law in 2011. They want a rebrand. They have a budget for one and a board slide explaining why.

Nine times out of ten the logo is not the problem.

Here is the test we run before anyone opens a sketchbook. We find six people who ought to understand the company already: a customer, a lapsed customer, someone who joined last month, an investor, a channel partner, a recruiter. We ask each of them separately to describe what the company sells, in one sentence. Then we put the six sentences on one page and read them out in the room.

If the six sentences agree, the brand is working and something else is broken. The pricing, the product, the way the sales team qualifies a lead. Redrawing the mark will cost a great deal and change none of it.

If the six sentences disagree, you do not have a design problem. You have a comprehension problem, and it will survive any identity you paste over the top. A new palette on an unclear proposition produces a company that looks confident and still cannot be described to a colleague in a lift.

So why does the wrong problem keep getting solved? Because a rebrand is legible from the inside. It has a start date, a launch, a set of slides, a before and an after. Fixing comprehension looks like nothing at all. The deliverable is a shorter sentence. The visible output is deletion: six value propositions become one, four navigation items disappear, a page count halves. Nobody has ever been promoted for removing two thousand words, which is roughly why the words are still there.

We work the other way round. Positioning first, and only then the question of whether the identity needs to change at all. It usually needs less than the brief assumed. Ostgard came to us for a rebrand and left with the same wordmark they arrived with, an unfashionable one, eighty years old and better than anything we would have drawn. What changed was the homepage, from 2,900 words to 410, and the number of clicks between a visitor and a product specification, from four to one. Enquiries rose 64 per cent over the following six months. The logo had nothing to do with any of it.

None of this means identity work is decorative. Sometimes the mark really is the problem. It collides with a competitor in the same category. It is unreadable at sixteen pixels, which is where most people now meet it. There are three sub-brands and nobody, including the sales team, can explain the difference between them. Those engagements are real and we take them gladly. They are simply rarer than the volume of rebrand invoices in the world would suggest.

If you are weighing one up, run the six-sentence test first. It costs a week and a few awkward conversations. If the sentences agree, spend the budget somewhere it will move something. If they disagree, you have found the actual brief, and it is a better brief than the one you were about to write.
`,
  },
  {
    title: 'What a positioning sentence has to survive',
    slug: 'what-a-positioning-sentence-has-to-survive',
    publishedAt: '2026-02-17T09:00:00.000Z',
    author: 'Halima Sarr',
    excerpt:
      'Most companies have a positioning statement. Fewer have a positioning sentence. A statement is written to be approved; a sentence is written to be used, and the second job is much harder.',
    content: `
Most companies have a positioning statement. Fewer have a positioning sentence. The difference is that a statement is written to be approved and a sentence is written to be used, and the second job is much harder.

A sentence that is going to survive contact with your own company has to pass four tests. We run all four before we hand anything over, and things fail at every stage.

The mouth test. Can a salesperson say it out loud, on a call, without having rehearsed it? Read your current one aloud right now. If you stumble, or if you catch yourself adding "so basically what that means is", the sentence has failed and your team has already quietly replaced it with something better. Go and find out what they say instead. It is usually closer to the truth than the approved version, and it costs nothing.

The competitor test. Print the sentence, take your name off it, and put each of your three closest competitors' names on it in turn. If it is still true, it is not positioning. It is a category description. "We help ambitious teams work smarter" is true of everyone with a website and a pricing page. A sentence no rival could sign is the only kind worth defending.

The deletion test. Strike out every adjective and adverb, then read what is left. Most positioning collapses here, because the adjectives were carrying the whole claim: leading, innovative, seamless, end-to-end. Northwind arrived with six value propositions on one pricing page, all six adjectivally magnificent, not one of them a sentence a stranger could repeat. We ended with one. Trial-to-paid conversion went up 2.4 times, and support stopped receiving tickets that asked, in various polite ways, what the product actually was.

The week test. Tell it to somebody who joined seven days ago, then ask them a week later to tell it back to you. Whatever comes back is your real positioning. If it comes back shorter, keep their version. New starters are the most honest editors in any company, right up to the point where they stop noticing things.

Two more pressures are less about logic and more about weather. A sentence has to survive a bad mood: read in a hostile frame of mind, late on a Friday, by a procurement officer who has no particular reason to like you. And it has to survive a small screen, where it will sit as a single line above the fold without the deck, the room, or the person who wrote it standing next to it.

One more, if you work in more than one language. It has to survive translation into Danish, where half the studio sits, and Danish is unkind to abstraction. Anything that works only as English business vocabulary comes back as nonsense. That is a diagnostic, not a translation problem.

We deleted the word "synergistic" from a healthtech homepage last year. On that page, that was the entire intervention. Sign-ups rose 40 per cent. It is not a story about copywriting. It is a story about a sentence that had never once been said aloud by a human being before it went live.
`,
  },
  {
    title: 'Design systems pay for themselves at the third screen',
    slug: 'design-systems-pay-for-themselves-at-the-third-screen',
    publishedAt: '2026-05-19T09:00:00.000Z',
    author: 'Frankie Doyle',
    excerpt:
      'On the first screen a design system is a straight loss. On the second the arithmetic is still negative. The third screen is where the curve turns, which is also the earliest point at which you should have built one.',
    content: `
A design system does not pay for itself on the screen you build it for. On the first screen it is a straight loss. You are naming things, arguing about a spacing scale, and writing down a rule for a button that currently appears exactly once. A designer working without a system would have finished the screen and gone home.

The second screen is where the arithmetic gets interesting and stays negative. You reuse four components, which feels like a win, and then the fifth one turns out to need different behaviour, and generalising it costs more than drawing both versions would have. Break-even is close. It is not here.

The third screen is where the curve turns, and it turns hard. By then the components you generalised on screen two absorb the new case without argument. The decisions you made once are still made. What you notice is not that drawing got faster, although it did. What you notice is that the conversation got shorter. Nobody reopens the question of what a form label looks like, because that question was closed two screens ago and reopening it would be visible waste.

That is the real return, and it is not a drawing-speed return. A design system is a decision cache. The cost of a decision in a growing product is not the fifteen minutes it takes to make. It is fifteen minutes multiplied by everyone who has to make it again, plus the review each remake triggers, plus the inconsistency that appears when two people decide differently in the same week, plus the eventual audit that finds nine shades of grey and no record of why any of them exist.

Two consequences follow, and both are unpopular.

The first: do not build the system before the third screen exists. A system built from imagined screens encodes imagined problems. It will be beautifully specified and wrong in the places that turn out to matter, and it will be wrong with authority, because it is written down. Build two screens properly, badly coupled, with duplication you can see. The duplication tells you where the components are. Guessing does not.

The second: a system that only documents is not a system. If the rules live in a document a designer may consult, they are advice, and advice loses to deadlines every time. The rules have to live where the work happens, as components you would have to fight to avoid using. The measure of a good system is not how complete its documentation is. It is how annoying it is to do the wrong thing.

There is a version of this that goes too far. Systems that constrain everything produce products where every screen is equally adequate and nothing is ever right, because the one screen that needed to break the grid was not allowed to. Leave an exit, write down what the exit is for, and expect to use it about twice a year.

The common failure is not over-constraint, though. It is a library of thirty components built for a product with four screens, maintained by nobody, forked twice, and quietly abandoned in favour of whatever people were doing anyway. Wait for the third screen. Then build it, and mean it.
`,
  },
]
