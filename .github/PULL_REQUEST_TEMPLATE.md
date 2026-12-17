## What changes

<!-- One or two sentences. -->

## Why

<!-- The problem this solves. Link an issue if there is one. -->

## Checks

- [ ] `pnpm lint`, `npx tsc --noEmit` and `pnpm test:int` pass
- [ ] `pnpm seed` and `pnpm verify:seed` pass on a local database
- [ ] After a schema change: `pnpm payload generate:types` was run
- [ ] No `.env`, database files or secrets in the diff
- [ ] README or `docs/details.md` updated if a command or behaviour changed
