import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { CaseStudies } from './collections/CaseStudies'
import { Enquiries } from './collections/Enquiries'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Services } from './collections/Services'
import { Team } from './collections/Team'
import { Testimonials } from './collections/Testimonials'
import { Users } from './collections/Users'
import { Footer } from './globals/Footer'
import { Header } from './globals/Header'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  // `Enquiries` is the one collection the public writes to — see its docblock. It sits
  // last among the content collections so the admin sidebar keeps editorial first.
  collections: [Pages, Posts, CaseStudies, Services, Team, Testimonials, Enquiries, Media, Users],
  globals: [Header, Footer],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
    // Drizzle `push` stays at its default (on whenever NODE_ENV !== 'production' and
    // PAYLOAD_MIGRATING !== 'true'). No migrations are generated for this POC, and the
    // two must never be mixed against one local database.
    // `autoIncrement` also stays at its default `false`: a full wipe then resets integer
    // primary keys to 1, which is what makes a reseeded database produce reproducible IDs.
    //
    // busyTimeout: without it (default 0) a second connection fails immediately with
    // SQLITE_BUSY — i.e. `pnpm seed` while `next dev` holds the same file.
    busyTimeout: 5000,
  }),
  sharp,
  // No `jobs` block: enabling `jobs.autoRun` (and `versions.drafts.schedulePublish`,
  // which needs it) would run Payload's internal schedule task, which invokes hooks with
  // no `context` and would throw inside the revalidation hooks — payloadcms/payload#15388.
  plugins: [],
})
