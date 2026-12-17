# Stitch Prompt — Ideas App Redesign ("Field Notes / Signal Desk")

Copy everything below the line into Google Stitch. Export the design system + screens, then bring them back to the app.

---

Design a complete, production-quality desktop web app called **Ideas App** — an opportunity-research and AI build-pipeline tool. Users scan the Play Store by keyword, find underrated app opportunities scored 0–100, refine an idea in an AI chat into a living spec, generate a design prompt for Google Stitch, generate full product documentation, and export a build pack for AI coding tools. The pipeline is: **Hunter → Refine → Design → Docs → Export**.

Generate a design system plus clickable screens for: (1) App shell + Opportunity Hunter home, (2) Refine chat workspace, (3) Design workspace, (4) Docs workspace, (5) Export page, (6) Sign in, (7) Dashboard. Include a dark mode variant of every screen.

## Visual direction

"Field Notes / Signal Desk": a calm editorial workbench. Warm chalk paper and ink for structure, with one voltaic lime used ONLY as signal (brand mark, active step indicator, selection, live dots, progress fill). Primary actions are ink, not lime. A serif display face contrasts with a clean UI sans, and a strict mono face handles all numbers. Hairline rules, generous space, tonal layering. No gradients, no glassmorphism, no glowing buttons, no emoji, no stock photography, no floating glass cards.

## Design tokens (use exact values)

Light — "Chalk":
- canvas #F5F4EF; panel #FFFFFF; inset #ECEAE3; hairline #DFDDD4; input border #75777F
- ink #16171D; muted #55565F
- action bg #16171D; on-action #FFFFFF; action hover #2A2C35
- volt text on light #4E6E00; volt fill #B9E64A
- success #0B7A57; warning #B4540B; danger #B42318
- focus ring #16171D

Dark — "Smoke":
- canvas #101117; panel #181921; elevated #22232C; hairline #2D2F3A; input border #8A8B93
- ink #ECECF0; muted #A3A5B0
- action bg #F2F2F5; on-action #16171D; action hover #DCDCE2
- volt #C8F169; volt fill #9EE939 with dark ink #1F3700
- success #5FE0B8; warning #FFB067; danger #FF9E97
- focus ring #C8F169

Colour rules:
- Volt is never a generic button fill. It marks signal only: logo mark, active step/sidebar indicator, selected states, live dots, progress bars, chart highlight.
- Primary buttons are ink (light mode) or off-white (dark mode).
- Score tiers use the success/warning/danger colours as small labels and 3px bars beside mono numbers — never giant tinted pill blobs.
- Sidebar active item = inset background + 2px volt left bar + ink semibold text.
- All body text and controls meet WCAG AA contrast in both themes.

## Typography

- Display: **Instrument Serif** (regular + italic) — page titles 40–48px desktop / 32px mobile, section titles 20–22px, doc headings, sign-in statement. Slight negative tracking on large sizes.
- UI and body: **Instrument Sans** — body 14px/21px, labels/buttons 13–14px, panel titles 15–16px, metadata 12px sentence case.
- Data and code: **Spline Sans Mono** with tabular figures — scores ("72/100"), installs, ratings, IDs, prompts, markdown source, step numbers.
- Uppercase 10–11px tracked mono caps only for small metadata/kickers, never on every card. No third display font, no Inter/Roboto/Poppins.

## Shape, spacing, elevation

- Radius: 6px inputs, buttons and small controls; 8px panels; 10px modals and media frames; full radius only for status dots.
- Spacing on 4px base: panel padding 20–24px, grid gap 16px, section gap 32–40px, page gutters 24px, max-width 1440px.
- Elevation: crisp 1px hairline borders and tonal surfaces only. Shadows reserved for popovers, toasts and dialogs. Motion: 120ms state changes, 200ms panels.

## Brand mark and imagery

- Logo mark: a custom SVG glyph — an aperture/radar mark of three concentric quarter arcs cut by a diagonal signal stroke, drawn volt-on-ink in a small square tile. Wordmark "Ideas App" in Instrument Sans semibold. No letter-in-a-box logo.
- No stock photos, no 3D blobs, no abstract mesh gradients. Product visuals are real data: Play Store app icons as 36–40px rounded squircle tiles with a monogram fallback; Stitch screens shown on a neutral mat; charts as thin-line SVG.
- Empty states: simple line illustrations — radar sweep, split chat, prompt card, document stack.
- A faint 1px drafting dot-grid appears only on the sign-in brand panel and hero bands, never behind dense tables.
- Icons: one consistent outline icon family (Material Symbols Outlined), 18px in UI and 20px in nav, uniform weight. No emoji as icons.

## Layout and navigation

- Persistent left sidebar, 240px, collapsible to a 64px icon rail (no auto-hiding chrome, no timers). Top: logo mark + "Ideas App". Nav items: Hunter (home), Dashboard, Idea Engine, History, Methodology, Watchlist, My AI, Admin (admin only). Under the logo: the pipeline stepper with 5 steps — Hunter, Refine, Design, Docs, Export — numbered 01–05 in mono; current step has a 2px volt left indicator + ink semibold, completed steps show a small check, locked steps are muted with a lock icon. Sidebar bottom: account email + sign out.
- Sticky top bar, 56px, hairline bottom: page/project breadcrumb on the left; search, AI quota ring with compact count, theme toggle, help, settings on the right.
- Mobile (<768px): sticky top bar with logo + menu, bottom tab bar for primary destinations, stepper as a horizontally scrollable numbered strip at the top of stage pages.
- Page pattern: eyebrow metadata, serif h1, one-line purpose, primary action on the right; a 12-column grid below (main 8, rail 4). Panels are panel surfaces with 1px hairline borders. Never nest a card inside a card.

## Screen 1 — Opportunity Hunter (home)

- Header: h1 "Opportunity Hunter" in Instrument Serif 44px, one-line purpose ("Trending app ideas, validated against Play Store listings. High ratings coupled with underserved install volume."), primary ink button "Scan Play Store" with scanner icon.
- Scan panel (full width): 44px search input with search icon and placeholder "e.g. minimalist habit tracker, offline inventory…", ink submit button. Below a hairline: a small "LIVE" tag with volt dot, and recent scan chips each showing keyword, status dot, result count and relative time; clicking a chip reruns the scan.
- Stat ledger: one horizontal hairline-divided strip, NOT four cards — Opportunities, Bookmarked, Scans, Watchlist terms; 12px muted labels, 24px Spline Sans Mono values.
- Body in two columns: main stream left (8 cols); sticky Idea Radar rail right (4 cols) with trending rows from Hacker News / Reddit / Product Hunt — source label, title, hotness mono number, relative time. Clicking a row opens an analysis sheet: summary, why trending, target audience, key features, monetization, keywords chips, and "Send to Refine" ink button.
- Intake panel: a segmented control — Upload, Paste link, Type idea — in one panel; Upload shows a dashed dropzone, others show the relevant single input.
- Watchlist panel: keyword chips with remove ×, inline add input, "Save keywords" ink button, meta text "Auto-scans daily at 06:51 EAT".
- Top opportunity featured panel: large serif app title, 44px mono score "72/100" with tier label, rating + installs + velocity in mono facts, one-sentence synthesis, bookmark star, primary "Analyze" ink button.
- Ranked opportunities ledger panel: header title + total count; filter row with search input, Saved only toggle chip, sort select, Export CSV ghost button; desktop table columns — rank #01 mono, app icon + title + app id, category, score (mono + 3px tier bar), rating and installs, actions. 52px rows, hairline dividers, row hover inset tint, sticky header. Mobile rows: rank, icon, title, score, metadata line, bookmark star.
- Bookmark confirmation toast with Undo action.

## Screen 2 — Refine

- Split workspace inside the shell: left 7 columns conversation — assistant messages ("Editorial Analyst") on panel with hairline separators, user messages on inset surface, mono timestamps, starter prompt chips above the composer ("Summarize the idea so far", "Challenge my assumptions", "Suggest 3 monetization models", "What would you cut?", "Who is this NOT for?"), composer textarea with send ink button and model/quota metadata.
- Right 5 columns sticky Living Spec: serif idea title, editable pitch, sections Problem, Target audience, Features checklist, Monetization; version history list; Decisions log listing applied updates; back link to Hunter.
- Top bar shows project name and idea title as breadcrumb.

## Screen 3 — Design (Stitch)

- Header h1 "Design" with platform segmented toggle (Android + iOS / Web).
- Left column prompt workspace: "Your Stitch prompt" panel containing a mono prompt block on inset surface, "Copy prompt" ink button, "Open Google Stitch" secondary link, "Regenerate" ghost button; palette swatches strip with hex values in mono; "From Refine" summary with serif idea title and pitch.
- Main column Screens gallery: generated/uploaded Stitch screens as 9:16 cards on a neutral mat, version switcher, batch date; Feature coverage audit list with check/warning icons and telemetry-style override switches; Design review scorecard showing alignment score in big mono, matches, gaps, recommendations.

## Screen 4 — Docs

- Header "Documentation" with idea title and subtitle.
- Top progress panel: "12 of 19 documents" in mono + slim volt progress bar + ink "Generate all docs" button; while generating the button shows "Generating PRD.md (2/19)…".
- Three-pane workspace: left 260px doc index (numbered 01–19, name, status check or stale dot, active row inset with 2px volt bar) with search; center document reader panel with header (filename mono caps, title serif, actions Copy / Edit / History / Print), comfortable reading typography — serif h2/h3, 15px/1.7 body, mono code blocks on inset — rendering markdown; right 280px audit rail with Consistency audit status, locked stack decisions list, metadata (updated, version, word count).
- Edit mode swaps the reader for a mono/sans textarea with Save and Cancel. History shows a dropdown of versions with restore + confirm dialog. A "Fix issues" button appears for disagreeing docs.

## Screen 5 — Export

- Header "Export" with idea title.
- Receipt-style pack manifest panel: checklist rows with icon, title, detail, status pill — 19 documents, refined brief, design screens, scaffold files, agent skills bundle, consistency audit ok.
- Tool picker: compact 3×3 grid of tiles (Cursor, Claude Code, VS Code, Copilot, Windsurf, Bolt, Lovable, v0, OpenCode) with monoline icon, name, one-line description; selected tile has ink border + inset background.
- Primary action row: ink "Download .zip", secondary "Push to GitHub", ghost "Create share link" with a muted caption about link expiry; sticky footer summary.
- One clear next step on the page.

## Screen 6 — Sign in

- Desktop split: left brand panel (inset surface, ~44% width) with logo mark, serif display line "Turn a Play Store keyword into a finished build pack.", and a 5-step pipeline diagram as a hairline map with the current node in volt, plus a small mono caption. Subtle 1px dot grid in this panel only.
- Right form column max 400px: eyebrow "Welcome back", serif h1 "Sign in", email and password inputs with ink 2px focus ring offset 2px, show/hide password icon button, full-width ink "Sign in" button, links "Create one" and "Forgot password?", quiet security note. Error summary above the form in danger tint. No card inside card.

## Screen 7 — Dashboard

- Compact stat ledger — Projects, Ideas, Scans run, Intake jobs — hairline-divided mono numbers with small hints.
- AI usage today panel: thin progress bar, quota mono "used / limit", optional "Own AI key" tag with volt indicator.
- Recent projects list: project name, status tag, ideas count, relative time, open chevron; recent scans as chips. Same shell.

## Dark mode variant

Provide a dark version of every screen using the exact dark tokens (canvas #101117, panel #181921, elevated #22232C, hairlines #2D2F3A, ink #ECECF0, muted #A3A5B0, off-white primary actions with #16171D text, volt #C8F169 signal). No pure black, no glowing edges, no white text on volt.

## Components to show

Buttons (ink primary, panel secondary, ghost, danger; sm and md; loading spinner), inputs (44px, border, ink focus ring), select, textarea, filter chip (idle and active), status pill (high/medium/low/neutral), score meter, data table, tab, segmented control, sidebar item, stepper step, toast with Undo, tooltip, modal (panel, hairline, ink 60% overlay, no blur), slide-over, empty state, error state, skeleton, quota ring, palette swatch, screen thumbnail card, markdown reader.

## Content and voice

Direct, analytical, builder-focused. Sentence case for headings, labels and buttons. Uppercase mono only for metadata. Use real UI labels: "Opportunity Hunter", "Ranked opportunities", "Scan Play Store", "Save keywords", "Send to Refine", "Generate all docs", "Export CSV", "Download .zip". Numbers: "72/100", rating "4.45", installs "5,000,000+", times "2h ago". No marketing fluff, no exclamation marks, no invented testimonials, no lorem ipsum.

## Avoid

Purple/blue gradients, glassmorphism, neon glow, Inter/Roboto/Poppins, emoji icons, icon tile above every heading, the same three-card grid on every page, cards inside cards, tiny grey text on colour, pill-shaped buttons everywhere, drop-shadow overload, auto-hiding or floating chrome, stock photos.

---

**Output:** a design system (colours, typography, spacing, components) named "Ideas App — Field Notes", then all 7 screens in light and dark.
