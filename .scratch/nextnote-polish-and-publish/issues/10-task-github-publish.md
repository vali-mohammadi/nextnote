# GitHub publish

Type: task
Status: open
Blocked by: 03, 09
Parent: [Map: nextnote polish & publish](../map.md)
Port: none · May reseed: NO

## Question

Nothing to decide — the decisions were made by the user at charting: **private** repo, name **`nextnote`**, MIT. `gh` is authed over SSH.

> **Partially resolved early, by direct user instruction mid-wave-2.** The user asked for the push before the review/gates waves, so the orchestrator executed it at commit `87494c7`: repo created at **`github.com/vali-mohammadi/nextnote`** (the `gh` keyring *labels* the account `kave-me`, but the active token's login is `vali-mohammadi` — the owner-prefixed create 404'd and the unprefixed form landed in the right namespace). Private ✓, description + all 12 topics applied from `repo-meta.md` ✓, local HEAD == remote HEAD ✓, README's 3 mermaid fences present on the remote ✓, and pre-flight confirmed zero tracked `media/`, `.env`, or `*.db` files. **LICENSE says `kave-me`** per the charting-time label — flag to the user; one-line fix if wanted.
>
> **Remaining for this ticket when it runs after gates:** the CI feasibility call (item 4), a final `git push` so the remote carries waves 3–5, re-verifying the rendered README after any ticket-08/09 edits, and confirming repo settings still match. Item 3's full visual render check couldn't be done in the in-app browser (private repo, no GitHub session) — the fence-count API check stood in; note that limitation.

1. `gh repo create kave-me/nextnote --private --source . --push` (adjust flags to the current gh; verify the remote and the push landed with `gh repo view` + branch comparison).
2. Apply `.scratch/nextnote-polish-and-publish/assets/repo-meta.md` verbatim: description via `gh repo edit --description`, topics via `--add-topic` (one per topic).
3. **Verify the rendered README on the GitHub side** — fetch the repo page / use `gh api` to confirm the README renders and mermaid blocks are shown as diagrams, not code fences. A broken diagram here is a real failure; report it, don't shrug.
4. **CI feasibility** (from the map's fog): a minimal `.github/workflows/ci.yml` — lint + tsc + seed (dummy `DATABASE_URL=file:./ci.db`, dummy `PAYLOAD_SECRET`) + build, pnpm cache. The build REQUIRES a seeded DB (`generateStaticParams` reads it) — that's why seed precedes build. If it's cleanly feasible, write it; if anything is flaky (Node version, sharp, libsql prebuilds on ubuntu), record why and skip — a red-on-day-one CI is worse than none. **If you add the workflow, it is a new commit — hand the file to the orchestrator in your answer instead of committing yourself.**
5. Confirm nothing sensitive went up: `.env` absent from the pushed tree (it was never committed — verify on the remote anyway), the seeded admin password appears only as a documented local-dev default.
6. Record in the answer: the repo URL, what was applied (description/topics), the README-rendering verdict, and the CI verdict.

**Owns:** this ticket file, `.github/**` (as a handed-over file, not a commit). Everything else read-only. **The push itself is the one permitted outward action** — user-authorised at charting. Do not force-push; do not enable anything else on the repo (no Pages, no Actions secrets).
