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
    /**
     * Live-preview breakpoints, declared ONCE here rather than repeated on the three
     * drafted collections.
     *
     * Payload shallow-merges `{...root.admin.livePreview, ...collection.admin.livePreview}`
     * (`getLivePreviewConfig` in @payloadcms/ui), so a collection that declares only `url`
     * inherits these. Deliberately NO `collections: [...]` key here: live preview is
     * switched on by a collection having its own `admin.livePreview`, and listing
     * collections at the root as well would enable it for entities that have no `url`
     * function and nothing to show.
     *
     * 375 is the design system's stated minimum width, so it earns its place; 768 and
     * 1440 are the tablet and desktop columns the layouts are built against. A
     * "Responsive" (100% × 100%) option is always added by Payload and is not declared.
     */
    livePreview: {
      breakpoints: [
        { name: 'mobile', label: 'Mobile — 375', height: 667, width: 375 },
        { name: 'tablet', label: 'Tablet — 768', height: 1024, width: 768 },
        { name: 'desktop', label: 'Desktop — 1440', height: 900, width: 1440 },
      ],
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
