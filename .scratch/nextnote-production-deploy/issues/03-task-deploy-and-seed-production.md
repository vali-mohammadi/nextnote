# Deploy, migrate and seed production

Type: task
Status: blocked
Blocked by: 02; **now also blocked on the user** — Production env vars are `type: sensitive` and
therefore unreadable, so the seed cannot be run from an agent's machine; and Deployment Protection
puts the whole production site behind Vercel SSO. See `## Answer` for the two exact commands the user
must run and the one settings decision they must make.
Parent: [Map: nextnote production deploy](../map.md)

## Question

Nothing to decide — get a green deploy with populated content.

Environment is already provisioned and verified: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`, `NEXT_PUBLIC_SERVER_URL` all exist on the Vercel project `nextnote` (team `kave-mcdaniels-projects`), and the repo is linked.

1. **Order matters** and research established why: a migrated-but-empty database prerenders **zero** paths and still goes green — a silent failure. So: run migrations against Neon → **seed production from this machine** → *then* deploy, so `generateStaticParams` finds content.
2. Pull production env to **`.env.production.local`** (never `.env.local` — it outranks `.env` in dev and would hijack local work). It is gitignored; confirm before writing.
3. Seed production **without the destructive drop** — the schema comes from migrations, the data from the seed. Prove the guard from ticket 02 is doing its job rather than being bypassed.
4. `vercel deploy --prod`. Watch the build log: migrations should run in the build too (idempotent), and the route table should show prerendered paths, not zeros.
5. **Verify the deployed build's route table** — if `generateStaticParams` returned `[]`, the deploy is green and wrong. That is the failure mode to hunt.
6. Report the production URL and the build log's route summary.

**Credential law**: values come from Vercel's own injection and `vercel env pull`. Never print a secret, never paste one into a command line that gets echoed. If something needs a credential you cannot obtain this way, stop and hand the user a command.

**Owns:** `.env.production.local` (gitignored), deployment actions, this ticket file. Code is READ-ONLY — a code defect here is reported, not fixed. No git commands.

---

## Progress log

Banked incrementally. HEAD at claim: `9c8631e`, clean tree on `main`.

### Step 0 — pre-flight (done)

- **`.env.production.local` is gitignored, confirmed BEFORE writing it.** `git check-ignore -v` →
  `.gitignore:55:.env*	.env.production.local`. (`.env*.local` on line 40 covers it a second time.)
  Read-only git inspection only — no mutating git command run at any point in this ticket.
- **`.env.local` still holds only `VERCEL_OIDC_TOKEN`** — verified by key-name grep, no value read.
  No `DATABASE_URL` in it, so the conditional adapter still resolves to SQLite for every local
  command. The research's ⛔ live hazard remains defused.
- `.vercel/project.json` present: `projectName: "nextnote"`, `orgId: team_nu7KcWYr3oiE3gTntfUTdSZb`.
  `vercel link` skipped as instructed.

### Step 1 — `vercel env pull .env.production.local` (done, but see the BLOCKER)

```
$ vercel env pull .env.production.local --environment=production --yes
> Downloading `production` environment variables for kave-mcdaniels-projects/nextnote
✓ Created         .env.production.local file
```

Scope confirmed as `kave-mcdaniels-projects/nextnote`. After writing:
`git status --porcelain` lists **only this ticket file** — `.env.production.local` does not appear,
and `git check-ignore -v` still resolves it to `.gitignore:55:.env*`. Filename is
`.env.production.local`; `.env.local` was **not** written or modified.

Precedence re-verified from `@next/env` source rather than assumed
(`node_modules/.pnpm/@next+env@15.5.22/.../dist/index.js`): the file list is
`` [`.env.${mode}.local`, mode!=='test' && '.env.local', `.env.${mode}`, '.env'] `` with
`mode = NODE_ENV==='test' ? 'test' : dev ? 'development' : 'production'`, and `processEnv` assigns a
key only `if (typeof u[t]==='undefined' && typeof l[t]==='undefined')` — **first file wins, and a real
`process.env` entry beats every file.** So `NODE_ENV=production` ⇒ `.env.production.local` outranks
`.env`, and a bare `pnpm seed` (development mode) never sees it. The filename choice is sound.

### ⛔ BLOCKER — every secret pulls back as an empty string

The pulled file parses, but **all six required variables have zero-length values.** Classified by
value length, no value read or printed:

| | |
| --- | --- |
| **EMPTY (34)** | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`, `NEXT_PUBLIC_SERVER_URL`, all `PG*`, all `POSTGRES_*`, `NEON_*`, `VITE_NEON_AUTH_URL`, and the `VERCEL_GIT_*` set |
| **FILLED (11)** | `BLOB_STORE_ID`, `BLOB_WEBHOOK_PUBLIC_KEY`, `VERCEL`, `VERCEL_ENV`, `VERCEL_TARGET_ENV`, `VERCEL_OIDC_TOKEN`, `NX_DAEMON`, `TURBO_*` |

`vercel env run -e production -- …` was tried as an alternative injection channel and is **equally
blank** — the only non-empty values in that run came from the local `.env`, which `env run` also
loads. (Worth knowing on its own: `vercel env run` is *not* a clean production environment; it layers
Vercel's values over `.env.local` and `.env`.)

**Cause, established from the Vercel CLI's own source** (`/opt/homebrew/lib/node_modules/vercel/dist`,
CLI 54.21.1) rather than guessed:

- The CLI contains **no decryption code at all** (`decrypted`, `revealed`, `getDecryptedEnv` are all
  absent from `dist/`). It writes whatever `value` the API hands back — so the API is withholding
  these values, the CLI is not mangling them.
- `commands/env/index.js` reads a **team-level policy**:
  `policyOn = team?.sensitiveEnvironmentVariablePolicy === 'on'`, and
  `resolveFinalType()` → `if (isSensitive || opts.forceSensitive || opts.policyOn) return 'sensitive'`
  for any variable **not** targeting Development. Its own error copy: *"Your team requires sensitive
  Environment Variables for Production and Preview."*
- `type: 'sensitive'` values are **write-only by design** — the API never returns them to anyone,
  including the account owner. There is no CLI flag, and no `vercel env pull` invocation, that reveals
  them.
- The `env ls` table is **not** diagnostic here: its value column prints the literal `"Encrypted"` as
  the fallback for *anything* that isn't `plain`/`system`, so `sensitive` renders as "Encrypted" too.

**This is not an auth or scope failure** — the plain-typed `BLOB_STORE_ID` and
`BLOB_WEBHOOK_PUBLIC_KEY` pulled back with real values in the same request. The split is exactly
plain ⇒ readable, sensitive ⇒ blank.

**Consequence under the credential law:** steps 2 (migrate from this machine) and 3 (seed from this
machine) cannot be performed. There is no sanctioned channel that yields `DATABASE_URL` here, and
`vercel env pull` — the one channel the law names — has been tried and fails. Escalating to the user
rather than working around it.

### Step 1b — the pulled file was deleted, and why

The all-blank `.env.production.local` is not merely useless, it is **actively harmful**, and this was
measured rather than reasoned about:

```
WITH  .env.production.local   NODE_ENV=production ⇒ DATABASE_URL = ""              (len 0)
WITHOUT                       NODE_ENV=production ⇒ DATABASE_URL = file:./nextnote.db (len 18)
```

Because `processEnv` skips a key only when it is `undefined`, an **empty-string** `DATABASE_URL` in
the highest-priority file still counts as "set" and therefore **suppresses `.env`'s `file:` URL**.
Every production-mode local command — `pnpm build`, `pnpm start`, `pnpm test:e2e` — would have got
`sqliteAdapter({ client: { url: '' } })` and died. That is a new break in the standing "repo stays
green locally" gate, caused by the pull.

So the file was **removed**. `ls .env*` is back to `.env`, `.env.example`, `.env.local`, and
`git status --porcelain` shows only this ticket file. Re-pulling is pointless until the sensitive
policy changes — it will produce the same blanks and the same breakage.

### Step 2 — migrate Neon: **already done, by Vercel's own build**

`vercel ls` showed a **Ready** production deployment from 8 minutes before this ticket started, at
**the exact commit that is HEAD here (`9c8631e`)**. Its build log is the migrate output the ticket
asked for — produced through the one channel the credential law does sanction, Vercel's injection:

```
2026-08-06T22:44:02.468Z  Running "pnpm run vercel-build"
2026-08-06T22:44:03.316Z  $ cross-env NODE_OPTIONS=--no-deprecation payload migrate && pnpm run build
2026-08-06T22:44:08.211Z  [22:44:08] INFO: Reading migration files from /vercel/path0/src/migrations
2026-08-06T22:44:08.314Z  [22:44:08] INFO: Migrating: 20260806_223349_initial
2026-08-06T22:44:09.096Z  [22:44:09] INFO: Migrated:  20260806_223349_initial (803ms)
2026-08-06T22:44:09.126Z  [22:44:09] INFO: Done.
```

**Neon is migrated, batch 1, cleanly.** And the `batch: -1` hazard did not fire: the dev-push prompt
prints a distinctive "you've run Payload in dev mode…" message before its `process.exit(0)`, and no
such text appears — `payload migrate` did real work and then `&&` proceeded. Nothing has ever
dev-pushed this database.

`ticket 02 §8.5` asked for `migrate:status` confirmation. **That needs the credential and cannot be
run from here** — the build log above is the substitute evidence, and it is stronger for the specific
question (it shows the migration *applying*, not just a table state).

Two incidental facts from the same log, both correcting the map:

- **Git integration IS connected.** `Cloning github.com/vali-mohammadi/nextnote (Branch: main,
  Commit: 9c8631e)`. The map assumed the `vali-mohammadi` ↔ `kave-mcdaniels-projects` account split
  would require explicit connecting; it does not. **A push to `main` triggers a production deploy.**
- **The Node reconciliation works as researched**, and Vercel says so out loud:
  `Warning: Due to "engines": { "node": "22.x" } … the Node.js Version defined in your Project
  Settings ("24.x") will not apply, Node.js Version "22.x" will be used instead.` The dashboard is
  still lying and should still be set to 22.x (cosmetic).

### Step 3 — seed production: **BLOCKED**

Cannot run. The seed needs `DATABASE_URL` **and** `BLOB_READ_WRITE_TOKEN`, both unreadable.
Guard re-read at `src/seed/index.ts:106-162` and it is exactly as ticket 02 documented — the refusal
branch, the `PAYLOAD_MIGRATING=true` remote branch, no drop. Nothing was bypassed because nothing was
attempted: **no connection to Neon was ever opened from this machine.**

### Steps 4+5 — the deploy, and the failure the ticket sent me to hunt: **FOUND**

No new deploy was run. A deploy from here would upload the same tree at the same commit and, against
the same empty database, produce a byte-identical wrong result — a second green-and-wrong deployment
whose evidence already exists. Per the ticket's own instruction ("if it shows zero, stop and report —
do not paper over it"), I stopped.

**The route table from the Ready build, verbatim:**

```
2026-08-06T22:45:08.571Z  Generating static pages using 1 worker (0/14) ...
2026-08-06T22:45:09.044Z  ✓ Generating static pages using 1 worker (14/14) in 472ms
2026-08-06T22:45:09.371Z  Route (app)
2026-08-06T22:45:09.371Z  ┌ ○ /
2026-08-06T22:45:09.371Z  ├ ○ /_not-found
2026-08-06T22:45:09.371Z  ├ ○ /about
2026-08-06T22:45:09.371Z  ├ ƒ /admin/[[...segments]]
2026-08-06T22:45:09.371Z  ├ ƒ /api/[...slug]
2026-08-06T22:45:09.371Z  ├ ƒ /api/graphql
2026-08-06T22:45:09.371Z  ├ ƒ /api/graphql-playground
2026-08-06T22:45:09.371Z  ├ ○ /apple-icon-4usi79.png
2026-08-06T22:45:09.372Z  ├ ○ /blog
2026-08-06T22:45:09.372Z  ├ ● /blog/[slug]
2026-08-06T22:45:09.372Z  ├ ○ /contact
2026-08-06T22:45:09.373Z  ├ ○ /icon-4usi79.svg
2026-08-06T22:45:09.373Z  ├ ƒ /next/exit-preview
2026-08-06T22:45:09.373Z  ├ ƒ /next/preview
2026-08-06T22:45:09.373Z  ├ ○ /services
2026-08-06T22:45:09.373Z  ├ ● /services/[slug]
2026-08-06T22:45:09.373Z  ├ ○ /work
2026-08-06T22:45:09.373Z  └ ● /work/[slug]
2026-08-06T22:45:09.373Z
2026-08-06T22:45:09.374Z  ○  (Static)   prerendered as static content
2026-08-06T22:45:09.374Z  ●  (SSG)      prerendered as static HTML (uses generateStaticParams)
2026-08-06T22:45:09.374Z  ƒ  (Dynamic)  server-rendered on demand
2026-08-06T22:45:09.735Z  Build Completed in /vercel/output [2m]
status ● Ready
```

**The three `●` routes carry no paths.** Compare the canonical local table in ticket 02 §7, which
annotated them `(3 paths)`, `(6 paths)`, `(4 paths)` — 13 prerendered slug pages. Here: `14/14` pages
generated, which is the `○` set alone. **`generateStaticParams` returned `[]` three times.**

This is not a guess. The migration that *created the schema* ran at **22:44:09**, and
`generateStaticParams` ran at **22:45:08** — 59 seconds later, in the same build. Nothing seeded the
database in between, because seeding is deliberately not a build step. The database was provably
empty at prerender time. **Green build, zero prerendered paths — exactly the silent failure the
research predicted (§4.3, §7.1) and the ticket sent me to find.** Confirmed, not papered over.

The route *shapes* are all correct, which is the good news: 9 `○`, 3 `●`, `ƒ` confined to
admin/api + the two preview handlers. Nothing went dynamic; the Postgres swap did not cost the static
build. Only the path *counts* are missing, and they are missing for exactly one reason — no content.

### Step 6 — smoke the deployed URL: **BLOCKED by Deployment Protection**

Every route on the production URL 302s to Vercel SSO:

```
$ curl -sI https://nextnote-kave-mcdaniels-projects.vercel.app/
HTTP/2 302
location: https://vercel.com/sso-api?url=…&nonce=…
set-cookie: _vercel_sso_nonce=…; Max-Age=3600; …
x-robots-tag: noindex
```

The body is the 15-byte string `Redirecting...`. My first pass with `curl -L` returned `200` for `/`,
`/blog`, `/services`, `/work` and `/admin` — **all five of those 200s were the SSO login page, not the
site.** Worth recording as a trap for ticket 04: a naive status-code smoke test passes against a site
that is entirely unreachable.

So **Vercel Authentication is enabled and covers Production**, not just Preview. Nothing about the
homepage, the seeded content, image loading from Blob, or `/admin` could be verified. Turning it off
is a **Vercel project settings change, which this ticket forbids**, so it is escalated rather than
done.

### Historical note — the earlier failed builds are already explained

The `● Error` deployment at 22:25 died with
`LibsqlError: URL_PARAM_NOT_SUPPORTED: Unsupported URL query parameter "channel_binding"` inside
`generateRouteStaticParams`. That is the pre-`9c8631e` tree, where `sqliteAdapter` was still
hard-wired and libsql was handed Neon's connection string. It is the documented delta that ticket 02
fixed, not a live defect. No action.

---

## Answer

**Not resolved — blocked on two things only the user can do.** Neon is migrated; production is
deployed and green; production is **wrong** (zero prerendered paths) and **unreachable** (SSO).
No code was touched, no git command beyond read-only inspection, and **no connection to Neon was ever
opened from this machine.**

### Where production actually stands

| | |
| --- | --- |
| Production URL | `https://nextnote-kave-mcdaniels-projects.vercel.app` |
| Live deployment | `nextnote-hwcgxd6zx-…` — **● Ready**, built from `main` @ `9c8631e` (= HEAD) |
| Neon schema | ✅ **migrated**, `20260806_223349_initial`, batch 1, 803 ms, no `batch: -1` |
| Neon content | ❌ **empty** — never seeded |
| Prerendered slug paths | ❌ **zero** (expected 3 blog / 6 services / 4 work) |
| Route shapes | ✅ correct — 9 `○`, 3 `●`, `ƒ` only admin/api + 2 preview handlers |
| Public reachability | ❌ **every route 302s to Vercel SSO** |
| Node version | ✅ 22.x, `engines.node` overriding the dashboard's 24.x, with a build warning saying so |
| Blob plugin | ✅ no `Invalid token format` error — token present and well-formed in the build |

The migrate output, the verbatim route table, and the SSO headers are all in the progress log above.

### The blocker, in one line

**Every Production environment variable on this project is `type: sensitive`, and sensitive values are
write-only — the Vercel API never returns them to anyone, including the account owner.** So
`vercel env pull` and `vercel env run` both hand back empty strings for `DATABASE_URL`,
`BLOB_READ_WRITE_TOKEN`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`, `DATABASE_URL_UNPOOLED` and
`NEXT_PUBLIC_SERVER_URL`. This is a **team-level policy**
(`team.sensitiveEnvironmentVariablePolicy === 'on'`, read out of the CLI's own source), not a
misconfiguration of this project and not an auth failure — plain-typed vars in the same request pulled
back fine. There is no flag that reveals them.

The credential law's escape hatch therefore applies: stop, and hand over exact commands.

### What the user must run — two commands, in this order

**Both need two secrets that no agent can obtain.** Get them from the Vercel dashboard →
**Storage**: the Neon store's **pooled** connection string (the `-pooler.` host, i.e. `DATABASE_URL`,
not `DATABASE_URL_UNPOOLED`), and the Blob store's `BLOB_READ_WRITE_TOKEN`.

**1 — seed production.** Run from the repo root, in a terminal whose scrollback is private (the seed
prints the admin password to stdout):

```bash
cd /Users/kave/Repos/nextnote-poc

# paste values here; do not commit this, and prefix each line with a space
# if your shell honours HISTCONTROL=ignorespace
 export DATABASE_URL='postgres://…-pooler.…neon.tech/…?sslmode=require'
 export BLOB_READ_WRITE_TOKEN='vercel_blob_rw_…'

SEED_ALLOW_REMOTE=true \
  SEED_ADMIN_EMAIL='you@yourdomain.com' \
  SEED_PASSWORD='<a strong password you choose>' \
  pnpm seed

unset DATABASE_URL BLOB_READ_WRITE_TOKEN
```

Notes that matter:

- **`BLOB_READ_WRITE_TOKEN` is not optional.** Without it the storage plugin self-disables, the seed
  writes its 18 media files to local disk, and production ends up with media *rows* pointing at
  objects that do not exist — every image 404s. This is the "broken image means the storage swap is
  wrong" failure, and omitting the token is the easiest way to cause it.
- `SEED_ALLOW_REMOTE=true` is the ticket-02 opt-in. It opts into **seeding only**; the destructive
  drop stays disarmed and the script sets `PAYLOAD_MIGRATING=true` itself. Verified in source at
  `src/seed/index.ts:106-162`.
- `NODE_ENV=production` is **not** needed (the script suppresses push on its own) and is now actively
  unhelpful, since `.env.production.local` no longer exists.
- Do **not** set `SEED_ADMIN_EMAIL`/`SEED_PASSWORD` as Vercel project variables. The defaults are
  `dev@payloadcms.com` / `halyard-dev` — overriding both is mandatory.
- The database is freshly migrated and empty, which is exactly the state the seed's pre-flight
  emptiness check requires. If it ever refuses with "not empty", run
  `pnpm payload migrate:fresh --force-accept-warning` first (with `DATABASE_URL` exported).
- The local `.env` `PAYLOAD_SECRET` will be picked up rather than production's. Harmless here —
  there are **no `encrypted: true` fields** in `src/collections` or `src/globals` (grepped), and
  Payload stores admin passwords as salted hashes, not secret-derived. The seeded admin will log in
  fine in production.

**2 — redeploy so `generateStaticParams` finds the content.** Git integration is connected, so either
works:

```bash
vercel redeploy https://nextnote-hwcgxd6zx-kave-mcdaniels-projects.vercel.app
# or just push to main
```

⚠️ **`vercel redeploy` may reuse the build cache.** If the new build log still shows no paths under
the `●` routes, force a clean one: Vercel dashboard → Deployments → ⋯ → **Redeploy** with *"Use
existing Build Cache"* **unchecked**.

**Then check the build log, not the green tick.** Success looks like `● /blog/[slug]`,
`● /services/[slug]` and `● /work/[slug]` each listing their slugs, and a static-page count of
**27** rather than 14 (14 + 3 + 6 + 4). If it still says `14/14`, the seed did not land.

### The third thing to decide — production is behind SSO

`https://nextnote-kave-mcdaniels-projects.vercel.app` is **not publicly reachable**; Deployment
Protection (Vercel Authentication) is on and covers Production. The map's destination — "live and
genuinely working at its Vercel production URL", QA'd against the deployed site — cannot be met while
that holds. Changing it is a project-settings change this ticket forbids, so it is the orchestrator's
or the user's call. Three options:

1. **Settings → Deployment Protection → Vercel Authentication → Only Preview Deployments** (or
   Disabled). Makes the site genuinely public, which is what the destination describes.
2. **Protection Bypass for Automation** — generate the secret in the same settings page, then QA can
   send `x-vercel-protection-bypass: <secret>`. Keeps the site private; unblocks automated QA only.
   Note the secret is itself an env var and would land under the same sensitive policy.
3. Leave it, and QA manually through a logged-in browser. Rules out scripted QA.

Ticket 04 cannot start until one of these is chosen — **option 1 or 2 is a hard prerequisite for it.**

### What ticket 04 (production QA) must know

1. **A status-code smoke test is worthless right now.** `curl -L` returns `200` for `/`, `/blog`,
   `/services`, `/work` *and* `/admin` — every one of those is the SSO login page. Assert on page
   *content*, not on `200`.
2. **Expect zero prerendered paths until the seed lands.** The `●` guarantee — the precondition for
   the whole revalidation gate — is currently absent. Re-read the build log after the reseed before
   testing anything about revalidation.
3. **`x-nextjs-cache` will not behave like it did behind `next start`.** Already flagged in the map's
   "not yet specified"; still unspecified, and now compounded by the CDN sitting behind SSO. Expect to
   design a new method rather than porting gate 5.
4. **Images are Function-proxied, not CDN-direct** — `disablePayloadAccessControl` is deliberately
   unset, so every image is `/api/media/file/<name>` → Vercel Function → Blob. First-load latency is
   worse by design. A *broken* image is a real bug; a *slow* one is not.
5. **Git integration is live** (`vali-mohammadi/nextnote`, branch `main`). Any push to `main`
   redeploys production. Worth knowing before pushing anything mid-QA.
6. **The Vercel dashboard Node version still reads 24.x** while `engines.node` forces 22.x. Cosmetic,
   but the build prints a warning every time; setting it to 22.x silences it.
7. **`vercel env run` is not a clean production environment** — it layers Vercel's values over the
   local `.env.local` and `.env`. Do not use it to reproduce production behaviour locally.

### No code defect found

Everything ticket 02 built behaved correctly under real Postgres on the first attempt: the conditional
adapter selected `postgresAdapter` off the Neon URL, the generated migration applied to real Neon in
803 ms with no SQL error, the Blob plugin loaded without the token-format throw, `engines.node` won
over the dashboard, and no route went dynamic. **The only reason production is wrong is that it has no
content.** The single environment-level surprise — the pooled connection string carrying
`sslmode=require` — produced only a forward-compatibility notice from `pg-connection-string`
(`'require'` is currently treated as `'verify-full'`; libpq semantics change in pg v9). Not a defect,
but worth a note for whenever `pg` is next upgraded.
