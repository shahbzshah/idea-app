# Fix progress

Updated after every completed phase (and every commit) so work can be
picked up cold. Source of truth: `docs/fixplan.md`. Last updated: 2026-12-08,
Phase 0 in progress.

## Status

- [x] Phase 0 — dead weight (findings 15, 16, 17) — code done + build passes; final commit pending user authorization for 4 files
- [ ] Phase 1 — security (findings 1, 2, 3, 4, 13)
- [ ] Phase 2 — cost cap (finding 5)
- [ ] Phase 3 — watchlist cluster (findings 11, 7, 6, 8+9, 10)
- [ ] Phase 4 — robustness (findings 12, 14, 18, 19, 20)

## Log

### 2026-12-08

- Docs moved into `docs/`: `report.md`, `fixplan.md`, `prd.md`,
  `PRD-autonomous.md`, `stitch-app-redesign-prompt.md`. This file
  (`docs/PROGRESS.md`) is the tracker.
- **Phase 0 started.**

### 2026-12-08 (Phase 0 code changes)

**Done:**
- **Finding 16:** deleted `stitch-in/` and
  `stitch_ideas_app_documentation_generator/` (~1.2 MB reference dumps) via
  `git rm -r`.
- **Finding 17:** engine→canonical map deduped. Removed the local
  `ENGINE_PATTERNS` array from `consistency.ts`; added `ENGINE_TO_CANONICAL`
  export to `decisions.ts` and imported it into `consistency.ts`. One
  canonical list now.
- **Finding 15 (partial):** trimmed unused imports — `timingSafeEqual` from
  `watchlist/route.ts`, `normalizePublicKeyPem` from the same import line,
  `AGENT_SKILLS_REPO` from `skills.ts`.
- **Verification:** `npm run build` passes; `test:detector` 27/27 PASS.

**Blocked on user authorization (classifier-denied `git rm` earlier):**
- **Finding 15 (remaining):** 4 files still on disk and still git-tracked —
  `vercel.json`, `restart-dev.ps1`, `install.log`, `install.err.log`.
  The earlier `git rm` was denied by the permission classifier. Awaiting
  explicit authorization from the user before deleting.

**Note for next session:** a lingering `node` process was holding the
`query_engine-windows.dll.node` lock (EPERM on rename) during `prisma
generate`. Fixed by `Get-Process node | Stop-Process -Force` before the
build. Stop node processes before running `npm run build` if it EPERMs.

## Findings checklist (from docs/report.md)

### Must fix
- [ ] 1 — root `middleware.ts` is dead (rate limiter + page auth never run)
- [ ] 2 — SSRF: intake link import fetches user URLs with no internal-host block
- [ ] 3 — `cuid()` tokens for share links + password resets (guessable)
- [ ] 4 — destructive admin routes on replayable legacy cron signature; `CRON_SECRET` Settings-readable
- [ ] 5 — AI 200/day cap: 4 routes ungated, failures not counted, fail-open on DB error

### Should fix
- [ ] 6 — register: count-then-create lets two first sign-ups both become admin
- [ ] 7 — manual + cron scans can double-scan one keyword (non-atomic dedupe, `/scans` has none)
- [ ] 8 — watchlist cron loops all users×keywords in one 300 s request; times out as users grow
- [ ] 9 — `WATCHLIST_LAST_RUN` overwritten per batch; GET reports last batch as whole run
- [ ] 10 — opportunities list: `findMany` with no `take`, JS dedupe/sort/slice per request
- [ ] 11 — two ~110-line persist blocks in scans vs watchlist, already diverged
- [ ] 12 — NicheEvidence cache: parallel rebuilds + every error swallowed to `null`
- [ ] 13 — password reset check-then-write (token can be used twice in a race)
- [ ] 14 — export filename unsanitized; project duplicate copies the blob

### Nice to have
- [ ] 15 — dead files: 4 files blocked on user auth (`vercel.json`, `restart-dev.ps1`, `install*.log`); unused imports + screenshots done
- [x] 16 — `stitch-in/` + `stitch_ideas_app_documentation_generator/` (~1.2 MB reference dumps)
- [x] 17 — DB-engine pattern map duplicated in `consistency.ts` and `decisions.ts`
- [ ] 18 — HN cache rebuild not transactional
- [ ] 19 — docs version snapshot write race
- [ ] 20 — intake research double-run

## Open questions

- **Finding 4:** where does the watchlist cron run (GitHub Action / separate repo / Vercel cron) and is it
  already on the body-bound Ed25519 format? Gates deleting the legacy branch in `cron-auth.ts`.

## Verification gate per phase

`npm run build` + `test:detector` (27 cases) + restart dev server + re-run the
two finding-#1 curls (unauth `GET /` redirect, 429 after 5 fast logins).
