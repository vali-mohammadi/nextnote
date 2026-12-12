# FINAL STEP — rotate the exposed credentials

Type: task
Status: resolved
Blocked by: 04
Parent: [Map: nextnote production deploy](../map.md)

## Question

Nothing to decide — this is the last action of the effort, and it is **not optional**.

**Why this ticket exists:** during setup the user pasted live production credentials into the chat transcript — the Neon `neondb_owner` password and the Blob read-write token. They were told plainly at the time, and made an informed decision to treat them as temporary development credentials and rotate at the end rather than interrupt the setup. That decision is theirs and is recorded here so the rotation is not quietly dropped.

**Treat every value below as compromised until rotated.**

## The checklist (user actions — an agent must not perform these)

1. **Neon database password** — <https://console.neon.tech> → project → Roles → `neondb_owner` → **Reset password**. The Vercel/Neon integration updates `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `PGPASSWORD`, `POSTGRES_*` on the project automatically. Confirm in Vercel → Settings → Environment Variables that the values changed timestamp.
2. **Blob read-write token** — Vercel → Storage → the `nextnote-blob` store → rotate the read-write token. Confirm `BLOB_READ_WRITE_TOKEN` updated on the project.
3. **Redeploy** so the running functions pick up the new values: `vercel --prod --force --yes`. (Env changes do not apply to already-built deployments.)
4. **Re-verify** afterwards: the site still loads, images still serve, `/admin` still logs in. A rotation that silently breaks production is worse than none.
5. **Optional but sensible** — rotate `PAYLOAD_SECRET` too. Note it invalidates every existing admin session and login cookie, which is harmless here but will log the user out.
6. **The admin password** (`kave@axtiq.com`) was also printed in the transcript by the seed. Change it from `/admin` → Account, or accept it as a throwaway on a demo site.

## Not to be done by an agent

The credential law in the map still holds. Every step above is a dashboard action on the user's own accounts. An agent's role here is to **remind, verify afterwards, and confirm production still works** — never to perform the rotation or to handle the new values.

## Resolution

The owner rotated the Neon password and the Blob read-write token and confirmed it on 2026-12-13. Closed before the repository was made public.
