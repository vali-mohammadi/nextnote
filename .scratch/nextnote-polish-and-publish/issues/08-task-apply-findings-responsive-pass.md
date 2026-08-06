# Apply the review findings + the responsiveness fine pass

Type: task
Status: claimed
Blocked by: 07
Parent: [Map: nextnote polish & publish](../map.md)
Port: 3170 · May reseed: NO (DB read-only)

## Question

Nothing to decide — execute `.scratch/nextnote-polish-and-publish/review/07-findings.md` and finish the responsive story. You run alone with whole-`src/` ownership (the only ticket that gets it), because the findings will cut across every boundary the wave-2 agents kept.

1. **Fix every high finding. Fix mediums unless you record a reason not to. Lows are judgement** — record each skip.
2. **Responsiveness fine pass** (the part no earlier ticket owned): the 768–1024 tablet band (split hero, ledger rows and index rows were designed at 375 and 1440 — make the middle deliberate); ≥1920 (max-width behaviour must look intentional, not stretched); landscape-phone sanity check (≈844×390); text-wrap `balance`/`pretty` on headings/ledes where supported.
3. Re-verify after EVERY structural fix, and finally in one sweep: `tsc`/`lint`/`build` clean, static table unchanged, bounding-box overflow walk at **375, 768, 1024, 1440, 1920 — zero offenders at all five**, reduced-motion still honoured, `/admin` still isolated.
4. Update `07-findings.md` in place: each finding marked fixed / skipped-with-reason, so the record shows what happened, not just what was found.

**Owns:** all of `src/**` plus the findings file. **Must not touch:** `README.md`, `tests/**`, `package.json`, seed data. Zero new dependencies. Do not commit. Port 3170; DB read-only.
