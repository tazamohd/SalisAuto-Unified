# Design System

| | |
|---|---|
| **Audience** | Designers, front-end engineers, QA automation engineers, white-label partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_solution_architecture.md`, `../04_Visuals/03_brand_visual_identity.md`, `../03_Technical Docs/01_architecture.md` |

## Summary

SALIS AUTO ships Design System v14.0.0: dark-first, monochrome with brand accents, anchored on a strict logo-derived palette, Inter and IBM Plex Arabic typography with full RTL, a 4 px spacing scale, 33 shadcn/ui base components, seven page archetypes, and a Ctrl+K command palette. This document records the tokens, components, layouts, recurring patterns, accessibility rules, and test-id conventions that every one of the 235 pages follows, and how white-label tenants override them without touching component code.

## Colour tokens

| Token | Value | Rule |
|---|---|---|
| Primary blue gradient | #0A5ED7 to #0BB3FF | Primary actions, success, CTAs |
| Deep navy | #0B1F3B | Navigation, page headers, dark surfaces |
| Action orange | #F97316 | Warnings, cautions, pending only; never success or primary |

CSS variables in the root stylesheet, HSL form:

| Variable | Value |
|---|---|
| `--background` | hsl(222, 84%, 5%) deep navy |
| `--foreground` | hsl(210, 40%, 98%) near white |
| `--card` | hsl(222, 60%, 9%) |
| `--primary` and `--accent` | hsl(217, 91%, 60%) |
| `--secondary` and `--muted` | hsl(222, 47%, 15%) |
| `--border` | hsl(222, 47%, 20%) |
| `--destructive` | hsl(0, 62%, 54%) |
| `--warning` | hsl(25, 95%, 53%), matching #F97316 |

Light and dark themes are switched by the theme provider; both derive from the same tokens.

## Typography and RTL

| Role | Class | Size and weight |
|---|---|---|
| Page title | `text-3xl font-bold` | 30 px, 700 |
| Section header | `text-2xl font-bold` | 24 px, 700 |
| Card title | `text-xl font-semibold` | 20 px, 600 |
| Sub-header | `text-lg font-medium` | 18 px, 500 |
| Body | `text-base` | 16 px, 400 |
| Secondary | `text-sm` | 14 px |
| Label | `text-xs` | 12 px |

Latin stack: Inter with system fallbacks. Arabic stack when the language is Arabic: IBM Plex Arabic with Noto Sans Arabic fallback, `direction: rtl` and right alignment applied globally; flex and grid layouts mirror; directional icons flip with Tailwind `rtl:` variants. The i18n layer sets the document direction and language attribute on load and on language change, persists the choice, and falls back to English.

## Spacing

Tailwind's 4 px base scale is the only spacing system. Blessed tokens: `p-1` (4), `p-2` (8), `p-4` (16, standard card), `p-6` (24, page section), `p-8` (32, large), `gap-4` (16, standard grid), `gap-6` (24, card grid).

## Component library

Thirty-three base components from shadcn/ui on Radix under the UI components folder: Button, Card, Dialog, Form, Input, Label, Select, Table, Badge, Tabs, Toast and Toaster, Tooltip, Progress, Slider, Switch, Checkbox, RadioGroup, Textarea, Separator, Avatar, Alert, AlertDialog, Sheet, Popover, DropdownMenu, Command, Calendar, ScrollArea, Skeleton, Collapsible, Accordion, plus project extensions such as brand-card and chart-card.

Custom domain components: PageHeader, EmptyState, DataTable, FilterBar, DateRangePicker, BarcodeScanner, QRScanner, SignaturePad, MediaUpload, MediaGallery, LanguageSwitcher, ThemeToggle, NotificationBell, GlobalSearch.

## Page archetypes

| Archetype | Use |
|---|---|
| `StandardPageLayout` | Header, optional icon and description, right-aligned actions slot |
| `StandardTablePage` | Data tables with CRUD, filters, pagination |
| `DashboardPage` | KPI cards and Recharts visualisations |
| `FormPage` | Form-centric with react-hook-form and Zod |
| `AnalyticsPage` | Chart-heavy with date-range filters |
| `MobileCardPage` | Touch-optimised card lists |
| `TabsPageLayout` | Multi-section entities; used by the 10 accounting modules |

Portal layouts wrap the archetypes: `Layout` (main sidebar), `TechnicianLayout`, `TechnicianMobileLayout`, `CustomerPortalLayout`, `CustomerMobileLayout`, `ClientLayout`, `PurchaseAgentLayout`, `PartsNetworkLayout`.

## Navigation

The sidebar holds 18 collapsible groups with uppercase muted headers, indented icon-prefixed items, a blue active background, and grey hover. Groups default to expanded and toggle with chevrons; width is resizable from 200 to 400 px (default 280) and persisted locally. On mobile the sidebar becomes a slide-in overlay that closes on navigation. Items are filtered by role and by minimum plan. Roadmap: per-user persisted state, in-sidebar search, favourites, recent items, badge counts, drag-and-drop reordering, compact icon mode.

## Recurring patterns

- **Command palette.** Ctrl+K (Cmd+K on macOS) opens the shadcn Command with 19 named actions in Core (8), Smart and AI (6), and Portal (5) categories.
- **Status badges.** Badge variants for the job-card lifecycle (Draft, Pending, In Progress, QC, Ready, Completed).
- **Empty states.** Skeleton plus helpful copy plus a primary CTA.
- **Confirmation.** AlertDialog for destructive actions.
- **Side drawers.** Sheet for create and edit forms that do not need a page.
- **Toasts.** Success, error, and info through a Toaster mounted in the root layout.
- **Form validation.** Form wrapper with Zod schemas and inline errors under each input.
- **Server state.** TanStack Query only; no copying server data into component state; mutations invalidate query keys.

## Accessibility

WCAG 2.1 AA is the platform target: keyboard focus rings on all interactive elements, ARIA labels on icon-only buttons, skip links past navigation, colour contrast verified against the navy background, touch targets of at least 44 by 44 px, and reduced-motion respected. Mobile releases are tested with VoiceOver and TalkBack.

## Test-id conventions

| Element type | Pattern | Example |
|---|---|---|
| Interactive | `{action}-{target}` | `button-submit`, `input-email` |
| Display | `{type}-{content}` | `text-invoice-total` |
| Dynamic | `{type}-{description}-{id}` | `row-job-card-123` |

QA automation and the Playwright audit tooling depend on these attributes.

## White-label theming

Per-tenant branding is stored in four tables (branding, features, custom pages, email templates) and applied at runtime by a theme loader that fetches the tenant's branding and overrides the CSS variables and logo asset. Configurable: main, light, dark, and favicon logos; primary, secondary, and accent colours (defaults #2980b9, #8e44ad, #3498db); font family from Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display, with an optional heading font; custom domain via CNAME; six feature toggles (AI chatbot, predictive maintenance, parts marketplace, video estimates, barcode scanner, customer portal); custom pages; branded emails and invoice PDFs; a "Powered by" toggle that defaults to on. Component code is never changed per tenant. Status in the brief: planned v1.0 dated 3 November 2025 `[to confirm]` current implementation state.

## Documentation coverage

345 screen README files cover 235 distinct screen numbers; a flat screen index lists title, purpose, role, navigation path, and source for all of them; 16 thematic section documents narrate each navigation-group block; a component map shows which layout and archetype wraps each page; a coverage checklist tracks light and dark verification per route.

## Frontend conventions

- `.tsx` for JSX, `.ts` for logic; components PascalCase, hooks `useCamelCase`, handlers `handleX` bound to `onX`, boolean props `isX` or `hasX`.
- Hooks at top level only; derive state during render rather than with effects.
- Stable keys, never array indexes for reorderable lists.
- Every new string added to all seven locale files.
- Files under 500 lines; extract components and hooks.

## Open items

- Whether the white-label system is live or still planned in the current build `[to confirm]`.
- The design brief's roadmap languages (Urdu, Hindi, Tagalog, Bengali, Indonesian) differ from the seven shipped locales; the locale list in the product is authoritative.
