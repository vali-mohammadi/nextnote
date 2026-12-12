# nextnote

[![CI](https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml/badge.svg)](https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml)

An agency website on Next.js 16 and Payload CMS 3, built for a made-up studio called Halyard. Editors build pages from blocks in the admin panel, preview drafts, and publish. The public site is fully prerendered and updates when content is published.

Live: [nextnote-theta.vercel.app](https://nextnote-theta.vercel.app)

## What is in it

- Payload runs inside the Next.js App Router. One app, admin at `/admin`, site at `/`.
- Nine block types (hero, services grid, case studies, FAQ and so on) behind one typed renderer. A block the renderer does not handle is a compile error.
- Drafts and live preview. Preview needs a signed-in editor, so a leaked preview link shows nothing.
- Publishing a page revalidates only the routes that show it.
- A seed script that rebuilds the whole site, and 56 read-only checks that the seeded data is right.
- SQLite locally, so there is nothing to install besides Node. Postgres and Vercel Blob in production.

## Run it

Needs Node 20.9 or newer and pnpm.

```bash
pnpm install
cp .env.example .env
pnpm seed
pnpm dev
```

Then open `http://localhost:3000/admin`. The seed prints the local admin login. `pnpm seed` drops and rebuilds the database every time.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server on port 3000 |
| `pnpm build` and `pnpm start` | Production build and serve |
| `pnpm seed` | Drop, recreate and reseed the database |
| `pnpm verify:seed` | Check the seeded database |
| `pnpm lint` | ESLint |
| `pnpm test:int` and `pnpm test:e2e` | Vitest and Playwright |

## Stack

Next.js 16, React 19, Payload CMS 3, Tailwind CSS 4, TypeScript, SQLite (libSQL) or Postgres, Vercel.

## More detail

[docs/details.md](docs/details.md) has the architecture diagram, the block system, how drafts and revalidation work, the Vercel deployment, and notes on things that went wrong along the way.

## License

MIT. See [LICENSE](LICENSE).
