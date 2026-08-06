# Repo hygiene and the dormant tests

Type: task
Status: resolved
Blocked by: —
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3110 · May reseed: yes (must leave DB seeded)

## Question

Nothing to decide — bring the repo to public-grade hygiene and wake the tests that have never run.

1. **Kill the per-command warning.** `package.json` still carries the dead `pnpm.onlyBuiltDependencies` field; pnpm 11 already migrated it to `pnpm-workspace.yaml` (`allowBuilds`). Verify the workspace file covers it, then delete the stale field and confirm the `[WARN]` is gone.
2. **Triage scaffold leftovers, don't blindly delete.** `.yarnrc` (yarn-only — almost certainly delete), `.npmrc` (READ it first; it may carry pnpm-relevant config), `test.env` (check whether `playwright.config.ts`/vitest reference it before touching), `.vscode/` (keep but justify each file, or trim). Record the verdict per file.
3. **Add `LICENSE`** — MIT, `Copyright (c) 2026 kave-me` (user-decided at charting).
4. **Run the never-run tests and make them true.** `tests/int/api.int.spec.ts` (vitest) and `tests/e2e/admin.e2e.spec.ts` (Playwright) have never executed. The frontend spec asserted scaffold content and would have failed until it was rewritten — expect the same disease here. Read `playwright.config.ts` for how servers/env are expected; run them; fix stale assertions against the real app (real titles, real admin flow). Keep them meaningful, not vacuous. `tests/helpers/**` is yours too.
5. `.gitignore` audit: playwright artifacts already covered; add anything the test runs emit.
6. Verify nothing regressed: `pnpm lint`, `npx tsc --noEmit`, `pnpm build` route table unchanged. Reseed at the end and run `pnpm verify:seed` (56 assertions) so the DB is left canonical.

**Owns:** `package.json` (that field only), `.yarnrc`, `.npmrc`, `test.env`, `.vscode/**`, `LICENSE`, `.gitignore`, `tests/**`, `playwright.config.ts`, `vitest.config.mts`, `vitest.setup.ts`.
**Must not touch:** anything under `src/**`, `README.md`. Do not commit. Port 3110 for any server.

## Answer

All six items done. `pnpm lint` → "ESLint: No issues found"; `npx tsc --noEmit` → "TypeScript: No errors found"; `pnpm build` route table byte-identical to canonical (6 frontend `○` + `/_not-found`, 3 `●`, frontend `ƒ` only `/next/preview` + `/next/exit-preview`; the payload `admin`/`api` catch-alls are `ƒ` as always). Ended with `pnpm seed` + `pnpm verify:seed` → **"all checks passed"** (56 assertions). No server left on 3110.

### 1. pnpm warning

`pnpm-workspace.yaml` `allowBuilds` already carried all three entries of the stale field (`esbuild`, `sharp`, `unrs-resolver`) **plus `workerd`**, so coverage was a superset. Deleted the `pnpm` block from `package.json` (nothing else in that file touched). Before: every pnpm command printed `[WARN] The "pnpm" field in package.json is no longer read…`. After: `pnpm ls --depth -1` prints only the package line. Gone.

### 2. Scaffold leftovers — per-file verdicts

| File | Verdict | Why |
|---|---|---|
| `.yarnrc` | **deleted** | Contained only `--install.ignore-engines true` — yarn-1-only syntax; repo is pnpm (lockfile, workspace file, engines field). |
| `.npmrc` | **deleted** | Contained only `legacy-peer-deps=true` — an npm-CLI-only setting pnpm never reads. Nothing pnpm-relevant was in it. Verified pnpm behaves identically after removal. |
| `test.env` | **deleted** | Contained `NODE_OPTIONS="--no-deprecation --no-experimental-strip-types"`. Grepped the whole repo: referenced by nothing. Both configs load env via `dotenv/config`, which reads `.env` only. Dead since scaffold day one. |
| `.vscode/extensions.json` | **kept** | Recommends exactly the two extensions the toolchain uses (ESLint, Prettier). |
| `.vscode/launch.json` | **kept** | One standard "Next.js: debug full stack" configuration; correct for this project, harmless, useful. |
| `.vscode/settings.json` | **kept, trimmed** | Prettier-on-save + ESLint fixes + workspace TS SDK — all load-bearing. Removed one redundant trailing block (`[javascript][typescript][typescriptreact]` codeActions) that duplicated the per-language blocks above it verbatim. |

### 3. LICENSE

Added: standard MIT text, `Copyright (c) 2026 kave-me`. Matches the `"license": "MIT"` already in `package.json`.

### 4. The dormant tests — what they asserted vs what they assert now

**`tests/int/api.int.spec.ts`** — asserted only `expect(users).toBeDefined()` (vacuous: an empty result object passes). Now 3 tests against the local API on the seeded SQLite file: (a) exactly 4 pages with slugs `about/contact/home/services`, (b) exactly 4 user rows, (c) `overrideAccess: false` anonymous read of `users` yields 0 rows (empty page or Forbidden both count as closed — mirrors `verify.ts`). Added `afterAll(payload.destroy())` so vitest exits cleanly. Result: **3 passed, 1.45s**.

**`tests/e2e/admin.e2e.spec.ts`** — the navigation flow (dashboard → list → create) was sound and kept, but two things were wrong: (a) hardcoded `localhost:3000`; (b) **the seedUser helper was destructive**: it deleted the canonical `dev@payloadcms.com` admin, recreated it with password `test`, then `afterAll` deleted it entirely — a run would have left the DB at 3 users and a failing `verify:seed`. The helper now uses a throwaway `e2e-admin@example.com` and the seeded admin is never touched. Assertions upgraded from scaffold-generic to project-specific: dashboard must show `Case Studies` and `Enquiries` links (a blank scaffold fails both), pages list must show the four seeded page titles, users create view must render email+password inputs. The `span[title="Dashboard"]` selector from the scaffold is still valid in Payload 3.87.

**`tests/e2e/frontend.e2e.spec.ts`** — already true; only ported from hardcoded `localhost:3000` to baseURL-relative paths.

**`playwright.config.ts`** — now `baseURL`/`webServer` on **port 3110** (dedicated port so `reuseExistingServer: true` can't attach to a half-seeded dev server on 3000), reporter `[['list'], ['html', { open: 'never' }]]` so failed headless runs can't hang on the report server, and — the one real landmine — `webServer.env: { NODE_OPTIONS: '--no-deprecation' }`: the `test:e2e` script runs Playwright under `--import=tsx/esm`, children inherit `NODE_OPTIONS`, pnpm is itself a Node program, and tsx's loader turns pnpm's *optional* `.pnpmfile.mjs` probe into a hard crash ("Cannot find module …/.pnpmfile.mjs"). Without that env reset the webServer cannot start at all.

Run output: int `Test Files 1 passed | Tests 3 passed`; e2e `5 passed (21.7s)` (2 frontend + 3 admin), server started and stopped by Playwright on 3110.

### 5. .gitignore

Everything the runs emit was already covered (`/test-results/`, `/playwright-report/`, `/blob-report/`, `/playwright/.cache/`, `*.tsbuildinfo`, `*.db*`). Verified via `git status --ignored` after full test+build runs — zero new untracked files. Only change: removed a duplicate `node_modules/` line (the Playwright block repeated line 4's `/node_modules`).

### 6. For ticket 09 (final gates)

- `pnpm test` (int + e2e) now works end-to-end from a seeded DB with no manual server: `pnpm seed && pnpm test`. e2e runs on port 3110, self-started, self-stopped.
- e2e leaves the DB canonical (throwaway user cleaned up in `afterAll`), but int/e2e both *require* a seeded DB — CI (ticket 10) must seed first.
- Do not remove `webServer.env` in playwright.config.ts — see the tsx/pnpm interaction above.
- The `engines.pnpm` range (`^9 || ^10 || ^11`) predates the field removal; the repo's committed config is now pnpm-11-shaped (`pnpm-workspace.yaml` `allowBuilds`), which pnpm 9/10 ignore — those versions would prompt for build scripts instead. Not a regression introduced here, just a known asymmetry.
- Working tree at hand-off: 11 modified/deleted files + untracked `LICENSE`, all inside this ticket's ownership; nothing under `src/**`, `README.md`, or `map.md`.
