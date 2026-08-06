# Apply the review findings + the responsiveness fine pass

Type: task
Status: resolved
Blocked by: 07
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3170 · May reseed: NO (DB read-only)

## Question

Nothing to decide — execute `.scratch/nextnote-polish-and-publish/review/07-findings.md` and finish the responsive story. You run alone with whole-`src/` ownership (the only ticket that gets it), because the findings will cut across every boundary the wave-2 agents kept.

1. **Fix every high finding. Fix mediums unless you record a reason not to. Lows are judgement** — record each skip.
2. **Responsiveness fine pass** (the part no earlier ticket owned): the 768–1024 tablet band (split hero, ledger rows and index rows were designed at 375 and 1440 — make the middle deliberate); ≥1920 (max-width behaviour must look intentional, not stretched); landscape-phone sanity check (≈844×390); text-wrap `balance`/`pretty` on headings/ledes where supported.
3. Re-verify after EVERY structural fix, and finally in one sweep: `tsc`/`lint`/`build` clean, static table unchanged, bounding-box overflow walk at **375, 768, 1024, 1440, 1920 — zero offenders at all five**, reduced-motion still honoured, `/admin` still isolated.
4. Update `07-findings.md` in place: each finding marked fixed / skipped-with-reason, so the record shows what happened, not just what was found.

**Owns:** all of `src/**` plus the findings file. **Must not touch:** `README.md`, `tests/**`, `package.json`, seed data. Zero new dependencies. Do not commit. Port 3170; DB read-only.

## Answer

All seven mediums and the one low from `../review/07-findings.md` are **fixed** (statuses banked inline in that file as each fix landed, per the interruption-resilience instruction), the responsive fine pass is done, and every gate re-verified on the production build at port 3170. The settled items (statsBand one-piece, grid-card `inset-ring`, success-panel `role="status"`+focus, `/nonsense` unbranded, `/` reveal cadence) were **not touched**.

### Per-finding disposition

| Finding | Disposition | How |
| --- | --- | --- |
| M1 `/work` rows flat + keyboard-dead | **FIXED** | Extracted the block Index row treatment into a shared server component (see below); `/work` now gets focus twins, title/metric lean, industry lift and `<Reveal stagger={60}>` |
| M2 `/blog` rows flattest listing | **FIXED** | Row link: `hover:bg-ink-900 focus-visible:bg-ink-900`; title: `group-focus-visible:text-signal`; list became `<Reveal as="ul" stagger={60}>`. Kept as its own markup — different data shape (image/byline/excerpt), only the grammar is shared |
| M3 success line 4.25:1 | **FIXED** | `text-faint` → `text-muted` on the closing line (+ comment: faint is only safe on ink-950). Re-measured **6.63:1** on ink-850 |
| M4 hovered industry 4.47:1 | **FIXED** | Industry `<p>` gains `transition-colors group-hover:text-muted group-focus-visible:text-muted` — in the shared component, so `/` and `/work` in one change. Re-measured **6.98:1** on hovered ink-900 |
| M5 errored field: no focus indicator | **FIXED** | Dropped `focus:outline-none` from the shared `INPUT` class — fields wear the global 2px signal ring at 2px offset on top of the border swap. Errored field measured: rest `outline none / border signal` → focused `outline 2px solid signal offset 2px / border signal` |
| M6 carousel targets 10×6 / 14×20 | **FIXED** | Visuals unchanged; invisible `before:absolute` hit extensions — dots `-inset-x-1.75 -inset-y-2.25` → 24×24 (active 38×24), arrows `-inset-2` → 30×36; dot row gap 8→14px (`gap-3.5`), the geometric minimum for non-overlapping 24px hit boxes. Deviation recorded: the suggested "≥8px spacing between hit areas" needs a 22px gap (visible redesign); tangent hit boxes satisfy 2.5.8 by size and leave no dead zone. `elementFromPoint` probes confirm the pseudos capture clicks; Lighthouse `target-size` passes |
| M7 invalid `<dl>` grouping | **FIXED** | Ordinal moved inside the `<dd>` as `aria-hidden` block first child; `mt-4` moved onto the value heading — rendered stack pixel-identical, groups now dd+dt only. Lighthouse `definition-list` passes |
| L2 240ms facts delay below `lg` | **FIXED** | `delay={240}` prop dropped; `lg:[--reveal-delay:240ms]` in the facts `<Reveal className>` |

### M1 extraction decision

**Extracted** — `src/blocks/CaseStudyRows` in `src/blocks/CaseStudyShowcase/Rows.tsx`, exported from `@/blocks`, consumed by both `src/blocks/CaseStudyShowcase/Index.tsx` and `src/app/(frontend)/work/page.tsx`. The two listings render the same data with the same treatment one click apart; a shared server component makes drift impossible (M1 *was* drift). One prop, `headingLevel: 'h2' | 'h3'`, keeps the document outline right (`h3` under the block's section `h2` on `/`, `h2` under `/work`'s page `h1` — verified in the DOM on both routes). No client boundary added — `<Reveal>` was already at both call sites.

### L2 mechanism (small, recorded Reveal-contract extension)

The `delay` prop is exactly the `--reveal-delay` CSS variable set inline, so a breakpoint-scoped delay is spelled through `className` — `lg:[--reveal-delay:240ms]` — same variable, no new API. Recorded in `Reveal.tsx`'s prop docs with the rule "don't use both spellings on one element". PRM flattening is untouched because the reduced-motion block zeroes `transition-delay` itself, not the variable. Measured: at 1440 the facts wrapper computes `transition-delay: 0.24s` (var `.24s`, no inline style); below `lg` the var is unset and delay computes `0s`; under PRM emulation at 1440 the var still reads `.24s` but delay computes **`0s`** — the unlayered rule wins, exactly as designed.

### Responsive fine pass

- **`text-balance` on `<Heading>`** (`src/components/Text.tsx`): decided by measurement, not taste — a nine-width × nine-route survey of real rendered line geometry. Wins: post titles at 375 went 21–30% → 100% last-line fill, the post detail h1 14% → 100% at 500–1024, `/work` h1 32% → 100% at 375, the `/services` FAQ h2 47% → 100% at 1024–1920, `/contact` "Four things worth knowing first." 17% → 78% at 1280, `/about` h2 32% → 88%. Zero regressions: the display heroes have authored line structure and are no-ops under balance; single-line headings unaffected; no element changed line count.
- **`text-pretty` on `<Lede>`**: ledes measured 8–23% last-line fill (one-word orphans) at phone widths on five routes; `pretty` lifts them (e.g. home lede 11% → 26% at 375) without ever adding a line. Unsupported browsers ignore both properties.
- **768–1024 band**: the review's verdict ("holds") respected — no churn. The band's one measured defect (FAQ h2 orphan at 1024) is fixed by the balance change; `/blog` rows at 768 and the new row treatments verified composed by screenshot.
- **≥1920**: verified intentional — full-bleed hairlines with the centered 75rem page column read as a decision; zero overflow at 1920 on all eleven URLs.
- **Landscape phone (844×390)**: full nav (not burger) at 844, display hero unclipped, zero overflow on all eleven URLs, all reveals fire under a stepped scroll walk, and the L2 fix means the stacked facts column no longer dead-waits here.

### Verification (production build, `pnpm build && PORT=3170 pnpm start`)

- **`npx tsc --noEmit`**: "TypeScript: No errors found". **`pnpm lint`**: "ESLint: No issues found". **`pnpm build`**: route table canonical — `○` /, /_not-found, /about, /apple-icon-4usi79.png, /blog, /contact, /icon-4usi79.svg, /services, /work (6 frontend + not-found + 2 icons); `●` /blog/[slug], /services/[slug], /work/[slug]; `ƒ` only admin/api + /next/preview + /next/exit-preview.
- **Lighthouse (desktop, navigation, chrome-devtools)**: `/` — Accessibility **100**, Best Practices 100, SEO 100, **0 failed audits** (target-size now passes). `/work/ostgard` — Accessibility **100**, Best Practices 100, SEO 100, **0 failed audits** (definition-list now passes). Both were 96 with exactly M6/M7 as the sole fails.
- **Contrast re-measurements (in-browser computed styles)**: M3 line `rgb(156,156,166)` on panel `rgb(22,22,27)` = **6.63:1** (old faint pairing re-measured 4.25:1 for reference; measured via the panel's exact class strings injected on `/contact` — a real success submission would have written a DB row, which this ticket is forbidden to do; the shipped bundle was greped to confirm the success panel carries `mt-8 text-small text-muted` and the old class is gone). M4 industry on focused/hovered row bg `rgb(16,16,20)` = **6.98:1**, metric label same.
- **M5 computed styles, errored `message` field** (5-char message rejected server-side — no DB row): rest `outline-style none / border rgb(255,59,47)` → focused `outline 2px solid rgb(255,59,47) offset 2px / border rgb(255,59,47)` — different, and `:focus-visible` matches.
- **Overflow walk**: 11 URLs (9 routes + `/work/nope` + `/nonsense`) × **375 / 768 / 1024 / 1440 / 1920 / 844×390** = 66 checks: `scrollWidth == viewport` everywhere, **zero bounding-box offenders**. Stepped-scroll reveal walk: 0 stuck `pending` (incl. the new `/work` and `/blog` reveals, at 375 and 844×390).
- **PRM emulation (Playwright, `reducedMotion: 'reduce'`)**: `--reveal-distance → 0rem`, `--press-scale → 1`; facts delay computes 0s at lg (L2 spot-check above); focused row title translate **0px** with color still committing to signal (lean gone, fade kept); `/blog` and `/work` stagger children delay 0s / translate none; carousel dot transition-property computes `background-color` only; the form-entrance class pair computes translate 0px. Nothing new animates under PRM.
- **Keyboard walks (Playwright, Tab)**: `/work` — skip link first; all four row links wear the 2px ring AND lift (bg ink-900, title signal) on focus-visible. `/blog` — all three rows same. `/contact` error state — errored field visibly changes on focus (above); clean fields keep border-swap + ring.
- **Carousel invariants after M6**: dot row width constant **96px** through five advances incl. wrap; slide stack height constant; exactly one non-inert slide. Hit probes: clicks 7px beside / 9px above the dot visual land on the button.
- **`/admin` isolation**: `--color-ink-950`, `--reveal-distance`, `--ease-spring` all EMPTY on `/admin`'s `:root`; Payload login renders styled.
- **DB**: read-only honoured — error-path submissions only (server rejects, no rows). Test enquiries ids 1–2 left for ticket 09.
- Server on 3170 stopped on exit.

### For ticket 09

- Test enquiries **ids 1 and 2** still await cleanup (unchanged by this ticket — no new rows created).
- README re-check list: this ticket added a shared `CaseStudyRows` component under `src/blocks/CaseStudyShowcase/` and `text-balance`/`text-pretty` to the typography primitives — nothing the README describes structurally, but if it names block counts/files, re-check.
