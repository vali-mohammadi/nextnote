# Final gates re-run after all changes

Type: task
Status: claimed
Blocked by: 01, 08
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3180 · May reseed: yes (must leave DB seeded)

## Question

Nothing to decide — the predecessor's five gates plus this effort's new invariants, re-proven **after** every change this effort made. Evidence taken before a change is void; that principle is why this ticket exists. Show output for every claim.

**The original five:**
1. `pnpm dev` starts; `/admin` loads and logs in.
2. `pnpm seed` clean twice, byte-identical; `pnpm verify:seed` all-pass. Also delete any test enquiries ticket 06 left behind (its answer lists ids), then reseed to canonical.
3. All nine routes + 404 + `/admin`: real browser console, zero errors, at 375 and 1440, production build.
4. `pnpm build`: 6 frontend `○` + `/_not-found`, 3 `●`, only the two preview handlers `ƒ`.
5. Republish-updates-live-route against `build && start` with `x-nextjs-cache` — spot-check one page, one post.

**This effort's additions:**
6. `pnpm lint` zero problems; `npx tsc --noEmit` clean.
7. The test suite this effort woke: `pnpm test:int` and both e2e specs pass against a seeded server.
8. Reduced-motion emulated: no animation plays beyond fades; screenshot evidence.
9. Bounding-box overflow walk: zero offenders at 375, 768, 1024, 1440, 1920.
10. Favicon serves; OG/meta tags present on `/`, one post, one case study.
11. `README.md` mermaid blocks parse (run a mermaid syntax validation, e.g. `npx -y @mermaid-js/mermaid-cli` on extracted blocks, or a strict parser — record how).

Finish with an honest list of anything not verified and why. **Owns:** this ticket file and (if test enquiries need deleting) a throwaway cleanup script under the scratchpad. `src/**` and `README.md` are read-only — a defect found here is REPORTED, not fixed; the orchestrator decides.
Do not commit. Port 3180.
