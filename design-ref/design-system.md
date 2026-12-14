---
name: "Ideas App — Smoke & Volt Telemetry"
description: "A crisp, dark-first smoke-grey architectural design system for Ideas App featuring electric lime-green primary actions, emerald telemetry accents, and restrained amber highlights."
---

## Overview

Ideas App is an opportunity discovery and app-store telemetry workspace for indie makers, product builders, and growth teams. Built around a **Dark Smoke-Grey Architectural** aesthetic, the system pairs deep, neutral smoke-charcoal surfaces (`#12131A` and `#1E1F26`) with crisp off-white ink, high-energy **Electric Lime** primary buttons (`#9EE939`), emerald-green telemetry trends, and restrained **Amber** accents.

The visual language prioritizes rapid scanning across dense data: generous card padding, clean 1px structural borders, and tabular monospaced metrics let users move effortlessly from live community signals (`Idea Radar`) to featured arbitrage opportunities and ranked Play Store tables without visual fatigue.

## Colors

The primary dark theme anchors on a neutral smoke-grey canvas (`#12131A`) and elevated charcoal cards (`#1E1F26`) with zero brown undertones. **Electric Lime** (`#9EE939` / `#84CC16`) powers primary CTAs, active navigation pills, and key conversion moments with dark forest ink (`#1F3700`) for crisp contrast. **Amber** (`#FF671A`) is used sparingly for medium-potential tiers, radar point counts, and subtle highlights, while **Emerald** (`#5FEDB0`) reinforces positive telemetry trends. A matching light mode is included for daylight contexts.

- **Primary (Electric Lime):** High-emphasis CTAs, active stage pills, and primary focus rings.
- **Amber (`#FF671A`):** Restrained highlights, live radar point counts, and secondary attention cues.
- **Tertiary (Emerald):** Positive trend indicators, chart strokes, and live telemetry momentum.
- **Surfaces (Smoke Grey & Charcoal):** Neutral smoke-grey tiers (`#0D0E15` to `#33343C`) that separate workspace backdrop from elevated cards without muddy brown tones.
- **Status (Success, Warning, Error):** Clear, contrast-verified containers for tier badges (`High Potential`, `Medium Potential`), scan status, and validation feedback.

```yaml
colors:
  amber: "#FF671A"
  light:
    primary: "#416900"
    on-primary: "#FFFFFF"
    primary-container: "#84CC16"
    on-primary-container: "#315200"
    secondary: "#A63C00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBCE"
    on-secondary-container: "#370E00"
    tertiary: "#006C49"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#3CD096"
    on-tertiary-container: "#005438"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FBF8FF"
    on-background: "#1A1B22"
    surface: "#FBF8FF"
    surface-dim: "#DAD9E3"
    surface-bright: "#FBF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F2FD"
    surface-container: "#EEEDF7"
    surface-container-high: "#E8E7F1"
    surface-container-highest: "#E3E1EC"
    on-surface: "#1A1B22"
    surface-variant: "#DDE6CB"
    on-surface-variant: "#424936"
    outline: "#727A64"
    outline-variant: "#C1CAB0"
    inverse-surface: "#2F3038"
    inverse-on-surface: "#F1EFFA"
    inverse-primary: "#91DB2A"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    success: "#006D30"
    on-success: "#FFFFFF"
    success-container: "#95F8A7"
    on-success-container: "#00210A"
  dark:
    primary: "#9EE939"
    on-primary: "#1F3700"
    primary-container: "#84CC16"
    on-primary-container: "#315200"
    secondary: "#FF671A"
    on-secondary: "#1A0800"
    secondary-container: "#591C00"
    on-secondary-container: "#FFDBCE"
    tertiary: "#5FEDB0"
    on-tertiary: "#003824"
    tertiary-container: "#3CD096"
    on-tertiary-container: "#005438"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#12131A"
    on-background: "#E3E1EC"
    surface: "#12131A"
    surface-dim: "#12131A"
    surface-bright: "#383941"
    surface-container-lowest: "#0D0E15"
    surface-container-low: "#1A1B22"
    surface-container: "#1E1F26"
    surface-container-high: "#292931"
    surface-container-highest: "#33343C"
    on-surface: "#E3E1EC"
    surface-variant: "#424936"
    on-surface-variant: "#C1CAB0"
    outline: "#8B947D"
    outline-variant: "#424936"
    inverse-surface: "#E3E1EC"
    inverse-on-surface: "#2F3038"
    inverse-primary: "#416900"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    success: "#79DB8D"
    on-success: "#003916"
    success-container: "#005323"
    on-success-container: "#95F8A7"
```

## Typography

A three-font technical hierarchy designed for clarity across long tables and editorial synthesis:
- **Red Hat Text** for display and section headlines, bringing geometric precision and clean authority to stage titles like *Opportunity Hunter*.
- **Instrument Sans** for body copy, form controls, and table descriptions, offering open counters and crisp legibility at small sizes.
- **Spline Sans Mono** for telemetry codes, opportunity scores (`70/100`), install counts, and package IDs (`md.obsidian`), always using tabular figures for vertical alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Red Hat Text"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

The workspace uses a **12-column responsive grid** capped at `1360px` max-width on desktop, pairing an 8-column primary analysis stream with a 4-column persistent `Idea Radar` sidebar (`>= 1024px`). On tablet (`768px–1023px`), the radar collapses into a top drawer or tabbed panel; on mobile (`< 768px`), panels stack vertically with `16px` page margins.

Density follows a **Balanced Airy SaaS** rhythm on a strict `4px` base grid: `24px` internal card padding, `16px` grid gaps between sibling cards, `32px` vertical spacing between major stage sections, and `52px` table row heights for comfortable scanning.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **crisp architectural tonal layering and 1px hairline borders** rather than heavy drop shadows. In dark mode, the workspace canvas sits on `surface` (`#12131A`), primary cards sit on `surface-container` (`#1E1F26`) with a `1px` `outline-variant` (`#424936`) border, and recessed inputs or table headers use `surface-container-low` (`#1A1B22`) or `surface-container-lowest` (`#0D0E15`). Interactive hover states shift surface tone subtly or intensify border contrast rather than lifting with blurred shadows.

## Shapes

The shape language is **Crisp Architectural**: structured `8px` corners for cards and panels, `6px` corners for buttons, inputs, and table rows, and `4px` corners for compact badges and filter chips. Full pill radii (`9999px`) are reserved strictly for live status dots and compact pill tags.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. State transitions on buttons, chips, and table rows resolve in `120ms` so the tool feels immediate during rapid triage. Panels or drawers entering view decelerate smoothly over `220ms`. Nothing loops or bounces, except a subtle `pulse` indicator on the live `Idea Radar` dot—and all motion respects `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.05, 0.7, 0.1, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, analytical, and builder-focused—like a sharp research partner summarizing market telemetry. Avoid marketing fluff, exclamation marks, or vague hype.
- **Capitalisation:** Sentence case for section headings, card titles, button labels, and table headers (`Ranked opportunities`, `Scan Play Store`); uppercase `label-sm` mono or sans reserved for stage kickers (`STAGE 01 // TELEMETRY INGESTION`).
- **Terminology:** Use consistent domain nouns: **Opportunity** (a validated app idea), **Signal** (a live community or arbitrage cue), **Watchlist** (automated keyword tracking), and **Score** (0–100 potential index).
- **Button and action labels:** Action-outcome verb phrases (`Scan Play Store`, `Save keywords`, `Analyze`, `Export CSV`)—never generic `Submit` or `OK`.
- **Empty, loading, and error states:** State what happened and the immediate next step (e.g., *"No opportunities match these filters. Clear search or add a keyword to your watchlist."*).
- **Numbers, dates, and units:** Use tabular mono figures for scores (`70/100`), ratings (`4.45★`), compact install counts (`5,000,000+`), and concise relative timestamps (`2h ago`, `1d ago`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
