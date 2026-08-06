# Block motion pass B — testimonialSlider, faq, servicesGrid, caseStudyShowcase

Type: task
Status: resolved
Blocked by: 02
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3140 · May reseed: NO (DB read-only)

## Question

Nothing to decide except craft — apply the ticket-02 motion system to the four "interactive" blocks. Read ticket 02's answer first; its tokens and reveal component are your vocabulary. Consult `emil-design-eng` and `apple-design` — these are the blocks where interaction feel is most exposed.

- **testimonialSlider**: the carousel (the one existing client component) currently cuts between slides — give it a real transition (crossfade or slide, interruptible, no layout shift), animated but honest pagination state, and keyboard/reduced-motion behaviour that stays correct. Do not grow the client boundary beyond the existing component.
- **faq**: the native `<details>` currently snaps. Animate open/close — grid-template-rows or the modern `interpolate-size`/`::details-content` path with graceful fallback; the marker/chevron rotates with the state. Must remain keyboard-accessible and work with JS disabled (content still reachable).
- **servicesGrid** (both variants): ledger rows already have a hover — refine it to change meaning (number/title/arrow relationship), add reveal stagger on entrance; grid variant gets a considered card hover (border/translate — subtle, no big shadows on a dark theme).
- **caseStudyShowcase** (both variants): index rows: hover state that binds title→metric across the row; cards: image treatment on hover (scale must be ≤1.03 and clipped). Reveal stagger on entrance.
- Every effect honours reduced-motion via the ticket-02 mechanism; nothing loops; hovers must also have focus-visible equivalents where the element is a link.
- **Verify**: `tsc`/`lint`/`build` clean; static table unchanged; 375px zero overflow on `/` and `/services` and `/work`; carousel driven through all slides by keyboard; `<details>` toggled with JS disabled; reduced-motion emulated and screenshotted.

**Owns:** `src/blocks/TestimonialSlider/**`, `src/blocks/Faq/**`, `src/blocks/ServicesGrid/**`, `src/blocks/CaseStudyShowcase/**`.
**Must not touch:** other block dirs, `src/blocks/{RenderBlocks,config,index,types}*`, `src/components/**`, `globals.css`, routes. Zero new dependencies. Do not commit. Port 3140; DB read-only.

## Answer

Every number below is a token or derived from one (`calc(var(--reveal-distance)/2)` = 8px, `calc(2 - var(--press-scale))` = 1.03); no literal ms/bezier/transform anywhere. Files touched: the four owned block dirs only.

### testimonialSlider — crossfade-with-rise, chosen over a directional slide

All slides stay mounted, stacked in one grid cell (`col-start-1 row-start-1`), and the active index only moves classes around. That one structure buys three ticket requirements at once: **reserved height** (container = tallest slide, `h=312` constant across all four slides, measured), **interruptibility** (CSS transitions on persistent elements retarget from current computed values — verified with two presses 60ms apart: the half-entered slide reversed from opacity 0.02, no restart), and **PRM degradation** (the entrance rise is `translate-y-[calc(var(--reveal-distance)/2)]`, so PRM zeroes it → plain crossfade, measured `hiddenTranslate: 0px`). A directional slide was rejected: it needs direction state and horizontal travel that reads poorly on stacked serif quotes; the house motion language is vertical.

Asymmetric timing per the ticket-02 idiom: enter `duration-base ease-out` rising from +8px, exit `duration-fast ease-out` back down the same path (spatial consistency, and the fast exit stops the crossfade reading as two overlapping quotes). Hidden slides are `inert` (React 19 boolean) + `pointer-events-none`: their case-study links leave the tab order and the a11y tree — tab-walk shows no stop inside a hidden slide. Keyboard-driven through all 4 slides via Enter on the Next button: visible index, `inert` mask, `aria-current` dot, and counter all advance in lockstep. **Pagination honesty**: exactly one dot is long (`w-6` active vs `w-2.5` inactive) so total row width is constant; the length flows between dots as the index actually changes. Width can't ride a length token, so the dots carry the recorded escape (`motion-reduce:transition-[background-color]` — color fade only under PRM, measured).

Client boundary unchanged: Carousel still imports nothing but React; slides still arrive as server nodes.

### faq — `interpolate-size`/`::details-content`, snap fallback, zero JS

The header mobile-nav mechanism (ticket 02) re-expressed as arbitrary-variant utilities on the `<details>` (this block doesn't own `globals.css`): `[interpolate-size:allow-keywords]` inherits onto `::details-content`; base state `h-0 overflow-y-clip opacity-0` with `transition-[height,opacity,content-visibility] transition-discrete duration-fast ease-out`; open state `h-auto opacity-100 duration-base`. Destination styles time each direction → open 250ms, close 150ms (dismissal faster than arrival). Measured mid-flight: opening at 100ms = height 138px/opacity 0.92 of final 149px; closing at 60ms = height 18px/opacity 0.13 with `content-visibility` still `visible` (the discrete transition holding the content for the fade).

Fallback tiers, all verified or structural: no `interpolate-size` (Safari/Firefox today) → height snaps, opacity still fades in, snaps closed — the header's recorded behavior; no `::details-content` → unknown pseudo drops every rule, block behaves exactly as before this ticket; **JS disabled** → toggled in a `javaScriptEnabled: false` context: opens, answer 150px visible (native `<details>`, mechanism is pure CSS); keyboard Enter opens and closes (measured). PRM: height cannot ride a length token → `motion-reduce:[&::details-content]:transition-none`, instant swap (measured `transition-property: none`). Chevron wears the header chevron's exact treatment (`duration-base ease-spring` half-turn, `motion-reduce:transition-none`) — same affordance, same motion, and no *new* overshoot vocabulary added.

### servicesGrid

**Ledger**: hover now states a relationship, not a brightness: the ordinal stays anchored (lifts `faint→muted`), the title indents +8px (`ease-in-out`, on-screen movement) and goes signal, and a new arrow fades in at the row's far edge sliding +8px along the direction of travel (`ease-out`, appearing) — the row points at where the click goes. Arrow is `md:`-only (hover exists there; mobile stacked rows unchanged), `aria-hidden` (decorative), and cost one grid column (blurb `md:col-span-6`→`5`). Every `group-hover:` has a `group-focus-visible:` twin — real Tab focus measured: `:focus-visible` true, title 8px + signal, arrow opacity 1, row bg lifted, signal outline. PRM hover measured: translate 0, color+fade only. Rows enter via `<Reveal as="ol" stagger={60}>`.

**Grid**: the **border half of border/translate, deliberately** — the cards share hairlines through the `gap-px` mosaic, so translating a card would shear it off the ruled sheet; instead the card outlines itself on hover: 1px `inset-ring` fades `transparent→ink-700` (the stronger hairline) over the existing `bg-ink-900` lift, icon+title commit to signal. No shadows (invisible-or-glow on ink-950). All color/box-shadow fades at the 150ms default → PRM-safe as-is. Focus twins on link and children. Cards enter via `<Reveal as="ul" stagger={60}>`.

### caseStudyShowcase

**Index rows**: hover binds the row's two ends — title indents +8px toward the metric while the metric leans −8px back toward the title (both `calc(var(--reveal-distance)/2)`, `ease-in-out`), title commits to signal (joining the always-signal metric value) and the metric's faint label lifts to muted. Measured: `titleTranslate: 8px`, `metricTranslate: -8px`; under PRM both 0px with color fades intact. Focus twins throughout. Rows enter via `<Reveal stagger={60}>`.

**Cards**: hero image zooms to `scale-[calc(2_-_var(--press-scale))]` — the press token mirrored across 1 = **1.03 exactly**, measured — inside a new `overflow-hidden` wrapper (clipped, card footprint static). Deriving the scale from the token is the contract's own escape: PRM makes the token 1, the calc becomes 1, zoom ceases to exist (measured `scale: 1` on hover under PRM). `duration-base ease-out`. Title color + zoom have focus twins. Cards enter via `<Reveal as="ul" stagger={60}>`.

Reveal restraint: staggers on the lists/rows only (the ticket's ask); headings left static so the cascade reads as content arriving under a heading that was already there. All stagger steps 60ms, inside the 40–80 band; largest group is 6 (ledger), well under the 11-step ramp.

### Found & fixed in passing

`TestimonialSlider/Component.tsx` rendered "Read the Meridiancase study →" — SWC's JSX transform eats the plain space after `{caseStudy.clientName}` (proven in the flight payload: `"Read the ","Meridian","case study →"`). Fixed with an explicit `{' '}`, the same workaround `CaseStudyShowcase/Index.tsx` already uses. Pre-existing at HEAD, but it's this ticket's file and was visible in this ticket's screenshots.

### Verification record

`npx tsc --noEmit` clean · `npx eslint` on the four owned dirs clean (a full `pnpm lint` flags 4 `react-hooks/refs` errors in `src/app/(frontend)/contact/EnquiryForm.tsx` — the concurrent route agent's in-flight file, not this ticket's) · `pnpm build` clean; the frontend shape is intact (6 frontend ○ + `/_not-found`, 3 ●, two preview ƒ) — note the table now also carries `○ /apple-icon-4usi79.png` and `○ /icon-4usi79.svg` from the concurrent meta ticket's files, not from this one (this ticket's own first build, before those landed, matched the sacred table exactly) · 375px bounding-box walk on `/`, `/services`, `/work`: scrollWidth=375, **zero offenders** on all three · carousel keyboard-driven through all 4 slides (state table in log) · FAQ toggled with JS disabled (opens, 150px answer visible) and via keyboard · PRM emulated: `--reveal-distance: 0rem`, `--press-scale: 1`, hidden-slide translate 0px, dots transition background-color only, `::details-content` and chevron transition `none`, image hover scale 1 — screenshots `prm-home-1440.png`, `prm-faq-open.png`, `prm-services-1440.png` (fades only) · after-screenshots at 375 and 1440 for all three routes plus per-interaction shots (ledger/index/grid/cs-card hover, faq open, carousel) in the session scratchpad `shots/` · interruption test: double-press 60ms apart retargets mid-flight, settles honestly · no-JS `[data-reveal]` content visible (scripting gate holds) · server on 3140 stopped, DB untouched.

Wave-3 note for ticket 07: the grid-variant card hover is a box-shadow fade (`inset-ring`) — the one effect here that is neither a token length nor pure color; it is static-safe under PRM (no movement to reduce) but flag it if the review wants shadows in the transition audit. And the `/work` route's own listing rows (route-owned, not this ticket) still wear the old color-only hover — they will read flatter than the block-rendered index rows on `/`.
