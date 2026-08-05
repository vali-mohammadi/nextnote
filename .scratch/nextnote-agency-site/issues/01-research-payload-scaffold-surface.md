# Payload 3 scaffold surface

Type: research
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

What does `create-payload-app` actually produce today, and are the brief's flags still valid?

Establish, against current primary sources (Payload docs + the package's own `--help`), not memory:

1. Is `npx create-payload-app@latest . --template blank --db sqlite` a valid invocation on the current version? What are the exact flag names if not (`--db` vs `--database`, accepted DB values, how to force the blank template, whether `.` as target dir is accepted for a non-empty dir — ours will contain `.git` and `.scratch`)?
2. Which package manager does it pick, and can pnpm be forced non-interactively? The brief assumes pnpm scripts throughout.
3. What file tree does the **blank** template emit? Specifically: the `(payload)` and `(frontend)` route group layout, where `payload.config.ts` lands, the `src/` layout, whether an `importMap` is generated, and what `package.json` scripts ship by default (`dev`, `build`, `generate:types`, `payload`).
4. Does the blank template include Tailwind? Which version if so?
5. Node version floor, and whether SQLite needs any native build step on darwin (better-sqlite3 / libsql).
6. What `.env` keys does it expect (`DATABASE_URI`, `PAYLOAD_SECRET`), and does it write a `.env` itself?

Record exact commands and file paths — the scaffold ticket executes straight off this.

## Answer

Full findings: [01-payload-scaffold-surface.md](../research/01-payload-scaffold-surface.md) — verified by scaffolding throwaway probes with `create-payload-app@3.87.0` (`latest` today; Payload 4 sits on `canary`), plus Payload docs and `v3.87.0` source. **Pin `@3.87.0`** — a `latest` flip to v4 would move the Node floor to >= 24.15.0.

1. **Flag names are right, but the command hangs.** `--db` (not `--database`) and `--template` are correct; `blank` is valid; `--db` accepts `mongodb|postgres|sqlite|vercel-postgres|d1-sqlite`. `.` **is** accepted, scaffolds in place, and leaves `.git`/`.scratch` untouched (it never runs `git init`). But it blocks on two prompts — needs `--no-agent` **and** `--db-connection-string` (or `--db-accept-recommended`) — and it **requires a TTY** (`< /dev/null` → `uv_tty_init returned EINVAL`, nothing scaffolded). The arg parser is `permissive: true`, so any flag typo is silently ignored and becomes a hang, not an error. Working command:
   `npx --yes create-payload-app@3.87.0 . --template blank --db sqlite --db-connection-string 'file:./nextnote.db' --no-agent --use-pnpm`
2. **pnpm is the default and `--use-pnpm` forces it** (observed `Using pnpm.`). Note pnpm 11 ignores the template's `pnpm.onlyBuiltDependencies`, warning on every command.
3. **Tree:** both `(payload)` and `(frontend)` groups exist; `payload.config.ts` lands at **`src/payload.config.ts`** (not repo root); an importMap **is** generated at `src/app/(payload)/admin/importMap.js`; GraphQL routes nest under `api/` (docs draw this wrong). All four asked-for scripts ship (`dev`, `build`, `generate:types`, `payload`), each wrapped in `cross-env NODE_OPTIONS=--no-deprecation`, plus `devsafe`, `generate:importmap`, `lint`, `start`, `test{,:int,:e2e}`. Unrequested extras: a full Playwright+Vitest harness, `Dockerfile`, mongo-flavoured `docker-compose.yml`, `src/app/my-route/route.ts`.
4. **No Tailwind in `blank`** — plain CSS/SCSS only. Only the `website` template has it (Tailwind **v4**, `^4.1.18`, + shadcn). Adding Tailwind is manual work, not a flag.
5. **Node 20.9.0+** per docs (`engines` is looser at `^18.20.2 || >=20.9.0`); ships **Next 16.2.6 / React 19.2.6**, exact-pinned. SQLite uses **libSQL, not better-sqlite3**, and needs **no native build on darwin** — a prebuilt `@libsql/darwin-arm64` `.node` is downloaded, zero gyp/cargo. Verified working: `pnpm dev` → `/admin` HTTP 200, DB created.
6. **⚠️ The brief's `DATABASE_URI` is wrong — it is `DATABASE_URL`** (renamed between v3.60 and v3.70; `DATABASE_URI` is not in the recognised set, so it would be silently ignored). Plus `PAYLOAD_SECRET`. It **does** write `.env` with a generated secret — but `--secret` is a dead no-op flag, `.env.example` stays mongodb-flavoured regardless of `--db`, and **the SQLite file is NOT gitignored** (add `*.db`, `*.db-shm`, `*.db-wal`).

Also: using `.` slugifies to empty → `package.json` `"name": ""` and a hidden DB file literally named `.db`; the explicit `--db-connection-string` above fixes the latter, patch the former by hand.
