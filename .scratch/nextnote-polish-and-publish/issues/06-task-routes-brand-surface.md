# Route polish and the brand surface — favicon, meta, contact form, not-found

Type: task
Status: claimed
Blocked by: 02
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3150 · May reseed: NO (DB read-only)

## Question

Nothing to decide except craft — finish the surfaces the first effort left plain.

1. **There is no favicon.** Create one from the settled brand — Halyard's serif initial or a signal-red mark on ink-950 — as `src/app/(frontend)/icon.svg` (Next file-convention; SVG scales everywhere) plus `apple-icon.png`. Verify it actually serves on the frontend AND check what `/admin` does (the `(payload)` group may need nothing — observe, don't assume).
2. **Meta polish**: `metadataBase`, `theme-color` (ink-950), a static default OG image (one 1200×630 asset composed from the palette + wordmark — generated locally like the seed placeholders, no external services; OG *generation* per page stays out of scope), sensible `openGraph`/`twitter` defaults merged with the existing per-route `generateMetadata` without breaking its SEO-tab fallbacks.
3. **Contact form feel**: the one interactive surface. Pending/success/error states get real transitions (ticket-02 tokens); the submit button shows pending honestly (`useFormStatus` or equivalent already in play — read what exists); errors announce via `aria-live`; the success state is designed, not a bare paragraph swap.
4. **not-found pages**: currently minimal — bring them to the brand bar (voice: Plainspoken; layout: centred hero energy) with a working way back. Keep them static.
5. **twoColumnText and RichText surfaces** (`/blog/[slug]`, `/work/[slug]` bodies): entrance reveal only at the top level — do NOT animate individual paragraphs; reading surfaces stay still.
6. **Verify**: favicon visible in a real tab; OG tags present in rendered HTML on `/`, a post, a case study; contact form driven through pending→success and pending→error against a running server (server actions require it — you may NOT reseed, so use distinct test submissions and note their ids for cleanup by the final-gates ticket); `tsc`/`lint`/`build` clean; static table unchanged; 375 zero overflow on `/contact` and the 404 page.

**Owns:** `src/app/(frontend)/**` EXCEPT `layout.tsx`, `globals.css`, `lib/**` (ticket 02 owns those — if you need a metadata change in `layout.tsx`, write exactly what into your answer and the orchestrator applies it after wave 2 lands... unless ticket 02 has already resolved by the time you start, in which case check `git status`: if `layout.tsx` is untouched-by-others in the current wave you may edit its `metadata` export only). Also owns `src/blocks/TwoColumnText/**` and `src/blocks/RichText.tsx` for item 5.
**Must not touch:** other block dirs, `src/components/**`, collections, seed. Zero new dependencies. Do not commit. Port 3150; DB writes limited to test enquiries.
