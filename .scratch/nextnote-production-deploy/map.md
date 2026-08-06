# Map: nextnote production deploy

Label: `wayfinder:map`
Effort slug: `nextnote-production-deploy`
Predecessors: [agency site](../nextnote-agency-site/map.md) · [polish & publish](../nextnote-polish-and-publish/map.md) — both destinations reached. **This effort redraws what both explicitly ruled out of scope**: actually deploying.

## Destination

`nextnote` live and genuinely working at its Vercel production URL — public pages correct, **and the admin usable in production**: log in, edit content, publish, see the live route update; upload an image; submit the contact form; preview a draft. Done when a production QA pass exercises each of those against the deployed site and passes, with the repo still green locally (all prior gates intact).

## Notes

**This effort executes** (same override as its predecessors). Ports are irrelevant here — the target is remote.

**Ground truth at charting:**
- Vercel CLI authed as `kave`, team **`kave-mcdaniels-projects`**. Project **`nextnote`** already exists (production URL `https://nextnote-kave-mcdaniels-projects.vercel.app`), but this repo is **NOT linked** (no `.vercel/`). The failing build is the documented SQLite/local-disk delta, not a bug.
- Vercel project's Node setting reads **24.x**; `package.json` `engines.node` was just pinned to **22.x**. Reconcile deliberately — do not let them silently disagree.
- GitHub remote `vali-mohammadi/nextnote` (private) is a *different* account from the Vercel team. Git-integration deploys may therefore need explicit connecting; CLI deploys sidestep it.

**User decisions at charting (both approved):**
- **Neon via the Vercel marketplace** for Postgres — the user provisions in the dashboard so `DATABASE_URL`/`DATABASE_URL_UNPOOLED` are auto-injected and **no credential is ever handled by an agent**.
- **Vercel Blob** for media, with `clientUploads: true`.

**Credential law for this effort — binding on every agent:**
- **Never** ask the user to paste a secret into chat; **never** type a connection string, token or password into a form or a command. Values arrive via Vercel's own injection.
- `PAYLOAD_SECRET`/`PREVIEW_SECRET` are *new random values this project mints*, not the user's credentials — generating them and setting them through the user's own authed CLI is ordinary deployment work. Do it via `vercel env add` reading from stdin, never echo them into chat, and record only that they were set.
- Anything else that needs a real credential: **stop and hand the user a precise command to run themselves.**

**Standing constraints that still bind** (from the predecessors — all measured, not guessed):
- No `any`/`as`/`!`; `tsc`, `pnpm lint`, `pnpm build` stay clean; local CI mirror stays green.
- The static build is the product: prerendered routes are the precondition for revalidation. Watch for the Postgres swap turning routes dynamic.
- Local dev must keep working on SQLite **or** be deliberately migrated too — decide, don't drift. (`db-postgres` against Neon from a laptop is viable; so is keeping SQLite locally. Pick one and record it; the seed and the tests both depend on the answer.)
- `overrideAccess: false` everywhere; the draft-leak defence must survive the adapter swap.
- Two new dependencies are implied by the user's goal and pre-approved: `@payloadcms/db-postgres`, `@payloadcms/storage-vercel-blob`. **Anything beyond those two still needs asking.**
- **Avoid `@payloadcms/db-vercel-postgres`** — measured in the first effort: it depends on the deprecated `@vercel/postgres`. Payload's own `with-vercel-postgres` template is stale here.

**Skills:** `vercel:vercel-storage`, `vercel:deployments-cicd`, `vercel:env-vars`, `vercel:nextjs`, `plugin:context7:context7` for Payload adapter APIs.

## Decisions so far

- **Neon + Vercel Blob, user-provisioned** — decided at charting; the provisioning route was chosen specifically so agent-handled credentials never enter the picture.

## Not yet specified

- **Whether local development moves to Postgres too, or stays SQLite.** Turns on what the Postgres migration story demands: Payload forbids mixing `push` mode and generated migrations on one database, and SQL isn't portable across dialects. Ticket 01's research settles it.
- **How production gets seeded** — from a laptop against prod env (the README's documented stance) versus a one-off script. Depends on whether the seed's destructive drop is acceptable against a real database.
- **Whether deploys run from git or CLI.** The GitHub account and the Vercel team differ; connecting them may be extra setup the user must authorise.
- **What production QA can actually prove about revalidation.** `x-nextjs-cache` behaves differently behind Vercel's CDN than behind `next start`; the gate-5 method may need rethinking rather than copying.

## Out of scope

- Custom domains, analytics, preview-deployment protection, rolling releases.
- Migrating the *GitHub* repo to the Vercel-linked account, or making it public.
- Any second environment (staging). One production target.
