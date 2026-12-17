# Stitch Prompt — Ideas App Full-App Restyle ("Field Notes / Signal Desk")

Copy everything below the line into Google Stitch. This restyles the existing Ideas App to match the Field Notes design system in `ui/stitch_ideas_app_design_system/`, applied to every screen and component with a Hallmark-clean floor.

---

## Objective

Restyle the complete **Ideas App** — an opportunity-research and AI build-pipeline tool for indie builders. Users scan the Play Store by keyword, rank underrated app opportunities scored 0–100, refine the pick through AI chat into a living spec, generate Stitch design prompts and screens, generate up to 19 product documents, and export a build pack for AI coding tools. Keep all existing content, labels, data fields, features and routes. Replace the visual system and screen composition with the design system below.

Pipeline: **Hunter → Refine → Design → Docs → Export**.

Generate:
1. A design system named **Ideas App — Field Notes** (colours, typography, spacing, radius, states, components).
2. High-fidelity screens for the routes listed below, in **light (Chalk)** and **dark (Smoke)**.
3. A component sticker sheet showing every control in all states.
4. Responsive variants noted for desktop 1440px, tablet 768px and mobile 390px.

## Visual direction

"Field Notes / Signal Desk": a calm editorial workbench. Warm chalk paper and deep ink for structure; one voltaic lime reserved strictly as a signal. A serif display face against a clean UI sans, with a strict monospace for numbers, IDs, prompts and code. Flat tonal surfaces with crisp 1px hairlines. No gradients, no glassmorphism, no blur, no glowing edges, no drop-shadow cards, no 3D shapes, no stock photography, no emoji, no cards inside cards, no icon tile above a heading, no tracked-capital labels, no eyebrow lines above headings, no middle-dot meta strings, no arrows glued to link text, no decorative status dots.

Tone: editorial, utilitarian, technical, precise.

## Brand mark

A custom SVG aperture/radar mark: three concentric quarter arcs cut by one diagonal signal stroke, 2px round caps. In light mode: mark sits in an ink square tile with volt strokes; in dark mode: mark sits in an elevated tile with volt strokes. Wordmark "Ideas App" in Instrument Sans semibold, sentence case. Never use a letter "I" in a box. The same mark appears in the sidebar, auth panel, share cover, loading and error pages.

## Design tokens — use exact values

Light — **Chalk**:
- canvas `#F5F4EF`
- panel `#FFFFFF`
- inset `#ECEAE3`
- hairline `#DFDDD4`
- input border `#75777F`
- ink `#16171D`
- muted `#55565F`
- primary action `#16171D`, on-action `#FFFFFF`, hover `#2A2C35`
- volt text `#4E6E00`, volt fill `#B9E64A`, ink on volt `#16171D`
- success `#0B7A57`, warning `#B4540B`, danger `#B42318`
- focus ring `#16171D`
- modal overlay: ink at 60% opacity, no blur

Dark — **Smoke**:
- canvas `#101117`
- panel `#181921`
- elevated `#22232C`
- hairline `#2D2F3A`
- input border `#8A8B93`
- ink `#ECECF0`
- muted `#A3A5B0`
- primary action `#F2F2F5`, on-action `#16171D`, hover `#DCDCE2`
- volt `#C8F169`, volt fill `#9EE939`, ink on volt `#1F3700`
- success `#5FE0B8`, warning `#FFB067`, danger `#FF9E97`
- focus ring `#C8F169`
- modal overlay: black at 60% opacity, no blur

Colour rules:
- Every colour comes from a named token; no raw hex in components except the token definitions.
- Volt is never a generic button fill. Volt marks signal only: brand mark, active step indicator, selected state, live dot, progress fill, chart highlight, focus ring in dark mode.
- Primary buttons are ink in light mode and off-white in dark mode, with 6px radius.
- Score tiers (High / Medium / Low) use success / warning / danger as a small sentence-case label and a 3px bar beside a tabular mono number. Never giant tinted pill blobs.
- Sidebar active item: inset background, 2px volt left bar, ink semibold text; no filled primary-colour pills.
- All text and controls meet WCAG AA in both modes.
## Typography

- **Display — Instrument Serif** (regular only; italic allowed for emphasis on a whole line, never one italic word inside a roman heading): page titles 40–44px desktop / 30–32px mobile, line-height 1.05, letter-spacing -0.02em; section titles 20–22px; document headings; sign-in statement. Use for page titles and document prose headings only.
- **UI and body — Instrument Sans**: body 14–15px with line-height 1.5; control labels 13–14px, weight 500; panel titles 15–16px, weight 600; metadata 12px, sentence case. All labels, table headers, tabs, chips, nav links and tags are sentence case, untracked, in Instrument Sans. Never uppercase, never letter-spaced, never small caps.
- **Data and code — Spline Sans Mono** with tabular figures: scores ("72/100"), ratings, installs, IDs, package names, prompts, markdown source, step numbers ("01"–"05"), token counts. Mono is only for numbers, code, identifiers and measurements — never for labels or prose.

Type scale: display 44/48, display-mobile 32/36, headline 22/28, title 16/22, body 14/21, small 12/16, mono-lg 44/48, mono-md 24/28, mono-sm 13/18.

## Spacing, shape, elevation, motion

- Spacing on a 4px base: panel padding 20–24px; grid gap 16px; section gap 32–40px; page gutters 24px desktop, 16px mobile; max content width 1440px centred, gutters grow wider than 1440.
- Radius: 6px for inputs, buttons and small controls; 8px for panels, tables and cards; 10px for dialogs and media frames; full radius only for tiny status dots and the quota ring.
- Elevation: flat surfaces with 1px hairlines only. Shadows reserved for toasts, popovers and dialogs. No shadow on page panels.
- Motion: 120ms for hover/active/focus state changes with ease-out; 200ms for drawers and dialogs with cubic-bezier(0.2, 0, 0, 1). Only colour, border, opacity and transform animate. Respect prefers-reduced-motion.
- Focus: every interactive element gets a visible 2px solid focus ring, offset 2px, appearing instantly.
- Set `overflow-x: clip` on html and body; no horizontal scrolling at 320–1920px.

## App shell and navigation

Desktop (`>= 1024px`):
- Persistent left sidebar, 240px wide, collapsible to a 64px icon rail. Surface: panel with hairline right border. It never auto-hides.
- Sidebar top, 56px: aperture logo mark + "Ideas App" wordmark, collapse button.
- Pipeline block: sentence-case label "Pipeline" (12px muted), then 5 numbered steps — 01 Hunter, 02 Refine, 03 Design, 04 Docs, 05 Export. States: current = inset row, 2px volt left bar, ink semibold, small volt dot; completed = muted ink with check icon, clickable; locked = low-contrast muted with lock icon, not clickable. Step numbers in Spline Sans Mono 11px.
- Workspace nav below a hairline: Hunter (home), Dashboard, Idea Engine, History, Watchlist, Methodology, My AI, Admin (only for admins), Settings (admin). Inline 18px Material Symbols Outlined icons; active row outlined with inset background and ink text; hover inset background. No filled lime pills.
- Sidebar footer, hairline top: circular avatar monogram, truncated account email in 12px, sign-out icon button.
- Sticky top bar, 56px, panel surface, hairline bottom: left — back link + project name + idea title breadcrumb when inside a project (stage 2–5); right — compact AI quota ring with count, appearance control (theme choice Smoke & Volt / Field Notes plus light/dark), help icon, settings icon for admins. No floating bottom dock, no auto-hiding header, no edge reveal handles.

Mobile (`< 1024px`):
- Top bar 56px: logo mark + wordmark, quota ring, menu button opening a slide-over drawer that contains the pipeline stepper and workspace nav.
- Stage strip under the top bar on stage pages: horizontally scrollable numbered steps with current step underlined in 2px volt.
- Bottom tab bar for primary destinations only (Hunter, History, Engine, Saved/Bookmarks if current page has it, Menu). 44px hit targets minimum.
- Search inputs and filter rows wrap into full-width controls.

Page header pattern for every screen:
- One serif h1 (Field Notes), one-line purpose in 14px muted, primary action button on the right (or directly under on mobile). No small uppercase kicker above the title. No duplicated title in a card.
## Screen specifications

### 1. Opportunity Hunter — `/` (home)

Purpose: scan Play Store keywords and triage ranked opportunities.

- Header: h1 "Opportunity Hunter", purpose line "Trending app ideas, validated against Play Store listings.", primary ink button "Scan Play Store" with scanner icon.
- Scan composer panel (panel surface, hairline, 8px radius, 24px padding): 44px keyword input with search icon and placeholder "e.g. minimalist habit tracker, offline inventory…", ink "Scan Play Store" button; below a hairline a sentence-case "Recent scans" row of chips (keyword, small status dot only for a genuinely running scan, result count in mono, relative time). Clicking a chip reruns it. Inline error alert when a scan fails.
- Stat ledger: a single hairline-divided horizontal strip, not four separate cards — Opportunities, Bookmarked, Scans, Watchlist terms. Label 12px muted, value 24px Spline Sans Mono.
- Intake panel: segmented control "Upload", "Paste link", "Type idea" inside one panel; Upload shows a dashed dropzone; others show a single input. Panel title "Have your own link or idea?".
- Automated watchlist panel: sentence-case title, meta text "Auto-scans daily at 06:51 EAT", keyword chips with remove icon, inline add input, ink "Save keywords" button.
- Top opportunity featured panel: one editorial panel — serif app title, 44px mono score "72/100" with small tier label, rating, installs, ratings/day velocity, one-sentence synthesis, bookmark star icon, ink "Analyze" button. No nested cards inside.
- Ranked opportunities ledger: panel header "Ranked opportunities" with total count and helper text "Scores compare apps within each scan, not across scans." Filter row: search input, "Saved only" toggle chip, active keyword filter chip, sort select ("Score: high to low" / "Score: low to high"), ghost "Export CSV" button, reset filters icon when filters are active. Desktop table: rank "#01" mono, app icon (36px rounded squircle with monogram fallback) + title + package id, category, score (mono number + 3px tier bar), rating and installs, inspect action. 52px rows, hairline dividers, sticky header in sentence case, row hover inset tint. Mobile: stacked rows with rank, icon, title, score, metadata line, bookmark icon button. Loading skeleton rows, empty state with clear-filters action, error state with Retry.
- States: loading skeleton in content shapes, empty states with next action, error with Retry, bookmark toast with Undo action.
- Modal "How this works" explains the 5 pipeline stages with step rows and one primary action.
- Mobile bottom tab bar: Hunter, Triage (scrolls to ledger), Saved, History, Menu.

### 2. Opportunity dossier — `/hunter/opportunities/[id]`

- Top row: back link "Back to Hunter" (arrow icon button) and small archive ID chip in mono.
- Dossier hero panel (the page's one card): sentence-case label "Opportunity dossier", large score "72/100" in 44px mono with small tier label and 3px tier bar, 44px app icon, serif h1 app title, bookmark icon button, source tag only when not from Hunter, meta row in mono (rating, installs, ratings/day velocity, package id, Play Store link), ghost delete action. A hairline-divided 4-up metric band inside the hero (rating, installs, reviews, velocity or score) — values in mono, no cards.
- "Score history" section: hairline sparkline plus current/peak figures.
- "Why it scores" section: two-column editorial synthesis text and a hairline area chart (filled only with 8% success tint, 1.5px stroke, no heavy gradient).
- Evidence sections, each on a hairline top rule, no cards: score anatomy, momentum and range what-if, wedge audit, monetisation, freshness, complaint themes, 90-day trend, manual cross-checks. Use sentence-case section titles, mono figures, small labelled bars.
- "AI synthesized intelligence" section: scorecard criteria as a clean list/grid with mono scores and tier bars; verified quotes, unknowns and sources; older versions inside a disclosure.
- Sticky bottom action bar: secondary re-analyze action, primary ink "Send to Builder" button; never hidden behind other chrome.
- Confirm dialog for delete; inline action error; loading, not-found and failed-analysis states.
### 3. Refine — `/refine/[projectId]/[ideaId]`

- Header: serif h1 "Refine Brief: {idea title}", project meta row in sentence case with mono figures (spec id, brief status, tokens used, quota ring), "Stage 2 of 5" as plain sentence-case meta, not a tracked pill.
- Two-pane workspace at 12 columns: left 7 cols conversation, right 5 cols sticky Living Idea Specification. No floating chat card duplicating the same messages; one conversation surface.
- Conversation panel: header "Editorial Analyst" with message count in mono; messages with assistant text on panel surface, user messages on inset surface, timestamps in 12px muted; starter prompt chips ("Summarize the idea so far", "Challenge my assumptions", "Suggest 3 monetization models", "What would you cut?", "Who is this NOT for?"); pinned composer textarea with send ink button and model/quota meta. Loading/pending message state; inline error banner above composer without wiping the workspace.
- Living spec panel: title "Living idea specification" with last-updated meta; Product Identity with inline editable pitch; Core Feature Scope as a checklist/list of feature rows with hairline dividers, not nested cards; Audience and Monetization as two-column definition rows; Refined Synthesis Note; Decisions log disclosure; History disclosure with version restore + confirm dialog.
- Single "Save brief and continue" primary CTA at the bottom of the spec plus a quiet skip link. Show "Idea updated" notice once, inline where the change appeared. One save path.
- Full-idea modal and focus traps preserved.

### 4. Design — `/stitch/[projectId]/[ideaId]`

- Header: back link, serif h1 "Design Architecture & Stitch Synthesis", one-line purpose, "Stage 3 of 5" meta, platform segmented toggle "Android + iOS" / "Web".
- Prompt workspace panel: title "Your Stitch design prompt"; status row (generated/imported/stale/in-flight) in sentence case with mono timestamp; palette swatch strip from the deterministic anchor palette (small 24px squares with hex values in mono); prompt text on inset surface in 13px mono with copy button; action row: primary ink "Copy prompt", secondary "Open Google Stitch", ghost "Regenerate", auto-generate/connect actions — all labelled with verb + outcome, no duplicate buttons without clear hierarchy.
- Architectural blueprint values as a compact definition list/grid (App type, platform, colour scheme, style, screens, components), not six nested cards.
- Main two-column layout (7/5 at xl): left — Platform card, From Refine summary with serif idea title and pitch, Artifact Archive and Upload panel (version select, import-by-link input, dashed dropzone, upload rows with live HTML preview thumbnails on a neutral mat, delete with confirm dialog, download ZIP); right sticky — Feature Coverage Audit list with sentence-case feature names, coverage status, telemetry switch per row and manual override; Design Review scorecard with alignment score in 44px mono, matches, gaps and recommendations, copy/send-fixes actions.
- Stitch connect dialog and import dialog: flat panel, hairline, ink 60% overlay, no blur (replace the existing backdrop-blur).
- Preview viewer: full-screen on neutral ink mat; device toggle desktop/phone; no literal traffic-light browser chrome or coloured OS dots; use a simple frame label instead. All preview chrome colours come from tokens, never `bg-neutral-800`, `bg-white`, or green/red/yellow dots.
- "Continue to Docs" primary CTA at the bottom. Loading, empty, error, stale, generating, in-flight and failed states all designed.
### 5. Docs — `/docs/[ideaId]`

- Header: serif h1 "Technical Documentation Generator", idea title in sentence case, generated count ("12 of 19 documents") in mono, stage meta; actions kept.
- Upload panel: one panel matching the Design page upload row style, not a second unrelated design.
- Three-pane workspace at desktop: left 260px document index panel, centre document reader, right 280px audit rail. Stack lock, Decisions log and Consistency audit live in the right rail (or a collapsible audit strip above the reader at tablet/mobile), not as three large cards pushing the workspace down.
- Left index: search/filter input, 19 doc kinds numbered 01–19 in mono, sentence-case status labels (Up to date, Generated, May be outdated, Missing, Failed) with check/warning icons, active row inset with 2px volt bar, progress line and "Finish pack" primary CTA at the bottom. Collapsible disclosure on mobile.
- Centre reader: toolbar with filename in mono, doc title in serif, actions Copy, Edit, History, Print, Find. Body rendered as readable prose: 15px/1.7 Instrument Sans body, serif h2/h3 headings, comfortable measure (65–72ch max), mono code blocks on inset surface, tables, lists. Keep the raw source editor and manual edit dialog; add no features.
- History dropdown with versions and restore + confirm dialog.
- Consistency audit panel: ok/issues summary, issue list with Fix buttons, inline Fix panel; state variants.
- Streaming generation and retry states; print stylesheet hides chrome and prints clean black-on-white.

### 6. Export — `/export/[ideaId]`

- Header: back link, serif h1 "Export build pack", line "Pack for {idea title} — {x} of {y} docs", "Mark shipped" secondary button, readiness status label.
- Build pack manifest as a receipt-style panel: hairline checklist rows with icon, title, detail, status pill — documents, refined brief, design screens, scaffold files, agent skills bundle, consistency audit. Missing or stale items show a Fix action inline; no separate warning card duplicating the same rows.
- Tool picker panel: "Choose your coding tool" — vertical radio-style list (Cursor, Claude Code, VS Code, Copilot, Windsurf, Bolt, Lovable, v0, OpenCode) with inline icon, name, one-line description and radio check; selected row has ink border and inset background. Not an icon tile grid.
- Download panel: primary ink "Download .zip", secondary save-to-folder when supported. One primary action on the page.
- After export: two quiet panels — "Share link" (create/revoke, expiry note, copy URL, confirm dialog) and "Push to GitHub" (connect, repo name, push, disconnect with confirm dialog, status and error/success banners).
- One footer navigation row (Back to Docs, History, Restart) with no duplicated back link.

### 7. Dashboard — `/dashboard`

- Header: serif h1 "Your dashboard", subline "Everything you've built and scanned, in one place." with account email.
- Hairline-divided stat ledger: Projects, Ideas, Scans run, Intake jobs (and bookmarked finds as hint), values in 24px mono.
- "AI usage today" panel: heading, quota "used / limit" in mono, slim progress bar, "Own AI key — no shared cap" status label, hint text.
- "Recent projects" and "Recent scans" as two hairline-separated list panels or one activity table: project name, status, ideas count, relative time, open icon (not arrow in text); scans as keyword, status, results count in mono, time. Real empty states with next-step links.

### 8. History — `/history`

- Header: serif h1 "Project History", count in mono; search input; Favorites / Archived / sort controls as segmented or chip filters.
- Desktop: ledger table or expandable project rows — project title (serif, inline editable with an explicit Edit control, not invisible click-to-rename), category, date, token count in mono, stage status, pipeline steps strip, ideas rows with score/10, actions (Design, Docs, Export, Download bundle). Move Duplicate, Archive, Notes, Delete into a clear action row or overflow menu; delete uses ConfirmDialog. No nested cards, no star glyphs, no middle-dot strings.
- Mobile: stacked project rows with the same fields and priorities. Loading skeletons, EmptyState, pagination "Load more", inline error + retry.
### 9. Idea Engine — `/engine`

- Header: serif h1 "Idea Engine", purpose line, quota ring + primary ink "Run engine now" button; run note banner.
- 12-column grid: left 4-col rail with "Engine preferences" panel (cap, topics, excludes, Save button), "Sources" panel (source rows with enable, auto-analyze, top count, token input, health status), "Recent runs" panel when present; right 8-col feed with "Add link or idea" composer, filter row (search, source, platform, status selects) using the shared field primitive, count line, and item rows.
- Item rows: inline source icon, title, fit score in mono, source/date metadata, analysis excerpt on inset surface, metric chips (installs, rating), compact action row (Enrich with AI, Save/Unsave, Dismiss, Good idea, Weak idea, Send to Refine) — primary "Send to Refine" ink, others ghost/secondary. No five equal-weight buttons; no nested card inside a card.
- Loading, empty, error states for the feed and sources.

### 10. Settings — `/settings`

- Header: serif h1 "Settings", description, "Back to app" button.
- Left 220px tab navigation panel with two groups: Personal (Profile, Security, AI, Integrations, Preferences, Data & privacy) and Admin (Overview, Users, Projects, System vault, Diagnostics) only for admins. Active tab is query-param driven (`?tab=`), inset row with 2px volt bar, ink semibold. No card inside tab nav.
- Each panel has one panel surface with a clear sentence-case heading and description; field rows use shared input/select/checkbox primitives with labels above controls, hints below, inline validation states. Avoid nested Cards per field.
- Profile: profile info + change email. Security: change password card fields, active sessions, delete account with ConfirmDialog. AI: usage, provider select, conditional base URL/key/model inputs, test connection result chips, Save. Integrations: Stitch key, GitHub connect. Preferences: workflow select, digest checkbox. Data: download JSON, privacy link.
- Admin: Overview metrics ledger + conversion table; Users search + responsive table (horizontal scroll wrapper allowed) + reset password; Projects list + delete confirm; System vault grouped secret inputs; Diagnostics status rows. Replace `window.confirm` logout-all with the shared ConfirmDialog.

### 11. Auth screens — `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/verify/[[...token]]`

- Shared AuthShell. Desktop split: left 44% brand panel on inset surface with subtle 1px drafting dot-grid, aperture logo mark, serif statement "Turn a Play Store keyword into a finished build pack.", and a hairline 5-step pipeline diagram (Hunter → Refine → Design → Docs → Export) with the current node in volt and a small mono caption. Right max-400px form column on canvas.
- Form: serif h1 ("Sign in", "Create account", "Forgot password", "Set a new password", "Verify your email"), one-line purpose, labeled inputs with 44px height and ink focus ring, show/hide password icon button, full-width ink primary button with loading spinner, secondary links ("Create one", "Forgot password?"), quiet owner-scoped security note. Error summary role=alert above the form in danger tint; success states as status text. No icon tiles, no nested cards, no tracked caps.
- Top-right appearance control (theme + light/dark) accessible before sign-in; no app chrome.

### 12. Public pages — `/share/[token]`, `/about`, `/methodology`, `/privacy`, `/contact`

- Shared DocShell: 72ch reading measure, serif h1, sentence-case updated date in mono, prose 15px/1.7; About/Methodology/Privacy/Contact use hairline-divided sections, not a stack of cards; back link via arrow icon button with text "Back to Hunter".
- Share page: cover band with logo mark, "Shared build pack", serif pack title, expiry meta in mono, download link when available; rendered Markdown document body styled with serif h2/h3, mono code blocks, hairline table rules. Keep all existing content and read-only behavior; no app chrome except the small appearance control.

### 13. System states

- `not-found`: centered panel with serif "Page not found", one sentence, ink "Back to Hunter".
- `error`, `loading`, `global-error`: tokenized (global-error gets inline token values matching dark Smoke), mark + message + retry.
- Empty / error / loading / skeleton variants for every data panel, with the one next action.
- Onboarding tour: flat panel, hairline, 5 numbered step rows without coloured icon tiles, one primary action, skip ghost; ink 60% overlay, no blur.
- Keyboard shortcuts dialog, shortcuts `?`, confirm dialogs, toasts with Undo, tooltips: all share the same panel/overlay/focus styling.
- Data regions: loading skeleton in the shape of the content, empty state with action, error with Retry, full.
## Component sticker sheet

Show and define states (default, hover, focus-visible, active, disabled, loading, error, success) for: ink primary button, secondary panel button, ghost button, danger button, icon button, text input, select, textarea, checkbox, switch (telemetry), filter chip, status pill, score meter, data table row, tabs, segmented control, sidebar item, pipeline step, toast with Undo, tooltip, dialog, slide-over, dropdown menu, expander/disclosure, progress bar, quota ring, palette swatch, screen thumbnail card, upload dropzone row, markdown reader, empty state, error state, skeleton.

Rules: one primary button style per screen; controls 36–44px with 44px touch targets; labels sentence case untracked; icons Material Symbols Outlined 18px UI / 20px nav, uniform weight; minimal radius hierarchy 6/8/10.

## Content and voice

Direct, analytical, builder-focused. Sentence case for headings, labels, buttons, table headers, tabs and tags. Use the app's real labels: "Opportunity Hunter", "Scan Play Store", "Ranked opportunities", "Save keywords", "Send to Builder", "Refine Brief", "Living idea specification", "Your Stitch design prompt", "Generate all docs", "Export build pack", "Download .zip". Metrics use tabular figures: "72/100", "4.45", "5,000,000+", "2h ago", "12 of 19 documents". Never invent testimonials, logos, metrics or lorem ipsum; never use marketing buzzwords; never use em dashes; never add exclamation marks.

## Dark mode

Provide a dark variant of every screen using the exact Smoke tokens above. No pure black, no pure white, no glowing accents, no white text on volt. Volt in dark mode is `#C8F169` for text/indicators and `#9EE939` for fills with `#1F3700` ink.

## Avoid — fails the floor

- Purple-to-blue or any decorative gradient, gradient text, glassmorphism, backdrop blur, neon glow
- Inter, Roboto, Open Sans, Poppins, Lato or a system face as display/UI
- Tracked uppercase or small-caps labels, table heads, nav links, chips, tags or eyebrows above headings
- Middle-dot-joined metadata ("A · B · C"), arrows glued to link text, decorative status dots, emoji or star glyphs used as icons
- Cards inside cards, icon tiles above headings, thick coloured side stripes, three equal icon-top cards
- Raw hex colours or `font-family` in components outside the token block
- `transition: all`, animating width/height/top/left
- Stock photos, 3D blobs, abstract mesh washes, hand-drawn browser/OS window chrome
- Invented numbers, quotes, logos, testimonials or filler copy
- Auto-hiding navigation chrome; floating bottom step dock; hover-only revelation of primary navigation

## Output

Design system "Ideas App — Field Notes" with light/dark tokens and typography, then all screens above with their responsive layout notes, plus the component sticker sheet. Keep every existing feature, field and state represented; this is a restyle and recomposition, not a new product.