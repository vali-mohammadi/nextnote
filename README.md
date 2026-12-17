<h1 align="center">nextnote</h1>

<p align="center">
  <b>An agency website on Next.js 16 and Payload CMS 3, for a made-up studio called Halyard.<br>
  Editors build pages from blocks, preview drafts, and publish. A publish revalidates only the routes that show the change.</b><br>
  <sub>Nine block types behind one typed renderer. Add a block config with no component and the build fails.</sub><br>
  <a href="https://nextnote-theta.vercel.app"><b>Live site: nextnote-theta.vercel.app</b></a>
</p>

<p align="center">
  <a href="https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/vali-mohammadi/nextnote/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Node 22" src="https://img.shields.io/badge/node-22-5FA04E?logo=nodedotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="Payload CMS 3" src="https://img.shields.io/badge/Payload%20CMS-3-000000">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

https://github.com/user-attachments/assets/6e0869e0-9cb0-400c-b239-afca04936573

## Try it with your coding agent

Clone the repo, open it in Claude Code or any coding agent, and paste:

```text
Walk me through this repo in 10 minutes. Show real output, not summaries.
1. Read README.md and src/blocks/RenderBlocks.tsx. In 5 sentences: how a page becomes a list
   of blocks, and what stops a block config that has no component.
2. Run `pnpm install`, `cp .env.example .env`, `pnpm seed`, `pnpm verify:seed` (local SQLite only).
3. Read src/app/(frontend)/next/preview/route.ts. Name the two checks a preview link must pass.
4. Read src/hooks/revalidate.ts and say which routes a publish of a case study revalidates.
Don't commit, push, or touch files outside this folder. Never seed a remote database.
```

<details>
<summary>A prompt for product managers</summary>

```text
Explain this repository to me like a product manager, no code, under 300 words: what an editor
can do without a developer, what happens between "publish" and a visitor seeing the change,
who can see a draft and who cannot, and what you would still worry about before a real agency
moves its site onto this. End with three questions to ask the team that built it.
```
</details>

## What it proves

Each line is a property of the code or something measured on a production build. Details and the reasoning are in [docs/details.md](docs/details.md).

| Claim | Evidence |
|---|---|
| Nine block types, one renderer | `RenderBlocks` switches on the generated `blockType`. A config without a component is a compile error, not a blank section |
| All 9 public routes are prerendered | Six static routes plus `/services/[slug]`, `/work/[slug]`, `/blog/[slug]` through `generateStaticParams`. Only `/admin`, `/api` and the two preview handlers are dynamic |
| Publish revalidates only the routes that show it | Measured on `pnpm build && pnpm start`: `HIT`, publish, `MISS` with the new content, `HIT`. Renaming a team member leaves posts by other authors at `HIT` |
| A leaked preview link shows nothing | Draft mode needs the preview secret and a signed-in editor. Without a session the route answers 403 `You are not allowed to preview this page` |
| The seeded data is checked | 56 read-only assertions in `pnpm verify:seed`: document counts, the sha256 of every generated image, and what an anonymous reader can and cannot see |
| The pipeline passes on `main` | CI runs lint, typecheck, seed, build, `verify:seed` and the integration tests. Green at `d6cf946`, 12 December 2026 |

- **The block list is a type, not a convention.** Add a tenth block and `pnpm payload generate:types` makes the build fail until `RenderBlocks` handles it.
- **Drafts cannot leak through the Local API.** Every read runs with `overrideAccess: false` and the real user. A forged `__prerender_bypass` cookie alone gets a 404 on a draft.
- **Revalidation was measured on a real build.** `pnpm dev` has no route cache, so "republishing updates the route" passes there for the wrong reason.

## What happened

From the video: one editor, one page, start to finish.

| Step | |
|---|---|
| **1. Build** | In `/admin`, the page's `layout` is an ordered list of blocks. *Add Layout* offers the nine block types: `hero`, `logoCloud`, `servicesGrid`, `caseStudyShowcase`, `testimonialSlider`, `statsBand`, `twoColumnText`, `faq`, `ctaBand`. |
| **2. Preview** | A draft save refreshes the live preview iframe with the draft content, at 375, 768 and 1440 px. |
| **3. Publish** | The `afterChange` hook calls `revalidatePath`. The home page is rendered again on the next request and served from cache after that. `/` is not hardcoded: it renders the page with slug `home`. |
| **4. The leak** | The preview URL is pasted into a browser with no editor session. The response is 403: `You are not allowed to preview this page`. |

## How it works

```mermaid
flowchart LR
    edit["Edit a page in /admin"] --> layout["pages.layout: ordered list of blocks"]
    layout --> gen["pnpm payload generate:types"]
    gen --> union["Page type: layout is a union on blockType"]
    union --> rb["RenderBlocks: exhaustive switch on blockType"]
    rb --> comps["9 block components render"]
    rb -.->|"config without a component"| err["Compile error, never a blank section"]
```

- **One app.** Payload runs inside the Next.js App Router. `/admin` and `/api` are one route group, the public site is another.
- **Drafts and versions** on `pages`, `posts` and `caseStudies`. A publish is gated on `_status: published`, so a draft save never touches a public route. A slug change revalidates the old path too.
- **Preview has two gates.** `PREVIEW_SECRET` is a cheap handshake, not a credential. The real gate is `payload.auth`, which needs a live session. Redirect targets must be relative paths, so `//evil.com` is refused.
- **Access.** Anonymous reads of drafts are filtered to published content. Post bylines come from `team`, not `users`, so no email or password hash is ever near a public read.
- **Production.** Postgres and Vercel Blob. Locally it is SQLite, so nothing needs installing besides Node.

## Run it

Needs Node 22 and pnpm 11. No database to install:

```bash
git clone https://github.com/vali-mohammadi/nextnote && cd nextnote
pnpm install
cp .env.example .env
pnpm seed          # drops and rebuilds the local database, every time
pnpm dev           # http://localhost:3000/admin, the seed prints the local admin login
pnpm verify:seed   # 56 read-only checks on the seeded data
```

`pnpm seed` refuses a remote database unless you pass `SEED_ADMIN_EMAIL` and `SEED_PASSWORD`. The local default login is public, so it is for a local SQLite file only. To test revalidation, use `pnpm build && pnpm start` and watch the `x-nextjs-cache` header.

<details>
<summary>All scripts</summary>

| Script | What it does |
|---|---|
| `pnpm dev` | Dev server on port 3000 |
| `pnpm build` and `pnpm start` | Production build and serve |
| `pnpm seed` | Drop, recreate and reseed the database |
| `pnpm verify:seed` | 56 read-only checks on the seeded database |
| `pnpm payload generate:types` | Regenerate `src/payload-types.ts` after every schema change |
| `pnpm lint` | ESLint 9 flat config |
| `pnpm test:int` and `pnpm test:e2e` | Vitest and Playwright |
</details>

## Known gaps

- **It is a demo site.** Halyard is made up. The 51 seeded documents are placeholder copy, and the seeded images are SVG gradients generated from the site palette. The film behind every page is one hosted video.
- **CI does not run the Playwright tests.** It runs lint, typecheck, seed, build, `verify:seed` and the integration tests. The cache `HIT` and `MISS` check was measured on a production build, not in CI.
- **The preview secret is not a secret.** It sits in the Preview button's link, so every admin user's browser has it. The session check is what protects drafts.
- **The seed is destructive.** It drops every table. It has a guard for remote databases, and an earlier reseed once left a production admin on the documented local login for a short time.
- **One dev-only console error** can appear on a cold `/admin` load under `pnpm dev`. It does not appear on a production build.
- **Files over 4.5 MB** need `clientUploads: true` with Vercel Blob. Without it the platform returns 413 before Payload runs.

Building a site on Payload and Next.js? [Open an issue](https://github.com/vali-mohammadi/nextnote/issues/new/choose).

<details>
<summary>Repo layout</summary>

| Folder | Contents |
|---|---|
| [`src/blocks/`](src/blocks/) | The nine blocks, each with its Payload config beside its React component, and `RenderBlocks` |
| [`src/collections/`](src/collections/) | Pages, posts, case studies, services, team, testimonials, media, enquiries, users |
| [`src/hooks/`](src/hooks/) | Revalidation hooks |
| [`src/access/`](src/access/) | Access rules, including published-or-authenticated |
| [`src/app/`](src/app/) | The `(payload)` admin and `(frontend)` site route groups, and the preview handlers |
| [`src/seed/`](src/seed/) | The seed and its 56 checks |
| [`tests/`](tests/) | Integration tests (Vitest) and end-to-end tests (Playwright) |
| [`docs/`](docs/) | Architecture, block system, drafts and revalidation, Vercel deployment, field notes |
</details>

## Follow Agent Deployed

Agent Deployed simulates one piece of a real company, then solves its problem with AI agents.

<p>
  <a href="https://www.youtube.com/@AgentDeployed"><img alt="YouTube" src="https://img.shields.io/badge/YouTube-Agent%20Deployed-FF0000?logo=youtube&logoColor=white"></a>
  <a href="https://www.instagram.com/agentdeployed/"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-Agent%20Deployed-E4405F?logo=instagram&logoColor=white"></a>
  <a href="https://www.linkedin.com/in/vali-mohammadi/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-Vali%20Mohammadi-0A66C2?logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI%2BPHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0yMC40NDcgMjAuNDUyaC0zLjU1NHYtNS41NjljMC0xLjMyOC0uMDI3LTMuMDM3LTEuODUyLTMuMDM3LTEuODUzIDAtMi4xMzYgMS40NDUtMi4xMzYgMi45Mzl2NS42NjdIOS4zNTFWOWgzLjQxNHYxLjU2MWguMDQ2Yy40NzctLjkgMS42MzctMS44NSAzLjM3LTEuODUgMy42MDEgMCA0LjI2NyAyLjM3IDQuMjY3IDUuNDU1djYuMjg2ek01LjMzNyA3LjQzM2MtMS4xNDQgMC0yLjA2My0uOTI2LTIuMDYzLTIuMDY1IDAtMS4xMzguOTItMi4wNjMgMi4wNjMtMi4wNjMgMS4xNCAwIDIuMDY0LjkyNSAyLjA2NCAyLjA2MyAwIDEuMTM5LS45MjUgMi4wNjUtMi4wNjQgMi4wNjV6bTEuNzgyIDEzLjAxOUgzLjU1NVY5aDMuNTY0djExLjQ1MnpNMjIuMjI1IDBIMS43NzFDLjc5MiAwIDAgLjc3NCAwIDEuNzI5djIwLjU0MkMwIDIzLjIyNy43OTIgMjQgMS43NzEgMjRoMjAuNDUxQzIzLjIgMjQgMjQgMjMuMjI3IDI0IDIyLjI3MVYxLjcyOUMyNCAuNzc0IDIzLjIgMCAyMi4yMjIgMGguMDAzeiIvPjwvc3ZnPg%3D%3D"></a>
</p>

## Licence

MIT. See [LICENSE](LICENSE). To cite this work, use [CITATION.cff](CITATION.cff).

Built on [Next.js](https://github.com/vercel/next.js), [Payload CMS](https://github.com/payloadcms/payload), React and Tailwind CSS.
