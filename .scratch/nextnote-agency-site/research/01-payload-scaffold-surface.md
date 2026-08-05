# Payload 3 scaffold surface — findings

Resolves [issue 01](../issues/01-research-payload-scaffold-surface.md).

Every claim below is labelled:

- **[OBSERVED]** — I ran it and watched the result, in a throwaway probe under the session scratchpad. Highest trust.
- **[DOCS]** — quoted from official Payload documentation, URL cited.
- **[SOURCE]** — read from the `payloadcms/payload` repo at tag `v3.87.0`.
- **[INFERRED]** — my reasoning on top of the above. Lowest trust; treat as a hypothesis.

## Probe environment

**[OBSERVED]** darwin arm64 (macOS 25.5.0), Node `v22.23.1`, npm `10.9.8`, pnpm `11.10.0`.

Probes lived in
`/private/tmp/claude-501/-Users-kave-Repos-nextnote-poc/5ad24ecb-7aab-48ea-ad71-cd7b7ce1dfb3/scratchpad/probe-01/`
(`a-exact-brief`, `b-dot-full`, `c-pnpm-install`, `d-named`, `e-recommended`).
Each probe dir was pre-seeded with a real `.git` and a `.scratch/` containing files, to mirror
`/Users/kave/Repos/nextnote-poc`. Nothing outside the scratchpad was written.

## Version anchoring — read this first

**[OBSERVED]** `npm view create-payload-app dist-tags` / `npm view payload dist-tags`:

```
create-payload-app: latest = 3.87.0, canary = 4.0.0-canary.23, beta = 3.0.0-beta.135
payload:            latest = 3.87.0, canary = 4.0.0-canary.23, payload-2 = 2.32.3
```

So **`create-payload-app@latest` resolves to 3.87.0, which is Payload 3** — the brief's use of
`@latest` is safe *today*. But **Payload 4 exists on `canary` and will eventually take `latest`.**
Payload 4 changes the Node floor to `>=24.15.0` and renames `--version` to `--payload-version`.

> **Recommendation:** pin the generator — `create-payload-app@3.87.0`, not `@latest` — so the
> scaffold ticket is reproducible and cannot be silently upgraded to Payload 4 by a dist-tag flip.

Also note: the repo's `main` branch is now Payload 4 canary. Payload 3 source lives on branch
`3.x` / tag `v3.87.0`. Any GitHub link to `main` for "Payload 3" behaviour is wrong.

---

## 1. Is `npx create-payload-app@latest . --template blank --db sqlite` valid?

**Short answer: the flag spellings are all correct, and `.` works — but the command as written
will hang. It is not non-interactive.**

### Flag spellings — correct as briefed

**[SOURCE]** The arg parser, `packages/create-payload-app/src/main.ts` @ `v3.87.0`
(<https://github.com/payloadcms/payload/blob/v3.87.0/packages/create-payload-app/src/main.ts>):

```ts
this.args = arg(
  {
    '--agent': String,
    '--branch': String,
    '--db': String,
    '--db-accept-recommended': Boolean,
    '--db-connection-string': String,
    '--example': String,
    '--help': Boolean,
    '--local-template': String,
    '--name': String,
    '--secret': String,
    '--template': String,
    '--version': String,
    '--init-next': Boolean,
    '--no-agent': Boolean,
    '--no-deps': Boolean,
    '--use-bun': Boolean,
    '--use-npm': Boolean,
    '--use-pnpm': Boolean,
    '--use-yarn': Boolean,
    '--no-git': Boolean,
    '--beta': Boolean,
    '--debug': Boolean,
    '--dry-run': Boolean,
    '-a': '--agent', '-d': '--db', '-e': '--example',
    '-h': '--help', '-n': '--name', '-t': '--template',
  },
  { permissive: true },
)
```

- It is **`--db`** (alias `-d`). **`--database` does not exist.**
- **`--template`** (alias `-t`) exists, and `blank` is a valid value.
- **`permissive: true` is a trap.** A misspelled flag (`--database`, `--dir`, `--db-url`) is
  **silently swallowed with no error**, and the CLI then drops into the interactive prompt it
  would have skipped. A typo manifests as a hang, not a diagnostic.

**[OBSERVED]** `npx create-payload-app@latest --help` lists the templates and PM flags, but
**does not document `--db`, `--template`'s long form, `--db-accept-recommended`, or `--no-agent`**:

```
  OPTIONS
      -n     my-payload-app         Set project name
      -t     template_name          Choose specific template
      -e     example_name           Choose specific example
        Available templates:
        blank                       Blank 3.0 Template
        website                     Website Template
        ecommerce                   Ecommerce template
        with-cloudflare-d1          Blank template with Cloudflare D1 and Workers integration
        plugin                      Template for creating a Payload plugin
      -a     agent_name             Set coding agent (claude, codex, cursor)
        Installs the Payload skill for the selected agent
      --no-agent                    Skip agent skill installation
      --use-npm                     Use npm to install dependencies
      --use-yarn                    Use yarn to install dependencies
      --use-pnpm                    Use pnpm to install dependencies
      --use-bun                     Use bun to install dependencies (experimental)
      --no-deps                     Do not install any dependencies
      -h                            Show help
```

### Accepted values

**[SOURCE]** `src/lib/ast/types.ts` @ `v3.87.0`:

```ts
export const ALL_DATABASE_ADAPTERS = [
  'mongodb',
  'postgres',
  'sqlite',
  'vercel-postgres',
  'd1-sqlite',
] as const
```

Exactly five `--db` values. Anything else throws
`Invalid database type given. Valid types are: ...` (`src/lib/select-db.ts`).

**Valid `--template` values:** `blank`, `website`, `ecommerce`, `with-cloudflare-d1`, `plugin`.

> **Caution:** the package README on GitHub is stale and advertises `payload-demo` and
> `payload-website`, which do **not** exist — passing them errors with
> `'payload-demo' is not a valid template.` Context7 ranks that stale README as its top hit for
> this package. Do not trust it.

### `.` as target in a non-empty dir — works, and preserves `.git` / `.scratch`

**[OBSERVED]** In probe `e-recommended`, seeded with `.git` plus `.scratch/keep.txt`:

```
=== .scratch + .git preserved? ===
.git
.scratch
keep me
```

`.` scaffolds **in place** into the current directory. Existing `.git` and `.scratch` survive
untouched, contents intact. **[OBSERVED]** The CLI also **does not run `git init`** — probe
`d-named` produced no `.git` at all — so `--no-git` is unnecessary and the existing repo is safe.

**[SOURCE]** There is **no `--dir` flag.** The target is derived as
`path.resolve(process.cwd(), slugify(projectName))` (`main.ts`). You control the directory only
by controlling the name — and `.` is what makes that resolve to the cwd.

### Two real defects caused by `.`

**[OBSERVED]** `slugify('.')` yields the **empty string**, and two artefacts inherit it:

```
=== package.json ===   "name": "",
=== .env ===           DATABASE_URL=file:./.db
```

1. **`package.json` gets `"name": ""`.** pnpm 11.10.0 tolerated this — `pnpm install` succeeded
   and `pnpm payload generate:types` ran fine — but it is worth fixing by hand after scaffolding.
2. **The SQLite database becomes a hidden file literally named `.db`.** Confirmed at runtime:

```
-rw-r--r--@ 1 kave wheel 159744 Aug 5 18:12 .db
```

Fix #2 at scaffold time by passing `--db-connection-string` explicitly instead of relying on the
derived default. **[OBSERVED]** in probe `e-recommended` this yields the intended
`DATABASE_URL=file:./nextnote.db`.

### It needs a TTY, and it will hang without more flags

**[OBSERVED]** With stdin redirected from `/dev/null`, the exact briefed command dies:

```
■  TTY initialization failed: uv_tty_init returned EINVAL (invalid argument)
```

and scaffolds **nothing**. Under a pseudo-TTY (`script -q /dev/null …`) the briefed command gets
further but then **blocks on the database-connection-string prompt**, pre-filled `file:./.db`.

**[SOURCE]** Two prompts must be suppressed for an unattended run:

- `src/lib/select-db.ts` prompts for the connection string unless `--db-accept-recommended` **or**
  `--db-connection-string` is given.
- `src/lib/select-agent.ts` prompts `Select a coding agent to install the Payload skill for`
  unless `--no-agent` or `--agent` is given. This prompt is **new in recent Payload 3** and is the
  most likely cause of an unexplained CI hang.

### Verdict + recommended invocation

The briefed command is **directionally right but not runnable unattended**. Use this instead —
**[OBSERVED]** working, in place, non-interactive, from `/Users/kave/Repos/nextnote-poc`:

```bash
npx --yes create-payload-app@3.87.0 . \
  --template blank \
  --db sqlite \
  --db-connection-string 'file:./nextnote.db' \
  --no-agent \
  --use-pnpm
```

Add `--no-deps` to skip installation. Run it from a **real terminal** — it requires a TTY, so a
piped/non-TTY agent shell needs `script -q /dev/null <cmd>` as a wrapper.

Afterwards, patch by hand:

- `package.json` → set `"name"` (it will be `""`).
- `.gitignore` → add the SQLite file (see §6).
- `.env.example` → still says mongodb (see §6).

---

## 2. Package manager

**[OBSERVED]** pnpm can be forced non-interactively, and it is also the default here. With
`--use-pnpm` the log reads `Using pnpm.`, then `Successfully installed Payload and dependencies`.
Even in the `--no-deps` run, the "Next Steps" panel suggested `pnpm dev`.

**[SOURCE]** `src/lib/get-package-manager.ts` resolves in order: explicit flag → existing lockfile
→ `pnpm` availability → npm. Flags: `--use-pnpm`, `--use-npm`, `--use-yarn`, `--use-bun`
(experimental), plus `--no-deps`.

**[OBSERVED]** The blank template also declares `"pnpm": "^9 || ^10 || ^11"` in `engines`, so
pnpm 11.10.0 is in range. **Pass `--use-pnpm` explicitly anyway** — the fallback chain is
environment-sensitive and the brief assumes pnpm scripts throughout.

### pnpm 11 gotcha

**[OBSERVED]** Every pnpm invocation in the scaffolded project prints:

```
[WARN] The "pnpm" field in package.json is no longer read by pnpm. The following keys were
ignored: "pnpm.onlyBuiltDependencies". See https://pnpm.io/settings for the new home of each setting.
```

The template ships `pnpm.onlyBuiltDependencies: ["sharp", "esbuild", "unrs-resolver"]` in
`package.json`, which **pnpm 11 ignores**. Harmless in practice here — **[OBSERVED]** `sharp` and
its `@img/sharp-darwin-arm64` prebuilds resolved fine and the dev server booted — but the warning
is noisy on every command. To silence it, move the setting to `pnpm-workspace.yaml` or
`.npmrc` per <https://pnpm.io/settings>.

---

## 3. Blank-template file tree, config locations, and scripts

**[OBSERVED]** Complete tree emitted by the blank template with `--db sqlite`
(probe `b-dot-full`, `.git`/`.scratch` elided):

```
.env
.env.example
.gitignore
.npmrc
.prettierrc.json
.vscode/extensions.json
.vscode/launch.json
.vscode/settings.json
.yarnrc
Dockerfile
README.md
docker-compose.yml
eslint.config.mjs
next.config.ts
package.json
playwright.config.ts
src/app/(frontend)/layout.tsx
src/app/(frontend)/page.tsx
src/app/(frontend)/styles.css
src/app/(payload)/admin/[[...segments]]/not-found.tsx
src/app/(payload)/admin/[[...segments]]/page.tsx
src/app/(payload)/admin/importMap.js
src/app/(payload)/api/[...slug]/route.ts
src/app/(payload)/api/graphql/route.ts
src/app/(payload)/api/graphql-playground/route.ts
src/app/(payload)/custom.scss
src/app/(payload)/layout.tsx
src/app/my-route/route.ts
src/collections/Media.ts
src/collections/Users.ts
src/payload-types.ts
src/payload.config.ts
test.env
tests/e2e/admin.e2e.spec.ts
tests/e2e/frontend.e2e.spec.ts
tests/helpers/login.ts
tests/helpers/seedUser.ts
tests/int/api.int.spec.ts
tsconfig.json
vitest.config.mts
vitest.setup.ts
```

Points the scaffold ticket should note:

- **Both route groups exist.** `(payload)` and `(frontend)` — the template really does use the
  name `(frontend)`, so the brief's assumption holds. But **[DOCS]** the name is *not* mandated:
  the installation page uses `(my-app)` and says "You can name the `(my-app)` folder anything you
  want." Only the `(payload)` group is fixed.
- **`payload.config.ts` lands at `src/payload.config.ts`** — *not* repo root. **[DOCS]** the
  installation page says "Generally the Payload Config is located at the root of your repository,
  or next to your `/app` folder"; the template picks the latter.
- **An `importMap` IS generated**, at `src/app/(payload)/admin/importMap.js` — nested inside
  `admin/`, not at the `(payload)` root. It ships non-empty even for the blank template.
- **GraphQL routes are nested under `api/`** (`api/graphql`, `api/graphql-playground`). The
  `docs/admin/overview` tree draws them as top-level siblings of `api/`, which is **wrong** —
  `docs/admin/admin-panel-location` omits them entirely. Trust the observed tree.
- **`src/app/my-route/route.ts` is an example route outside both groups.** Unexpected; likely
  wants deleting.
- **A full test harness ships by default** — Playwright e2e + Vitest integration, `tests/`,
  `playwright.config.ts`, `vitest.config.mts`, `vitest.setup.ts`, `test.env`. Also `Dockerfile`
  and `docker-compose.yml` (the compose file is mongo-oriented and irrelevant to SQLite).
- **[DOCS]** `importMap.js` is the only auto-generated file; the `(payload)/layout.tsx` header
  comment claiming it "COULD BE REWRITTEN AT ANY TIME" is misleading — per
  <https://payloadcms.com/docs/admin/admin-panel-location>, it is generated once by
  `create-payload-app` and never regenerated, so it is safe to edit.

### Exact default `package.json` scripts

**[OBSERVED]**, verbatim:

```json
"scripts": {
  "build": "cross-env NODE_OPTIONS=\"--no-deprecation --max-old-space-size=8000\" next build",
  "dev": "cross-env NODE_OPTIONS=--no-deprecation next dev",
  "devsafe": "rm -rf .next && cross-env NODE_OPTIONS=--no-deprecation next dev",
  "generate:importmap": "cross-env NODE_OPTIONS=--no-deprecation payload generate:importmap",
  "generate:types": "cross-env NODE_OPTIONS=--no-deprecation payload generate:types",
  "lint": "cross-env NODE_OPTIONS=--no-deprecation eslint .",
  "payload": "cross-env NODE_OPTIONS=--no-deprecation payload",
  "start": "cross-env NODE_OPTIONS=--no-deprecation next start",
  "test": "pnpm run test:int && pnpm run test:e2e",
  "test:e2e": "cross-env NODE_OPTIONS=\"--no-deprecation --import=tsx/esm\" playwright test --config=playwright.config.ts",
  "test:int": "cross-env NODE_OPTIONS=--no-deprecation vitest run --config ./vitest.config.mts"
}
```

All four scripts the ticket asked about are present: `dev`, `build`, `generate:types`, `payload`.
Plus `devsafe`, `generate:importmap`, `lint`, `start`, and the three test scripts. Every script is
wrapped in `cross-env NODE_OPTIONS=--no-deprecation`, and `test` already hard-codes `pnpm run`.

### Generated config and tsconfig

**[OBSERVED]** `src/payload.config.ts` — `--db sqlite` wires the adapter correctly:

```ts
import { sqliteAdapter } from '@payloadcms/db-sqlite'
// ...
export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
  plugins: [],
})
```

Note `importMap.baseDir` resolves to `src/` (the config's own dirname), and the db URL reads
**`DATABASE_URL`**.

**[OBSERVED]** `tsconfig.json` paths:

```json
"paths": {
  "@/*": ["./src/*"],
  "@payload-config": ["./src/payload.config.ts"]
}
```

---

## 4. Tailwind in the blank template

**No. The blank template has no Tailwind.**

**[OBSERVED]** No `tailwind.config.*` and no `postcss.config.*` anywhere in the emitted tree, and
zero `tailwind` / `postcss` / `autoprefixer` entries in `package.json`. Styling is hand-written
plain CSS at `src/app/(frontend)/styles.css` (a `:root` block with `--font-mono`, a dark
`background: rgb(0, 0, 0)`, `font-size: 18px`) plus SCSS at `src/app/(payload)/custom.scss`.

**[SOURCE]** The **`website`** template is the one with Tailwind — **v4** —
`templates/website/package.json` @ `v3.87.0`:

```
"tailwindcss": "^4.1.18",
"@tailwindcss/postcss": "^4.1.18",
"@tailwindcss/typography": "^0.5.19",
"autoprefixer": "^10.4.19",
"postcss": "^8.4.38",
"tailwind-merge": "^3.4.0",
"clsx": "^2.1.1",
```

It also ships `components.json`, i.e. shadcn/ui. So: **if the design system wants Tailwind, the
blank template means adding Tailwind 4 by hand.** That is a real task, not a flag.

---

## 5. Node floor and SQLite native build

### Node / Next / React

**[DOCS]** <https://payloadcms.com/docs/getting-started/installation> — verified live:

- **Node.js:** "version 20.9.0+"
- **Next.js:** `15.2.9`–`15.2.x`, `15.3.9`–`15.3.x`, `15.4.11`–`15.4.x`, or `16.2.6`+
- Package manager: "pnpm, npm, or yarn 2+ (pnpm preferred; yarn 1.x unsupported)"
- Explicit warning: "Not all Next.js 15/16 versions work—stick to the specified ranges."

**Contradiction to flag.** **[OBSERVED]** the shipped `engines` is looser than the docs:

```json
"engines": { "node": "^18.20.2 || >=20.9.0", "pnpm": "^9 || ^10 || ^11" }
```

Docs say 20.9.0+; the package still permits `^18.20.2`. **Treat 20.9.0 as the real floor.** Local
Node 22.23.1 is comfortably fine. (Payload 4 canary jumps to `>=24.15.0` — a large break.)

**[OBSERVED]** The blank template pins exact versions, no carets: `next 16.2.6`,
`react 19.2.6`, `react-dom 19.2.6`, `payload 3.87.0`, `@payloadcms/{next,ui,richtext-lexical,db-sqlite} 3.87.0`,
`sharp 0.34.2`, `typescript 5.7.3`, `@types/node 22.19.9`. So **React 19 and Next 16**, not Next 15.

### SQLite driver — libSQL, and no compile step on darwin

**[DOCS]** <https://payloadcms.com/docs/database/sqlite>: install `@payloadcms/db-sqlite`; it
"leverages Drizzle ORM and `libSQL` to interact with a SQLite database". **`better-sqlite3` is
not involved** — it appears nowhere in the docs or the tree.

**[OBSERVED]** After a real `pnpm install`, the resolved chain and artefacts:

```
@libsql+client@0.14.0
@libsql+core@0.14.0
@libsql+darwin-arm64@0.4.7
@libsql+hrana-client@0.7.0
libsql@0.4.7

node_modules/.pnpm/@libsql+darwin-arm64@0.4.7/node_modules/@libsql/darwin-arm64/index.node
```

**No `node-gyp`, no `cargo`, no compilation of any kind in the install log.** `libsql` is a
napi-rs Rust addon shipped as **per-platform prebuilt binaries via `optionalDependencies`**;
darwin-arm64 is covered, so install is a binary download. `sharp` likewise resolved
`@img/sharp-darwin-arm64` prebuilds.

**Answer: no native build step on darwin.** **[INFERRED]** There *is* a native `.node` artefact in
the tree, which will matter later for Docker/Lambda/Alpine images and for any
`--no-deps`/vendored-install path — but not for local macOS development.

### End-to-end verification

**[OBSERVED]** The scaffolded project actually runs:

- `pnpm payload generate:types` → `Types written to .../src/payload-types.ts`
- `pnpm dev` → `✓ Ready in 365ms`, `Local: http://localhost:3000`
- `curl http://localhost:3000/admin` → **HTTP 200**
- The SQLite file is created on first boot (159744 bytes)
- One benign runtime warning: `WARN: No email adapter provided. Email will be written to console.`

---

## 6. Env keys, and what it writes

**The keys are `DATABASE_URL` and `PAYLOAD_SECRET`.**

> ### ⚠️ The brief's `DATABASE_URI` is wrong — it is `DATABASE_URL`
>
> This is the single most likely thing to break the scaffold ticket. `DATABASE_URI` was correct in
> **early** Payload 3 and was renamed to `DATABASE_URL` mid-3.x (between v3.60.0 and v3.70.0).
> Both are "Payload 3", so stale memory and older blog posts disagree with the current template.
>
> **[SOURCE]** `src/lib/manage-env-files.ts` @ `v3.87.0` recognises only `DATABASE_URL`,
> `POSTGRES_URL`, and `MONGODB_URL` — **`DATABASE_URI` is not in that set**, so a hand-written
> `.env` using it would be silently ignored by both the sanitiser and the generated config.
> **[OBSERVED]** the generated `src/payload.config.ts` reads `process.env.DATABASE_URL`.
> **[DOCS]** the SQLite page's own example uses `process.env.DATABASE_URL`.

### It does write `.env` itself

**[OBSERVED]** Yes — it writes **both** `.env` and `.env.example`. A real `.env` from probe
`e-recommended`:

```
DATABASE_URL=file:./nextnote.db
PAYLOAD_SECRET=968c8a4d967d4fed18de9717
# Added by Payload
```

`PAYLOAD_SECRET` is auto-generated (24 hex chars). **[SOURCE]** `--secret` is a **declared but
dead flag** in v3.87.0 — parsed, never read; the secret is always `generateSecret()`. Passing
`--secret` has no effect. Set it afterwards by editing `.env`.

### Two things to fix by hand after scaffolding

1. **`.env.example` is stale.** **[OBSERVED]** it is *not* rewritten for the chosen adapter — it
   still ships the mongodb default even when `--db sqlite` was passed:

   ```
   DATABASE_URL=mongodb://127.0.0.1/your-database-name
   PAYLOAD_SECRET=YOUR_SECRET_HERE
   ```

2. **The SQLite database file is NOT gitignored.** **[OBSERVED]**:

   ```
   $ git check-ignore -v .db
   >>> NOT IGNORED — .db would be committed
   $ grep -nE '\.db|sqlite' .gitignore
   >>> NO .db/sqlite pattern in .gitignore
   ```

   `.env` *is* ignored (via `.env`), and `/media` is ignored, but there is no `*.db` pattern. The
   database — including the admin user table — would be committed. **Add `*.db`, `*.db-shm`,
   `*.db-wal` to `.gitignore` as part of the scaffold.**

### Env var names by adapter

**[SOURCE]** `src/lib/ast/adapter-config.ts`:

| `--db` | env var | generated adapter call |
| --- | --- | --- |
| `mongodb` | `DATABASE_URL` | `mongooseAdapter({ url: process.env.DATABASE_URL \|\| '' })` |
| `postgres` | `DATABASE_URL` | `postgresAdapter({ pool: { connectionString: ... } })` |
| `sqlite` | `DATABASE_URL` | `sqliteAdapter({ client: { url: process.env.DATABASE_URL \|\| '' } })` |
| `vercel-postgres` | **`POSTGRES_URL`** | `vercelPostgresAdapter({ pool: { connectionString: process.env.POSTGRES_URL } })` |
| `d1-sqlite` | none (binding) | `sqliteD1Adapter({ binding: cloudflare.env.D1 })` |

Optional extra for remote libSQL/Turso: **`DATABASE_AUTH_TOKEN`** (**[DOCS]**, SQLite page). Not
written by the generator.

### SQLite URL format

**[OBSERVED]** `file:./<slugified-name>.db`. **[SOURCE]** `src/lib/select-db.ts` composes it from
`dbConnectionPrefix: 'file:./'` + `slugify(name)` + `dbConnectionSuffix: '.db'`. This format is
**not documented** on the SQLite docs page — I confirmed `docs/database/sqlite.mdx` @ v3.87.0 has
zero `file:` matches. CLI source only.

---

## Consolidated risk list for the scaffold ticket

1. **`DATABASE_URI` → `DATABASE_URL`.** The brief is wrong. Highest-impact correction here.
2. **The briefed command hangs.** Needs `--no-agent` *and* `--db-accept-recommended` or
   `--db-connection-string`. And it needs a **TTY** — wrap in `script -q /dev/null` from a
   non-interactive shell, or it dies with `uv_tty_init returned EINVAL` and scaffolds nothing.
3. **Pin `create-payload-app@3.87.0`.** `@latest` is Payload 3 today but Payload 4 is on `canary`
   and will take `latest`; v4 requires Node >= 24.15.0.
4. **`.` produces `"name": ""` and a hidden `.db` file.** Pass `--db-connection-string` and patch
   `package.json` by hand.
5. **The SQLite DB is not gitignored.** Add `*.db`, `*.db-shm`, `*.db-wal`.
6. **No Tailwind in the blank template.** Adding Tailwind 4 is manual work; only the `website`
   template ships it.
7. **`permissive: true` turns every flag typo into a silent hang**, not an error message.
8. **pnpm 11 ignores `pnpm.onlyBuiltDependencies`** in `package.json` — a warning on every command.
9. **`.env.example` stays mongodb-flavoured** regardless of `--db`.
10. **Unexpected extras to triage:** `src/app/my-route/route.ts`, the whole Playwright + Vitest
    harness, `Dockerfile`, mongo-oriented `docker-compose.yml`, `.yarnrc`, `.vscode/`.
11. **Docs tree for `(payload)` is inconsistent** re: `graphql`/`graphql-playground`. Trust the
    observed tree: they are nested under `api/`.

## Sources

**Docs (fetched and verified live):**

- <https://payloadcms.com/docs/getting-started/installation>
- <https://payloadcms.com/docs/database/sqlite>
- <https://payloadcms.com/docs/admin/overview>
- <https://payloadcms.com/docs/admin/admin-panel-location>
- <https://payloadcms.com/docs/custom-components/overview>
- <https://payloadcms.com/docs/configuration/environment-vars>
- <https://pnpm.io/settings>

**Source at tag `v3.87.0`** (not `main` — `main` is Payload 4 canary):

- `packages/create-payload-app/src/main.ts` — arg parser
- `packages/create-payload-app/src/lib/ast/types.ts` — `ALL_DATABASE_ADAPTERS`
- `packages/create-payload-app/src/lib/ast/adapter-config.ts` — per-adapter env + config
- `packages/create-payload-app/src/lib/templates.ts` — template list
- `packages/create-payload-app/src/lib/select-db.ts` — prompts, URL prefixes
- `packages/create-payload-app/src/lib/select-agent.ts` — agent prompt
- `packages/create-payload-app/src/lib/get-package-manager.ts` — PM resolution
- `packages/create-payload-app/src/lib/manage-env-files.ts` — `.env` writing
- `packages/create-payload-app/src/utils/messages.ts` — `--help` text
- `templates/blank/package.json`, `templates/website/package.json`

**Registry:** `npm view create-payload-app dist-tags`, `npm view payload dist-tags`,
<https://registry.npmjs.org/@payloadcms%2Fdb-sqlite/3.87.0>, <https://registry.npmjs.org/libsql>

**Known-bad source:** the `create-payload-app` README (advertises nonexistent `payload-demo` /
`payload-website` templates; surfaced as Context7's top hit).
