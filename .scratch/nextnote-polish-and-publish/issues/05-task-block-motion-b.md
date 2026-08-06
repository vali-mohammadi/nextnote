# Block motion pass B — testimonialSlider, faq, servicesGrid, caseStudyShowcase

Type: task
Status: claimed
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
