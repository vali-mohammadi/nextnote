# Visual direction & brand invention

Type: prototype
Status: resolved
Blocked by: —
Parent: [Map: nextnote agency site](../map.md)

## Question

What is this studio called, how does it sound, and what does it look like?

**HITL** — this resolves through live exchange with the human. Do not invent all three and declare it settled; make cheap artefacts and get a reaction.

The brief delegates the invention ("invent the name and voice") but fixes the constraints: dark, confident, generous whitespace, **one** strong accent colour, real visual hierarchy, reads like a studio that charges well, responsive to 375px. It is a **brand, product, and digital strategy studio**.

Resolve, in this order:

1. **Name + voice.** Offer 3–4 candidate names with a one-line positioning and a sample sentence each, so the voice is audible not described. Land one.
2. **Palette.** Dark base — pick the specific near-black and its elevated surfaces (flat `#000` is rarely right) — plus exactly one accent, with its hover/active/muted derivatives. Check accent-on-dark contrast for body and for large text.
3. **Type.** A display/heading face and a body face (`next/font`), with a concrete scale for hero → h1 → h2 → body → caption, plus the tracking and leading choices that make it feel considered rather than default.
4. **Spacing & rhythm.** Section vertical rhythm, max content width, grid gutters, and how they collapse at 375px.

Use `/prototype` to build a **static Tailwind HTML** page — hero + one content section + footer — as the thing to react to. No Payload, no React wiring; it exists to be judged and thrown away. Link it as an asset from this ticket.

The answer must record final token values, because the design-system ticket and the seed's brand voice both consume them.

## Progress — awaiting the human's pick

Asset: [prototypes/07-visual-direction.html](../prototypes/07-visual-direction.html) — three structurally different variants, `?variant=A|B|C`, floating switcher + arrow keys. Tailwind v4 via browser CDN with the `@theme` block authored exactly as it will land in `(frontend)/globals.css`, so tokens transfer verbatim to ticket 12.

**Settled by the user at the name gate:** name **Halyard**, voice **Plainspoken** register (blunt, dry, no jargon), accent **signal red**. The user answered the name question as "3+4", i.e. a blend of the Plainspoken and Halyard candidates; resolved as Halyard-on-the-door with Plainspoken's register, and the positioning line *"You already have the thing. We make it legible."* If they want the name and voice swapped, it is a find-and-replace.

**Palette — measured, not eyeballed** (contrast computed in-browser against `--color-ink-950`):

| token | value | on ink-950 | note |
|---|---|---|---|
| `--color-paper` | `#F4F2EF` | 17.71:1 | warm off-white, deliberately not `#FFF` |
| `--color-muted` | `#9C9CA6` | 7.27:1 | passes AA for body |
| `--color-faint` | `#7A7A84` | 4.66:1 | **was `#67676F` at 3.53:1, which FAILED AA for small text.** Do not darken without re-measuring. |
| `--color-signal` | `#FF3B2F` | 5.58:1 | passes AA as text, not just as decoration |
| `--color-signal-hi` | `#FF5B4F` | 6.47:1 | hover |
| `--color-signal-lo` | `#E22A1E` | — | pressed |

Surfaces: `ink-950 #0A0A0B` (page), `ink-900 #101014` (elevated), `ink-850 #16161B` (card), `ink-800 #1F1F26` / `ink-700 #2E2E37` (hairlines).

**Load-bearing contrast finding:** on a `--color-signal` fill, **dark text passes (5.58:1) and light text fails (3.18:1)**. So accent buttons must be `text-ink-950` on red, never white-on-red. Measured, not assumed.

**Type:** display `Instrument Serif`, body `Inter`. Scale as `--text-{eyebrow,display,h1,h2,h3,lede,body,small}` with paired line-height/letter-spacing per Tailwind v4's convention. Display is `clamp(2.75rem, 8.5vw, 6.75rem)` at `0.94`/`-0.03em`.

**Spacing:** section rhythm `clamp(4.5rem, 11vh, 9rem)`; max width `75rem`; prose measure `42rem`; gutter `clamp(1.25rem, 4vw, 4rem)`; `--breakpoint-xs: 23.4375rem` for the 375px floor.

**Verified:** all three variants render; **zero horizontal overflow at 375px** in every variant (measured by walking every element's bounding box, not by eye).

## Answer

**All three win, as block variants rather than as one chosen layout.** The user's answer was "a+b+c I like them all — can we have all 3?", and because the homepage is composed entirely from blocks, this is coherent rather than a fudge: the three prototype structures are three *block* treatments, not three site designs.

**How the three decompose.** Each prototype disagreed with the others in exactly one structural place, so only three blocks need a `variant` field:

| Block | `variant` options | Comes from |
|---|---|---|
| `hero` | `centred` \| `split` | A (centred, huge type, one CTA) and B (asymmetric claim + facts column) |
| `servicesGrid` | `ledger` \| `grid` | B (numbered typographic rows, hairline rules, no cards) |
| `caseStudyShowcase` | `index` \| `cards` | C (full-width typographic rows with a metric on the right) |

**The other six blocks stay single-form.** This is the deliberate answer to the layout-control tension that [The field schemas the brief never specified](08-grilling-unspecified-field-schemas.md) raises: three blocks × two variants = six components to build and test. Adding a `variant` to all nine would be 27 combinations and a licence for an editor to make the site ugly. Variants exist only where the prototypes genuinely disagreed.

**The seeded `home` page composition** — one coherent page, not a variant sampler:

1. `hero` — `split` (B)
2. `statsBand` — the facts strip, derived from B's metadata column
3. `logoCloud`
4. `servicesGrid` — `ledger` (B)
5. `caseStudyShowcase` — `index` (C)
6. `testimonialSlider`
7. `twoColumnText`
8. `ctaBand` — centred, large display type, carrying A's statement energy

`hero` with `variant: centred` (A) is then used on **About** and **Contact**, so all three directions are visibly in the build. Two heroes cannot stack on one page, which is the one thing "all three" could not mean.

**Brand, settled:** name **Halyard**; voice **Plainspoken** register — blunt, dry, no jargon; positioning line *"You already have the thing. We make it legible."*

**Tokens, palette, type and spacing:** as measured in the Progress section above. The two load-bearing findings: `--color-faint` had to move from `#67676F` (3.53:1, failing AA) to `#7A7A84` (4.66:1), and on a signal-red fill **dark text passes at 5.58:1 while white fails at 3.18:1**, so accent buttons are `text-ink-950` on red.

**Asset retained:** [prototypes/07-visual-direction.html](../prototypes/07-visual-direction.html). Kept in `.scratch/` rather than on a throwaway git branch — the repo has no commits yet, and the local-markdown tracker already lives in-repo, so a branch would add risk without isolating anything.
