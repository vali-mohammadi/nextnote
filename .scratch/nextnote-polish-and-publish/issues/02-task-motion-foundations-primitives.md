# Motion foundations and primitive micro-interactions

Type: task
Status: resolved
Blocked by: —
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3120 · May reseed: NO (DB read-only)

## Question

Nothing to decide except craft — build the motion system every later ticket consumes. **This is the foundational ticket of the effort**: waves 2's block agents use your tokens and your reveal component, so their quality ceiling is set here. Consult `emil-design-eng`, `apple-design`, and `find-animation-opportunities` before writing a line.

1. **Motion tokens in the `@theme` block** of `(frontend)/globals.css`: a duration scale (fast/base/slow — think 150/250/450ms), two or three named easings (an ease-out for entrances, a spring-ish ease for interactive feedback), and a translate distance token for reveals. Wave-2 agents must never hardcode a curve.
2. **Reduced-motion policy, enforced structurally.** Every effect must degrade under `prefers-reduced-motion: reduce` — to a plain fade or to nothing, not merely faster. Prefer one global mechanism (e.g. a media block zeroing the tokens) over per-component remembering. Document the mechanism in the ticket answer.
3. **One scroll-reveal client component** (IntersectionObserver, fire-once, server-rendered children as props — the same minimal-client pattern as the carousel). Consider CSS scroll-driven animations as progressive enhancement but do not depend on them. This component is wave 2's workhorse: design its API (threshold, delay/stagger, distance) and record it.
4. **Primitives** (`src/components/`): `Button`/`Link` hover, active/pressed, and **`:focus-visible`** states — the focus treatment must be visible on ink-950 and measured for contrast; text links get a considered underline/offset transition; `Icon` inherits sensibly.
5. **Header**: the mobile nav (`<details>`-based) currently snaps — give it a real open/close transition; evaluate a subtle scrolled-state treatment for the header itself (backdrop/hairline) and implement only if it survives the 375px overflow check and doesn't force a client boundary you can't justify.
6. **View Transitions API**: evaluate Next 16's experimental flag for route transitions. Default is NO (build-stability risk on an experimental flag) — record the call and the reason either way.
7. **Verify**: `/admin` still un-styled by Tailwind (the scoped import must not move), static build table unchanged, 375px zero overflow by bounding-box walk, `tsc`/`lint`/`build` clean, reduced-motion actually honoured (emulate it in the browser and screenshot both states).

**Owns:** `src/app/(frontend)/globals.css`, `src/app/(frontend)/layout.tsx`, `src/app/(frontend)/lib/**`, `src/components/**`.
**Must not touch:** `src/blocks/**`, `src/app/(frontend)/<route dirs>`, `src/collections/**`, `package.json`. Zero new dependencies. Do not commit. Port 3120; DB read-only.

Record in the answer: token names, the reveal component's API, the focus-visible treatment, and the View Transitions verdict — wave 2 builds from that record.

## Answer

Wave 2: everything below is the contract. Consume tokens and `<Reveal>`; never write a literal millisecond, cubic-bezier, translate distance or scale outside them.

### 1. Motion tokens (`@theme static` in `(frontend)/globals.css`)

Declared `@theme static` on purpose — Tailwind prunes unconsumed theme vars, and these are an API, so they are always emitted. Verified present on `:root` in the built app.

| Token | Value | Utility | Use for |
| --- | --- | --- | --- |
| `--transition-duration-fast` | `150ms` | `duration-fast` | hovers, presses, small fades (also the site default — see below) |
| `--transition-duration-base` | `250ms` | `duration-base` | menus, disclosure, on-screen movement |
| `--transition-duration-slow` | `450ms` | `duration-slow` | scroll reveals ONLY — 450ms drags on anything user-triggered |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | `ease-out` | entrances, reveals, anything appearing (OVERRIDES Tailwind's weak built-in) |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | `ease-in-out` | element already on screen moving/morphing (also overridden) |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | `ease-spring` | interactive feedback with slight overshoot; NEVER for entrances |
| `--reveal-distance` | `1rem` | via `var()`/`calc()` | every entrance translate (map caps 24px). Derive other distances from it: the nav panel uses `calc(var(--reveal-distance) * -0.5)` |
| `--press-scale` | `0.97` | `active:scale-(--press-scale)` | pill press feedback |
| `--default-transition-duration` | `150ms` | bare `transition-*` | — |
| `--default-transition-timing-function` | `ease` | bare `transition-*` | color/opacity hovers (Emil: hovers get `ease`) |

There is deliberately no `ease-in` token: ease-in starts slow and reads as lag. Bare `transition-colors`/`transition-opacity` with no duration/easing stated is the correct spelling for a plain hover.

### 2. Reduced-motion mechanism (structural — nothing to remember per component)

**Movement lives in tokens; one unlayered `@media (prefers-reduced-motion: reduce)` block at the END of `globals.css` zeroes them** (`--reveal-distance: 0rem`, `--press-scale: 1`) and flattens `[data-reveal]` transition delays. Every translate/scale on the site is expressed through those two tokens, so under PRM every effect collapses to its opacity half — a plain fade at its normal gentle duration, per the map's "fade or nothing". The block is unlayered and last so it outranks every `@layer` rule regardless of selector; all motion CSS sits in `@layer components`. Anything that cannot ride a length token (the nav chevron's rotation) must carry `motion-reduce:transition-none` at the point of use; infinite animations carry `motion-reduce:animate-none` (the loading skeleton now does). **If your effect's movement comes from the tokens, PRM is already handled. If you write a literal transform, you have broken the mechanism.**

Verified in the browser under emulated `reduce`: `--reveal-distance` → `0rem` (reveal translate computed `0px`, pure fade remains), stagger delays → `0s`, `--press-scale` → `1`, chevron transition → `none`. Screenshots of both states in the verification run.

### 3. `<Reveal>` — the scroll-reveal client component (`@/components`)

Fire-once IntersectionObserver (`rootMargin: 0px 0px -10%`), children are server-rendered nodes — nothing but React crosses the client boundary. It only flips `data-reveal="pending"` → `"shown"`; all visuals live in `globals.css` (opacity + `translate` only, `--transition-duration-slow` + `--ease-out`). Hidden state is gated behind `@media screen and (scripting: enabled)`: no-JS visitors, crawlers and print always get content. State (not a dataset write) so live-preview refreshes don't re-hide seen content.

```tsx
export type RevealProps = {
  as?: 'div' | 'section' | 'ul' | 'ol' | 'span' // default 'div'
  children?: React.ReactNode
  className?: string
  delay?: number     // ms head-start once in view, default 0
  stagger?: number   // ms between DIRECT children; presence switches to stagger mode
  threshold?: number // IO threshold 0–1, default 0; keep small for tall blocks
}

// Unit mode — wrapper rises as one piece:
<Reveal><SectionHeading … /></Reveal>

// Stagger mode — make Reveal ITSELF the grid/list so items are direct children:
<Reveal as="ul" className="grid gap-6 sm:grid-cols-3" stagger={60}>
  {items.map((item) => <li key={item.id}>…</li>)}
</Reveal>
```

Stagger rules: keep steps 40–80ms; the CSS ramp enumerates eleven `nth-child` steps and children 12+ share the last — split big groups into several Reveals. Reveals never block interaction. Entrances only.

### 4. Primitives

- **Pills (`accent`, `ghost`)**: `active:scale-(--press-scale)` press dip; explicit transition list `transition-[color,background-color,border-color,text-decoration-color,scale]` (never `transition-all`) at default 150ms `ease`. Ghost hover now also lifts the surface to `ink-900` (paper on ink-900: 16.99:1).
- **Text links (`nav`, `quiet`)**: a 1px `::after` hairline in `currentColor` fades in on hover (150ms) — drawn as a pseudo because real `text-decoration` doesn't render on `inline-flex`. No press scale on text (wobble reads as glitch; navigation is the feedback).
- **Prose links** (`.prose a`): resting underline is `color-mix(in oklab, var(--color-signal) 45%, transparent)`, hover commits to full `signal`, `text-decoration-color` transition 150ms `ease`, hover gated behind `(hover: hover)`. Text color itself never moves off the measured 5.58:1.
- **`Icon`**: unchanged — lucide strokes `currentColor`, so it inherits every color transition of its parent for free.
- **Measured NO**: `signal-lo` as *text* is 4.32:1 — FAILS AA; do not use it for any text state (fills with `ink-950` text are the existing, pre-measured pattern).

### 5. Focus-visible (measured)

Global (pre-existing, kept): `:focus-visible { outline: 2px solid var(--color-signal); outline-offset: 2px }` — signal on ink-950 = **5.58:1** (≥ 3:1 non-text, ≥ 4.5 even as text). **Accent pills override to `focus-visible:outline-paper`**: a signal ring around a signal fill has no separation; paper measures **17.71:1** against the page the ring sits on and **3.18:1** against the fill it outlines (≥ 3:1 non-text floor). Keyboard-walked at 1280px: every stop (skip link, wordmark, 4 nav links, CTA, hero pills) wears a 2px solid ring; accent stops wear paper, everything else signal. Focus rings do not animate (outline-style isn't in any transition list) — keyboard actions get instant feedback.

### 6. Header verdict — IMPLEMENTED (sticky translucent material, no scrolled-state toggle)

`sticky top-0 z-40 bg-ink-950/90 backdrop-blur-md` + the existing hairline, constant rather than scroll-toggled: zero JS, no client boundary, works in every browser, and the blur itself is the depth cue once content passes under. **90%, not less: at 85% the worst case (paper content behind the bar) drags the signal CTA to a computed 3.88:1 — FAIL; at 90% it measures 4.53:1 (muted 5.91:1)**, and the real backdrop is darker still. `html { scroll-padding-top: 5.5rem }` keeps anchor jumps clear of the 73.7px bar (measured). A scroll-toggled hairline via scroll-driven animations was rejected: support gaps mean the fallback is the constant treatment anyway. Verified: sticks at top after scroll, `backdrop-filter: blur(12px)` computed, zero horizontal overflow at 375px with and without the menu open.

The mobile `<details>` nav now animates: fade + 8px drop-down in at 250ms `ease-out`, fade out at 150ms (dismissal is faster than arrival), the chevron half-turn takes `ease-spring` (the one overshoot on the site) and flips instantly under PRM. Close animation rides `::details-content` + discrete `content-visibility` (Chrome 131+/Safari 26/FF 138 — verified mid-fade at opacity 0.12 in the built app); older browsers animate open and snap closed, exactly the old behavior. Still zero JS — the header remains a server component.

### 7. View Transitions verdict — NO (default upheld)

`experimental.viewTransition` in Next 16.2.6 stays off. (a) It is an experimental flag wired to React's experimental `<ViewTransition>` — churn risk lands directly on the sacred static build, and this repo's bar is measured invariants. (b) The config is app-wide: it would also govern the Payload admin's router, an interaction nobody here can vouch for. (c) Using it properly means touching route files — outside this ticket's ownership and wave 2's block scope. (d) The benefit is cross-route animation only; this effort's motion brief (reveals, micro-interactions) is fully served by CSS + one observer. Revisit only if ticket 07 names a specific route transition CSS cannot do.

### Verification record

`tsc --noEmit` clean · `pnpm lint` clean · `pnpm build` route table byte-identical (6 frontend ○ + `/_not-found`, 3 ●, two preview ƒ) · 375px bounding-box walk on all 9 routes (6 index + 3 detail): zero offenders, `scrollWidth` = 375, menu open included · `/admin` mechanically enumerated: 11 stylesheets, all Payload chunks, and `--color-ink-950`/`--reveal-distance`/`--ease-spring` all EMPTY on `/admin`'s `:root` (isolation intact) · PRM emulated both ways with screenshots + computed-style assertions (§2) · hover/press states computed: nav hairline opacity 0→1 in 150ms, ghost bg → ink-900, accent pressed scale 0.97 + signal-lo fill · server on 3120 stopped.
