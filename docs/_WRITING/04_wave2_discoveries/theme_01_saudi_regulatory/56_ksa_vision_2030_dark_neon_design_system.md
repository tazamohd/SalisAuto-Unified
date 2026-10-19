# Ksa Vision 2030 Dark Neon Design System

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/ksa_vision_2030_dark_neon_design_system.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

A design system inspired by the attached **KSA Vision 2030 / Riyadh Control Hub** dashboard UI. The style is a futuristic, high-contrast government-tech dashboard with dark surfaces, neon green accents, gold performance highlights, RTL-ready layout rules, and data-heavy command-center components. --- **Name:** Dark Neon KSA Vision 2030 **Mood:** futuristic, premium, secure, infrastructure-focused, data-rich **Primary use cases:** command dashboards, analytics hubs, smart city portals, infrastructure monitoring, Power BI themes, Notion dashboards, Figma libraries 1. **Dark-first interface** - Use deep green-black backgrounds. - Avoid pure black except for overlays or extreme depth. - Let cards float with subtle borders, glow, and translucent surfaces.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/ksa_vision_2030_dark_neon_design_system.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**Neon green as the main signal** - Green represents active systems, growth, success, and Vision 2030 energy. - Use it for primary actions, selected navigation, charts, badges, and focus states. **Gold as performance / premium signal** - Use gold for efficiency, ranking, license tier, warning-positive states, and achievement. **Data-first hierarchy** - Large numeric KPIs.

## Connection to the parent theme

- Status indicators always visible. - Charts should feel live, glowing, and operational. **RTL-ready** - All layout, spacing, icon placement, and text alignment should support both LTR and RTL. --- | Token | Hex | RGB | Usage | |---|---:|---:|---| | `color.brand.primary` | `#22C55E` | `34, 197, 94` | Primary brand, success, selected states, active chart lines | | `color.brand.primary.soft` | `#16A34A` | `22, 163, 74` | Hover states, secondary green actions | | `color.brand.primary.dark` | `#0F7A39` | `15, 122, 57` | Pressed states, dark green panels | | `color.brand.gold` | `#EAB308` | `234, 179, 8` | Performance, premium, tier badges, warning-positive | | `color.brand.gold.soft` | `#FACC15` | `250, 204, 21` | Gold highlights and chart accents | | `color.info.cyan` | `#06B6D4` | `6, 182, 212` | Info, secondary charts, smart-grid indicators | | `color.error.red` | `#EF4444` | `239, 68, 68` | Critical alerts and errors | | Token | Hex | Usage | |---|---:|---| | `color.bg.app` | `#030705` | Main page background | | `color.bg.shell` | `#050B08` | Sidebar and outer shell | | `color.surface.1` | `#08110D` | Base cards | | `color.surface.2` | `#0B1711` | Elevated cards | | `color.surface.3` | `#102118` | Active cards / selected panels | | `color.surface.overlay` | `rgba(8, 17, 13, 0.78)` | Glass panels | | `color.border.default` | `rgba(255,255,255,0.08)` | Default border | | `color.border.green` | `rgba(34,197,94,0.42)` | Active / highlighted border | | `color.border.gold` | `rgba(234,179,8,0.36)` | Premium / gold border | | Token | Hex | Usage | |---|---:|---| | `color.text.primary` | `#F4F7F5` | Main headings and KPI values | | `color.text.secondary` | `#A7B0AA` | Labels, descriptions, secondary navigation | | `color.text.muted` | `#6F7A73` | Captions, disabled text | | `color.text.green` | `#86EFAC` | Positive inline text | | `color.text.gold` | `#FDE68A` | Gold/premium inline text | | `color.text.error` | `#FCA5A5` | Error text | | Token | Value | Usage | |---|---:|---| | `semantic.success.bg` | `rgba(34,197,94,0.12)` | Success chip background | | `semantic.success.text` | `#86EFAC` | Success chip text | | `semantic.success.border` | `rgba(34,197,94,0.38)` | Success border | | `semantic.warning.bg` | `rgba(234,179,8,0.13)` | Warning chip background | | `semantic.warning.text` | `#FDE68A` | Warning text | | `semantic.error.bg` | `rgba(239,68,68,0.12)` | Error background | | `semantic.error.text` | `#FCA5A5` | Error text | | `semantic.info.bg` | `rgba(6,182,212,0.12)` | Info background | | `semantic.info.text` | `#67E8F9` | Info text | --- The UI relies on controlled glow effects.

## Differences from existing wave-1 expansions

Glows should feel premium and technical, not noisy. | Token | Value | Usage | |---|---|---| | `shadow.glow.green.sm` | `0 0 12px rgba(34,197,94,0.28)` | Small active icons / dots | | `shadow.glow.green.md` | `0 0 24px rgba(34,197,94,0.35)` | Active cards / selected nav | | `shadow.glow.green.lg` | `0 0 42px rgba(34,197,94,0.42)` | Hero panels / highlighted frames | | `shadow.glow.gold.sm` | `0 0 12px rgba(234,179,8,0.28)` | Gold chips | | `shadow.glow.gold.md` | `0 0 24px rgba(234,179,8,0.35)` | Premium cards | | `shadow.card` | `0 16px 48px rgba(0,0,0,0.42)` | Standard card elevation | | `shadow.inset.green` | `inset 0 0 24px rgba(34,197,94,0.08)` | Ambient card glow | --- Use modern Latin + Arabic-friendly fonts. ```css --font-latin: "Inter", "Manrope", system-ui, sans-serif; --font-arabic: "Cairo", "Tajawal", "IBM Plex Sans Arabic", sans-serif; --font-mono: "JetBrains Mono", "SFMono-Regular", monospace; ``` | Token | Size | Line Height | Weight | Usage | |---|---:|---:|---:|---| | `text.display` | `40px` | `48px` | `700` | Main hero titles | | `text.h1` | `32px` | `40px` | `700` | Page title | | `text.h2` | `24px` | `32px` | `650` | Section title | | `text.h3` | `18px` | `26px` | `600` | Card title | | `text.body` | `14px` | `22px` | `400` | Body text | | `text.body-sm` | `13px` | `20px` | `400` | Compact dashboard text | | `text.caption` | `12px` | `16px` | `400` | Captions, metadata | | `text.kpi` | `28px` | `34px` | `700` | KPI numbers | | `text.mono` | `12px` | `16px` | `500` | Tokens, technical values | - Headings should be clean, bold, and spacious. - KPI values should be large and highly legible.

## Open questions raised

- Labels should be muted and compact. - Avoid long paragraphs inside dashboard cards. - Arabic UI should use Cairo or Tajawal with slightly increased line height. --- | Token | Value | |---|---:| | `space.1` | `4px` | | `space.2` | `8px` | | `space.3` | `12px` | | `space.4` | `16px` | | `space.5` | `20px` | | `space.6` | `24px` | | `space.8` | `32px` | | `space.10` | `40px` | | `space.12` | `48px` | | Region | Recommended Size | |---|---:| | Sidebar width | `260px` | | Top search height | `40px` | | Page padding | `24px` | | Card gap | `16px` | | Dashboard card radius | `18px` | | Compact panel radius | `12px` | Use logical CSS properties instead of left/right.

## Recommended next steps

```css .card { padding-inline: 16px; margin-inline-start: 0; border-inline-start: 1px solid var(--color-border-default); } .nav-item__icon { margin-inline-end: 12px; } [dir="rtl"] .chart-axis-label { text-align: end; } ``` Rules: - Replace `left` with `inline-start`. - Replace `right` with `inline-end`. - Replace `margin-left/right` with `margin-inline-start/end`. - Icons should mirror only when directionally meaningful.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/ksa_vision_2030_dark_neon_design_system.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
