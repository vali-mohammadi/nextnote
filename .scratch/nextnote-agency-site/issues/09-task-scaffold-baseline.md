# Scaffold the project and land a baseline commit

Type: task
Status: claimed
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
