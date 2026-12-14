# idea-app — Detailed Fix List

Repo: https://github.com/shahbzshah/idea-app.git
Checked: 2026-12-14, HEAD `fd76b88` (pushed 20:16 EAT)
Method: static read of the code only. Nothing was built, installed, or run.
Status: awaiting Megah's go. No code changed.

## What this repo is

The-Tool's codebase in a second repo. Ahead of the live The-Tool on:
palette engine, Stitch fixes loop, UI pass, dev watchdog, autonomous-mode
PRD draft (`docs/PRD-autonomous.md`).

Behind the live The-Tool on: MegahAI wiring (this copy is NVIDIA-only),
and autonomous/bridge execution (PRD only, no orchestrator or runner code).

Already healthy, keep as is: auth check on every API route except the auth
endpoints themselves; zip upload limits (entry count, decompressed size,
compression ratio, nested-zip rejection, path sanitising); security
headers; share-page markdown escaping; GitHub OAuth state check; cron
body-bound Ed25519 signature.

---

## Phase A — Security criticals (fix before anything else)

### A1. Root secret stored plaintext in the database
- Evidence: `src/lib/settings.ts`, `getAppSecret()` — if `AUTH_SECRET`
  env var is missing, a random secret is generated and persisted
  unencrypted in the `AppSetting` table. That secret both signs session
  JWTs and derives the AES-256-GCM key that encrypts every saved API key.
- Risk: one database leak = decrypt all stored keys (NVIDIA, Stitch,
  GitHub) and forge a session for any user, including admin. The
  encryption-at-rest claim in the file header is void in this mode.
- Fix: in production, refuse to boot without `AUTH_SECRET` from the
  environment. Keep the DB fallback for local dev only, behind an
  explicit dev flag. Rotate the secret once, re-encrypt stored settings,
  invalidate existing sessions.
- Done when: production deploy with no `AUTH_SECRET` fails fast with a
  clear error; no `APP_SECRET` row exists in the production DB.

### A2. Dev login bypass = owner impersonation
- Evidence: `DEV_NO_AUTH_UNTIL` (env or Settings). While it names a
  future time, signed-out requests act as the owner. Settings/GitHub/
  admin routes stay locked, everything else (ideas, docs, exports,
  uploads) is open to anyone with the link.
- Risk: a forgotten or over-long window exposes all of Megah's work to
  the internet. It has already been extended once (Nov 28 to Nov 30).
- Fix: remove from production entirely, or hard-cap at a few hours,
  require admin re-auth to enable, write an audit log entry on every
  bypassed request, and show a permanent banner while active.
- Done when: bypass cannot be enabled on the production deployment, or
  every bypass use is logged and visible to Megah.

### A3. SSRF — link intake
- Evidence: `src/app/api/intake/route.ts`, `buildLinkDraft()` rejects
  private hostnames by string match; the code itself notes a
  DNS-resolved-IP check is still a TODO. `fetchText()` follows redirects
  and reads the whole body with no size cap.
- Risk: a public hostname resolving to a private IP (DNS rebinding), or
  a redirect to an internal address, makes the server fetch internal
  URLs. A huge response body is a memory/DoS vector.
- Fix: resolve DNS and reject private/reserved IPs, re-validate every
  redirect hop, cap response bytes, keep the timeout.
- Done when: intake rejects a rebinding test host and a redirect-to-
  localhost test, and truncates oversized bodies.

### A4. SSRF + key exfiltration — AI config test
- Evidence: `src/app/api/me/ai-config/test/route.ts` fetches
  `{baseUrl}/models` with the user's bearer key; `normalizeBaseUrl()` in
  `src/lib/user-ai.ts` only trims slashes, no validation.
- Risk: any signed-in user can point the server at internal addresses
  (SSRF) and the stored API key is sent to whatever host is typed.
- Fix: require https, reject private/reserved IPs after DNS resolution,
  block redirects to private hosts, warn before sending a stored key to
  a new host.
- Done when: private-IP and http base URLs are rejected with a clear
  error; a normal provider URL still tests fine.

### A5. Shared GitHub token, full repo scope, global settings
- Evidence: GitHub OAuth requests scope `repo`
  (`src/app/api/github/auth/route.ts`); the connection and Settings
  values are global, shared across accounts (README confirms). Pushes
  are owner-scoped to projects, but the credential itself is one shared
  token; only admin can disconnect.
- Risk: any account's push runs with Megah's GitHub power over every
  repo the token can reach. A bug or abuse writes to the wrong repo.
- Fix: per-user GitHub connection, least-privilege (fine-grained token
  or GitHub App limited to created repos), per-user settings for
  anything credential-shaped.
- Done when: user B cannot push with user A's connection, and the token
  cannot touch repos outside the app's own creations.

### A6. Open signup, no email verification, shared quota burn
- Evidence: email+password open signup, no verification step found;
  AI quota is 200 calls per user per 24h (`src/lib/ai-quota.ts`) against
  shared NVIDIA/Stitch keys.
- Risk: register N accounts, get N x 200 calls. Shared keys get
  exhausted or banned; Megah's own work stops.
- Fix: email verification before AI access, global daily cap across all
  accounts on shared keys, per-IP signup throttling, admin approval
  option.
- Done when: unverified accounts cannot call AI, and total shared-key
  usage has a hard ceiling Megah controls.

## Phase B — Security, next tier

### B1. Rate limiter is per-instance and spoofable
- Evidence: `src/middleware.ts` — in-memory Map per serverless instance,
  client IP from `x-forwarded-for`, AI route list misses intake, Stitch
  generate/import, uploads, design analysis.
- Fix: shared store (Upstash/Redis), trust only the platform's real IP
  header, cover every expensive route.
- Done when: limits hold across instances and a forged
  `x-forwarded-for` does not reset the bucket.

### B2. CSP allows inline scripts and a CDN
- Evidence: `next.config.mjs` — production CSP has
  `script-src 'unsafe-inline' https://cdn.tailwindcss.com`;
  `img-src https:` allows any image host. Stitch HTML renders in an
  iframe with `sandbox="allow-scripts"`.
- Risk: weaker XSS backstop; a compromised CDN script runs in-app;
  tracking pixels via images.
- Fix: nonce-based CSP, self-host Tailwind output for Stitch previews,
  keep sandbox without `allow-same-origin`, narrow img-src.
- Done when: no `unsafe-inline` in production script-src and Stitch
  previews still render styled.

### B3. Sessions cannot be revoked
- Evidence: `src/lib/auth.ts` — 7-day JWT, no server-side session
  record. Password reset does not invalidate existing tokens. No admin
  MFA.
- Fix: session version per user bumped on password change/reset, shorter
  admin session, optional TOTP for admin.
- Done when: resetting a password logs out every existing session.

### B4. Legacy cron auth still accepted
- Evidence: `src/lib/cron-auth.ts` — bearer `CRON_SECRET` and a
  timestamp-only Ed25519 signature are both still accepted beside the
  body-bound signature.
- Risk: a captured timestamp signature replays against any cron route
  inside the freshness window; bearer secret is a second weaker door.
- Fix: delete both legacy paths (already verified safe to remove).
- Done when: only body-bound signatures pass; legacy attempts get 401
  and a log line.

### B5. Share tokens never have to expire
- Evidence: `ShareToken.expiresAt` is nullable
  (`prisma/schema.prisma`); creation does not force an expiry.
- Risk: a leaked share link is a permanent public copy of a pack.
- Fix: default expiry (e.g. 30 days), revoke button, last-viewed audit.
- Done when: every new share link carries an expiry and can be revoked
  from the UI.

### B6. Deploys mutate the production database
- Evidence: build script runs `prisma db push` plus a backfill on every
  deploy (`package.json`). Local `.env` points at SQLite while the
  schema is PostgreSQL, so local DB commands fail (README admits this).
- Risk: a schema edit can silently drop/alter production data at deploy
  time; no migration history, no rollback story.
- Fix: Prisma migrations committed to the repo, `migrate deploy` in the
  build, backfills as one-off reviewed scripts, local dev DB that
  matches production engine.
- Done when: a deploy applies only reviewed migrations and a fresh
  clone can run the DB locally.

### B7. No CI, thin tests, dependency audit pending
- Evidence: no `.github` workflows; scripts are detector/worker/color
  tests only; no lint/typecheck script. Dependencies include Next
  14.2.35, Prisma 5.19, google-play-scraper 10.1.3.
- Fix: CI running typecheck, lint, tests, build; dependency audit and
  updates; add auth/ownership regression tests for API routes.
- Done when: every push gets a green/red CI verdict before deploy.

## Phase C — Functional fixes (December machine)

### C1. One canonical repo
- Problem: idea-app ahead on UI/palette/Stitch; The-Tool ahead on
  MegahAI. Two diverging copies of the same app.
- Recommendation: idea-app becomes canonical (newest work), port
  MegahAI wiring in, archive The-Tool repo read-only, point Vercel and
  the APK at the canonical repo.
- Done when: one repo receives all commits and deploys.

### C2. Port MegahAI, retire NVIDIA-only
- Evidence: README and `src/lib/settings.ts` — NVIDIA only, default
  model `meta/llama-3.2-11b-vision-instruct` is retired; clearing the
  Settings model breaks AI.
- Fix: route AI through MegahAI `auto` / `auto:code` like the live
  The-Tool, keep BYOK, update Settings labels and README.
- Done when: Refine, Docs, and Design checks answer via MegahAI with
  Analytics showing the calls.

### C3. Build the bridge (autonomous execution)
- Evidence: `docs/PRD-autonomous.md` is a draft; no orchestrator, Run
  model, or runner code exists. Export is still a manual zip.
- Build: TASK.md generation (mission, scope, locked decisions,
  acceptance commands, definition of done), BuildRun record + bridge
  endpoints, local runner on Megah's PC (auto-start, claims approved
  tasks, runs OpenCode with MegahAI `auto:code`), checkpoint after
  every step (state file + WIP commit + next-step note), token-end
  pause/resume, automatic verification (commands are proof, one repair
  round), phone-first boss gates (approve plan, approve push/deploy,
  stop). Secrets never in the task pack.
- Done when: independence test passes — start a task, remove Ziggy
  mid-run, checkpoint shows, resume finishes, verification passes.

### C4. OpenClaw front door, with a token budget
- Context: OpenClaw now runs on Megah's PC, reachable by Ziggy over
  Tailscale, brain proven on MegahAI. Every call burns ~12.5k prompt
  tokens before work starts; sessions already grow to 29-38k.
- Build: Telegram approvals/notifications/heartbeat/wake-runner only,
  locked-down tools, strict per-day token budget, core bridge works
  with OpenClaw off.
- Done when: a task pause/resume/approval round-trips through Telegram
  inside the budget.

### C5. Docs and README truth pass
- README still says NVIDIA-only, names the old repo, and describes the
  old quota. Settings hints name the retired model.
- Done when: a fresh reader can set up, deploy, and understand the
  stack from the README alone.

---

## Suggested order

1. Phase A (A1-A6) — security criticals.
2. C1 canonical repo + C2 MegahAI port.
3. C3 bridge core, then C4 OpenClaw front door.
4. Phase B hardening alongside, B4 immediately (already verified safe).
5. C5 docs last, describing the finished state.

Awaiting Megah's go and the canonical-repo call before any edit.
