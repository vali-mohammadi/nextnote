# Adversarial design & motion review at five widths

Type: task
Status: claimed
Blocked by: 04, 05, 06
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3160 · May reseed: NO (DB read-only)

## Question

Is it actually good? Review the motion-complete site the way a hostile design director would. **Read-only on `src/**` — you produce findings, not fixes.** Consult `review-animations` (its bar: approval is earned, default to flagging) and `emil-design-eng`.

- **Production build, real browser** (`pnpm build && pnpm start` on 3160). Review at **375, 768, 1024, 1440, 1920** — all nine routes plus the 404 page and the contact form's three states.
- **Motion axis**: does each effect clarify or decorate? Anything looping, jittering, firing twice, or animating layout (CLS)? Stagger rhythm consistent across blocks (tickets 04/05 were different agents — seams show here)? Reduced-motion emulated: is EVERY effect degraded, and is the degraded page still well-designed?
- **Design axis**: type scale discipline at each width (the in-between 768–1024 band was never specifically designed), spacing rhythm seams between adjacent blocks, hairline consistency, focus-visible on every interactive element by keyboard-walking each page, contrast spot-checks on any NEW colour combination introduced this effort.
- **Performance smell**: main-thread stalls from IO storms, oversized DOM from reveal wrappers, `will-change` abuse. Lighthouse on `/` and one detail route; flag anything under 90 with the cause.
- **Honesty rules**: reproduce every finding before recording it (width, route, steps); severity-rank (high = ships-wrong, medium = seam, low = taste); a finding you couldn't reproduce twice doesn't get recorded; if a thing is genuinely good, say so — a review that flags everything is as useless as one that flags nothing.

Write findings to `.scratch/nextnote-polish-and-publish/review/07-findings.md` ranked by severity, each with route, width, reproduction, and a one-line suggested fix. Ticket 08 executes off it verbatim.

**Owns:** `.scratch/nextnote-polish-and-publish/review/**` and this ticket file only. Everything else read-only. Do not commit. Port 3160.
