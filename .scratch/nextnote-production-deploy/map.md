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

- [Deploy, migrate and seed production](issues/03-task-deploy-and-seed-production.md) — **BLOCKED, correctly refusing to call itself resolved.** Neon's schema **is** migrated (batch 1, 803 ms, via Vercel's own build injection — the one sanctioned credential channel), production is deployed and green at `9c8631e`, every route shape is right, Node 22.x overrode the dashboard, and the Blob token loaded clean. **But production is wrong and unreachable**: `generateStaticParams` returned **zero** paths (14 static pages generated, 27 expected) — the exact green-build-over-an-empty-database failure the ticket was sent to hunt, proven not to be a log artifact by timestamps (schema created 22:44:09, params ran 22:45:08, nothing seeded between) — and every route 302s to **Vercel SSO**. **Root blocker, established from the Vercel CLI's own source rather than guessed: the team enforces `sensitiveEnvironmentVariablePolicy: 'on'`, which makes every Production/Preview variable write-only — the API returns them to nobody, including the account owner.** Not an auth failure: plain-typed vars pulled back fine in the same request. So `vercel env pull` and `vercel env run` both yield empty strings and no agent can seed from this machine. Two good judgement calls: it did **not** run a redundant `vercel deploy --prod` (same tree, same commit, same empty DB — a second identical wrong deploy), and it **deleted** the blank pulled env file after *measuring* that an empty-string `DATABASE_URL` in the top-priority file suppresses `.env`'s real one and would have broken every local production-mode command. Also corrected the map: git integration **is** connected, so a push to `main` redeploys production.
- [The Postgres + Vercel migration path, exactly](issues/01-research-postgres-migration-path.md) — resolved from **installed source, not docs**. Headline: **`payload migrate:create` needs no live database** (two independent source proofs), so the initial migration is generated, reviewed and committed before Neon is touched — this reordered the whole effort. **Local stays SQLite** via a conditional adapter, because the push/migrate prohibition is enforced by a `batch: -1` row *inside the pushed database*, invisible across dialects. Two data-destroying traps found: `PAYLOAD_DROP_DATABASE=true` on Postgres is `DROP SCHEMA public CASCADE` (no transaction, no prompt, takes `payload_migrations` with it) and the seed set it unconditionally; and a plain seed against Neon writes the `batch: -1` marker, after which the build's `payload migrate` hits a non-TTY prompt and **exits 0 without migrating** — a green deploy over an unmigrated schema. Build command must be `payload migrate && next build`, never seeding in a build. Confirmed the first effort's two priors (`db-vercel-postgres` still carries the deprecated `@vercel/postgres`; the Blob plugin self-disables without a token) and corrected its Node recommendation to 22.x.
- [The migration: conditional adapter, Blob plugin, initial migration](issues/02-task-postgres-blob-migration.md) — resolved, **local behaviourally identical throughout**. Conditional adapter keyed on the URL scheme, annotated to the supertype because the two adapters' module augmentations are mutually incompatible — **no `as`**. Blob plugin added unconditionally (it self-disables), and re-running `migrate:create` with it enabled returned "No schema changes detected", *proving* one migration serves both worlds rather than assuming it. **The guard is better than specified**: on a non-`file:` URL without `SEED_ALLOW_REMOTE` it throws; *with* the flag it seeds but keeps the drop permanently disarmed and sets `PAYLOAD_MIGRATING=true` — which makes the build-poisoning unreachable from the seed regardless of `NODE_ENV`, instead of depending on an operator remembering a prefix. Build script named **`vercel-build`, not `ci`** — a local `pnpm run ci` would have pointed `payload migrate` at a `file:` database, the exact mixing Payload forbids. Independently re-verified here: guard refuses at exit 1, lint 0, tsc clean, 56/56, migration SQL inspected (63 tables, 42 `serial` PKs so ids stay numbers, symmetric `down()`, zero SQLite-isms).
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
