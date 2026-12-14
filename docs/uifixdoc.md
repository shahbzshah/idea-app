# UI fix plan — audit of The-Tool (2026-12-09)

Scope: `src/app/**/page.tsx`, `src/components/**`, `src/app/globals.css`.
Method: static source audit + WCAG contrast computed from the design tokens in
`globals.css`, followed by a live Chromium + Lighthouse pass on 2026-12-10
(see the log near the end). Re-check visuals after each phase with the app
running.

Status legend: `[ ]` open · `[~]` in progress · `[x]` done.
Companion docs: `docs/fixplan.md` (backend/security audit), `docs/PROGRESS.md`.

---

## What is already solid (do not regress)

- Token-based design system with light/dark themes, serif + mono editorial
  language, hairline depth (no blur-heavy styling), print stylesheet.
- Shared primitives: `ui/button`, `ui/card`, `ui/modal`, `ui/toast`,
  `ui/tooltip`, `ui/states` (Empty/Error/Loading/Skeleton), `ConfirmDialog`.
- Material Symbols self-hosted and used instead of emoji; `aria-label` on most
  icon-only buttons; `role="alert"` on several inline errors.
- Semantic `<table>` with `scope="col"`, a mobile card variant, and an
  `overflow-x-auto` wrapper.
- Inputs are 44px tall; dark-mode tokens exist for every surface role.

## How this was measured

- `:focus-visible` occurrences: **0**; `prefers-reduced-motion`: **0**;
  `htmlFor`: **0**; `aria-describedby`: **0**; `aria-invalid`: **0**;
  `aria-current`: **0**; `document.title` assignments: **0**.
- `<input>` 14 vs `<label>` 7; `<Skeleton>` usages: **0**.
- Contrast (WCAG 2.x ratio): computed from `globals.css` token pairs.
- Dialog inventory: 7 modal surfaces — only `ui/modal.tsx` traps focus.

---

## P0 — accessibility blockers

### [x] U1. Associate every form control with a label

**Problem:** 14 inputs, 7 labels, 0 `htmlFor`. `forgot-password`,
`reset-password` and `settings` inputs have no label at all — placeholder only.
Clicking the visible label does not focus the field; screen readers announce an
unlabelled edit field.

**Where:**
- `src/app/login/page.tsx:76-90` (Email, Password labels as siblings)
- `src/app/register/page.tsx:76-100`
- `src/app/forgot-password/page.tsx:70-80` (no label)
- `src/app/reset-password/page.tsx:114-140` (no label)
- `src/app/settings/page.tsx` setting rows (`input-paper` + placeholder)
- `src/app/refine/[projectId]/page.tsx:760` chat textarea (placeholder only)

**Fix:** give each input an `id` and its `<label htmlFor>`; where a visible label
would clutter (settings cards, chat), use `aria-label` and keep the visual
heading. Wrap related controls in `<fieldset>`/`<legend>` for the settings
groups.

**Verify:** click each label → field focuses; accessibility tree shows a name
for every control; axe "label" rule clean on `/login`, `/register`,
`/forgot-password`, `/reset-password`, `/settings`, `/refine/*`.

---

### [x] U2. Wire errors to their fields and announce them

**Problem:** validation messages are plain text; 0 `aria-invalid`,
0 `aria-describedby`. Login/settings errors are not live regions, so screen
readers never hear "Wrong password" or "Saved".

**Where:** `login/page.tsx:69-74`, `register/page.tsx`,
`settings/page.tsx` (`setStatus` render), `reset-password/page.tsx:160`.

**Fix:** per field `aria-invalid` + `aria-describedby` pointing at the message;
`role="alert"` on the form-level error; move focus to the error summary after a
failed submit (keep inline messages); give save success a `role="status"`.

**Verify:** submit an invalid form with a screen reader/VoiceOver → error is
announced once and focus lands on it; inline messages remain visible.

---

### [x] U3. One focus-trap for every dialog

**Problem:** only `components/ui/modal.tsx` moves focus in, traps Tab and
restores focus. Six other modal surfaces do not:

| Surface | File | Missing |
|---|---|---|
| Idea analysis drawer | `src/app/page.tsx:1708` | name, focus move, trap, Escape, focus return |
| Docs editor popup | `src/app/docs/[ideaId]/page.tsx:1617` | focus move, trap, return (Escape exists) |
| Shortcut help | `src/components/ShortcutProvider.tsx:20` | focus move, trap, return |
| Onboarding tour | `src/components/Onboarding.tsx:77` | focus move, trap, return |
| Confirm dialog | `src/components/ConfirmDialog.tsx:31` | trap, return |
| SlideOver (mobile menu) | `src/components/ui/modal.tsx:110` | trap |

**Fix:** extract the Modal effect into `useFocusTrap(ref, open)` and use it in
all seven; add `aria-labelledby` (title ids) instead of `aria-label`-only;
mark the page shell inert while open (`inert` attribute or `aria-hidden`).

**Verify:** open each surface with keyboard only → focus enters, Tab cycles
inside, Escape closes, focus returns to the opener; background is not tabbable.

---

### [x] U4. Add a visible, themed keyboard focus ring

**Problem:** `:focus-visible` is never styled. `.btn-primary/-secondary/-ghost/
-danger` have no focus style; `.input-paper` sets `focus:outline-none` and only
changes a 1px border.

**Where:** `src/app/globals.css:164-183`.

**Fix:** global rule plus component coverage:

```css
:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
```

Remove `focus:outline-none` from `.input-paper` (or pair it with the ring).

**Verify:** Tab through header, table, modal and forms in both themes; focus is
always visible at 2px+ and not clipped by `overflow-hidden`.

---

### [x] U5. Raise input-border contrast to 3:1

**Problem:** control boundaries fail WCAG 1.4.11.

| Token pair | Ratio | Needed |
|---|---|---|
| light `--input #e6e1d8` on `--background #fdf8f5` | 1.24:1 | 3:1 |
| light `--input` on `--card #ffffff` | 1.35:1 | 3:1 |
| dark `--input #3d3835` on `--card #262422` | ~1.3:1 | 3:1 |

**Fix:** darken light `--input`/`--border` toward `#b9afa3`, lighten dark
`--input`/`--border` toward `#5a544f`; keep decorative separators quieter if
needed (a second token).

**Verify:** recompute ratios ≥3:1; fields remain distinguishable in both themes
and in print.

---

### [x] U6. Fix text contrast in dark mode and score colours

**Problem:**

| Pair | Ratio | Use |
|---|---|---|
| dark `--primary #c84528` on `#1c1b19` | 3.56:1 | `text-primary` labels (10-11px), links |
| light `--score-medium #d97706` on `#fdf8f5` | 3.02:1 | small status text |
| dark `--score-high #4caf7d`… recheck | 6.5:1 | fine |

**Fix:** add a text-safe accent (`--primary-text`, e.g. `#e56b4c` dark) and use
it for text/links while keeping `--primary` for fills; darken the light
`--score-medium` or pair it with a darker text token. Audit `text-primary` and
`text-score-*` usages at `text-[10px]`/`text-[11px]`.

**Verify:** every text token pair ≥4.5:1 at normal size, ≥3:1 at large sizes;
pill text stays legible on tinted backgrounds.

---

## P1 — states, feedback and navigation

### [x] U7. Add a skip link and a `main` target

**Problem:** no "skip to content" (the only match is "Skip tour"); `<main>` has
no `id`. Keyboard users tab through the whole header on every route.

**Where:** `src/app/layout.tsx:60-64`.

**Fix:** `<a href="#main" class="sr-only focus:not-sr-only …">Skip to content</a>`
before `<HeaderSwitch/>`, and `<main id="main" tabIndex={-1}>`.

**Verify:** first Tab reveals the link; Enter moves focus to `main`.

---

### [x] U8. Announce route-level and skeleton loading

**Problem:** `app/loading.tsx` is an unlabelled spinner; `LoadingState` has
`aria-live` but `Skeleton` is unused, so there is no space-reserving loading
state for tables/cards.

**Where:** `src/app/loading.tsx`, `src/components/ui/states.tsx`.

**Fix:** `role="status"` + `<span class="sr-only">Loading…</span>` on the page
loader; adopt `Skeleton` for the opportunities table and history list so content
does not jump.

**Verify:** throttle to Slow 3G → loader is announced, no layout shift when rows
arrive, spacer heights match the loaded rows.

---

### [x] U9. Announce async results

**Problem:** the refine chat has no live region; scan/refresh updates replace
lists silently. Only the transient toast is `aria-live`.

**Where:** `src/app/refine/[projectId]/page.tsx` (chat log), `page.tsx`
(scan/radar results).

**Fix:** `aria-live="polite"` on the chat log container (message list, not the
whole page); a polite status line for "Scan finished — N opportunities" and for
radar refresh.

**Verify:** with a screen reader, send a chat message → reply is announced; run
a scan → completion and count are announced once.

---

### [x] U10. Make the error boundary safe and announced

**Problem:** `app/error.tsx` renders raw `error.message` (can leak stack/DB
text) and has no `role="alert"`, no digest, no support path.

**Fix:** generic copy + optional digest (`error.digest`) behind a details
toggle; `role="alert"`; keep the reset button; add `global-error.tsx` if a
layout-level failure is possible.

**Verify:** throw in a page → user sees a clean message, not internals; alert is
announced; reset recovers.

---

### [x] U11. Confirm and announce destructive actions

**Problem:** `ConfirmDialog` is used for some flows, but there is no undo
anywhere; settings saves and password resets never announce success.

**Where:** `src/app/settings/page.tsx` (`setStatus`), `page.tsx` bookmark /
watchlist removal, history delete.

**Fix:** use `ConfirmDialog` for every destructive action; add "Undo" to the
toast for reversible ones (bookmark, keyword removal); `role="status"` for save
confirmation.

**Verify:** delete a keyword → undo restores it; save a setting → confirmation
is announced and visible.

---

### [x] U12. Per-route document titles

**Problem:** only `about`, `contact`, `methodology`, `privacy` export
`metadata`; every app page keeps the root title. Tab/history/back are
indistinguishable.

**Fix:** add `metadata` to server wrappers or set `document.title` on mount for
client pages (`Hunter`, `Refine — <project>`, `Docs — <idea>`, `Export`,
`History`, `Settings`).

**Verify:** each route shows a distinct title; no hydration warning.

---

## P2 — interaction, touch, assets

### [ ] U13. Meet touch-target minimums

**Problem:** header controls are `h-9 w-9` (36px ×4, including the mobile menu),
modal close `h-8 w-8` (32px), docs editor close smaller than 24px.

**Where:** `src/components/AppHeader.tsx:243-300`, `ui/modal.tsx:76`,
`docs/[ideaId]/page.tsx:1645`.

**Fix:** 44×44 hit area (padding or `min-h/min-w`), 8px gaps between adjacent
targets; keep the visual icon size.

**Verify:** 375px viewport → all controls ≥44px and not overlapping; no adjacent
mis-taps.

---

### [ ] U14. Toggle and state semantics

**Problem:** theme button has no `aria-pressed`; stage dropdown has
`aria-expanded` but no `aria-controls`; nothing uses `aria-current` for the
active pipeline step; the mobile drawer trigger has no expanded state.

**Fix:** `aria-pressed={dark}` on the theme control, `aria-controls` +
`id` on the stage menu, `aria-current="step"` on the active stepper/history
link, `aria-expanded` on the menu trigger.

**Verify:** screen reader reports pressed/expanded/current state; state changes
are announced.

---

### [ ] U15. Make tooltips reachable and described

**Problem:** `role="tooltip"` is rendered, but the trigger never gets
`aria-describedby`; table-header tooltips wrap non-focusable `<span>`s and are
hover-only. No edge/collision handling.

**Where:** `src/components/ui/tooltip.tsx:12`, table headers
`page.tsx:1399-1440`.

**Fix:** generate an id, set `aria-describedby` on the trigger, make triggers
focusable (`tabIndex={0}`) where they wrap text, close on Escape and outside
click, flip placement near viewport edges; or move table-header help text into
visible microcopy on first use.

**Verify:** keyboard-only can reveal every tooltip; VoiceOver reads the
description; tooltips never clip off-screen.

---

### [ ] U16. Reserve image space and lazy-load thumbnails

**Problem:** raw `<img>` thumbnails have no `width`/`height`, `loading` or
`decoding` attributes; no `next/image` configuration. Rows shift as icons pop
in and every list eagerly loads all icons.

**Where:** `src/app/page.tsx:297`, `page.tsx:1451`.

**Fix:** fixed `width={36} height={36}` (already sized by classes) plus
`loading="lazy" decoding="async"`; add `sizes`/`next/image` if remote image
optimization is wanted.

**Verify:** CLS at 0 on a cached scan list; network panel shows lazy loading
below the fold.

---

### [ ] U17. Respect reduced motion

**Problem:** `prefers-reduced-motion` is never handled while the UI uses
`animate-pulse` (live dots, skeletons), `animate-spin`, `active:scale-95`,
`transition-transform` and smooth `scrollIntoView` (`page.tsx:892`).

**Fix:**

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

and branch `scrollIntoView({ behavior: matchMedia(...).matches ? "auto" : "smooth" })`.

**Verify:** enable OS reduced motion → no pulse/spin/scale/smooth scroll; status
still understandable.

---

### [ ] U18. Collapse the duplicated home page

**Problem:** `page.tsx` renders two complete home trees — desktop
(`hidden lg:block`, ~line 958) and mobile (`lg:hidden`, ~line 1862) — with
duplicated state, handlers and markup (~900 lines each). Two `<main>` landmarks
exist in the DOM (one `display:none`), and behaviour will drift.

**Fix:** extract the shared list/filters/watchlist/radar into components and
select layout with responsive classes inside them; keep one page shell.

**Verify:** no duplicate landmark in the a11y tree; feature parity at 375,
768, 1024, 1280, 1580; no behaviour regression on filters/scan/bookmark.

---

### [ ] U19. Show quota on phones

**Problem:** `QuotaIndicator` is `hidden sm:inline-flex`, so phones never see
the 150/180 warning and hit the 429 cold.

**Fix:** show a compact variant in the mobile second row or the drawer.

**Verify:** 375px → usage visible; it turns amber/red at thresholds.

---

### [ ] U20. Polish consistency

- Raw text arrows ("History →", "← Back to Hunter") vs Material Symbols used
  elsewhere.
- `ConfirmDialog` uses a blurred black scrim while the design language is
  hairline/no-blur — align it with `Modal`.
- Mirror the docs editor's close button `aria-label` (currently `title` only).
- Add `aria-describedby` to the quota pill's bar (visual meter already has an
  `aria-label` on the wrapper — confirm it reads once, not twice).

---

## Implementation log — P0 (2026-12-09)

All six P0 items are implemented. `npx tsc --noEmit` clean; `npx next build`
green; `npm run test:detector` ALL PASS.

### U1 / U2 — forms
- `login`, `register`, `forgot-password`, `reset-password`: real `id` +
  `<label htmlFor>`, `autoComplete`, error summary with `role="alert"` and
  `tabIndex={-1}` that receives focus, `aria-invalid` + `aria-describedby`
  on the fields.
- `settings`: each key card's `<h3>` gets an id and the input/textarea uses
  `aria-labelledby`; admin reset + test-email labels now use `htmlFor`;
  save/reset/test results render as `role="status"`/`role="alert"`.
  The bare `alert()` on a failed save was replaced with an inline notice.
- `refine/[projectId]`: chat textarea has `aria-label`.

### U3 — dialogs
- New `src/lib/useFocusTrap.ts`: initial focus, Tab/Shift+Tab cycling,
  Escape, body-scroll lock, focus restore, callback held in a ref.
- Adopted by `ui/modal.tsx` (Modal + SlideOver), `ConfirmDialog`,
  `ShortcutProvider` help, `Onboarding`, the docs editor popup, and both
  copies of the home idea sheet (a visible-only callback ref chooses the
  desktop rail or mobile bottom sheet). Backdrop buttons are `tabIndex={-1}`.
- The home sheet's outer wrapper is now `role="presentation"`; the dialog
  role moved to the `<aside>` with an `aria-label` naming the idea.

### U4 — focus ring
- Global `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }`
  in the base layer. Removed the `outline-none` / `focus:outline-none`
  overrides from `.input-paper` and the remaining textareas/inputs so the
  ring is never suppressed.

### U5 — control boundaries (recomputed)
| Pair | Ratio | Needed |
|---|---|---|
| light `--input #96897b` on `#fdf8f5` | 3.23:1 | 3:1 |
| light `--input` on `#ffffff` | 3.41:1 | 3:1 |
| dark `--input #7d746c` on `#1c1b19` | 3.76:1 | 3:1 |
| dark `--input` on `#262422` | 3.38:1 | 3:1 |
| dark `--input` on `#2e2b28` | 3.07:1 | 3:1 |

`--border` stays the lighter decorative hairline.

### U6 — text contrast (recomputed)
Deviation from the draft: instead of adding a `--primary-text` token and
rewriting 151 `text-primary` call sites, dark mode lightens `--primary`
(`#f08060`) and switches `--primary-foreground` to `#1c1b19`. The same rust
then works as text **and** as a fill, with no class churn.

| Pair | Ratio | Needed |
|---|---|---|
| dark `--primary #f08060` on `#1c1b19` | 6.52:1 | 4.5:1 |
| dark `--primary` on `#262422` / `#2e2b28` | 5.86 / 5.33:1 | 4.5:1 |
| dark `#1c1b19` on `--primary` fill | 6.52:1 | 4.5:1 |
| dark `--primary` on 10% tint over `#2e2b28` | 4.54:1 | 4.5:1 |
| light `--primary #bd3f22` on 10% tint over white | 4.66:1 | 4.5:1 |
| light `--primary` on `#ffffff` / `#fdf8f5` | 5.39 / 5.11:1 | 4.5:1 |
| light `#fff6f4` on `--primary` fill | 5.06:1 | 4.5:1 |
| light `--score-medium #a34a06` on `#fdf8f5` | 4.76:1 | 4.5:1 |
| light `--score-medium` on 15% tint | 4.76:1 | 4.5:1 |
| light `--score-high #256b2a` on 15% tint | 5.23:1 | 4.5:1 |
| light `--score-low #b03a22` on 15% tint | 4.79:1 | 4.5:1 |
| dark `--score-high #62c794` on 15% tint | 5.08:1 | 4.5:1 |
| dark `--score-medium #f0a54a` on 15% tint | 5.08:1 | 4.5:1 |
| dark `--score-low #f29b94` on 15% tint | 4.94:1 | 4.5:1 |

Dark `--destructive` was aligned to `#f29b94` (same tint test) and
`--destructive-foreground` to `#1c1b19`; no solid destructive fill exists,
so the change only affects error text/boxes.

**Not yet done:** the background is not marked `inert` (Tab is trapped and
Escape closes, but a screen reader can still walk the page behind the
dialog), and the responsive screenshot matrix (375/768/1024/1280/1580 px) is
still missing — the browser tool has no viewport emulation.

## Live browser pass — 2026-12-10

Run in the OpenCode Chromium tab against `next dev` on `localhost:3000`, in
both themes, using Lighthouse (axe-based) plus a scripted keyboard walk.

### What the audit caught (all fixed the same day)

| # | Defect | Fix |
|---|---|---|
| 1 | The focus trap saw **zero** focusables inside every dialog: `offsetParent` is `null` for anything inside a `position: fixed` overlay, and the filter used it. Tab never moved and the initial focus fell through to native order. | `useFocusTrap` now tests `getClientRects().length > 0` + computed `display`/`visibility`, skips `[hidden]`/`[inert]` subtrees and `tabindex="-1"`. Same check used to pick the visible copy of the home sheet. |
| 2 | `page.tsx` still had its own body-scroll lock for the idea sheet. It and the trap both saved/restored `overflow`, so the sheet left `body { overflow: hidden }` behind after Escape. | Deleted the duplicate effect; the trap owns the lock. |
| 3 | Light `--primary #c84528` on the `bg-primary/10` pills measured **4.21:1** at 11 px (needs 4.5). | Light `--primary` → `#bd3f22` (4.66:1 on the tint, 5.39 on white, 5.11 on the page); `--primary-hover` → `#a8371c`; `--ring` follows. |
| 4 | Radar card meta text `text-muted-foreground/70` at 11 px measured **3.97:1** in dark. | Dropped the `/70` — plain `text-muted-foreground` is 5.7:1 there. |
| 5 | The intake file input had no accessible name. | `aria-label="Upload a file to research"`. |
| 6 | Radar card titles were `<h5>` under an `<h3>` section head (heading-order violation). | `<h4>` in both the desktop and mobile copies. |
| 7 | `article role="button"` on the opportunity cards handled Enter but not Space. | Space also opens, with `preventDefault()`. |
| 8 | `/robots.txt` returned a 404 HTML page (SEO audit failure). | Added `src/app/robots.ts`, allowing the public pages and disallowing `/api/` and the authenticated routes. |

### Verified in the browser

- Focus ring: computed `outline: 2px solid #f08060` (dark) / `#bd3f22`
  (light) with `outline-offset: 2px` on links and buttons.
- Shortcut help and the idea-analysis sheet: focus starts inside, Tab wraps
  inside, Shift+Tab wraps backwards, Escape closes, focus returns to the
  opener, `body.style.overflow` is restored to `""`.
- Lighthouse accessibility **100** on `/`, `/settings`, `/scans`, `/login`
  and `/hunter/opportunities/[id]`, in both light and dark; best-practices
  100; SEO 100 on `/` after the robots fix.

### Still not covered

- No viewport emulation in the browser tool: the walk ran at one desktop
  width. Mobile layouts (and the mobile bottom-sheet copy) were only checked
  by code, not visually.
- Background is not `inert` while a dialog is open (see above).
- No screen-reader (NVDA/VoiceOver) session — announcements were inferred
  from the ARIA wiring, not heard.

## Implementation log — P1 (2026-12-11)

All six P1 items are implemented. `npx tsc --noEmit` clean;
`npm run test:detector` ALL PASS (the test process then hits a Windows
libuv teardown assertion, exit after the pass line — pre-existing).

### U7 — skip link
`layout.tsx`: "Skip to content" link (`sr-only` until focused) before
`HeaderSwitch`, targeting `<main id="main" tabIndex={-1}>`. Pages that each
rendered their own nested `<main>` (docs, export, hunter detail, intake,
refine, share, stitch) were flattened to `<div>` so there is exactly one
`main` landmark; login/register/etc. never had one and now get the layout's.

### U8 — loading announcements + skeletons
`app/loading.tsx` is now `role="status"` with the spinner `aria-hidden`.
`LoadingState` gained `role="status"` (already `aria-live="polite"`).
The home opportunities list (desktop table and mobile cards) renders
`Skeleton` rows under a polite status while `oppsLoading` and the list is
empty, so rows arriving no longer shift from an empty state; the history list
already used `Skeleton`.

### U9 — async result announcements
The refine chat stream is `role="log"` + `aria-live="polite"` +
`aria-relevant="additions"` (message list only, not the page). Home scan
completion announces "Scan finished — N opportunities." (count from the scan
response) and both radar refresh buttons announce "Radar refreshed." via the
shared toast viewport in the root layout. The page-local toast and its
component were removed; all `showToast` calls now go through the one live
region rendered in `layout.tsx`.

### U10 — error boundaries
`app/error.tsx` no longer renders `error.message`: generic copy, the full
error logged to console, digest shown behind a "Technical details" toggle,
container is `role="alert"`, plus a "Back to the dashboard" link next to
"Try again". New `app/global-error.tsx` covers layout-level failures with
its own `<html>/<body>` and inline styles (globals.css is not guaranteed
there), same safe-copy rules.

### U11 — confirm + announce destructive actions
- Refine "restore version" no longer uses `window.confirm` — it opens the
  shared `ConfirmDialog`.
- Stitch design-upload delete (previously one click, silent failure) now
  confirms via `ConfirmDialog`, names the file in the button's `aria-label`,
  and toasts success/failure.
- Hunter bookmark toggles toast with an **Undo** action (8 s dwell so the
  button is keyboard-reachable); failures toast as errors. `toast()` gained
  an optional action + an `error` kind (red icon, longer dwell with action).
  The viewport now stays mounted when empty — a live region that mounts
  together with its first message is missed by some screen readers
  (caught in the live pass: no `[aria-live]` node existed on `/history`).
- History project delete already required typing the project name; it now
  also announces `Deleted "<name>".` on success.
- Watchlist keyword removal edits an unsaved draft (reversible until Save),
  and saving announces the new count — no separate undo needed.
- Settings save/reset/test results were already `role="status"`/`alert`
  from P0.

### U12 — per-route titles
New `usePageTitle` hook sets `document.title = "<title> — Ideas App"` on
mount (no cleanup, to avoid racing the next route). Applied to: Hunter,
Settings, History, Sign in, Create account, Forgot/Reset password,
`Refine — <idea>`, `Docs — <idea>`, `Export — <idea>`, opportunity detail
(`<title>`), `Design — <idea>` (Stitch), `Intake — <topic>`. The server
Share page uses `generateMetadata` (`<project> — Ideas App`). The static
pages (about/contact/methodology/privacy) already export `metadata`.

## Redesign — Smoke & Volt (2026-12-11)

Applied the owner's Stitch sample (`design-ref/hunter-sample.html` +
`design-ref/design-system.md`, copied into the repo; the sample's CDN
preview renders blank in some browsers, so it was read as markup):

- **Tokens** (`globals.css`): smoke-grey surfaces (dark bg `#12131a`, card
  `#1e1f26`, elevated `#292931`), electric-lime primary (`#9ee939` dark /
  `#416900` light, ink `#1f3700` / white), emerald score-high, amber
  score-medium (dark lightened `#ff671a` → `#ff9e66` — 4.05:1 → 5.25:1 on
  15% tint over elevated), error `#ffb4ab`/`#ba1a1a`. Radii tightened to
  the 4/6/8px architectural scale (`rounded-xl` now 8px). All key text
  pairs recomputed ≥4.5:1, inputs ≥3:1 (dark `#8b947d`, light `#727a64`).
- **Fonts** (`layout.tsx`): Red Hat Text (display, replaces Newsreader),
  Instrument Sans (body, replaces Inter), Spline Sans Mono (replaces
  JetBrains Mono) — wired under the existing `--font-*` variables, so
  headings/mono restyle everywhere with no class changes.
- **Pipeline steps** (`AppHeader.tsx` dock + `ui/stepper.tsx` drawer):
  the five steps live in a floating **bottom dock** on desktop — not the
  header. Dock behavior: visible on load, auto-hides after 2.5s idle,
  reappears on bottom-edge hover / dock hover / keyboard focus, and a
  small edge handle (bottom-center tab) shows while hidden. The top-bar
  pin toggle (`push_pin`, `aria-pressed`) keeps it permanently visible,
  persisted in `localStorage["ideas-steps-dock-pinned"]`; Escape or the
  dock's hide button hides it now. While hidden the dock is `inert`
  (nothing inside is tabbable). Active step = lime pill with icon +
  label; completed steps link backward; future steps faint with locks.
  Below `lg` there is no dock: the mobile stage dropdown (completed +
  current only) and drawer carry the steps. Navigation (brand,
  History/Watchlist/Methodology, identity + sign-out) lives in a
  **left sidebar** on desktop, hideable with the same pattern (left-edge
  hover reveal, 2.5s idle, left-edge handle, inert + negative-margin
  while hidden, persisted pin). The top bar is a slim utility strip
  (stage breadcrumb, quota, help, theme, settings).
  **The top navigation bar itself is hideable** with the same behavior
  set: hides on scroll-down past 160px or after 3s idle while scrolled,
  returns on scroll-up, top-edge hover, focus/hover, or its top-center
  edge handle; inert while hidden (negative margin pulls it out of
  flow — a 450ms guard stops scroll-anchoring feedback loops). The
  top-bar `push_pin` toggles **both** bars pinned together
  (`ideas-header-pinned` + `ideas-steps-dock-pinned`).
  (Same-day iterations that were scrapped per owner: left sidebar,
  whole-navigation dock, header stepper hiding future steps.)
- Also removed the "NVIDIA NIM" label from the quota pill (progress ring
  + compact count instead), the "AI: NVIDIA" footer chip, and the
  "Telemetry OS" wordmark sub-brand. Later same-day polish: top bar
  uses `bg-background` (blends with the main canvas), the home page's
  "STAGE 01 // TELEMETRY INGESTION" eyebrow and its duplicate
  "How this works" button (top-bar help remains) were removed, and the
  intake panel was rebuilt as one ChatGPT-style composer (mode chips,
  attach +, drag-and-drop, borderless fields, circular send button,
  Enter submits) with identical POST behavior — verified end-to-end
  (typed-idea door created a job and routed to `/intake/[id]`).
- Verified live: Lighthouse accessibility/best-practices/SEO **100** on
  `/` after fixing the two regressions the redesign introduced
  (`aria-label` on sidebar `<span>`s → sr-only text; amber contrast).
  Sidebar collapse/expand + persistence exercised in the browser;
  both themes screenshotted. `tsc` clean, `next build` green.

Not yet done from the sample: the donut/sparkline charts row replacing
the stat cards, and the sidebar quick-search box (the sample's donut and
area chart are decorative sample data; real-data versions are the next
increment if wanted).

## Suggested implementation order

| Phase | Items | Why first |
|---|---|---|
| 1 | U1, U2 | Every auth/settings form is currently unlabelled/unannounced |
| 2 | U4, U5, U6 | Global CSS changes; cheap, high impact, easy to verify |
| 3 | U3 | One hook adopted by all dialogs; removes the biggest keyboard trap |
| 4 | U7, U8, U9, U10 | Navigation and async feedback |
| 5 | U13, U14, U15, U16, U17 | Touch, semantics, assets, motion |
| 6 | U11, U12, U18, U19, U20 | Product polish and the home-page refactor |

## Verification gate per phase

- `npx tsc --noEmit` and `npx next build` green.
- `npm run test:detector` still passes.
- Axe/WAVE pass on `/`, `/login`, `/register`, `/settings`, `/history`,
  `/refine/*`, `/docs/*` (no new criticals).
- Keyboard-only pass: Tab / Shift+Tab / Enter / Space / Escape on every dialog
  and form.
- Recompute token contrast after any palette edit (record ratios in this file).
- 375 / 768 / 1024 / 1280 / 1580 px screenshots for the pages touched.
