# Ponytail audit — The-Tool

_Audit date: 2026-12-08. One-shot report, changes no code._

## What this repo does

A single-owner Next.js app ("The-Tool") that collects app ideas, scans the
Play Store for opportunities, turns a chosen idea into a PRD/docs with AI
(NVIDIA NIM), designs a "stitch" mockup, and exports the result. Data lives in
Postgres (Neon in prod, local in dev), auth is JWT cookies, and a nightly
watchlist cron re-scans keywords.

**Load assumed:** One owner, at most ~1–5 concurrent sessions, one scheduled
cron job, and a hard 200 AI calls/day cost cap. Scale is judged against that,
not against a public SaaS.

---

## Must fix

### 1. The security front door is a dead file

`middleware.ts:1–127`

- **What this is:** A root-level `middleware.ts` with a per-IP brute-force
  limiter (5 logins/min, 30 AI calls/min) and a "signed-in only" redirect for
  ~9 pages.
- **Problem:** Next.js only loads middleware from `src/` when `src/app`
  exists — and `src/middleware.ts` does not exist. Verified live: an
  unauthenticated `GET /` returns 200 (not a redirect) and 8 failed logins
  never hit a 429. The file's own comment (lines 118–122) admits it "MUST stay
  at the repo root, where Next.js ignores it."
- **Fix:** Move it to `src/middleware.ts` and fix whatever broke the two
  `src/` builds (the code is edge-safe: no Node-only APIs), or delete all 127
  lines and wire the rate limit into the login route.
- **If we skip it:** The one control that stops password brute-forcing and
  API hammering simply does not exist, and the repo keeps advertising it.

### 2. Link import can reach the server's own network (SSRF)

`src/app/api/intake/route.ts:52–80`

- **What this is:** The app server-side `fetch`es a user-supplied URL to pull
  a link preview.
- **Problem:** Validation only checks the protocol is http/https. There is no
  blocklist for localhost, `127.0.0.1`, `169.254.169.254`, or internal hosts,
  so a crafted link makes the server fetch its own metadata/internal
  endpoints.
- **Fix:** Resolve the URL host and reject private/loopback/link-local ranges
  (or allowlist public hosts) before fetching.
- **If we skip it:** One crafted link read can probe internal services and
  cloud metadata from inside the deploy.

### 3. Share and password-reset tokens are guessable

`prisma/schema.prisma`, `src/app/api/share/route.ts`,
`src/app/api/auth/forgot-password/route.ts`

- **What this is:** Both `ShareToken.token` and `PasswordResetToken.token`
  default to `cuid()`.
- **Problem:** `cuid` is time-ordered and low-entropy — not a random secret.
  Two tokens minted close together look close together, so a reset or a
  private share link can be guessed/enumerated; neither has an expiry cap
  enforced.
- **Fix:** Use a CSPRNG hex token (`crypto.randomBytes(32)`) for both, and
  give the share token a real expiry.
- **If we skip it:** An attacker who learns the time of a reset can walk a
  short range and take over the account or read a private share.

### 4. Destructive admin runs on a weak, replayable cron key

`src/lib/cron-auth.ts:43–49`,
`src/app/api/admin/dedupe-opportunities/route.ts`,
`src/app/api/admin/merge-users/route.ts`

- **What this is:** The two admin routes that **delete data / merge all
  users** are gated only by `verifyCronAuth`, and that function still accepts
  a legacy signature that binds *only the timestamp* — not the request body.
- **Problem:** A signature valid for one timestamp works for any body, so an
  old captured signature can be replayed. Separately, the bearer
  `CRON_SECRET` is read from Settings, so anything that can read Settings can
  call the destructive routes.
- **Fix:** Delete the legacy timestamp-only branch (~5 lines) once the cron
  sender is confirmed updated, and require a real session/`isAdmin` check (or
  at minimum a body-bound signature) on `dedupe-opportunities` and
  `merge-users`.
- **If we skip it:** A leaked or replayed cron credential can wipe and merge
  every user's data.

### 5. The AI cost cap can't actually be enforced

`src/lib/ai-quota.ts:27`, `src/app/api/refine/chat/route.ts:163`,
`src/app/api/refine/draft/route.ts:90`,
`src/app/api/refine/stitch-prompt/route.ts:246`

- **What this is:** A 200-calls/day guard meant to hold the NVIDIA bill. It
  counts `AiUsage` rows and `catch → return true` (fail-open).
- **Problem:** (a) Several AI routes are never gated at all, so they don't
  count. (b) Only *successful* calls are logged, so the cap overstates what
  NVIDIA actually spent. (c) On any DB error the check returns "allowed" —
  during a Neon outage the cap is silently off.
- **Fix:** Gate every AI route, log *attempts* not just successes, and fail
  closed on a DB error (or at minimum surface it).
- **If we skip it:** The bill is governed by whatever NVIDIA charges, not by
  the cap you set.

---

## Should fix

### 6. Two first sign-ups can both become admin

`src/app/api/auth/register/route.ts:34–41`

- **What this is:** Bootstrap logic sets `isAdmin: true` when no admin exists
  yet.
- **Problem:** It does `count()` then `create()` as two separate steps. Two
  registrations that land in the same instant both see count 0, so two
  admins are minted.
- **Fix:** Make the "first user is admin" decision atomic (e.g. a unique
  index on a single-row admin flag, or a transaction with a lock).
- **If we skip it:** A lost race leaves a second owner account you did not
  intend.

### 7. Manual and cron scans can double-scan the same keyword

`src/app/api/hunter/scans/route.ts:65–72`,
`src/app/api/hunter/watchlist/route.ts:104–119`

- **What this is:** A scan first creates a `running` job, then runs the
  fetch; the watchlist dedupes by "any job in the last 20 h."
- **Problem:** The manual `/scans` POST has no check at all, and the watchlist
  check-then-create is not atomic. Two overlapping runs for the same
  user+keyword both pass and both fetch.
- **Fix:** Before scanning, check for an existing `running` job for that
  user+keyword and skip; add a `@@index([userId, keyword, createdAt])`.
- **If we skip it:** Doubled Play Store fetches, wasted quota, and duplicate
  job/Opportunity churn.

### 8. The morning watchlist scan will time out as users grow

`src/app/api/hunter/watchlist/route.ts:104–256` (`maxDuration:300`)

- **What this is:** One cron request loops through every user × every
  keyword sequentially; each pair is 30–60 s of fetching.
- **Problem:** 5 users × 1 keyword ≈ 5 × ~90 s ≥ the 300 s `maxDuration`.
  When the function is killed mid-way the job is left `running` and the
  "last run" record is never written.
- **Fix:** Cap work per invocation (batch by user, ~2 pairs/call, fan the
  rest out) so total work fits well under 300 s.
- **If we skip it:** The watchlist stops updating reliably while every
  dashboard still says "ok."

### 9. Each batch overwrites the run-status record

`src/app/api/hunter/watchlist/route.ts:259, 271`

- **What this is:** `recordLastRun` writes one `WATCHLIST_LAST_RUN` Settings
  row; GET reads it as "the last run."
- **Problem:** The cron calls the endpoint in keyword batches, and each batch
  overwrites the single row. A failure in batch 1 of 3 reads as "ok" once
  batch 3 succeeds.
- **Fix:** Store an array (append per batch, capped) or merge per keyword.
- **If we skip it:** The operator's run-status is unreliable exactly when the
  cron is batched.

### 10. Opportunity list loads the whole table per request

`src/app/api/hunter/opportunities/route.ts:36–52`

- **What this is:** `findMany` with a `where` but **no `take`**, then a JS
  `Set` dedupe, a JS sort, and a slice.
- **Problem:** Every list page pulls every matching row into memory
  regardless of page size; it grows with the table.
- **Fix:** Push the dedupe/sort/pagination into the query with `orderBy` +
  `take` (or cap the query).
- **If we skip it:** The page slows and memory climbs as the opportunity
  table grows.

### 11. Two ~110-line copy-paste persist blocks that already disagree

`src/app/api/hunter/scans/route.ts:83–204` vs
`src/app/api/hunter/watchlist/route.ts:121–231`

- **What this is:** Both routes build the Opportunity row the same way.
- **Problem:** They've already diverged — one coerces `reviewsCount 0→null`,
  the other uses `BigInt(0)`; `installsMin` null vs 0. Any future
  score/schema change must be made in two places or the two surfaces
  disagree.
- **Fix:** One shared `persistScanResults(jobId, userId, keyword, ranked)` in
  `hunter/persistScan.ts`; drop the duplicate (~150 lines).
- **If we skip it:** A guaranteed drift bug on the next change to the
  Opportunity shape.

### 12. Evidence cache hides total failure as "no data"

`src/lib/hunter/evidence.ts:331–367`

- **What this is:** A 7-day NicheEvidence cache; on miss it rebuilds by
  fetching up to 6 app details + 300 review pages.
- **Problem:** Concurrent callers all rebuild in parallel, and the `catch`
  returns `null` for *every* error — so a broken pipeline is
  indistinguishable from "no evidence."
- **Fix:** Record the failure (an `error` field or at least a
  `console.warn`) and surface "stale/failed" in the panel; one rebuild at a
  time is fine at this load.
- **If we skip it:** The owner makes calls on an empty panel with no sign
  that it's empty due to failure.

### 13. Password reset is check-then-write

`src/app/api/auth/reset-password/route.ts:25–50`

- **What this is:** Find the token row, check `usedAt`/expiry, then a
  separate `$transaction` that sets `usedAt`.
- **Problem:** Two requests with the same token can both pass the "unused"
  check before either marks it used.
- **Fix:** Mark-used atomically with a conditional update
  (`updateMany where {token, usedAt: null}`).
- **If we skip it:** A reset token can be consumed twice in a race.

### 14. Export filename is unsanitized and project-duplicate doubles the blob

`src/app/api/export/` (route) + project duplicate path

- **What this is:** The export route builds a filename from idea text and, on
  project duplicate, copies the export blob.
- **Problem:** Special characters in the idea name can leak into the
  filename; duplicating a project duplicates the stored blob.
- **Fix:** Sanitize the filename to a safe charset and share/reference the
  blob instead of copying.
- **If we skip it:** Malformed download filenames and growing storage from
  duplicate blobs.

---

## Nice to have

### 15. Dead files and unused imports to delete

repo root: `vercel.json`, `restart-dev.ps1`, `install.log`,
`install.err.log`, 4 untracked `ideas-app-*.png` screenshots;
`src/app/api/hunter/watchlist/route.ts:14–17` (unused imports);
`src/lib/skills.ts:20` (`AGENT_SKILLS_REPO`, zero importers)

- **What this is:** `vercel.json` (a `services`+`rewrites` block that does
  nothing for a single-service Next app), `restart-dev.ps1` (points at a
  different machine's path), tracked log files, an unused export, and two
  unused imports.
- **Problem:** None of it runs; it's ~55 lines plus the log files and
  screenshots that only confuse.
- **Fix:** Delete the files, the unused imports, and the export.
- **If we skip it:** Nothing at runtime; just bloat.

### 16. Reference dumps checked into git

`stitch-in/` (~1.15 MB), `stitch_ideas_app_documentation_generator/`

- **What this is:** Base64 PNG dumps and HTML text for Stitch design
  reference, excluded from tsconfig and never read at runtime.
- **Problem:** ~1.2 MB of non-code in the repo that no path uses.
- **Fix:** `git rm` both directories (keep locally if you need them).
- **If we skip it:** A bloated clone; no runtime effect.

### 17. DB-engine pattern list exists in two places

`src/lib/hunter/consistency.ts:38–48` vs `src/lib/decisions.ts` detection set

- **What this is:** Both a consistency audit and the Decisions panel keep
  their own engine→DB pattern maps (including the Supabase→Postgres alias).
- **Problem:** Add/alias an engine in one and not the other and the two
  surfaces disagree.
- **Fix:** Export the alias map from `decisions.ts` and import it in
  `consistency.ts` (~10 lines removed).
- **If we skip it:** Silent drift between the two panels.

### 18. The global HN cache rebuild is not transactional

`src/lib/` HN cache rebuild path

- **What this is:** A whole-cache rebuild that writes rows in order without
  a transaction.
- **Problem:** If it fails mid-way, the cache is half-rebuilt and there's no
  rollback.
- **Fix:** Wrap the rebuild in a transaction (or build-then-swap a key).
- **If we skip it:** A bad rebuild can leave the cache in a torn state.

### 19. Docs version snapshot has a write race

`src/app/api/docs/` version-snapshot path

- **What this is:** Snapshotting a docs version reads then writes the
  current state.
- **Problem:** Two concurrent saves can snapshot stale or half-written
  state.
- **Fix:** Make the snapshot an atomic read-write under the idea's
  lock/version.
- **If we skip it:** Rare torn snapshots of a docs version.

### 20. Intake research can run twice

`src/app/api/intake/route.ts:250`

- **What this is:** A research step that is not guarded against a second
  concurrent run.
- **Problem:** Two fast submits of the same intake both kick off research.
- **Fix:** Guard with an in-flight flag on the intake row.
- **If we skip it:** Duplicate research work and duplicate side-effects on a
  double-submit.

_(~6 additional minor items — untested `detector-test.mjs` Node-version
dependency, unused `usage.ts`/`trends.ts` partial reads, and a few per-item
queries — were left out to stay at 20.)_

---

## Verdict

Not healthy at the security layer — the advertised rate limiter doesn't run,
and the two destructive admin routes hang off a replayable cron key. Fix #1,
#4, and #3 first (cheap, high blast radius), then the cost-cap cluster #5
and the watchlist scaling #7–#9. The rest is drift and lean.

## Lean

**-~220 lines, 0 dependencies possible.** ~150 from the duplicate persist
block (#11), ~10 from the engine map (#17), ~5 from the legacy cron branch
(#4), ~55 from dead files/imports (#15); `stitch-in/` + the generator dir
are ~1.2 MB of non-code (#16). All 8 declared deps are actually imported, so
none can be dropped.

## Not checked

- Page-level components under `src/app/**` (usage verified by import grep,
  not behavior).
- Full text of `hunter/`'s `scraper.ts`, `composite.ts`, `snapshots.ts`,
  `scoring.ts`, `wedge.ts`, `reviewMining.ts`, `intakeResearch.ts`,
  `scorecard.ts`, `dates.ts`, `ui.ts`, `watchlist-keywords.ts`.
- First-pass-only reads of `usage.ts` and `trends.ts`.
- `detector-test.mjs` was read but not executed (it imports a `.ts` from a
  `.mjs`, which depends on local Node ≥ 22.6).
- No code was run; all line numbers are from static reading plus the live
  curls in finding #1.
