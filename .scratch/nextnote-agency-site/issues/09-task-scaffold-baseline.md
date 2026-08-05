# Scaffold the project and land a baseline commit

Type: task
Status: resolved
Blocked by: 01
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide — the scaffold must exist before any schema work can start.

Execute off the scaffold research ticket's recorded commands:

1. Run the scaffold into this directory. It already contains `.git/` and `.scratch/` — handle the non-empty-target case the way the research ticket established.
2. Confirm the emitted tree: `(payload)` and `(frontend)` route groups intact, `payload.config.ts` located, `src/` layout as expected.
3. Write `.env` with `DATABASE_URI` and a generated `PAYLOAD_SECRET`. Ensure `.env` is gitignored and commit a `.env.example` instead.
4. Add the `pnpm seed` script to `package.json` now, pointing at `npx payload run src/seed/index.ts`, even though the seed file doesn't exist yet.
5. Install `lucide-react` — the one dependency approved beyond the brief's implied set.
6. Verify `pnpm dev` boots and `/admin` serves the create-first-user screen. This is the first half of verification gate 1.
7. Commit the baseline, including `.scratch/`.

Record in the answer: actual scaffold command used, the emitted file tree, the default `package.json` scripts, and whether Tailwind arrived with the template.

## Carried in from research

[Payload 3 scaffold surface](01-research-payload-scaffold-surface.md) is resolved and verified by actually scaffolding five throwaway probes. Read its findings file first — the brief's command does **not** work as written.

- **`DATABASE_URI` is wrong; the key is `DATABASE_URL`.** Renamed mid-3.x, and the old spelling isn't in the recognised set — so it fails **silently** rather than erroring. Highest-impact correction on the whole map.
- **Working command** (the briefed one hangs): `npx --yes create-payload-app@3.87.0 . --template blank --db sqlite --db-connection-string 'file:./nextnote.db' --no-agent --use-pnpm`
- **It requires a TTY.** With stdin from `/dev/null` it dies on `uv_tty_init returned EINVAL` and scaffolds nothing, so a piped/agent shell must wrap it: `script -q /dev/null <command>`. The arg parser is `permissive: true`, so any flag typo is swallowed and shows up as a hang, never a message — budget for that when debugging.
- **Pin `@3.87.0`.** Payload 4 is on `canary` and will take `latest`, moving the Node floor to ≥ 24.15.
- **`.` slugifies to empty** → `package.json` gets `"name": ""`, and without the explicit connection string the DB becomes a hidden file literally named `.db`. Patch the name to `nextnote` by hand.
- **The SQLite file is not gitignored.** Add `*.db`, `*.db-shm`, `*.db-wal` before the baseline commit, or the database — admin users included — gets committed.
- **No Tailwind in `blank`** (plain CSS/SCSS). Installing it is manual work, not a flag — that's ticket 12's job, informed by ticket 05.
- `.env` **is** written with a generated secret, but `--secret` is a dead no-op and `.env.example` stays mongodb-flavoured regardless of `--db` — rewrite it.
- **Triage the unrequested extras** rather than inheriting them: a full Playwright + Vitest harness, a `Dockerfile`, a mongo-oriented `docker-compose.yml`, and a stray `src/app/my-route/route.ts`. The brief wants no Docker, so the compose file and Dockerfile should go.
- Good news: SQLite needs **no native build** on darwin — libSQL ships a prebuilt `@libsql/darwin-arm64` binary. Node floor 20.9.0+. Ships Next **16.2.6** / React 19.2.6, exact-pinned.

## Answer

Baseline landed. Commit **`2bcb6f77e80a940f89536ecb17affe12aec8e66d`** on `main` — the repo's
first commit, 64 files. Working tree clean apart from this answer.

### Actual command used

Ran verbatim from the research ticket, from `/Users/kave/Repos/nextnote-poc`:

```bash
script -q /dev/null npx --yes create-payload-app@3.87.0 . \
  --template blank --db sqlite --db-connection-string 'file:./nextnote.db' \
  --no-agent --use-pnpm
```

Worked first time, non-interactively, no hang. The `script -q /dev/null` wrapper was necessary as
predicted. `.git` (zero commits) and all 24 `.scratch/` files survived untouched, and the CLI did
not run `git init`.

### Emitted tree (post-triage)

```
.env  .env.example  .gitignore  .npmrc  .prettierrc.json  .yarnrc  test.env
.vscode/{extensions,launch,settings}.json
README.md  eslint.config.mjs  next.config.ts  package.json
playwright.config.ts  vitest.config.mts  vitest.setup.ts  tsconfig.json
pnpm-lock.yaml  pnpm-workspace.yaml
src/payload.config.ts
src/payload-types.ts
src/collections/{Media,Users}.ts
src/app/(frontend)/{layout.tsx,page.tsx,styles.css}
src/app/(payload)/{layout.tsx,custom.scss}
src/app/(payload)/admin/[[...segments]]/{page,not-found}.tsx
src/app/(payload)/admin/importMap.js
src/app/(payload)/api/[...slug]/route.ts
src/app/(payload)/api/graphql/route.ts
src/app/(payload)/api/graphql-playground/route.ts
tests/e2e/{admin,frontend}.e2e.spec.ts
tests/helpers/{login,seedUser}.ts
tests/int/api.int.spec.ts
```

Matches research §3 exactly. Both route groups present; `payload.config.ts` at `src/`, not root;
`importMap.js` nested under `admin/`; GraphQL routes nested under `api/`.

### Final `package.json` scripts

```json
"scripts": {
  "build": "cross-env NODE_OPTIONS=\"--no-deprecation --max-old-space-size=8000\" next build",
  "dev": "cross-env NODE_OPTIONS=--no-deprecation next dev",
  "devsafe": "rm -rf .next && cross-env NODE_OPTIONS=--no-deprecation next dev",
  "generate:importmap": "cross-env NODE_OPTIONS=--no-deprecation payload generate:importmap",
  "generate:types": "cross-env NODE_OPTIONS=--no-deprecation payload generate:types",
  "lint": "cross-env NODE_OPTIONS=--no-deprecation eslint .",
  "payload": "cross-env NODE_OPTIONS=--no-deprecation payload",
  "seed": "payload run src/seed/index.ts",
  "start": "cross-env NODE_OPTIONS=--no-deprecation next start",
  "test": "pnpm run test:int && pnpm run test:e2e",
  "test:e2e": "cross-env NODE_OPTIONS=\"--no-deprecation --import=tsx/esm\" playwright test --config=playwright.config.ts",
  "test:int": "cross-env NODE_OPTIONS=--no-deprecation vitest run --config ./vitest.config.mts"
}
```

`seed` is the only added script, and the **only** script not wrapped in `cross-env
NODE_OPTIONS=--no-deprecation` — written as the ticket specified it. Ticket 15 may want the wrapper
for consistency, and will need `PAYLOAD_DROP_DATABASE=true` in front of it per research 02.

### Patches applied

- `package.json` `"name": ""` → `"nextnote"`.
- `.env.example` rewritten for SQLite (it did ship mongodb-flavoured). Now carries an explicit
  "the key is DATABASE_URL, not DATABASE_URI" comment so the correction survives.
- `.gitignore` gained `*.db`, `*.db-shm`, `*.db-wal` under a comment naming the reason.
  Verified with `git check-ignore`: `.env` **IGNORED**, `nextnote.db` **IGNORED**,
  `.env.example` tracked. No db, env, or `node_modules` path reached the index.
- `pnpm add lucide-react` → **1.28.0**. Nothing else installed. No Tailwind.

### Deleted

`Dockerfile`, `docker-compose.yml`, `src/app/my-route/` (the whole directory, not just
`route.ts`). Playwright + Vitest harness **kept** untouched, along with `test.env` (contents are
just `NODE_OPTIONS`, no secrets).

### Verification

- `pnpm payload generate:types` → `Types written to .../src/payload-types.ts`, exit 0.
- `pnpm dev` → `▲ Next.js 16.2.6 (Turbopack)`, `✓ Ready in 280ms`.
- `curl http://localhost:3000/admin` → **HTTP 200**, body contains `Create first user`.
- `nextnote.db` created on first boot at the intended path, 156K. Not a hidden `.db`.
- Dev server **stopped**; port 3000 free, no stray `next` processes. Port 4317 untouched.

Only runtime warning is the benign `No email adapter provided`, as research predicted.

### Contradictions and additions vs. research

Nothing failed, but five deltas worth carrying forward:

1. **`.env` needed no correction.** Passing `--db-connection-string` made the generator write
   `DATABASE_URL=file:./nextnote.db` correctly on its own. The `DATABASE_URI` hazard is real for
   *hand-written* env files but never materialised here.
2. **`pnpm-workspace.yaml` is new** — not in research's tree. pnpm 11.10.0 auto-generates it during
   install with `allowBuilds: {esbuild, sharp, unrs-resolver, workerd}` (note `workerd`, which is
   not in the `package.json` list). **The `[WARN] The "pnpm" field in package.json is no longer
   read` warning still fires on every single pnpm command**, because the now-dead
   `pnpm.onlyBuiltDependencies` field remains in `package.json`. Research suggested migrating the
   setting would silence it; pnpm already migrated it, so the fix is to *delete* the stale field.
   Left in place as outside this ticket's mandate.
3. **Next is 16.2.6, TypeScript 5.7.3, `engines.node` `^18.20.2 || >=20.9.0`.** This confirms
   research and **contradicts the map's Notes block**, which asserts templates pin Next **16.2.7**
   plus "TypeScript 6 and Node ≥ 24.15". Node 24.15 is the *Payload 4* floor, not this scaffold's.
   The Next-16 consequences the map draws (two-arg `revalidateTag`, `'use cache'`) still hold —
   only the patch version and the TS/Node claims are off.
4. **No top-level `src/app/layout.tsx`.** Research 05 named this as the footgun that would defeat
   Tailwind's scoped-stylesheet isolation. Grepped and confirmed absent — ticket 12's isolation
   strategy is viable as designed.
5. **`lucide-react` resolved to 1.28.0 — a 1.x major**, not the familiar 0.x line. Surface probed
   because tickets 10/12 depend on dynamic lookup by name: `lucide-react/dynamic` exists at the
   package root and the main entry exports an aggregate `icons` map, so name-based lookup works.
   But `DynamicIcon` carries `"use client"`, and `package.json` has **no `exports` field** (deep
   paths resolve straight against the dist layout). See the note to ticket 12 below.

### Notes for downstream tickets

**Ticket 10 (collections/globals/access)** — start from a clean slate: `src/collections/Users.ts`
and `Media.ts` are the template's stock two, `payload.config.ts` lists exactly
`collections: [Users, Media]`, `plugins: []`, `editor: lexicalEditor()`. `src/payload-types.ts` is
already generated and current, so a stale-types diff will be meaningful. `tsconfig.json` paths are
`@/*` → `./src/*` and `@payload-config` → `./src/payload.config.ts`. The db block reads
`process.env.DATABASE_URL` and has **no** `busyTimeout` yet — research 02 wants `busyTimeout: 5000`
added, and that is unclaimed by any ticket I touched.

**Ticket 12 (design system / layout shell)** — three things:

- Tailwind is genuinely absent (no `tailwind.config.*`, no `postcss.config.*`, zero
  tailwind/postcss/autoprefixer in `package.json`). Nothing to un-wire.
- There is **no top-level `src/app/layout.tsx`**, so the scoped-stylesheet isolation from research
  05 works as designed. Current frontend styling is `src/app/(frontend)/styles.css`, imported by
  `(frontend)/layout.tsx` — that is the file to replace with `globals.css`.
- **`lucide-react` is 1.28.0**, and its `DynamicIcon` is a `"use client"` component. Name-based
  icon lookup therefore forces a client boundary, *or* you import the `icons` aggregate map from
  the main entry and index it server-side at the cost of pulling the whole set into the bundle.
  The package ships **no `exports` field**, so `lucide-react/dynamic` resolves by raw file layout
  rather than a declared subpath — worth verifying it survives a `pnpm build`, not just `pnpm dev`.
  Any 0.x lucide snippet or API memory should be treated as suspect.

**Left uncommitted deliberately:** this answer and the `Status: resolved` flip, so the
orchestrating session can reconcile `map.md` and land both together. The baseline commit itself is
complete and the tree was clean before this section was written.
