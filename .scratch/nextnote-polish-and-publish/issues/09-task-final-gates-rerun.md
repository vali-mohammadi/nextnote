# Final gates re-run after all changes

Type: task
Status: resolved
Blocked by: 01, 08
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3180 · May reseed: yes (must leave DB seeded)

## Question

Nothing to decide — the predecessor's five gates plus this effort's new invariants, re-proven **after** every change this effort made. Evidence taken before a change is void; that principle is why this ticket exists. Show output for every claim.

**The original five:**
1. `pnpm dev` starts; `/admin` loads and logs in.
2. `pnpm seed` clean twice, byte-identical; `pnpm verify:seed` all-pass. Also delete any test enquiries ticket 06 left behind (its answer lists ids), then reseed to canonical.
3. All nine routes + 404 + `/admin`: real browser console, zero errors, at 375 and 1440, production build.
4. `pnpm build`: 6 frontend `○` + `/_not-found`, 3 `●`, only the two preview handlers `ƒ`.
5. Republish-updates-live-route against `build && start` with `x-nextjs-cache` — spot-check one page, one post.

**This effort's additions:**
6. `pnpm lint` zero problems; `npx tsc --noEmit` clean.
7. The test suite this effort woke: `pnpm test:int` and both e2e specs pass against a seeded server.
8. Reduced-motion emulated: no animation plays beyond fades; screenshot evidence.
9. Bounding-box overflow walk: zero offenders at 375, 768, 1024, 1440, 1920.
10. Favicon serves; OG/meta tags present on `/`, one post, one case study.
11. `README.md` mermaid blocks parse (run a mermaid syntax validation, e.g. `npx -y @mermaid-js/mermaid-cli` on extracted blocks, or a strict parser — record how).

Finish with an honest list of anything not verified and why. **Owns:** this ticket file and (if test enquiries need deleting) a throwaway cleanup script under the scratchpad. `src/**` and `README.md` are read-only — a defect found here is REPORTED, not fixed; the orchestrator decides.
Do not commit. Port 3180.

## Verification log (banked incrementally — survives interruption)

Run started 2026-08-06 at HEAD `7fb5e99`, clean tree. Gates numbered per the orchestrator's extended list (1–13).

### Step 0 — DB cleanup ✅
Throwaway script `cleanup-enquiries.ts` (scratchpad, run via `pnpm payload run`, Local API with `overrideAccess: true` — operator maintenance, not app code; the `overrideAccess: false` law governs `src/**`). Found exactly the two expected rows: id=1 "Ticket 06 QA" qa-ticket06@example.com, id=2 "Ticket 07 QA" qa-ticket07@example.com. Both deleted; `enquiries after: 0`.

### Gate 6 — lint / tsc / assertion grep ✅ (with an honest note)
`pnpm lint` → "ESLint: No issues found", exit 0. `npx tsc --noEmit` → "TypeScript: No errors found", exit 0. Grep over `src/**` (`*.ts`/`*.tsx`, `payload-types.ts` excluded as generated): **zero `any` in type position** (every `\bany\b` hit is a comment or seeded prose), **zero non-null `!` assertions** (pattern `[A-Za-z0-9_)\]]!` excluding `!=`, no hits outside comments). **`as`: three genuine type assertions exist, all in `src/seed/**`** — `verify.ts:67` (`payload.db as unknown as {client…}`, the documented raw-SQL escape hatch), `placeholders.ts:110` (`as [string, string, string, string]`), `index.ts:374` (`input.slug as 'about' | 'home' | 'services'`). All three are predecessor-era seed-script code, not this effort's diff, and not in `src/blocks`/app code. Everything else is `as const` const-assertions (incl. two `as const satisfies`) and JSX polymorphic `as=` props, which are not type assertions. Reported honestly; whether seed scripts are inside the "no `as`" law is the orchestrator's call.

### Gate 1 — dev server + /admin login ✅
`pnpm dev --port 3180` → "✓ Ready in 310ms", `GET / 200`, `GET /admin 200` in the server log. Real browser: `/admin` login form rendered, signed in as `dev@payloadcms.com`/`halyard-dev` (the repo's seeded fixture), landed on the Dashboard showing all 9 collections (Pages, Posts, Case studies, Services, Team, Testimonials, Enquiries, Media, Users) + 2 globals (Header, Footer). Screenshot taken. Server stopped after the gate.

### Gate 4 — build table ✅
`pnpm build` exit 0. Table matches the canonical shape exactly: **9 `○`** = 6 frontend (`/`, `/about`, `/blog`, `/contact`, `/services`, `/work`) + `/_not-found` + `○ /icon-4usi79.svg` + `○ /apple-icon-4usi79.png`; **3 `●`** (`/blog/[slug]` ×3 paths, `/services/[slug]` ×6, `/work/[slug]` ×4); **`ƒ` only** `/admin/[[...segments]]`, `/api/[...slug]`, `/api/graphql`, `/api/graphql-playground` (the Payload-owned admin/api surface), `/next/preview`, `/next/exit-preview`. Full table preserved in the run log.

### Gate 3 — console walk, production build ✅ (with one honest nuance on the 404 shapes)
Playwright chromium (repo's own install) against `pnpm start` on 3180, fresh context per width, full scroll-through so every Reveal fires. **All nine routes + `/admin` at 375 and 1440: 0 console errors, 0 warnings — 20/20 clean page-loads.** The two 404 shapes return correct HTTP 404 and their only console entries are: (a) Chrome's automatic "Failed to load resource … 404" line for the *document request itself* — unavoidable on any real HTTP-404 page, present on both shapes; and (b) on `/nonsense` only, a **`/favicon.ico` 404**: the unbranded root default 404 has no `<link rel="icon">` (no root layout — the recorded, accepted limitation), so the browser falls back to `/favicon.ico`, which doesn't exist. The branded slug-miss 404 (`/work/this-does-not-exist`) triggers no favicon fallback because the `(frontend)` layout supplies the icon links. **REPORTED defect (minor): shipping a `public/favicon.ico` would silence the one genuine missing-resource 404; orchestrator's call.**

### Gate 9 — bounding-box overflow walk ✅
Same Playwright run: all **eleven URLs × 5 widths (375/768/1024/1440/1920) = 55 combos, `scrollingElement.scrollWidth − clientWidth = 0` on every one. Zero offenders.** Reveals were driven to `shown` by scripted scroll before measuring.

### Gate 8 — reduced-motion emulation ✅
Playwright `reducedMotion: 'reduce'` against the production build. Tokens: `--reveal-distance` computes **`0rem`**, `--press-scale` **`1`**. All **9 reveal wrappers on `/`**: computed `translate` identity + `transition-delay: 0s` — including the facts column whose `--reveal-delay` variable still reads `.24s` at 1440 while the *property* computes 0s (the unlayered-block mechanism working exactly as designed). **Page-wide sweep on `/`: zero elements with non-identity translate/scale/transform.** Carousel: mid-swap measured as pure stacked crossfade (opacities 0.006/0.928, every slide `translate: 0px`), hidden slides `inert`. FAQ (`/contact`): `::details-content` and chevron `transition-property: none`. Mobile nav at 375: panel `translate: 0px` closed and mid-open — drops in place. Screenshots in scratchpad: `prm-home-load-1440.png`, `prm-carousel-midswap-1440.png`, `prm-faq-open-contact.png`, `prm-mobilenav-open-375.png` (mobile-nav one visually confirmed: panel open, in place, fully opaque).

### Gate 13 — keyboard walk (/work, /blog, /contact error state) ✅
Playwright, production build, 1440. Measured computed styles rest → hover → keyboard-focus on the SAME row. `/work` (4 rows, `CaseStudyRows`): focused row wears **2px solid signal outline**, surface twin holds (bg transparent → `rgb(16,16,20)` = ink-900 on hover AND focus), title twin holds (paper → signal on both, `translate: 8px` lean on both). `/blog` (3 rows): identical parity — ring 2px solid signal, bg twin, title→signal twin. `/contact` driven to its real server-side error state (name+email valid, 2-char message → server action rejects **before any DB write; enquiries count re-checked = 0 after**): summary "That did not go through…" rendered in the permanently-mounted live region, `message` field `aria-invalid="true"` + `aria-describedby="message-error message-hint"` + signal border. Errored field at rest (blurred): `outline: 0px none`; keyboard-focused: **`outline: 2px solid rgb(255,59,47)`** on top of the signal border — the M5 fix holds, rest vs focused computed styles differ. Screenshots: `kbd-work-focus.png`, `kbd-blog-focus.png`, `kbd-contact-error-state.png`, `kbd-contact-error-focus.png`.

### Gate 10 — brand surface ✅
`/icon-4usi79.svg` → 200 `image/svg+xml` 968B; `/apple-icon-4usi79.png` → 200 `image/png` 1765B; `/og.png` → 200 `image/png` 40259B. The SVG icon opened in a real browser tab and renders correctly (bracketed-serif H, signal on ink tile, rounded corners — screenshot taken). `<link rel="icon">` + `<link rel="apple-touch-icon">` present on every checked page. OG/meta verified in the *rendered* HTML of `/`, `/blog/what-a-positioning-sentence-has-to-survive`, `/work/ostgard`: title, description, `og:title/description/site_name/type`, full twitter card set, image width/height/alt on all three. **`og:image` is absolute and non-localhost on all three** (`https://halyard.studio/og.png` on `/`; `https://halyard.studio/api/media/file/<slug>-hero.svg` on post + case study). Honest limit: the literal tab-strip favicon pixel isn't capturable in this harness; icon validity, wiring, and in-tab rendering are proven.

### Gate 11 — Lighthouse ✅
Desktop, navigation mode, against the production server. `/`: **Accessibility 100 / Best Practices 100 / SEO 100** (53 audits passed, 0 failed). `/work/ostgard`: **100 / 100 / 100** (52 passed, 0 failed). Ticket 08's result held exactly.

### Gate 5 — republish updates the live route ✅
Against `pnpm build && NEXT_PRIVATE_DEBUG_CACHE=1 PORT=3180 pnpm start`. Edited the home hero **lede** (not `pages.title`, per the measured fallbackTitle trap). Full loop with headers shown: baseline `/` → `x-nextjs-cache: HIT` with the seeded lede → edited lede to "…Republish check, ticket 09." in `/admin` (Pages → Home → layout.0.lede) and clicked **Publish changes** (Status: Published, Last Modified bumped 5:19→5:45 AM) → next request **MISS carrying the change** → next **HIT** with the same new content. Restore proven by the same mechanism: republished the original lede → **MISS with the original text → HIT**. Then `pnpm seed` (exit 0) + `pnpm verify:seed` **56 PASS / 0 FAIL** — DB canonical again. Server stopped.

### Gate 7 — full test suite ✅
`pnpm test:int`: **3 passed** (tests/int/api.int.spec.ts, 1.68s). `pnpm test:e2e`: **5 passed** (19.3s) — self-started its own dev server on 3110 and released it (port verified free after). DB re-verified after the suite: **56 PASS / 0 FAIL** — the suite's throwaway-user hygiene holds and the DB is left canonical.

### Gate 2 — seed idempotency + verify ✅
`pnpm seed` twice, both exit 0, tails `[seed] pages: 4 / posts: 3 / caseStudies: 5 / upload directory holds 18 files / done`. Outputs **byte-identical after stripping the Payload logger's wall-clock `[HH:MM:SS]` prefixes** (the only diff hunks were timestamps on DROPPING/DROPPED/email-adapter lines — same non-determinism the predecessor accepted). `pnpm verify:seed`: **56 PASS, 0 FAIL, "all checks passed"** — the README's "56 assertions" count still matches reality. DB is canonical from here.

### Gate 12 — README fact-check (report only, nothing edited)
Ticket 03's 8-item list, each verified against the finished code this run:

1. **Scripts table / test row — TRUE.** `pnpm test:e2e` / `pnpm test:int` exist and "Playwright + Vitest harness" is exactly what ran green in gate 7. (Omits the combined `pnpm test` and `devsafe` — omissions, not errors.)
2. **Badge/stack versions — TRUE.** Next 16.2.6 · React 19.2.6 · Payload 3.87.0 · Tailwind ^4.3.3 · libSQL · MIT all match `package.json`; the motion work added zero dependencies, so nothing is missing from the stack table.
3. **"No `any`, no `as`, no index signature anywhere in `src/blocks`" — TRUE.** Zero type-position `any`, zero type assertions, zero index signatures in `src/blocks`. Hyper-literal caveat: `src/blocks/sourcing.ts:64` contains `}) as const` — a const assertion, not a type assertion.
4. **Console-clean claim + dev-only `/admin` error note — TRUE**, re-measured (gate 3): production console clean on all nine routes + `/admin` at both widths; the dev-only error did not appear under `pnpm start`.
5. **`pnpm lint` zero errors / zero warnings — TRUE**, re-run this session.
6. **`verify:seed` = 56 assertions — TRUE**, measured 56 PASS three separate times this run.
7. **LICENSE link — TRUE.** `LICENSE` exists, MIT, `Copyright (c) 2026 vali-mohammadi` (the 78642fc fix holds); the README link and badge aren't dangling.
8. **Route inventory / build symbols — STALE (minor).** The README's routes table presents `○` as the 6 frontend routes + `/_not-found`, but the canonical build (gate 4) also carries **`○ /icon-4usi79.svg` + `○ /apple-icon-4usi79.png`** from ticket 06's favicon work. Correction: add the two icon entries (or a parenthetical "plus the two static icon assets"). The `ƒ` row's "`/api`" shorthand acceptably covers `/api/[...slug]`, `/api/graphql`, `/api/graphql-playground`.

Common-sense extras: Quick-start says "fill in the three keys below" — **STALE-ish (minor)**: `.env.example` now also documents the optional `NEXT_PUBLIC_SERVER_URL` (og:image absolutisation, ticket 06); the three required keys are correct, the optional fourth is unmentioned. Seed-inventory arithmetic (51 documents) checks out; `SEED_ADMIN_EMAIL`/`SEED_PASSWORD` overrides are real (`src/seed/copy/team.ts:69,76`); "Site-wide is `revalidatePath('/', 'layout')`" matches `src/hooks/revalidate.ts:132`; the gate-5-vacuity `<details>` claim ("HIT → publish → MISS carrying the new content → HIT") re-measured true in gate 5; nothing in the block-system section is contradicted by the new `src/blocks/CaseStudyShowcase/Rows.tsx` extraction — the README never describes per-block file layout at that grain. **Mermaid: all 3 blocks re-extracted verbatim (awk) and re-rendered with `mmdc` (mermaid-cli 11.x) — 3/3 PARSE OK.**

## Answer

All gates re-proven after every change this effort made, against HEAD `7fb5e99`. Evidence for each lives in the Verification log above; servers all stopped (3180 and the e2e suite's 3110 both verified free), DB left canonical (**56/56** after the final reseed and again after the test suite).

**Gate-by-gate:** 1 dev+`/admin` login ✅ · 2 seed×2 byte-identical (modulo logger timestamps) + verify 56/56 ✅ · 3 console walk 20/20 clean page-loads on routes+`/admin`; 404 shapes carry only the unavoidable document-status line, except one real finding (below) ✅ · 4 build table canonical (9`○`/3`●`/6`ƒ` exactly as specified) ✅ · 5 HIT→publish→MISS-with-change→HIT, both for the edit and the restore, then reseed ✅ · 6 lint 0, tsc clean, grep honest (three predecessor-era `as` assertions in `src/seed/**` only) ✅ · 7 int 3/3 + e2e 5/5, DB canonical after ✅ · 8 PRM structural everywhere measured, 4 screenshots ✅ · 9 overflow walk 55/55 zero offenders ✅ · 10 favicon/OG verified, `og:image` absolute non-localhost ✅ · 11 Lighthouse 100/100/100 on both pages ✅ · 12 README verdicts above (6 TRUE, 1 TRUE-with-caveat, 1 STALE-minor + 1 STALE-ish minor) · 13 keyboard parity holds on `/work`, `/blog`, and the errored contact field ✅.

**Defects REPORTED for the orchestrator (nothing fixed):**
1. **`/favicon.ico` 404s on the unbranded root 404** (`/nonsense`): no root layout → no icon links → browser falls back to `/favicon.ico`, which doesn't exist. One-line fix candidate: ship a `public/favicon.ico`. All other pages (including the branded slug-miss 404s) trigger no such request.
2. **README routes table is missing the two icon `○` entries** (item 8 above) — one-line addition.
3. **README "three keys" intro omits the optional `NEXT_PUBLIC_SERVER_URL`** — optional row or note.

**Not verified, and why:** the literal tab-strip favicon pixel (harness can't capture the tab strip; icon validity/wiring/rendering proven); "`/admin` redirects to `/admin/create-first-user` against an empty database" (needs destroying the DB state; predecessor-verified); the Vercel-deploy section's platform claims (documentation-only, unverifiable locally); the forged-`__prerender_bypass` measurement (predecessor-measured; unchanged code paths, and the int suite still asserts the anonymous-read boundary). Browser-pane screenshots went white during the gate-5 admin session (pane renderer glitch), so publish evidence there is DOM-level (Status/Last-Modified) plus the live-route content change — which is the stronger evidence anyway.
