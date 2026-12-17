# Contributing

Issues and pull requests are welcome.

## Before you start

- For anything larger than a small fix, open an issue first so we can agree on the change.
- A new block lives in `src/blocks/<Name>/` (a `config.ts` and a `Component.tsx`). Follow "Adding a tenth block" in [docs/details.md](docs/details.md). The build must fail until `RenderBlocks` handles it.
- Run `pnpm payload generate:types` after every schema change.

## Run the checks

```bash
pnpm install
cp .env.example .env
pnpm lint
npx tsc --noEmit
pnpm seed          # local SQLite only, drops and rebuilds the database
pnpm verify:seed   # 56 read-only checks
pnpm test:int
```

CI runs the same steps plus `pnpm build`. The Playwright tests (`pnpm test:e2e`) are not part of CI.

## Changing publish or preview behaviour

Revalidation cannot be checked under `pnpm dev`, which has no route cache. Use `pnpm build && pnpm start` and watch the `x-nextjs-cache` header: `HIT`, publish, `MISS` with the new content, `HIT`.

Never run `pnpm seed` against a remote database without `SEED_ADMIN_EMAIL` and `SEED_PASSWORD`.
