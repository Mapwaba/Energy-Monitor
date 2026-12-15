---
name: "KingTech Field & Ops"
description: "A crisp dark-navy, white, and cobalt-blue design system for KingTech Energie SARL's bilingual field operations and CMDB platform."
---

## Overview

**KingTech Field & Ops** is a light-first, high-legibility technical design system built for KingTech Energie SARL's bilingual (FR / EN) Field Service Management, Network Infrastructure Operations, and CMDB platform. It pairs crisp white and cool slate surfaces (`#F7F9FB`) with authoritative deep navy (`#00142F` / `#0F294A`) and cobalt blue (`#1D4ED8`) accents across both responsive admin dashboards and rugged Android field-scanner terminals.

## Colors

The palette anchors on cool alabaster-white surfaces (`#F7F9FB` / `#FFFFFF`) with deep navy-ink text (`#191C1E`). **Primary** (deep navy) anchors navigation, primary actions, and high-priority controls. **Secondary** (cobalt blue) highlights active work orders, live sync, and scanner triggers. **Tertiary** (warm bronze) marks field alerts and offline-pending states.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#166534"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#92400E"
  light:
    primary: "#00142F"
    on-primary: "#FFFFFF"
    primary-container: "#0F294A"
    on-primary-container: "#7A91B7"
    secondary: "#1D4ED8"
    on-secondary: "#FFFFFF"
    secondary-container: "#4069F2"
    on-secondary-container: "#FFFBFF"
    tertiary: "#230F00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#402100"
    on-tertiary-container: "#B6865A"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F9FB"
    on-background: "#191C1E"
    surface: "#F7F9FB"
    surface-dim: "#D8DADC"
    surface-bright: "#F7F9FB"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F6"
    surface-container: "#ECEEF0"
    surface-container-high: "#E6E8EA"
    surface-container-highest: "#E0E3E5"
    on-surface: "#191C1E"
    surface-variant: "#E0E2EB"
    on-surface-variant: "#44474E"
    outline: "#74777F"
    outline-variant: "#C4C6CF"
    inverse-surface: "#2D3133"
    inverse-on-surface: "#EFF1F3"
    inverse-primary: "#B0C8F1"
  dark:
    primary: "#B0C8F1"
    on-primary: "#183152"
    primary-container: "#0F294A"
    on-primary-container: "#7A91B7"
    secondary: "#B7C4FF"
    on-secondary: "#002682"
    secondary-container: "#0040CB"
    on-secondary-container: "#B2C0FF"
    tertiary: "#F2BC8B"
    on-tertiary: "#492904"
    tertiary-container: "#402100"
    on-tertiary-container: "#B6865A"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#101415"
    on-background: "#E0E3E5"
    surface: "#101415"
    surface-dim: "#101415"
    surface-bright: "#363A3B"
    surface-container-lowest: "#0B0F10"
    surface-container-low: "#191C1E"
    surface-container: "#1D2022"
    surface-container-high: "#272A2C"
    surface-container-highest: "#323537"
    on-surface: "#E0E3E5"
    surface-variant: "#44474E"
    on-surface-variant: "#C4C6CF"
    outline: "#8E9199"
    outline-variant: "#44474E"
    inverse-surface: "#E0E3E5"
    inverse-on-surface: "#2D3133"
    inverse-primary: "#485F83"
```

## Typography

**Outfit** brings geometric clarity to display figures and section headings, **Geist** keeps UI labels and descriptions crisp at small sizes, and **Geist Mono** locks kW, kWh, currency, and timestamps to tabular alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Outfit"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Outfit"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Outfit"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Geist"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-lg:
    fontFamily: "Geist Mono"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: -0.25px
  mono-md:
    fontFamily: "Geist Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop shell uses a fixed 224px left navigation rail paired with a fluid 12-column bento grid (`max-width: 1440px`) and 16px gutters. Cards use generous 24px internal padding (`gutter-lg`) so telemetry remains scannable without crowding. On mobile viewports, the grid collapses to a single column with 16px page margins and a bottom navigation bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

**Crisp Technical** elevation relies on flat surface tiers (`surface` → `surface-container-lowest` for primary cards) combined with 1px hairline borders (`outline-variant`). Avoid drop shadows, glassmorphism, or `backdrop-blur`. Interactive cards subtly shift border contrast on hover rather than lifting with heavy shadows.

## Shapes

Corners stay tight and technical: `6px` (`md`) for bento cards and data panels, `4px` (`sm`) for buttons, inputs, and badges, and `9999px` (`full`) reserved exclusively for toggle switches and live status dots.

```yaml
rounded:
  sm: 4px
  DEFAULT: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are brisk and mechanical. Toggle switches and button states respond within `120ms`, while panel or drawer transitions settle in `220ms` with a crisp ease-out curve. Avoid decorative pulsing or looping animations.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, calm, and factual — like a well-calibrated meter. Avoid marketing hype or exclamation marks.
- **Capitalisation:** Sentence case for headings, card titles, button labels, and circuit names (e.g., "Live power balance", "Pause EV charger").
- **Terminology:** Use "Draw" for consumption, "Solar" for PV generation, "Grid" for utility import/export, and "Circuits" for individual breaker/smart-plug loads.
- **Units & Numbers:** Always render power in `kW` (1 decimal, e.g., `4.8 kW`), energy in `kWh` (1 decimal), currency in `$0.00`, and percentages as whole numbers (`78%`), always with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
