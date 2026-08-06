# Ticket 07 — Adversarial design & motion review: findings

Reviewer: hostile-design-director pass (ticket 07). Production build at `78642fc`, `PORT=3160 pnpm start`.
Widths: 375 / 768 / 1024 / 1440 / 1920. Routes: all nine + both 404 shapes + contact form states + /admin sanity.
Every finding below was reproduced at least twice (independent runs or source + in-browser measurement).

STATUS: **COMPLETE.** Counts: **0 high · 7 medium · 1 low.** No unresolved high-severity issue — the map's design-review gate is green.
For ticket 08: every finding carries route + width + reproduction + a one-line fix; M1/M2 are the same seam and can land as one change; M4's fix belongs in both files it names.

TICKET 08 DISPOSITION: **all 7 mediums + the 1 low FIXED** (each finding below carries its `FIXED (how)` marker inline). Re-verified after the fixes: Lighthouse accessibility **100** on both `/` and `/work/ostgard` (was 96/96; zero failed audits), M3 line re-measured **6.63:1**, M4 industry **6.98:1** on the hovered ink-900, M5 rest-vs-focused computed styles differ on an errored field. Full verification log in ticket 08's `## Answer`.

Severity scale: **high** = ships-wrong · **medium** = seam · **low** = taste.

---

## High

_None found so far._

---

## Medium

### M1. — **FIXED (ticket 08, via extraction)**: the row treatment was extracted into a shared server component `src/blocks/CaseStudyShowcase/Rows.tsx` (`CaseStudyRows`, exported from `@/blocks`), consumed by BOTH the block Index and `/work` — the two listings can no longer drift. `/work` therefore gains the full treatment: `focus-visible:bg-ink-900` twin on the row link, title/metric lean with `group-focus-visible:` twins, and the `<Reveal stagger={60}>` entrance. `headingLevel` prop keeps the document outline right (`h3` under the block's section `h2`, `h2` under `/work`'s page `h1`). Keyboard-walk verified: see ticket 08's Answer. — `/work` rows: keyboard gets nothing, pointer gets a flatter copy of the `/` block rows — the house focus rule breaks on a top-nav route

- **Route/width:** `/work`, all widths (hover ≥768; focus everywhere).
- **Measured (twice, decontaminated — mouse parked before focus):**
  - Hover: row bg → ink-900, heading → signal, but `headingTranslate: none` — no indent, no metric lean, no arrow (the `/` block rows have all three).
  - **Focus-visible: row bg stays transparent, heading stays paper** — the only feedback is the global outline. On `/` the same visual row lifts + indents under focus (`indexRowFocus: rowBg ink-900, title signal, translate 8px`).
  - Entrance: `document.querySelectorAll('[data-reveal]').length === 0` on `/work` — no reveal at all while every block listing cascades.
- **Source:** `src/app/(frontend)/work/page.tsx` lines 84–104 (`hover:bg-ink-900` with no `focus-visible:` twin; `group-hover:text-signal` with no `group-focus-visible:`; no `<Reveal>`).
- **Why it matters:** ticket 05's recorded house rule — "every `group-hover:` has a `group-focus-visible:` twin" — breaks on one of the four primary nav destinations, and the same rows one click from `/` behave differently for no reason a visitor can see.
- **Suggested fix:** port the `CaseStudyIndex` row treatment (focus twins + title/metric lean + `<Reveal stagger={60}>`) onto `/work`'s rows, or extract a shared row component consumed by both.

### M2. — **FIXED (ticket 08)**: the row link gained `hover:bg-ink-900 focus-visible:bg-ink-900` (the surface fills the cell between the row's own hairlines exactly — this listing is contained, so the surface matches the hairline width rather than bleeding past it), the title gained its `group-focus-visible:text-signal` twin, and the `<ul>` became `<Reveal as="ul" stagger={60}>` so the rows cascade like every other listing. Kept the blog rows as their own markup (not merged into `CaseStudyRows`) — different data shape (image/byline/excerpt vs industry/metric), only the grammar is shared. Verified in-browser: see ticket 08's Answer. — `/blog` rows are the flattest listing on the site: no hover surface, no focus feedback, no entrance

- **Route/width:** `/blog`, all widths.
- **Measured (twice):** hover → `rowBg: rgba(0,0,0,0)` (no surface lift anywhere), title → signal; focus-visible → row transparent AND title stays paper — zero row feedback beyond the global outline. `[data-reveal]` count: 0.
- **Source:** `src/app/(frontend)/blog/page.tsx` line 99 (row link carries `transition-colors` but no `hover:bg-*`), line 129 (`group-hover:text-signal`, no focus twin).
- **Suggested fix:** minimum parity: `hover:bg-ink-900 focus-visible:bg-ink-900` on the row link + `group-focus-visible:text-signal` on the title; consider the same `<Reveal stagger={60}>` the block listings use.

### M3. — **FIXED (ticket 08)**: `text-faint` → `text-muted` on the closing line, with a comment recording that faint is only safe on ink-950. Re-measured in-browser: see ticket 08's Answer. — Contact success panel: closing line is `text-small text-faint` on `bg-ink-850` — measured 4.25:1, fails AA for small text

- **Route/width:** `/contact` success state, all widths.
- **Measured (twice: independent hex arithmetic + in-browser computed styles on the live panel):** the "Forgot something?" line computes `rgb(122,122,132)` on panel bg `rgb(22,22,27)` → **4.25:1**, under the 4.5:1 floor. `--color-faint` was measured to 4.66:1 against ink-950 and the palette docblock calls that "the floor for AA small text" — the panel surface is ink-850, two steps lighter. New colour combination from ticket 06.
- **Repro:** submit a valid enquiry on `/contact`; inspect the last paragraph of the success panel.
- **Source:** `src/app/(frontend)/contact/EnquiryForm.tsx` line 254.
- **Suggested fix:** `text-faint` → `text-muted` on that one line (muted ≈6.6:1 on ink-850). Same check applies to any future faint-on-850 pairing.

### M5. — **FIXED (ticket 08)**: dropped `focus:outline-none` from the shared `INPUT` class, so the fields wear the global 2px signal `:focus-visible` ring (at 2px offset) on top of the border swap — the one treatment every other stop on the site already wears. Errored-field rest vs focused computed styles verified different: see ticket 08's Answer. — An errored form field has NO visible focus indicator — the focus ring disappears exactly where the error flow sends you

- **Route/width:** `/contact` error state, all widths, keyboard.
- **Measured (twice, with the 150ms colour transition allowed to settle):** the shared input class is `focus:border-signal focus:outline-none` — the global 2px `:focus-visible` outline is suppressed and the 1px border-colour swap ink-700→signal is the entire focus treatment. On a field that failed validation the border is **already signal at rest** (`error && 'border-signal'`), so rest and focused states are computed-identical: `{border: rgb(255,59,47), outline: none, boxShadow: none}` both ways, while `:focus-visible` matches. A keyboard user re-entering the errored message field gets zero visual confirmation of where they are — in the one flow where the site has just told them to go fix that field.
- **Repro:** submit `/contact` with a 5-character message; Tab (or click) into the errored message field; nothing changes.
- **Source:** `src/app/(frontend)/contact/EnquiryForm.tsx` line 285 (`INPUT` const) + line 306 (`error && 'border-signal'`).
- **Suggested fix:** don't suppress the ring — drop `focus:outline-none` (the global 2px signal outline at 2px offset reads fine on these fields), or keep it and add `focus-visible:outline-2 focus-visible:outline-signal` so the errored state still has a distinct focus affordance. (Clean fields pass today: ink-700→signal border change confirmed.)

### M4. — **FIXED (ticket 08)**: the industry `<p>` in the shared `CaseStudyRows` component gained `transition-colors group-hover:text-muted group-focus-visible:text-muted`, mirroring the metric label — and because M1's extraction made both listings render this one component, the fix lands on `/` and `/work` in one place. Re-measured hovered contrast in-browser: see ticket 08's Answer. — Hovered index rows drop the industry column below AA: faint on ink-900 = 4.47:1

- **Route/width:** `/` (caseStudyShowcase index) and `/work`, ≥768, hover + focus states.
- **Measured (twice, in-browser computed styles):** row hover lifts bg to `rgb(16,16,20)` (ink-900); the `text-small text-faint` industry column stays `rgb(122,122,132)` → **contrast 4.47:1**, under the 4.5:1 AA floor the palette treats as binding. The metric *label* was given exactly this fix (lifts to muted → measured 6.98:1 on the hovered bg); the industry column was missed. Same 4.47:1 on `/work` rows.
- **Source:** `src/blocks/CaseStudyShowcase/Index.tsx` lines 65–67; `src/app/(frontend)/work/page.tsx` lines 95–97.
- **Suggested fix:** add `transition-colors group-hover:text-muted group-focus-visible:text-muted` to the industry `<p>`, mirroring the metric label.

### M6. — **FIXED (ticket 08)**: visuals unchanged; every control gains an invisible `before:absolute` hit extension — dots `-inset-x-1.75 -inset-y-2.25` (10×6 → 24×24; active 24×6 → 38×24), arrows `-inset-2` (14×20 → 30×36). Dot row gap 8px → 14px (`gap-3.5`): the geometric minimum at which 24px-wide hit boxes cannot overlap (centres were 18px apart; no gap keeps 10px dots, 8px gaps AND non-overlapping 24px targets). Deviation from the suggested "≥8px spacing between hit areas": that needs a 22px gap, a visible redesign of the row — tangent hit boxes satisfy WCAG 2.5.8 by SIZE (spacing exception not relied on), leave no dead zone, and Lighthouse `target-size` passes: see ticket 08's Answer. — Carousel controls fail WCAG 2.5.8 target size — and it is the only thing holding `/` below a perfect accessibility score

- **Route/width:** `/` testimonial slider; most acute at 375.
- **Measured (twice: in-browser boxes + Lighthouse):** dots are **10×6 px** (24×6 active); prev/next arrows are **14×20 px**. WCAG 2.5.8 (AA) asks 24×24 CSS px. Lighthouse independently fails its `target-size` audit on exactly these buttons — the one failed audit on `/`, and the reason Accessibility reads 96 instead of 100.
- **Source:** `TestimonialSlider/Carousel.tsx` — `h-1.5 w-2.5`/`w-6` dots, bare `text-small` arrow buttons; no padding, no expanded hit area.
- **Suggested fix:** keep the visual size, expand the hit area (`relative before:absolute before:-inset-2` on dot/arrow buttons, or padding + negative margin), and add ≥8px effective spacing between dot hit areas.

### M7. — **FIXED (ticket 08)**: the ordinal moved inside the `<dd>` as an `aria-hidden` block-level first child (its classes kept; the `mt-4` moved from the old `<dd>` onto the value heading, so the rendered stack is pixel-identical). Group divs now contain only dd+dt, matching the statsBand shape that passes. Lighthouse `definition-list` re-run: see ticket 08's Answer. — `/work/[slug]` metrics band: invalid `<dl>` grouping — a bare ordinal `<span>` sits directly in the group `<div>`

- **Route/width:** all four `/work/[slug]` pages, all widths.
- **Measured (twice: Lighthouse `definition-list` audit fails on `dl.mt-8` with "div > span"; confirmed in source):** each metric group renders `<div><span>{ordinal}</span><dd>…</dd><dt>…</dt></div>`. Per the HTML spec a `<div>` child of `<dl>` may contain only dt/dd content, so the bare ordinal span makes the list ill-formed — screen readers can mis-associate the term/definition pairs, Lighthouse holds Accessibility at 96 on the detail route, and this Lighthouse build also flags its a11y tree check because of it. (The home statsBand passes — its groups contain only dd+dt.)
- **Source:** `src/app/(frontend)/work/[slug]/page.tsx` lines 112–120.
- **Suggested fix:** move the ordinal inside the `<dd>` (as an `aria-hidden` first child, keeping its classes) — or drop the `dl` semantics for this band; either restores a well-formed tree without changing the rendered look.

---

## Low

### L1. (Promoted to M6 after Lighthouse corroboration — see above.)

### L2. — **FIXED (ticket 08, per the suggested fix)**: dropped the `delay={240}` prop, added `lg:[--reveal-delay:240ms]` to the facts `<Reveal className>`. Mechanism recorded as a small extension of the Reveal contract (in `Reveal.tsx`'s prop docs): the `delay` prop IS the `--reveal-delay` variable set inline, so breakpoint-scoped delays are spelled through `className` — same variable, and PRM still flattens it because the reduced-motion block zeroes `transition-delay` itself, not the variable (verified under emulation: see ticket 08's Answer). — Split-hero facts column: the 240ms delay is choreography for a layout that isn't on screen below `lg`, and on short phones it becomes a dead wait

- **Route/width:** `/` at 375 (and every width <1024).
- **Measured (twice):** at 375×812 the facts top edge sits at 681px — inside the IO's fire-on-load band, so the 240ms beat lands as designed. At **375×667** the wrapper is `pending` below the fold and enters **by scroll**, where it waits a computed `transition-delay: 0.24s` and then fades for 450ms — up to ~700ms of empty hairline rows for a column that, stacked under the claim, is not being "read in parallel" with anything.
- **Verdict on ticket 04's queued question:** the beat is right at `lg+` (level columns, lands with the CTAs — keep it); it is wrong as a scroll-entry delay on stacked layouts. Borderline, filed as taste.
- **Suggested fix:** scope the delay to the split layout's breakpoint — drop the `delay={240}` prop and put `lg:[--reveal-delay:240ms]` in the facts `<Reveal className>` (`src/blocks/Hero/Split.tsx` line 47), so <1024 reveals with no dead wait.

---

## Queued-item verdicts (tickets 04/05/06 Answers)

1. **04 — 240ms facts delay at 375:** CONFIRMED as finding **L2** (fine at 375×812 where it fires on load; a dead 240ms wait on scroll-entry at shorter viewports; fix is a breakpoint-scoped delay).
2. **04 — statsBand reveals as one piece:** CLEARED — accepted. Verified in-browser: two-step stagger (`P` eyebrow → `DL` band, 60ms apart). The hairline-mosaic reason is real (a pending cell would expose the ink-800 slab), the band reads as one statement, and per-cell cascade would add a second motion idea to a one-idea block. No new evidence against the recorded decision.
3. **04+05 — total reveal cadence on `/`:** CLEARED — no queueing fatigue. Measured: 9 reveal wrappers across 8 blocks; every ramp ends ≤750ms (min 450, max 750 — the six-row ledger); blocks arm independently on their own viewport entry, so nothing chains; reveals never block interaction. At no realistic viewport do more than two ramps overlap, and overlapping ramps run in parallel.
4. **05 — grid-card `inset-ring` (the one non-token effect):** CLEARED — acceptable. Measured: transition list is exactly `background-color, box-shadow` at the 150ms default; rest state is a transparent inset ring → hover/focus `rgb(46,46,55)` (ink-700) 1px inset. No movement exists to reduce, so PRM-static-safety is structural, and the border-not-translate choice protects the `gap-px` mosaic (a translate would shear the hairlines — verified visually at 1024). The "non-token" aspect is the property, not a magnitude; duration/easing still ride tokens.
5. **05 — `/work` flatter than block index rows:** CONFIRMED as finding **M1** (plus the sharper keyboard gap found on re-verification).
6. **06 — success panel `role="status"` + programmatic focus:** CLEARED — accepted. Measured: `document.activeElement === panel`, `role="status"`, `tabIndex -1`, form unmounted. Some SR/browser pairs will announce twice (focus reads the content, the status insertion reads it again); the content is four short lines, and the alternative — focus alone on a plain `<div>`, which some VoiceOver combinations treat as silence — is the worse failure. Defensive redundancy on a rare, terminal state is the right trade.
7. **06 — `/nonsense` unbranded root 404:** CLEARED — accept as recorded. Verified twice on the fresh build: HTTP 404, Next's default styling, no site chrome. Branding it requires a top-level `src/app/not-found.tsx` + root layout — the move the globals.css banner names as the most likely way to break `/admin`. Wrong trade for a URL class that in practice is typo traffic; the four segment boundaries and the pages-collection boundary are branded (verified `/work/nope` renders the designed 404 with chrome, `Reveal`, and both escape links).

---

## Verification log (evidence base)

- `pnpm build` at `78642fc` (post-restart, re-verified): route table canonical — 6 frontend `○` + `/_not-found` + `○ /apple-icon-4usi79.png` + `○ /icon-4usi79.svg`, 3 `●`, `ƒ` only admin/api + two preview handlers.
- Misses return real 404s (re-verified on fresh server): `/` 200, `/work` 200, `/work/nope` 404, `/nonsense` 404, `/admin` 200.
- Sweep, 11 URLs × 5 widths: **zero horizontal overflow** (`scrollWidth == viewport` everywhere including 1920), zero stuck `data-reveal="pending"` after scroll, no console errors beyond the 404 document itself on 404 URLs. Artifacts: scratchpad `shots/*.png`, `shots/sweep.json`.
- Per-section screenshots at 768/1024, all 9 routes: scratchpad `sections/*.png`. The "undesigned band" holds up: hero split stacks cleanly at 768 and splits 7/4 level at 1024; ledger 12-col grid engages at exactly 768 with no cramping; case cards 2-up at 1024 composed; team grid 2-up at 768 fine.
- Motion hygiene scan on `/` and `/work/ostgard`: **zero `transition: all`**, **zero `will-change`**, **zero infinite animations**; DOM 406 / 204 nodes (reveal wrappers add no bloat — most are existing semantic elements via `as=`).
- In-browser measurement runs 1 & 2: scratchpad `verify07/report.json` (+ hover/focus screenshots).
- **Reduced-motion emulation (`reducedMotion: reduce`), all structural checks pass:** `--reveal-distance → 0rem`, `--press-scale → 1`; pending reveal computes `translate 0px / delay 0s` (pure fade, nothing withheld — 0 pending after scroll walk); carousel hidden slide translate 0 and dots transition `background-color` only; ledger hover translate 0 with colour intact; FAQ `::details-content` and chevron transitions `none`; case-card zoom computes `scale: 1`; mobile-nav panel translate 0. Degraded pages screenshotted (`verify07/prm-home-1440.png`) — identical settled layout, still fully designed.
- **Carousel behaviour:** container height constant **312px** across all four slides and after wrap; exactly one non-inert slide at every step; counter/dot/inert advance in lockstep; dot row width constant (one 24px dot, rest 10px). Interruption (two Next presses 60ms apart): old slide caught mid-fade at opacity 0.93→ reversing, no restart, settles to exactly one visible slide at 312px. Keyboard Tab sequence around the carousel: visible slide link → 4 dots → prev → next → out; **zero stops inside inert slides** (an earlier `tabIndex`-property probe suggesting otherwise was a probe artifact — inert doesn't change the property).
- **FAQ (`/services`):** keyboard Enter opens/closes; `::details-content` interpolates height (mid-open 142.5px of 149.6 at ~100ms, mid-close 7.9px/opacity 0.05 at ~60ms — close faster than open as designed); chevron uses the `rotate` property (180deg, 250ms, ease-spring — an earlier `transform` probe was reading the wrong property).
- **Mobile nav (375):** opens with fade (close caught mid-fade at opacity 0.05 — animated dismissal confirmed), `scrollWidth` stays 375 while open, chevron flips, `summary` wears the focus outline.
- **Keyboard walk, all 9 routes + `/work/nope` at 1280:** every Tab stop wears the 2px outline except the four `/contact` fields, which swap border ink-700→signal instead (adequate on clean fields — but see **M5** for errored fields); skip link is the first stop everywhere and becomes visible when focused (133×40 @ 16,16); zero focus traps; zero stops in inert content.
- **Contact form states (form run, `verify07/form-report.json` + screenshots):** pending — button disabled with constant width 126.88px (zero reflow) and sr-only live text "Sending your enquiry."; error — summary inside the permanently-mounted `aria-live="polite"` wrapper, entrance `opacity, translate 0.25s` house ease-out (tokens), `aria-invalid` + `aria-describedby="message-error message-hint"` wired, and an identical resubmission **remounts** the summary node (re-announce + re-entrance verified); success — panel focused, `role="status"`, form unmounted.
- **DB writes this review:** enquiry **id 2** (name "Ticket 07 QA", `qa-ticket07@example.com`) — for ticket 09's cleanup alongside ticket 06's id 1. The error-path submissions created no rows (server rejected).
- **Lighthouse (desktop, navigation mode, chrome-devtools):**
  - `/` — Accessibility **96**, Best Practices **100**, SEO **100**. One failed audit: `target-size` (= M6).
  - `/work/ostgard` — Accessibility **96**, Best Practices **100**, SEO **100**. One failed audit: `definition-list` (= M7).
  - Performance category isn't exposed by this tool; measured with a performance trace instead (below). Nothing scored under 90 anywhere.
- **Performance traces (unthrottled, local):** `/` LCP **697ms** (TTFB 8ms + render delay 689ms), CLS **0.00**; `/work/ostgard` LCP **119ms**, CLS **0.00**. No long-task stalls, no IO storms, no render-blocking findings with savings > 0. *Observation, not a finding:* ~0.5s of the home LCP is the hero's own entrance fade (the LCP element starts at opacity 0 inside the load-fired `<Reveal>`; the detail route, whose h1 doesn't reveal, paints at 119ms). That is the recorded, intended read per ticket 04, the no-JS gate protects crawlers, and CLS is zero — but on a throttled mobile Lighthouse run this will inflate the reported LCP; worth knowing before anyone chases a "slow LCP" ghost.
- **`/admin` visual sanity:** login page renders pure Payload default (light theme, native controls, Payload favicon) — zero Tailwind bleed; screenshot `review/admin-login-sanity.png`. Enquiries verified via REST instead of driving the panel.
- **404 surfaces:** `/work/nope` (segment boundary) is fully on-brand at 1440 — chrome, `404` eyebrow, display heading, accent + quiet escape links. `/nonsense` is Next's default white card (recorded limit, queued-item 7) — jarring against the brand but correctly 404, correctly rare.
- **Reading surfaces at 375:** post page is one unit reveal, prose measure intact, no per-paragraph motion — verified visually and by reveal count (1).

## Motion-axis verdict (review-animations lens: default to flagging, approval is earned)

| Before | After | Why |
| --- | --- | --- |
| `delay={240}` on the split-hero facts `<Reveal>` at every width | `lg:[--reveal-delay:240ms]` via className, no `delay` prop | The beat choreographs a two-column read that only exists ≥1024; below that it is a dead 240ms wait on scroll entry (L2) |
| _no other motion changes requested_ | — | Every effect audited answered "why does this animate" with hierarchy or acknowledgement; durations 150–450ms within policy; easings are the house curves; zero `transition: all`, zero `ease-in`, zero keyframe loops, zero layout-property animation (FAQ height goes through `interpolate-size` on `::details-content`, a deliberate, fallback-tiered exception); everything rapid-fire (carousel, dots) is a retargeting transition, not a keyframe |

**Decision: Approve** (with L2 as the one motion nit). Nothing loops, nothing fires twice (fire-once re-verified in both motion modes), nothing animates on keyboard-frequency actions, reduced-motion is structural and measured. The findings that matter on this site (M1–M7) are design/accessibility seams, not motion defects.

## Genuinely good

- **Token discipline is real and enforced structurally.** Every translate/scale measured in the browser resolves from `--reveal-distance`/`--press-scale` (facts delay 0.24s, ledger indent 8px = distance/2, card zoom 1.03 = 2−press-scale). The hygiene scan found literally zero `transition: all`, zero `will-change`, zero looping animations on the audited routes.
- **The `/` index-row hover is the best interaction on the site** — title indents 8px toward the metric, metric leans 8px back, label lifts to muted: the row states a relationship, and its focus-visible twin is a true twin (measured identical, plus the outline).
- **Reveal cadence is disciplined**: 40–60ms steps, ramps capped at 750ms, one motion idea per block, blocks arming independently — the page never queues.
- **Zero horizontal overflow at every width from 375 to 1920** on all eleven URLs — measured by bounding-box walk, not eyeballed.
- The statsBand hairline mosaic + one-piece reveal reads as a single typeset statement — the recorded decision holds up in the browser.
- **The carousel is genuinely well-built**: constant 312px height through every state including wrap-around and interruption; interruption retargets mid-fade (caught at opacity 0.93 reversing, no restart); `inert` actually removes hidden slides from the Tab walk; the constant-width dot row is honest pagination.
- **PRM is a mechanism, not a checklist** — every one of the eight effect families degraded to fade-or-nothing under emulation with zero per-component exceptions found, and the two recorded escapes (dot width, `::details-content` height) both measured correct. The degraded site is not a lesser site.
- **The contact form's three states are the best-engineered detail of the effort**: constant-width pending cross-fade (126.88px, zero reflow, measured mid-flight), a permanently-mounted live region whose summary remounts to re-announce identical rejections, and a success panel that takes focus because the button it replaced is gone.
- The branded segment 404s (`/work/nope` et al.) are a page you could ship as a screenshot — voice, hierarchy and both escape hatches present.
- Lighthouse: 100/100 Best Practices and SEO on both audited routes; both accessibility 96s trace to exactly the two findings above (M6, M7), nothing hidden.
