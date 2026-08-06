# Map: nextnote polish & publish

Label: `wayfinder:map`
Effort slug: `nextnote-polish-and-publish`
Predecessor: [Map: nextnote agency site](../nextnote-agency-site/map.md) — destination reached; this is a fresh effort with a redrawn destination, not a resumption.

## Destination

The delivered nextnote site raised to a genuinely high design bar — purposeful motion and micro-interactions, refined responsiveness — with the repo cleaned to public-grade hygiene and **pushed to GitHub as a private repo named `nextnote` under `kave-me`, MIT-licensed**, fronted by a visual, diagram-first README. Done when: all five original gates still green after every change, a design review finds no unresolved high-severity issue, `prefers-reduced-motion` is honoured everywhere, and the repo is live on GitHub with the visual README rendering correctly.

## Notes

**This effort overrides wayfinder's "plan, don't do" default** — same as its predecessor. Tickets execute. The user explicitly commissioned ~10 parallel agents; they run in **waves** because this repo's concurrency hazards were *measured* last effort, not guessed.

**Concurrency law (violations corrupted real runs last effort):**
- One working tree. Strict file ownership per agent; no two concurrent agents share a file.
- **No agent commits.** The orchestrating session verifies and commits between waves.
- No schema changes anywhere in this effort → no schema-push races. But only ONE agent may `pnpm seed` per wave, and it must leave the DB seeded.
- Ports are assigned per ticket (3110–3190). Stop every server on exit.
- `map.md` is owned by the orchestrating session only.

**Standing constraints carried from the predecessor (all measured):**
- No `any`, no `as`, no `!`. `tsc --noEmit`, `pnpm lint`, `pnpm build` must stay clean.
- Static build is sacred: 6 frontend `○` + `/_not-found`, 3 `●`, only the two preview handlers `ƒ`. `await headers()` never at top level; no `export const dynamic`/`revalidate`.
- `globals.css` is imported from `(frontend)/layout.tsx` ONLY — the admin-panel isolation mechanism. No top-level `src/app/layout.tsx`.
- Local API calls: `overrideAccess: false` always.
- Keep client boundaries minimal (currently: carousel + live-preview listener + banner). Every new client component needs a reason.
- Plain `<img>` for media — `next/image` 400s on the seeded SVGs.
- `cn` is a plain join, not tailwind-merge: pass variant props, don't override via `className`.
- Zero horizontal overflow at 375px, verified by bounding-box walk, not by eye.

**Motion policy (decided, see Decisions):** CSS-first, **zero new dependencies**. Transitions/keyframes + one small IntersectionObserver reveal component + native `<details>` animation. `prefers-reduced-motion` support is mandatory on every effect — reduced means *reduced to fades or nothing*, not just shorter. Durations/easings live as `@theme` tokens (ticket 02 defines them); wave-2 agents consume tokens, never hardcode curves.

**Skills to consult:** `emil-design-eng` and `apple-design` for the design/motion bar; `find-animation-opportunities` before adding motion; `review-animations` lens for ticket 07; `frontend-design` for layout polish; `vercel:nextjs` for framework facts.

**Design bar, concretely:** motion must clarify hierarchy or acknowledge input — never decorate. Entrances subtle (≤ 24px translate, opacity), stagger over identical delays, hover states that change meaning not just brightness, visible `:focus-visible` treatment on every interactive element, and nothing that fires on scroll-jack or loops forever.

## Decisions so far

- **GitHub: private repo, `nextnote` on `kave-me`, MIT license** — decided by the user at charting. `gh` is authed (SSH). MIT in a private repo simply means it's ready if flipped public later.
- **Motion: CSS-first with no new dependencies** — decided at charting by the orchestrator. framer-motion would force client boundaries across a deliberately server-rendered block system and needs user sign-off as a dependency; CSS + one IO reveal component achieves the brief. Revisit only if the design review (ticket 07) finds CSS insufficient for a specific, named interaction.
- [Block motion pass B](issues/05-task-block-motion-b.md) — resolved; every magnitude token-derived (`calc(var(--reveal-distance)/2)` = 8px, `calc(2 − var(--press-scale))` = 1.03). Carousel is a **crossfade-with-rise over permanently-mounted stacked slides** — one structure buying reserved height (312px constant, measured), mid-flight interruptibility (reversal from opacity 0.02, no restart), and structural PRM collapse; hidden slides are `inert`, pagination keeps constant row width with one long dot. FAQ animates via `interpolate-size`/`::details-content` with verified fallback tiers including **JS-disabled** (native `<details>` still opens). Ledger hover states a relationship — ordinal anchored, title indents toward signal, arrow slides in along the travel direction; grid cards take the **border half of border/translate deliberately** (a translate would shear cards off the `gap-px` hairline mosaic). Index rows lean title→metric toward each other. Every `group-hover:` has a measured `group-focus-visible:` twin. Fixed in passing: SWC eating the JSX space after `{clientName}`. **Two cross-agent observations for wave-2 landing**: full `pnpm lint` was failing mid-flight on 4 `react-hooks/refs` errors in ticket 06's in-flight `EnquiryForm.tsx` (hold 06 accountable at landing), and the build table legitimately gains two `○` icon entries from 06's favicon work — **the "sacred table" now reads: 6 frontend `○` + `/_not-found` + the two icon `○` entries, 3 `●`, 2 preview `ƒ`.** Also flagged: `/work`'s route-owned listing now reads flatter than the block index rows — queued for ticket 07's judgement.
- [Block motion pass A](issues/04-task-block-motion-a.md) — resolved with **zero literal motion values in the diff** — the only numbers are `<Reveal>` props, which the PRM block flattens structurally. Hero cascades eyebrow→heading→lede→CTAs; the split variant's facts column rises as one delayed unit ("read in parallel, not a sixth line of the claim"). **StatsBand count-up: NO**, three recorded reasons (free-text values make parsing brittle; layout stability needs `tabular-nums`, which the block's own docblock records as deliberately absent; it would cost a client component for zero hierarchy gain). A load-triggered keyframe entrance for the hero was **rejected precisely because it would sidestep the PRM mechanism** — literal `animation-delay`s aren't flattened by the token zeroing, and keyframes replay on live-preview remounts. Scripted verification 20/20 including computed-style proofs the tokens drive everything. Left ticket 07 three scrutiny items (mobile facts-column beat, statsBand one-piece reveal, total per-page reveal cadence) and one ops lesson now recorded here: **concurrent agents rebuilding the shared `.next` corrupt each other's verification runs** — moot from wave 3 on (single-agent waves), but never again schedule two build-verifying agents on one tree without accepting retry noise.
- [Motion foundations and primitive micro-interactions](issues/02-task-motion-foundations-primitives.md) — resolved, zero new dependencies, zero new client boundaries beyond one `<Reveal>` component. **The contract for every later motion ticket lives in its Answer** — tokens (`duration-fast/base/slow`, house `ease-out`/`ease-in-out`/`ease-spring`, `--reveal-distance`, `--press-scale`), declared `@theme static` so Tailwind cannot prune the unconsumed API. **Reduced motion is structural**: one unlayered PRM block zeroes the two movement tokens, so every effect collapses to a plain fade — "if your movement comes from the tokens, PRM is handled; if you wrote a literal transform, you broke the mechanism." `<Reveal>` is fire-once IO with server-rendered children, no-JS/crawler/print safe (hidden state gated behind `scripting: enabled`). Header went sticky-translucent at **90%** opacity because 85% *measured* 3.88:1 for the signal CTA — a fail; 90% is 4.53:1. Accent focus ring is paper, not signal (signal-on-signal has no separation). Mobile nav animates via `::details-content` with zero JS; older browsers snap exactly as before. Measured NO recorded: `signal-lo` as text is 4.32:1 — never use it for text. **View Transitions: NO** — experimental flag governs the admin router too and the static build is sacred. All invariants re-verified: build table byte-identical, /admin isolation proven by stylesheet enumeration, 375px zero offenders on all nine routes including menu-open.
- [Repo hygiene and the dormant tests](issues/01-task-repo-hygiene-dormant-tests.md) — resolved. The stale `pnpm` field is gone (warning silenced; `pnpm-workspace.yaml` was already a superset). `.yarnrc`/`.npmrc`/`test.env` deleted with per-file verdicts recorded; `.vscode` kept and trimmed; MIT `LICENSE` added. **Two live traps defused in the dormant tests**: the scaffold's `seedUser` helper was *destructive* — it deleted the canonical `dev@payloadcms.com` admin and would have left the DB failing `verify:seed` (now a throwaway user); and the `test:e2e` script's inherited `NODE_OPTIONS --import=tsx/esm` made pnpm's optional `.pnpmfile.mjs` probe a hard crash, so Playwright's webServer could not start until the config reset `NODE_OPTIONS` — **do not remove `webServer.env`**. The vacuous int test (`toBeDefined()`) now asserts seeded reality including the anonymous-users-read-is-closed boundary. Full suite green: int 3 passed, e2e 5 passed on port 3110, self-started and stopped; DB left canonical (56/56). CI note for ticket 10: **tests require a seeded DB — seed first**.
- [The visual README](issues/03-task-visual-readme.md) — resolved. Diagram-first rewrite: badge row, quick-start + env table in the first screenful, **three mermaid diagrams** (architecture; block system with the compile-error edge; the draft→publish→revalidate loop), route/revalidation/Vercel tables, and the four distinctive findings compressed with depth folded into `<details>`. **Mermaid validated properly**: each block rendered via `mmdc` (mermaid 11.x, GitHub's major), then re-extracted verbatim from the final README and re-rendered — 3/3 parse. `repo-meta.md` written (337-char description + 12 topics) for the publish ticket to apply verbatim. Left an 8-item re-check list for ticket 09, since tickets 01/02 are changing things the README describes.
- **"Merge to main" is a no-op** — recorded so nobody invents a branch dance: all 17 predecessor commits already live on `main` with a clean tree; this effort's work lands as further commits on `main`.

## Not yet specified

- **What "world-class" concretely fails on.** Unknowable until ticket 07's adversarial review runs against the motion-complete site at five widths. Its findings become ticket 08's worklist; anything structural graduates into new tickets.
- **View Transitions API for route changes.** Next 16 gates it behind an experimental flag; whether it's worth build-stability risk is ticket 02's call to make and record — default is no.
- **A minimal CI workflow** (lint + tsc + seed + build on push). Squarely "repo hygiene" for a GitHub repo, but the build needs a seeded DB in CI. Ticket 10 assesses feasibility and either ships a small `ci.yml` or records why not.

## Out of scope

- **Deploying anywhere.** Vercel remains documented-only, as in the predecessor.
- **OG-image generation.** A static default OG/meta set (ticket 06) is in; generated per-page images are not.
- **New runtime dependencies for motion** (framer-motion, GSAP, auto-animate) — unless the user overrides the CSS-first decision.
- **Rewriting seeded content or the brand.** Halyard's voice, palette and copy are settled; this effort polishes presentation, not substance.
