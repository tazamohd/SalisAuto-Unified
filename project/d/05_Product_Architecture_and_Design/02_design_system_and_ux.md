# Design System and UX

| | |
|---|---|
| **Audience** | Product designers, frontend engineers, QA, brand and marketing |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_system_architecture.md](01_system_architecture.md) · [../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md](../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md) · [../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md](../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md) |

## Summary

SALIS AUTO ships Design System v14.0.0: dark-first, monochrome with a strict logo-derived palette, Inter and IBM Plex Arabic typography with full RTL, a 4 px spacing scale, 33 shadcn/ui base components, seven page archetypes, and a Ctrl+K command palette. This document records the rules designers and engineers must follow so every one of the 235 screens looks and behaves like one product.

## Brand palette and colour discipline

| Token | Value | Use |
|---|---|---|
| Primary blue start | #0A5ED7 | Primary actions, success, CTAs (as a gradient with the end colour) |
| Primary blue end | #0BB3FF | Gradient end |
| Deep navy | #0B1F3B | Navigation, page headers, dark surfaces |
| Action orange | #F97316 | Warnings, cautions, pending states only; never success or primary |

CSS variables in the root stylesheet declare the palette in HSL (deep-navy background, near-white foreground, blue primary and accent, red destructive, orange warning). White-label tenants override only these variables and the logo asset through a theme loader; component code is untouched.

## Typography and RTL

| Context | Stack |
|---|---|
| Latin | Inter, system UI fallbacks |
| Arabic (`lang=ar`) | IBM Plex Arabic, Noto Sans Arabic fallback; `dir="rtl"`, right-aligned text |

Type scale (seven steps): page title 30 px bold; section 24 px bold; card title 20 px semibold; sub-header 18 px medium; body 16 px; secondary 14 px; labels 12 px.

When Arabic is active, all flex and grid layouts mirror and directional icons flip through Tailwind `rtl:` variants. Arabic is the primary language; six others (English, French, Spanish, German, Chinese, Hindi) share the same 2,000+ key tree. Language detection order is cookie, local storage, browser, then HTML tag.

## Spacing, components, and archetypes

Spacing is Tailwind's 4 px base only: 4, 8, 16 (standard card), 24 (section), 32 (large) px padding; 16 px standard grid gap; 24 px card grid gap.

**Base components (33).** Button, Card, Dialog, Form, Input, Label, Select, Table, Badge, Tabs, Toast, Tooltip, Progress, Slider, Switch, Checkbox, RadioGroup, Textarea, Separator, Avatar, Alert, AlertDialog, Sheet, Popover, DropdownMenu, Command, Calendar, ScrollArea, Skeleton, Collapsible, Accordion, and siblings under `components/ui`.

**Domain components.** PageHeader, EmptyState, DataTable, FilterBar, DateRangePicker, BarcodeScanner, QRScanner, SignaturePad, MediaUpload, MediaGallery, LanguageSwitcher, ThemeToggle, NotificationBell, GlobalSearch.

**Page archetypes (7).**

| Archetype | Purpose |
|---|---|
| StandardPageLayout | Header, optional icon and description, right-aligned actions slot |
| StandardTablePage | Data tables with CRUD, filters, pagination |
| DashboardPage | KPI cards and charts |
| FormPage | react-hook-form with Zod validation |
| AnalyticsPage | Chart-heavy with date-range filters |
| MobileCardPage | Touch-optimised card lists |
| TabsPageLayout | Multi-section entities (used by the ten accounting modules) |

Surface layouts wrap the archetypes per portal (main, technician desktop and mobile, customer portal and mobile, purchase agent, parts network).

## Navigation model

The sidebar is driven by a role-aware navigation configuration of groups and items. The main app exposes 18 workflow-ordered groups (Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings) covering 156+ modules across 121 unique routes. Groups default to expanded, collapse with animated chevrons, and are filtered by role (for example a Technician sees Dashboard, Service Execution, and Parts; an Accountant sees Dashboard, Billing, and Analytics). Sidebar width persists in local storage. On mobile the sidebar becomes a slide-in overlay that closes on navigation.

The Ctrl+K command palette exposes 19 named quick actions across Core, Smart, and Portal categories.

## Recurring interaction patterns

- Status badges for the job-card lifecycle (Draft → Pending → In Progress → QC → Ready → Completed).
- Empty states with skeleton, helpful copy, and a primary CTA.
- AlertDialog confirmation for destructive actions.
- Sheet side drawers for create and edit forms that do not need a full page.
- Toasts for success, error, and info mounted in the root layout.
- Inline Zod validation errors under each input.
- Progressive disclosure: list to detail, popovers for context, drawers for side details, tabs inside detail views.
- Mobile-first dual layout at the 860 px breakpoint: stacked MobileCard lists below, full DataTable above, no horizontal scrolling on mobile.

## Accessibility

WCAG 2.1 AA is the platform-wide target across all screens, with AAA as a stretch for critical workflows.

- Keyboard focus rings on all interactive elements; skip links past navigation.
- ARIA labels on icon-only buttons; ARIA patterns for tabs, steppers, radio groups, tables, dialogs, alerts, status, search, and pagination.
- Colour contrast verified against the dark-navy background.
- 44 × 44 px touch targets on mobile; reduced-motion respected.

## Test hooks and QA conventions

Every interactive element carries a `data-testid` following `{action}-{target}` (for example `button-submit`, `input-email`); displays use `{type}-{content}`; dynamic elements use `{type}-{description}-{id}`. The production frontend carries 958+ such attributes. A UI coverage checklist tracks per-route dark and light verification.

## UI documentation coverage

- 345 screen README files covering 235 distinct screen numbers, indexed in a flat screen index with title, purpose, role, navigation path, and source.
- 520 screenshots: 210 production light, 205 dark-mode design, 105 legacy.
- 16 thematic section documents, one per navigation-group block.
- A component map showing which layout and archetype wraps each page.

## Design principles

1. Pick a specific style direction; the platform's is dark-first monochrome with brand accents.
2. Hierarchy through scale contrast, not uniform emphasis.
3. Colour used semantically: blue for primary and success, orange for warning, red for destructive.
4. Motion clarifies flow (Framer Motion) and stays on compositor-friendly properties.
5. Arabic is designed, not translated: every new screen gets an RTL review before it is done.

## Open items

- Confirm whether the SRS system-font stack (system UI plus JetBrains Mono for codes) supersedes Inter in the current build `[to confirm]`.
- Dark and light verification status for the newest v14 screens `[to confirm]`.
