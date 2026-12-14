# Fix plan — The-Tool audit (report.md)

Ordering rule: each phase is independently shippable, its own commit, and
verified before it's called done. Dev server task `bcaz5qfrt` is stopped
before any Prisma work, restarted after.

## Phase 0 — delete the dead weight (≈30 min, zero runtime risk)

| Finding | Change | Verify |
|---|---|---|
| 15 | Delete `vercel.json`, `restart-dev.ps1`; untrack `install.log` / `install.err.log`; delete the 4 root `ideas-app-*.png` screenshots; remove unused imports in `watchlist/route.ts:14–17` and `AGENT_SKILLS_REPO` in `skills.ts:20` | `npm run build` passes; grep confirms no remaining references |
| 16 | `git rm -r stitch-in/ stitch_ideas_app_documentation_generator/` | Build passes; both dirs are in tsconfig exclude, so no import can break |
| 17 | Export the engine→DB alias map from `decisions.ts`, import it in `consistency.ts:38–48` | `test:detector` passes; run one consistency audit in the UI, confirm same result |

Commit: "Delete dead reference material + duplicate engine maps".

## Phase 1 — security (the paged-at-2am stuff)

### 1 — dead middleware (do first; unblocks the lockout story)
1. Read the two failed-deploy notes in the file's comment; reproduce the build locally to find what actually broke in `src/`.
2. Move `middleware.ts` → `src/middleware.ts`, delete the root copy.
3. **Verify:** unauthenticated `curl GET /` → redirect to login; hammer `/api/auth/login` 8× fast → first 429. Then `npm run build` and a Vercel preview deploy before touching production.
4. Document in the file: the in-memory limiter is per-Vercel-function, not global — fine at current load, so nobody later "fixes" it with Redis.

### 2 — SSRF in intake
In `fetchText` (`intake/route.ts:52`): resolve the host, reject loopback / private / link-local / CGNAT ranges on the *resolved IP*, keep the 5 s timeout.
**Verify:** `POST /api/intake` with links to `http://127.0.0.1:3000` and `169.254.169.254` → both rejected; a public URL still fetches.

### 3 — cuid tokens → random
Schema: `ShareToken.token` / `PasswordResetToken.token` drop `@default(cuid())`; generate `crypto.randomBytes(32).toString("base64url")` at the call sites (`share/route.ts`, `forgot-password/route.ts`). Migration invalidates existing tokens — acceptable, note it in the commit. Also enforce `expiresAt` on share tokens.
**Verify:** create a share link; confirm a sequential token ± a few minutes doesn't exist (`count` query).

### 4 — destructive admin + replayable cron
1. Confirm where the watchlist cron runs and that it signs the body-bound Ed25519 format. *(OPEN QUESTION for owner.)*
2. Once confirmed, delete the legacy timestamp-only branch (`cron-auth.ts:43–49`).
3. Add `requireUser` + `isAdmin` check to `dedupe-opportunities` and `merge-users` alongside `verifyCronAuth` (cron keeps working; humans can't wipe data with just the Settings-readable secret).
**Verify:** admin route with a valid session but no cron headers → 401/403; replayed old-timestamp signature → rejected.

### 13 — reset-token race
Replace find-then-transaction with
`passwordResetToken.updateMany({ where: { token, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } })`,
proceed only if `count === 1`. ~8 lines, deletes the race structurally.
**Verify:** two parallel requests with the same token → exactly one succeeds.

## Phase 2 — the cost cap (finding 5, ≈1 h)

1. Gate the 4 ungated AI routes: `refine/chat:163`, `refine/draft:90`, `refine/stitch-prompt:246`, `intake:250`.
2. Log the `AiUsage` row **before** the AI call (attempts, not successes).
3. Flip `ai-quota.ts` fail-open → fail-closed on DB error. Sole caller; refusing AI for minutes during a Neon blip costs less than an unbounded bill.
**Verify:** set quota to 1 via the existing Settings knob, make 2 calls → second returns 429; `AiUsage` row count equals attempts.

## Phase 3 — races and scale (watchlist cluster, ≈1 day)

Order: **#11 first** (shared persist), because #7 and #8 touch the same loop and we don't want to refactor three diverging copies at once.

### 11 — shared persist
Extract `persistScanResults(jobId, userId, keyword, ranked)` into `hunter/persistScan.ts` (ranking and snapshots already live there), using the stricter null semantics from `scans/route.ts`. Delete both inline blocks.
**Verify:** `test:detector`; run one manual scan + one watchlist run; compare a persisted Opportunity row against both old behaviors (install/reviews null-handling is the only intended difference).

### 7 — duplicate-scan race
In the shared path + `/scans` POST: before creating the job, `findFirst({ where: { userId, keyword, status: "running" } })` → skip with a message. Add `@@index([userId, keyword, createdAt])` in the same migration as #6's index.
**Verify:** two concurrent manual scans for the same keyword → one runs, the other reports "already scanning."

### 6 — admin bootstrap race
Partial unique index: `CREATE UNIQUE INDEX users_admin ON "User"("id") WHERE "isAdmin"`. In `register`, wrap create in try/catch on the unique-constraint violation → the loser retries as a non-admin row.
**Verify:** 5 parallel registrations on a fresh-DB fixture → exactly one `isAdmin: true`.

### 8 + 9 — watchlist timeout + last-run overwrite (one change)
POST accepts an explicit `(user, keyword)` batch; the cron caller splits the work; per-invocation cap ~2 pairs. `WATCHLIST_LAST_RUN` becomes a capped array appended per batch (newest first, keep 10). GET reports per-keyword status instead of "last batch."
**Verify:** cap at 1 with 2 keywords → dashboard shows both entries; a failed batch 1 no longer reads as "ok."

### 10 — unbounded opportunity list
`opportunities/route.ts`: `orderBy` + `take` on the `findMany`; drop the JS collapse-then-slice where SQL can do it (keep the Set only if the dedupe key truly can't be indexed).
**Verify:** response shape identical; seed 2k rows, request p95 stays flat.

## Phase 4 — robustness (small, independent, any order, ≈2–3 h)

- **12** — `evidence.ts:363`: stop returning bare `null`; store `{ stale: true, error }` in the cache row, `console.warn` the error, panel shows a "data failed/stale" badge. ~15 lines.
- **14** — Slugify the export filename (`[a-z0-9.-]`, cap 80 chars); project duplicate references the blob instead of copying it.
- **18** — HN cache rebuild in one `$transaction`, or write a new cache key then swap (better: no long lock).
- **19** — Docs version snapshot: read + write inside one `$transaction`.
- **20** — Intake research: in-flight flag column; claim it with `updateMany`, proceed only if you got the claim.

## After each phase

`npm run build` + `test:detector`, restart the dev server, re-run the two
findings-#1 curls (redirect + 429) as the regression check. Each phase is
its own commit so any of them reverts without touching the others.

## Open question for the owner

**Finding 4, step 1 — RESOLVED 2026-12-08:** the watchlist cron runs on the
owner's own bot machine (not Vercel, not an external cron), daily, calling
the watchlist endpoint in batches of 2 keywords. All 10 senders sign the
body-bound Ed25519 format (timestamp + method + path + SHA-256(body));
nothing signs timestamp-only, so the legacy branch in `cron-auth.ts:43-49`
is safe to delete — still awaiting the owner's go-ahead to do it.

## Effort estimate

Phase 0 ≈ 30 min · Phase 1 ≈ half a day (Vercel build debug on #1 is the unknown) ·
Phase 2 ≈ 1 h · Phase 3 ≈ 1 day · Phase 4 ≈ 2–3 h.
