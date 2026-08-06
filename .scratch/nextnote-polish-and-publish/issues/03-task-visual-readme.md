# The visual README

Type: task
Status: resolved
Blocked by: —
Parent: [Map: nextnote polish & publish](../map.md)
Port: none · May reseed: NO

## Question

Nothing to decide — restructure `README.md` for GitHub so it communicates in diagrams, arrows and tables first, prose second. The current README is accurate and hard-won; the job is **compression and visualisation, not rewriting facts**. Every technical claim in it was verified — keep them true.

1. **Mermaid diagrams** (GitHub renders them natively — no images, no external services):
   - Architecture: one Next app → `(payload)` admin + `(frontend)` site → Payload Local API → SQLite; where drafts and the preview handlers sit.
   - The block system: edit in `/admin` → `pages.layout` → `RenderBlocks` discriminated union → block components (and the type-error-on-missing-case property).
   - The editing loop: draft save → preview iframe → publish → `afterChange` → `revalidatePath` → static route updated.
2. **Structure for scanning**: quick-start block within the first screenful (clone → install → env → seed → dev), a compact badge row (shields.io static badges: Next 16 / Payload 3 / Tailwind 4 / SQLite / MIT — tasteful, one row), tables over paragraphs wherever a fact-list hides in prose, short sections with strong headings, arrows (→) for flows in text. Sentence case throughout.
3. **Keep the distinctive content** — the measured findings (draft-leak defence, gate-5-under-dev vacuity, the 404/loading exclusivity, the lint post-mortem) are what make this repo worth reading. Compress each to its sharpest 2–4 lines; deep detail can live in a collapsible `<details>` block.
4. Do **not** mention ADHD, attention, neurodivergence, or "scannable design" — just be it.
5. **Also write** `.scratch/nextnote-polish-and-publish/assets/repo-meta.md`: a ≤350-char GitHub repo description and 8–12 topics (e.g. `nextjs`, `payloadcms`, `payload-cms`, `tailwindcss`, `sqlite`, `typescript`, `cms`, `draft-preview`, `isr`) for the publish ticket to apply verbatim.
6. Sanity-check the mermaid renders: GitHub's flavour is strict — validate syntax (fence with ```mermaid, no HTML in nodes, quote labels with special chars).

**Owns:** `README.md`, `.scratch/nextnote-polish-and-publish/assets/**`.
**Must not touch:** anything else. Read-only everywhere. No servers, no DB. Do not commit.

Note for accuracy: tickets running in parallel are changing motion/design (02) and tests (01) — do not describe those in detail; where the README touches tests or scripts, keep claims that are stable, and flag in your answer anything the final-gates ticket must re-check after the dust settles.

## Answer

`README.md` rewritten diagram-first; every technical claim carried over unchanged from the verified original — compression and visualisation only, no re-derivation. `.scratch/nextnote-polish-and-publish/assets/repo-meta.md` written (337-char description + 12 topics, apply verbatim).

### New README structure

- **# nextnote** — badge row (Next 16 / Payload 3 / Tailwind 4 / SQLite / MIT, shields.io static), two-line pitch, stack table
- **Quick start** — install → env → seed → dev in one fence inside the first screenful; env-keys table carrying the `DATABASE_URL`-not-`URI` and `PREVIEW_SECRET`-disabled-not-open facts
- **Architecture** — mermaid diagram 1
- **Seeding** — destructive-therefore-idempotent callout, 51-document inventory line, SVG-placeholder provenance, `verify:seed`
- **Scripts** — table (test row made generic, see re-checks)
- **The block system** — mermaid diagram 2; variants table; split barrels / exhaustive-by-type / curated-or-automatic as three bullets; "Adding a tenth block" numbered flow; `<details>` slug rules (collision merge + 63-char/49-char identifier ceiling)
- **Routes** — ○/●/ƒ build-output table; prerender-as-precondition; byline-as-security-boundary; contact form
- **Drafts, preview, publish** — mermaid diagram 3; where-things-live table; preview-route hardening (`//evil.com`, form-not-Link)
  - **Revalidation** — status gate, old-path revalidation, reach table; `<details>` team-reach precision + delete fallback; no-`revalidateTag` rationale; `<details>` gate-5 vacuity ("pnpm dev proves nothing")
  - **The draft-leak defence** — Where-constraint + `overrideAccess: false` in body; `<details>` upstream `overrideAccess: isDraftMode` unsafety + forged-cookie-still-404 measurement
- **Deploying on Vercel** — five-row delta table; `<details>` database (avoid `db-vercel-postgres`, pooled/unpooled, migrations); `<details>` media (4.5 MB / `clientUploads` mechanics + two consequences)
- **Field notes** — 404/`loading.tsx` exclusivity (2 lines, from predecessor map ticket 13); lint post-mortem teaser + `<details>` full story; dev-only `/admin` console error
- **License** — MIT → `LICENSE` (file being added by ticket 01's agent; link is forward-referencing)

### Diagrams added (3)

1. Architecture: one Next app → `(payload)` admin/REST + `(frontend)` routes/preview handlers → Local API (`overrideAccess: false`) → SQLite cylinder noting `_v` version tables hold drafts
2. Block system: edit → `pages.layout` → `generate:types` → discriminated union → `RenderBlocks` exhaustive switch, with a dotted edge to "compile error — never a silently blank section"
3. Editing loop: save → draft/publish decision; draft → preview-iframe → back to save; publish → `afterChange` (status-gated) → `revalidatePath` (new + old paths) → cache entry dropped → MISS-then-HIT

### Mermaid validation

Each block rendered to SVG with `npx -y @mermaid-js/mermaid-cli` (mmdc 11.16.0, mermaid 11.x — same major as GitHub's renderer): first as standalone drafts, then **re-extracted verbatim from the final README** via awk and re-rendered — all three PARSE OK, key node labels confirmed present in the SVGs. Labels with parens/slashes/colons are double-quoted, node ids ascii, no HTML in nodes, edge labels quoted.

### Ticket 09 must re-check

1. **Scripts table, test row** — now reads just "Playwright + Vitest harness"; ticket 01 is changing the dormant tests. Update the description (and add any new test scripts) once 01 lands; the old "rewritten smoke test / rest not run" claim was dropped as about-to-be-stale.
2. **Stack table / badge versions** — if ticket 02 (motion) adds a dependency (e.g. `motion`), the intro stack table and possibly the badge row should mention it.
3. **"No `any`, no `as`, no index signature anywhere in `src/blocks`"** — re-grep after motion tickets 02/04/05 touch block components.
4. **"Console clean on all nine routes and `/admin`" + the dev-only `/admin` error note** (Field notes) — re-verify after motion/design changes.
5. **`pnpm lint` zero errors / zero warnings** — re-run after all code tickets.
6. **`verify:seed` = 56 assertions** (appears in Quick-start-adjacent Seeding + Scripts table) — confirm the count if any ticket touches seed/verify.
7. **LICENSE link** — confirm the LICENSE file actually landed so the README's `[LICENSE](LICENSE)` link and MIT badge aren't dangling.
8. **Route inventory / build symbols (6 ○ + `/_not-found`, 3 ●, ƒ only for admin/API/preview)** — re-confirm against the final `pnpm build` output in the gates rerun.
