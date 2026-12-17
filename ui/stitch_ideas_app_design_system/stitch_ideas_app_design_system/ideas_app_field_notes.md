---
name: "Ideas App — Field Notes"
description: "Field Notes / Signal Desk editorial workbench for opportunity research and AI build-pipeline workflows, pairing warm chalk paper and ink with voltaic lime signal accents."
---

## Overview

**Ideas App — Field Notes** ("Field Notes / Signal Desk") is a calm, high-precision editorial workbench for indie builders and product teams turning Play Store opportunity signals into finished build packs across a five-stage pipeline: **Hunter → Refine → Design → Docs → Export**.

The visual language balances tactile archival paper and crisp ink with a single voltaic lime signal reserved strictly for active state, live indicators, brand mark, and progress fills. No gradients, no glassmorphism, no glowing buttons, no emoji, no stock photography, and no nested cards.

## Colors

Light mode (**Chalk**) anchors the workspace in warm paper (`#F5F4EF`), pure panel surfaces (`#FFFFFF`), inset wells (`#ECEAE3`), and deep ink (`#16171D`). Dark mode (**Smoke**) shifts to deep charcoal (`#101117`), panel slate (`#181921`), and elevated surfaces (`#22232C`) with crisp off-white primary actions (`#F2F2F5` with `#16171D` ink).

- **Volt Signal Rule:** Voltaic lime (`#B9E64A` / `#4E6E00` text on light; `#C8F169` / `#9EE939` fill with `#1F3700` ink on dark) is never used as a generic button fill. It marks signal only: the logo mark, active step/sidebar indicator, selected states, live dots, progress bars, and chart highlights.
- **Primary Actions:** Ink (`#16171D`) with `#FFFFFF` text in light mode; off-white (`#F2F2F5`) with `#16171D` text in dark mode.
- **Score Tiers:** Use `success`, `warning`, and `danger` as small labels and 3px bars beside tabular monospace numbers — never giant tinted pill blobs.

```yaml
colors:
  light:
    canvas: "#F5F4EF"
    panel: "#FFFFFF"
    inset: "#ECEAE3"
    hairline: "#DFDDD4"
    input-border: "#75777F"
    ink: "#16171D"
    muted: "#55565F"
    primary: "#16171D"
    on-primary: "#FFFFFF"
    primary-hover: "#2A2C35"
    volt-text: "#4E6E00"
    volt-fill: "#B9E64A"
    on-volt-fill: "#16171D"
    success: "#0B7A57"
    warning: "#B4540B"
    danger: "#B42318"
    focus-ring: "#16171D"
  dark:
    canvas: "#101117"
    panel: "#181921"
    elevated: "#22232C"
    hairline: "#2D2F3A"
    input-border: "#8A8B93"
    ink: "#ECECF0"
    muted: "#A3A5B0"
    primary: "#F2F2F5"
    on-primary: "#16171D"
    primary-hover: "#DCDCE2"
    volt: "#C8F169"
    volt-fill: "#9EE939"
    on-volt-fill: "#1F3700"
    success: "#5FE0B8"
    warning: "#FFB067"
    danger: "#FF9E97"
    focus-ring: "#C8F169"
```

## Typography

A three-voice editorial hierarchy:
- **Display (`Instrument Serif`, regular & italic):** Page titles (40–44px desktop / 32px mobile), section titles (20–22px), doc headings, and sign-in display statements with slight negative tracking on large sizes.
- **UI & Body (`Instrument Sans`):** 14px/21px body copy, 13–14px labels and buttons, 15–16px panel titles, and 12px sentence-case metadata.
- **Data & Code (`Spline Sans Mono` with tabular figures):** Scores (`72/100`), install counts, ratings, IDs, prompts, markdown source, step numbers (`01`–`05`), and 10–11px uppercase tracked metadata kickers.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 44px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.015em
  display-sm:
    fontFamily: "Instrument Serif"
    fontSize: 40px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: -0.02em
  display-sm-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: "Instrument Serif"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: "Instrument Serif"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: -0.01em
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 21px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 25px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 44px
    fontWeight: 500
    lineHeight: 48px
    letterSpacing: -0.02em
  mono-lg-mobile:
    fontFamily: "Spline Sans Mono"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.015em
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 28px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  mono-xs:
    fontFamily: "Spline Sans Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.06em
```

## Layout & Spacing

Desktop-first 12-column fluid grid inside a persistent shell (`240px` left sidebar collapsible to `64px` icon rail, `56px` sticky top bar, `1440px` max content width with `24px` page gutters). Main stream occupies 8 columns and contextual rails occupy 4 columns (or 7/5 in Refine, 3-pane 260px/fluid/280px in Docs). Spacing is anchored on a 4px base unit.

```yaml
spacing:
  base: 4px
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section-sm: 32px
  section-lg: 40px
```

## Elevation & Depth

Flat tonal layering with crisp 1px hairline borders (`#DFDDD4` light / `#2D2F3A` dark). Never nest a card inside a card, and never use glassmorphism, backdrop blur, or heavy drop shadows. Subtle shadows are reserved strictly for floating popovers, toasts, and modal dialogs (paired with an ink 60% overlay without blur). A faint 1px drafting dot-grid appears only on the Sign in brand panel and hero bands, never behind dense tables.

## Shapes

Controlled architectural radii: `6px` for inputs, buttons, and small controls; `8px` for panels and tables; `10px` for modals and media frames; `full` (`9999px`) strictly for status dots and circular quota rings.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 8px
  lg: 10px
  full: 9999px
```

## Motion & Micro-interaction

Crisp, mechanical feedback. Interactive state changes land in `120ms`, while panels and drawers settle in `200ms`. No looping animations or decorative motion.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  panel-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Direct, analytical, builder-focused. Sentence case for all headings, labels, and buttons; uppercase monospace (`10–11px`) reserved strictly for small metadata kickers. Use verb-led labels (`Scan Play Store`, `Save keywords`, `Send to Refine`, `Generate all docs`, `Export CSV`, `Download .zip`). Format metrics with tabular figures (`72/100`, `4.45`, `5,000,000+`, `2h ago`). No marketing fluff, no exclamation marks, and no lorem ipsum.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Toast** → `@components/toast.html` — `toast-success`
