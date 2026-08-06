# Block motion pass A — hero, statsBand, logoCloud, ctaBand

Type: task
Status: claimed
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
