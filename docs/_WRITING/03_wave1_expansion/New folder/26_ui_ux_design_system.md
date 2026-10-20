# Ui Ux Design System

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/ui_ux_design_system_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto ships Design System v14.0.0 — a dark-first, monochrome system anchored on a strict logo-derived palette (blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` for warnings only), Inter + IBM Plex Arabic typography with full RTL, a 4 px Tailwind spacing scale, and 33+ shadcn/ui base components. The product surface spans 345 documented UI screens, 520 screenshots, seven page archetype layouts, and a Ctrl+K command palette exposing 19 named quick actions. - **Design System version:** 14.0.0 (dark-first, monochrome with brand accents). - **Total UI screens documented:** 345 README files in `Screen_Docs/` (covering 235 distinct screen numbers). - **Screenshots:** 520 total — 210 GUI light · 205 UIUX dark · 105 legacy old-design. - **16 thematic section docs** (one per nav-group block, sections 01–18).

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/ui_ux_design_system_v2.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **4 brand colors (logo-only):** Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, Action Orange `#F97316`. - **Hard rules:** blue gradient = primary actions + success + CTAs; deep navy = nav + page headers + dark backgrounds; orange = warnings/cautions/pending ONLY (never success/primary). - **Latin font stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`. - **Arabic stack (when `lang=ar`):** `'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif` with `direction: rtl; text-align: right`.

## Connection to the parent theme

- **Typography scale:** `text-3xl/font-bold` (30 px / 700) page titles · `text-2xl/font-bold` (24 px / 700) section · `text-xl/font-semibold` (20 px / 600) card titles · `text-lg/font-medium` (18 px / 500) sub-headers · `text-base` (16 px / 400) body · `text-sm` (14 px) secondary · `text-xs` (12 px) labels. - **Spacing scale:** Tailwind 4 px base — `p-1` 4 px · `p-2` 8 px · `p-4` 16 px standard card · `p-6` 24 px section · `p-8` 32 px large · `gap-4` 16 px · `gap-6` 24 px. - **Component library:** shadcn/ui + Radix UI — 33 base components catalogued. - **Page archetype layouts (7):** `StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `FormPage`, `AnalyticsPage`, `MobileCardPage`, `TabsPageLayout`.

## Differences from existing wave-1 expansions

- **Portal layouts:** `Layout` (main), `TechnicianLayout`, `PurchaseAgentLayout`, `ClientLayout`, `CustomerPortalLayout`, `CustomerMobileLayout`, `TechnicianMobileLayout`, `PartsNetworkLayout`. - **Command Palette (Ctrl+K):** 19 named actions across Core / Smart / Portal categories, built on shadcn `Command`. - **Accessibility target:** WCAG 2.1 AA — keyboard focus rings, ARIA labels on icon-only buttons, screen-reader skip links, color-contrast verification on dark navy. - **`data-testid` pattern:** `{action}-{target}` (e.g.

## Open questions raised

`button-submit`, `input-email`); display `{type}-{content}`; dynamic `{type}-{description}-{id}`. - **White-label theming:** CSS variables overridden via `loadTenantTheme()` (`client/src/lib/themeLoader.ts`). The design system enforces a strict logo-derived palette. The blue gradient (`#0A5ED7 → #0BB3FF`) carries every primary action, success state, and main CTA.

## Recommended next steps

Deep navy `#0B1F3B` carries navigation, page headers, and dark surfaces. Action orange `#F97316` is reserved exclusively for warnings, cautions, and pending states — it is never used for success or primary. CSS variables in `client/src/index.css` declare these in HSL form: `--background: hsl(222, 84%, 5%)` (deep navy), `--foreground: hsl(210, 40%, 98%)` (near-white), `--card: hsl(222, 60%, 9%)`, `--primary: hsl(217, 91%, 60%)`, `--secondary: hsl(222, 47%, 15%)`, `--muted: hsl(222, 47%, 15%)`, `--accent: hsl(217, 91%, 60%)`, `--destructive: hsl(0, 62%, 54%)`, `--border: hsl(222, 47%, 20%)`, `--warning: hsl(25, 95%, 53%)` (matches `#F97316`). White-label tenants override these via the `loadTenantTheme()` function, swapping CSS variables at the root without touching any component code.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/ui_ux_design_system_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
