# Block motion pass A — hero, statsBand, logoCloud, ctaBand

Type: task
Status: resolved
Blocked by: 02
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3130 · May reseed: NO (DB read-only)

## Question

Nothing to decide except craft — apply the ticket-02 motion system to the four "statement" blocks. Read ticket 02's answer first: its tokens and reveal component are your entire vocabulary. Hardcoded curves or durations are a defect. Consult `emil-design-eng` for restraint.

- **hero** (both variants): considered entrance — eyebrow → heading → lede → CTAs with a small stagger; the split variant's facts column follows. The accent word (asterisk-marked run) may take a subtle treatment but must never loop or shimmer. Keep it server-rendered: entrance = CSS animation triggered on load or via the reveal component, no bespoke client code.
- **statsBand**: values may count up ONLY if it can be done accessibly (fires once, respects reduced-motion, no layout shift from changing digit widths — `font-variant-numeric: tabular-nums`). If it can't be clean, a reveal-with-stagger is the better call — record which you chose and why.
- **logoCloud**: reveal stagger; hover clarifies (e.g. mute→full contrast). No marquee.
- **ctaBand**: entrance + the primary CTA's hover/pressed treatment inherited from the ticket-02 Button work; nothing bespoke.
- Every effect honours reduced-motion via the ticket-02 mechanism. Nothing fires more than once per page view. `content-visibility`/`will-change` only with a measured reason.
- **Verify**: `tsc`/`lint`/`build` clean; static table unchanged; 375px zero overflow on `/` (bounding-box walk); screenshot each block before/after at 375 and 1440; reduced-motion emulated and screenshotted.

**Owns:** `src/blocks/Hero/**`, `src/blocks/StatsBand/**`, `src/blocks/LogoCloud/**`, `src/blocks/CtaBand/**`.
**Must not touch:** other block dirs, `src/blocks/{RenderBlocks,config,index,types}*`, `src/components/**`, `globals.css`, routes. Zero new dependencies, zero new client components unless recorded with a reason. Do not commit. Port 3130; DB read-only.

## Answer

Everything below is ticket-02 vocabulary only — `<Reveal>` (unit + stagger + delay) and the tokens it rides. **Zero literal milliseconds, curves, distances or scales were written into CSS/styles; zero new client components; zero new dependencies; no CSS files added.** The only numbers in the diff are `<Reveal>` props (`stagger`, `delay`), which are the component's public API and are flattened structurally under PRM (`[data-reveal] { transition-delay: 0ms }` in the unlayered block). Nothing keys on a block `id`.

### hero — both variants (`Hero/Centred.tsx`, `Hero/Split.tsx`)

- **Centred**: the inner `text-center` div became `<Reveal stagger={60}>` — eyebrow → heading → lede → CTAs → availability cascade at the house step. One observer.
- **Split**: the claim column became `<Reveal stagger={60}>` (same cascade); the facts column became a second `<Reveal delay={240}>` rising as ONE unit, landing with the CTAs — the ledger is read in parallel, not as a sixth line of the claim, and its rows deliberately do not cascade (one motion idea per block).
- **Load-trigger call, recorded**: a CSS-keyframe entrance (plays at first paint, no hydration wait) was considered for the above-the-fold case and REJECTED for three reasons: (a) its stagger would need literal `animation-delay` milliseconds outside the token vocabulary, and the PRM block flattens `[data-reveal]` delays, not bespoke keyframe delays — it would silently sidestep the ticket-02 mechanism, the exact defect the contract names; (b) keyframes replay when live-preview refreshes remount DOM, violating fires-once, where `<Reveal>`'s state survives refreshes by design; (c) it would add a second motion-CSS location (blocks own no CSS today) for a benefit of a few hundred ms on first paint. The IO reveal firing on load is the intended read.
- **Accent word**: no treatment of its own — it rises with its heading line, once. Anything more (sweep, shimmer, pulse) is decoration and flirts with the loop/shimmer ban.

### statsBand — count-up: **NO** (recorded call)

Chose the reveal. Three reasons, each alone sufficient:
1. **Free-text values** (`118`, `11 days`, `3 in 5`, `£2.1m`) — a counter needs brittle prefix/suffix/decimal parsing of editor-authored strings.
2. **Layout stability requires `tabular-nums`**, and the block's own docblock records tabular figures as deliberately absent — proportional figures sit better in the display face at this size. The ticket's own precondition cannot be met without reopening a settled typographic decision.
3. It would be a **new client component** with JS-side timing outside the CSS token system — the map says weigh that hard, and a stagger achieves the same hierarchy for zero client cost. (Plus the a11y tax: mid-count values are noise to screen readers.)

Shape of the reveal: `<Reveal stagger={60}>` over **two steps — eyebrow, then the whole band as one piece**. Per-cell cascade was tried on paper and rejected for a measured visual reason: the hairlines are drawn by `gap-px` over the `dl`'s `bg-ink-800`, so a pending (transparent) cell exposes an ink-800 slab where the number should be — "hidden" would not be invisible. The band arriving whole also matches its voice: it is one statement, not four.

### logoCloud

Eyebrow in its own unit `<Reveal>`; the `ul` became `<Reveal as="ul" stagger={40} delay={60-if-eyebrow}>` — 40ms step (inside the contract's 40–80 band) because the marks are small and numerous: 60ms across the row reads as a queue, 40ms as one gesture. Five seeded logos, well under the eleven-step CSS ramp. **No marquee.** Hover stays the pre-existing mute→full (`opacity-60 → hover:opacity-100` on the bare `transition-opacity`, i.e. the 150ms/`ease` defaults from the tokens; Tailwind v4's `hover:` is already gated on hover-capable devices).

### ctaBand

`<Reveal stagger={60}>` inside the `Measure`: heading → body → CTAs — the page closes on the same cadence it opened. The ink-900 surface itself sits OUTSIDE the Reveal and never hides or moves: the destination is stable, the words arrive. Pill hover/press/focus is entirely inherited from the ticket-02 Button work via `BlockLinks`; nothing bespoke.

### Verification record (port 3130, `pnpm start` against fresh `pnpm build`; server stopped)

- `npx tsc --noEmit` — "No errors found". `pnpm lint` — "No issues found".
- `pnpm build` route table byte-identical: 6 frontend `○` (`/`, `/about`, `/blog`, `/contact`, `/services`, `/work`) + `/_not-found`, 3 `●` (blog/services/work `[slug]`), `ƒ` only the two preview handlers + the pre-existing Payload admin/api handlers.
- **Scripted Playwright suite: 20/20 checks.** Computed-style proofs that the tokens are the vocabulary: pending hero child `opacity 0`, `translate 0px 16px` (= `--reveal-distance`), duration `0.45s` (= `--transition-duration-slow`), curve `cubic-bezier(0.23, 1, 0.32, 1)` (= `--ease-out`), stagger ramp `0/60/120/180/240ms`, facts delay `0.24s`.
- **PRM emulated (`reducedMotion: reduce`)**: pending translate computes to `0px` (pure fade, in place), stagger ramp and facts delay flatten to `0s`, mid-entrance screenshot shows fade-in-place; both states screenshotted (`state-PRM-*` vs `state-no-PRM-*`).
- **Fires once**: full-page scroll flips all reveals (`0` pending), scrolling back to top re-arms nothing, in both PRM modes. Nothing loops (transitions only, no animations added).
- **375 bounding-box walk on `/`**: `scrollWidth === 375`, zero offenders (the only flagged box was the pre-existing `sr-only` skip link — a clipped 1×1 element at `left:-1px` that cannot extend the scroll area; excluded with the reason recorded in the walk).
- **Before/after screenshots** of all four blocks (hero both variants — split on `/`, centred on `/contact`) at 375 and 1440: settled after-state pixel-matches before (motion added nothing to the layout); mid-entrance frames captured as evidence of the cascade. In scratchpad `shots/`: `before-*`/`after-*-{375,1440}.png`, `state-{no-PRM,PRM}-{pending,mid-entrance,settled}-*.png`.
- Ops note for the wave: mid-run a concurrent agent's rebuild of the shared `.next` 404'd the CSS chunk and produced unstyled screenshots; the verification script now asserts the theme token is present on `:root` before shooting and retries — re-run cleanly after a fresh build.
