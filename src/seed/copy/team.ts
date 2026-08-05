/**
 * Lifted verbatim from `.scratch/nextnote-agency-site/seed-copy/team.md`.
 *
 * Bios are pronoun-free by design, so nothing here has to be reconciled if a name
 * changes.
 *
 * `email` is the extra field this file adds: three of these five also get a `/admin`
 * login, and logins live in `users` rather than `team`. `authorUsers` below is the
 * projection the runner uses to create those rows.
 *
 * ⚠️ The email is NOT what makes someone a post author any more. Since ticket 17
 * `posts.author` relates to **`team`** — `users.read` is `authenticated`, so an
 * anonymous reader got a bare id and no byline — and `copy/posts.ts` resolves its
 * `author` name against the `team` rows created from this list. The three `users` rows
 * are now only logins; deleting one would cost a login, not a byline.
 */
export type TeamCopy = {
  name: string
  role: string
  bio: string
  /** Present only for the three who also need a `users` login. */
  email?: string
}

export const teamCopy: TeamCopy[] = [
  {
    name: 'Maren Thygesen',
    role: 'Founder and strategy director',
    email: 'maren@halyard.studio',
    bio: "Started Halyard in 2014, after eleven years in-house spent mostly rewriting other people's decks. Runs the positioning work, which means asking the question the company has been avoiding and then waiting through the silence. Has killed more of the studio's own ideas than any client ever has. Copenhagen, mostly, and a great many trains.",
  },
  {
    name: 'Wren Ashby',
    role: 'Design director',
    bio: 'Leads identity work from London. Draws quickly, deletes faster, and will not present three directions when one of them is right. Twelve years in brand systems before this, four of them inside a company that changed its logo twice and its proposition never. Keeps a folder of marks that should have been left alone.',
  },
  {
    name: 'Tobias Krag',
    role: 'Product design lead',
    bio: 'Designs the interfaces, then sits behind six strangers while they fail to use them. Came from a decade of enterprise software, which is where the conviction about onboarding comes from: a screen that needs a tour is not finished. Prototypes in the browser rather than arguing about it in a meeting.',
  },
  {
    name: 'Halima Sarr',
    role: 'Editorial director',
    email: 'halima@halyard.studio',
    bio: "Writes the sentences everything else has to agree with. Ten years as a subeditor first, which shows: nothing leaves the studio with an adjective doing a noun's job. Runs the naming work and keeps the trademark searches honest. Reads every deliverable aloud before it ships, because the ear catches what the eye forgives.",
  },
  {
    name: 'Frankie Doyle',
    role: 'Design systems lead',
    email: 'frankie@halyard.studio',
    bio: 'Builds the design systems and the sites that run on them. Holds that a system which only documents is advice, and that advice loses to deadlines. Spends most of an engagement making the wrong thing harder to do than the right one. Will ask what happens on the third screen before anything is drawn.',
  },
]

/**
 * The `users` rows. Every collection in this project is authenticated-write only and
 * there is no roles matrix, so any of these can sign into `/admin`.
 *
 * The first entry is the panel login kept from ticket 09's convention; the rest are the
 * three post authors. Passwords come from the environment where set, so a shared dev
 * database can differ from a throwaway one, and default to something obvious otherwise —
 * this is a POC seed, not a production bootstrap.
 */
export type UserCopy = { name: string; email: string }

export const adminUser: UserCopy = {
  name: 'Halyard admin',
  email: process.env.SEED_ADMIN_EMAIL ?? 'dev@payloadcms.com',
}

export const authorUsers: UserCopy[] = teamCopy
  .filter((member): member is TeamCopy & { email: string } => typeof member.email === 'string')
  .map(({ email, name }) => ({ email, name }))

export const seedPassword = process.env.SEED_PASSWORD ?? 'halyard-dev'
