# The visual README

Type: task
Status: claimed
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
