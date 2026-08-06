# Adversarial design & motion review at five widths

Type: task
Status: resolved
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

## Answer

Full findings, severity-ranked with route + width + repro + one-line fix each: [`../review/07-findings.md`](../review/07-findings.md). Production build at `78642fc`; every finding reproduced twice. (The session was interrupted twice mid-review; the findings file was banked incrementally and nothing was lost.)

**Counts: 0 high · 7 medium · 1 low.** The map's gate — "no unresolved high-severity issue" — is green. The mediums: M1 `/work` rows give keyboard users nothing and pointer users a flatter copy of the `/` block rows (no focus twins, no lean, no reveal); M2 `/blog` rows are flatter still (no hover surface at all, no focus twin, no entrance); M3 success-panel closing line is faint-on-ink-850 = **4.25:1**, AA fail (measured in-browser); M4 hovered index rows drop the industry column to **4.47:1** on both `/` and `/work` (the metric label got the muted-lift fix, the industry column was missed); M5 an **errored** contact field has zero visible focus change (`focus:outline-none` + border already signal — computed-identical rest vs focused, twice); M6 carousel dots/arrows are 10×6/14×20px targets (WCAG 2.5.8 fail, confirmed by Lighthouse `target-size`); M7 `/work/[slug]` metrics `<dl>` has a bare ordinal `<span>` in its group div (Lighthouse `definition-list` fail, SR pairing risk). The low: the split-hero facts' 240ms delay is a dead wait on scroll-entry below `lg`.

**The seven queued items:** (1) 240ms facts delay — **confirmed** as the one low: right at `lg+` where it lands with the CTAs, wrong as a scroll-entry delay on stacked layouts; fix is `lg:`-scoping the delay. (2) statsBand one-piece — **accepted**: the gap-px hairline reason is real and the band reads as one statement. (3) Reveal cadence on `/` — **cleared**: 9 wrappers, every ramp ≤750ms, blocks arm independently, nothing chains, no fatigue. (4) grid-card `inset-ring` — **accepted**: transition list is exactly `background-color, box-shadow` at token defaults; nothing moves, so PRM-safety is structural, and border-not-translate protects the hairline mosaic. (5) `/work` flatness — **confirmed**, and it is worse than queued: the keyboard half is missing entirely (M1). (6) success-panel `role="status"` + focus — **accepted**: possible double announcement on some SR pairs is the right trade against silence on others; rare terminal state, four short lines. (7) `/nonsense` unbranded — **accepted as recorded**: correct 404, and branding it costs the forbidden top-level layout.

**Lighthouse** (desktop, via chrome-devtools; the tool exposes no performance category — perf was traced instead): `/` **96 / 100 / 100** (a11y/BP/SEO), sole fail = M6; `/work/ostgard` **96 / 100 / 100**, sole fail = M7. Nothing under 90 anywhere. Traces: `/` LCP 697ms · CLS 0.00 (≈0.5s of that LCP is the hero's own entrance fade — recorded intended behaviour, but it will inflate throttled-mobile LCP numbers; noted so nobody chases a ghost); `/work/ostgard` LCP 119ms · CLS 0.00. Zero `transition:all`, zero `will-change`, zero infinite animations, DOM 406/204 nodes.

**Reduced motion:** emulated across every effect family — tokens compute to `0rem`/`1`, reveals become pure fades with zero delay and nothing withheld, carousel crossfades in place, dots fade colour only, FAQ and chevron transitions compute `none`, card zoom computes `scale: 1`, nav panel drops in place. The degraded site is still a designed site. **Keyboard:** all nine routes + 404 walked; every stop wears the 2px ring except the contact fields' border-swap treatment — fine on clean fields, broken on errored ones (M5); skip link visible on focus everywhere; zero stops inside `inert` slides. **Form:** pending (constant 126.88px, sr-only announcement), error (permanent live region, remount-re-announce verified), success (panel takes focus) all driven against the live server — **test enquiry id 2 created; ticket 09 must clean ids 1 and 2**. `/admin` renders pure Payload with zero Tailwind bleed.

**Genuinely good, said plainly:** the token discipline is real (every measured magnitude resolves from the two tokens; PRM is a mechanism, not a checklist); the `/` index-row hover is the best interaction on the site and its focus twin is a true twin; the carousel's constant-height, interruptible, honestly-paginated build would pass a component review anywhere; the contact form's three states are the best-engineered detail of the effort; zero horizontal overflow at all five widths on all eleven URLs; and the never-designed 768–1024 band holds up better than expected — the densest findings turned out to live in the route-owned listings, not the band.

**Motion verdict (review-animations bar): Approve** — L2 is the only motion nit; the real seams are design/a11y parity on route-owned surfaces (M1/M2), which is where ticket 08 should spend its budget first.
