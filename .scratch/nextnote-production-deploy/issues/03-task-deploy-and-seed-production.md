# Deploy, migrate and seed production

Type: task
Status: claimed
Blocked by: 02
Parent: [Map: nextnote production deploy](../map.md)

## Question

Nothing to decide — get a green deploy with populated content.

Environment is already provisioned and verified: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`, `PAYLOAD_SECRET`, `PREVIEW_SECRET`, `NEXT_PUBLIC_SERVER_URL` all exist on the Vercel project `nextnote` (team `kave-mcdaniels-projects`), and the repo is linked.

1. **Order matters** and research established why: a migrated-but-empty database prerenders **zero** paths and still goes green — a silent failure. So: run migrations against Neon → **seed production from this machine** → *then* deploy, so `generateStaticParams` finds content.
2. Pull production env to **`.env.production.local`** (never `.env.local` — it outranks `.env` in dev and would hijack local work). It is gitignored; confirm before writing.
3. Seed production **without the destructive drop** — the schema comes from migrations, the data from the seed. Prove the guard from ticket 02 is doing its job rather than being bypassed.
4. `vercel deploy --prod`. Watch the build log: migrations should run in the build too (idempotent), and the route table should show prerendered paths, not zeros.
5. **Verify the deployed build's route table** — if `generateStaticParams` returned `[]`, the deploy is green and wrong. That is the failure mode to hunt.
6. Report the production URL and the build log's route summary.

**Credential law**: values come from Vercel's own injection and `vercel env pull`. Never print a secret, never paste one into a command line that gets echoed. If something needs a credential you cannot obtain this way, stop and hand the user a command.

**Owns:** `.env.production.local` (gitignored), deployment actions, this ticket file. Code is READ-ONLY — a code defect here is reported, not fixed. No git commands.
