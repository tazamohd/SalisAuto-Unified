# Design System and Tokens

| | |
|---|---|
| **Audience** | Designers, frontend engineers, white-label implementers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [03_component_patterns_and_states.md](03_component_patterns_and_states.md) · [04_accessibility_rtl_and_localization.md](04_accessibility_rtl_and_localization.md) · `../03_Architecture/03_frontend_architecture.md` · `/c/docs/_WRITING/design/salisauto_design_brief_for_claude.md` |

## Summary

This document defines the visual foundation of SALIS AUTO Design System v14.0.0: the logo-derived palette and its usage rules, typography for Latin and Arabic, the spacing, radius and elevation scales, the token architecture, and how white-label tenants theme the product without touching component code. Anything not listed here is not a blessed token.

## Brand essence

SALIS AUTO is an enterprise operating system for workshops, not a consumer app. The visual language is dark-first and monochrome with brand accents, chosen because bay terminals run 10-hour shifts and a dark interface is easier on the eyes. Voice is calm, factual and Arabic-first: numbers over adjectives, workshop vocabulary (bay, job card, technician, service advisor) over generic SaaS words, and no emoji in product UI. Pillars: Professional, Modern, Trustworthy, Accessible.

## Colour

### Brand palette (logo-only)

| Token | Value | Use |
|---|---|---|
| Primary blue start | `#0A5ED7` | Start of the primary gradient |
| Primary blue end | `#0BB3FF` | End of the primary gradient |
| Deep navy | `#0B1F3B` | Navigation, page headers, dark surfaces |
| Action orange | `#F97316` | Warnings, cautions, pending states only |

Hard rules:

1. The blue gradient carries every primary action, success state and main call to action.
2. Deep navy carries chrome: sidebar, headers, dark backgrounds.
3. Orange is never used for success or primary; it means "attention".
4. No colours outside the token set; charts use the semantic scale below.

### Semantic CSS variables (dark theme, HSL)

| Variable | Value | Meaning |
|---|---|---|
| `--background` | `hsl(222, 84%, 5%)` | Page ground (deep navy) |
| `--foreground` | `hsl(210, 40%, 98%)` | Primary text |
| `--card` | `hsl(222, 60%, 9%)` | Raised surface |
| `--primary` | `hsl(217, 91%, 60%)` | Primary actions |
| `--secondary`, `--muted` | `hsl(222, 47%, 15%)` | Secondary surfaces and muted text backgrounds |
| `--accent` | `hsl(217, 91%, 60%)` | Accent |
| `--destructive` | `hsl(0, 62%, 54%)` | Delete, errors |
| `--warning` | `hsl(25, 95%, 53%)` | Matches `#F97316` |
| `--border` | `hsl(222, 47%, 20%)` | Separators |

Components reference semantic tokens (`surface/raised`, `text/primary`), never raw hex. Theme switching changes the token map, not the components. A light theme exists for the customer-facing and print surfaces; both themes are QA-verified per route.

## Typography

| Context | Stack |
|---|---|
| Latin UI | Inter, then system UI (`-apple-system`, `Segoe UI`, sans-serif) |
| Arabic UI (`lang="ar"`) | IBM Plex Arabic, Noto Sans Arabic, sans-serif, with `direction: rtl` |
| Codes, VINs, plates | JetBrains Mono or system mono |

Seven-step scale, the only combinations blessed for general use:

| Role | Tailwind | Size / weight |
|---|---|---|
| Page title | `text-3xl font-bold` | 30 px / 700 |
| Section header | `text-2xl font-bold` | 24 px / 700 |
| Card title | `text-xl font-semibold` | 20 px / 600 |
| Sub-header | `text-lg font-medium` | 18 px / 500 |
| Body | `text-base` | 16 px / 400 |
| Secondary | `text-sm` | 14 px |
| Label | `text-xs` | 12 px |

Numbers stay left-to-right in both languages; Arabic surfaces may use Eastern Arabic digits for customer-facing currency and Western digits in admin tables and inputs.

## Spacing, radius, elevation, motion

| Scale | Tokens |
|---|---|
| Spacing (4 px base) | `p-1` 4, `p-2` 8, `p-4` 16 (standard card), `p-6` 24 (section), `p-8` 32 (large); `gap-4` 16 (grid), `gap-6` 24 (card grid) |
| Radius | `rounded-md` 6 px default and buttons; `rounded-lg` 8 px cards; `rounded-full` pills and badges; token steps 0 / 2 / 4 / 8 / 12 / 999 |
| Elevation | Minimal shadows in dark mode; separate surfaces with `border`, not shadow; interactive cards lift with `hover:border-primary/40 transition-colors` |
| Motion | Named duration and easing tokens; Framer Motion for view transitions; respect reduced-motion preferences |
| Z-index | Named tiers (base, sticky, drawer, dialog, toast) |

## Token architecture

```
Tokens (JSON)  -->  Figma library  -->  React + Tailwind components
      \--> theme JSON -->  Storybook  -->  Application
```

Token categories: colour (semantic and raw scale), typography, space, radii, shadow, motion, z-index. Tokens are generated once and rendered as Figma styles and as CSS variables and Tailwind utilities, so design and code cannot drift. New tokens require design-system review.

## White-label theming

Premium and Enterprise tenants brand the product with their own logo, colours, typography and favicon, a custom domain via CNAME, and branded invoice PDFs. Implementation swaps CSS variables at the root through a tenant theme loader and replaces the logo asset; no component code changes per tenant. Brand assets for SALIS AUTO itself appear only in approved locations: the sidebar header and the authentication screens.

## Brand governance

- Logo lockups, clear space and minimum sizes are defined in the brand identity plan; do not recolour or stretch the mark.
- Tenant co-branding places the tenant logo first on customer-facing documents with a small "powered by" mark.
- Photography and illustration favour real workshops and technicians over stock abstractions.
- Marketing surfaces may use richer gradients and imagery, but product UI stays within the palette above.

## Open items

- Confirm the light-theme token values are documented alongside the dark set in the token JSON `[to confirm]`.
- Confirm the Storybook instance URL for the component library `[to confirm]`.
