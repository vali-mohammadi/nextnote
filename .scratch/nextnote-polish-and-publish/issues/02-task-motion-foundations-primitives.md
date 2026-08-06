# Motion foundations and primitive micro-interactions

Type: task
Status: claimed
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
