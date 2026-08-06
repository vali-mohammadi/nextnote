# Repo hygiene and the dormant tests

Type: task
Status: claimed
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
