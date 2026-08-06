# GitHub publish

Type: task
Status: open
Blocked by: 03, 09
Parent: [Map: nextnote polish & publish](../map.md)
Port: none · May reseed: NO

## Question

Nothing to decide — the decisions were made by the user at charting: **private** repo, name **`nextnote`**, owner **`kave-me`**, MIT. `gh` is authed over SSH. Everything is already committed on `main` by the orchestrator before this ticket starts.

1. `gh repo create kave-me/nextnote --private --source . --push` (adjust flags to the current gh; verify the remote and the push landed with `gh repo view` + branch comparison).
2. Apply `.scratch/nextnote-polish-and-publish/assets/repo-meta.md` verbatim: description via `gh repo edit --description`, topics via `--add-topic` (one per topic).
3. **Verify the rendered README on the GitHub side** — fetch the repo page / use `gh api` to confirm the README renders and mermaid blocks are shown as diagrams, not code fences. A broken diagram here is a real failure; report it, don't shrug.
4. **CI feasibility** (from the map's fog): a minimal `.github/workflows/ci.yml` — lint + tsc + seed (dummy `DATABASE_URL=file:./ci.db`, dummy `PAYLOAD_SECRET`) + build, pnpm cache. The build REQUIRES a seeded DB (`generateStaticParams` reads it) — that's why seed precedes build. If it's cleanly feasible, write it; if anything is flaky (Node version, sharp, libsql prebuilds on ubuntu), record why and skip — a red-on-day-one CI is worse than none. **If you add the workflow, it is a new commit — hand the file to the orchestrator in your answer instead of committing yourself.**
5. Confirm nothing sensitive went up: `.env` absent from the pushed tree (it was never committed — verify on the remote anyway), the seeded admin password appears only as a documented local-dev default.
6. Record in the answer: the repo URL, what was applied (description/topics), the README-rendering verdict, and the CI verdict.

**Owns:** this ticket file, `.github/**` (as a handed-over file, not a commit). Everything else read-only. **The push itself is the one permitted outward action** — user-authorised at charting. Do not force-push; do not enable anything else on the repo (no Pages, no Actions secrets).
