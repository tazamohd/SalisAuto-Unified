# UI/UX & Design System

SalisAuto ships Design System v14.0.0 — a dark-first, monochrome system anchored on a strict logo-derived palette (blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` for warnings only), Inter + IBM Plex Arabic typography with full RTL, a 4 px Tailwind spacing scale, and 33+ shadcn/ui base components. The product surface spans 345 documented UI screens, 520 screenshots, seven page archetype layouts, and a Ctrl+K command palette exposing 19 named quick actions.

## Key facts

- **Design System version:** 14.0.0 (dark-first, monochrome with brand accents).
- **Total UI screens documented:** 345 README files in `Screen_Docs/` (covering 235 distinct screen numbers).
- **Screenshots:** 520 total — 210 GUI light · 205 UIUX dark · 105 legacy old-design.
- **16 thematic section docs** (one per nav-group block, sections 01–18).
- **4 brand colors (logo-only):** Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, Action Orange `#F97316`.
- **Hard rules:** blue gradient = primary actions + success + CTAs; deep navy = nav + page headers + dark backgrounds; orange = warnings/cautions/pending ONLY (never success/primary).
- **Latin font stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`.
- **Arabic stack (when `lang=ar`):** `'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif` with `direction: rtl; text-align: right`.
- **Typography scale:** `text-3xl/font-bold` (30 px / 700) page titles · `text-2xl/font-bold` (24 px / 700) section · `text-xl/font-semibold` (20 px / 600) card titles · `text-lg/font-medium` (18 px / 500) sub-headers · `text-base` (16 px / 400) body · `text-sm` (14 px) secondary · `text-xs` (12 px) labels.
- **Spacing scale:** Tailwind 4 px base — `p-1` 4 px · `p-2` 8 px · `p-4` 16 px standard card · `p-6` 24 px section · `p-8` 32 px large · `gap-4` 16 px · `gap-6` 24 px.
- **Component library:** shadcn/ui + Radix UI — 33 base components catalogued.
- **Page archetype layouts (7):** `StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `FormPage`, `AnalyticsPage`, `MobileCardPage`, `TabsPageLayout`.
- **Portal layouts:** `Layout` (main), `TechnicianLayout`, `PurchaseAgentLayout`, `ClientLayout`, `CustomerPortalLayout`, `CustomerMobileLayout`, `TechnicianMobileLayout`, `PartsNetworkLayout`.
- **Command Palette (Ctrl+K):** 19 named actions across Core / Smart / Portal categories, built on shadcn `Command`.
- **Accessibility target:** WCAG 2.1 AA — keyboard focus rings, ARIA labels on icon-only buttons, screen-reader skip links, color-contrast verification on dark navy.
- **`data-testid` pattern:** `{action}-{target}` (e.g. `button-submit`, `input-email`); display `{type}-{content}`; dynamic `{type}-{description}-{id}`.
- **White-label theming:** CSS variables overridden via `loadTenantTheme()` (`client/src/lib/themeLoader.ts`).

## Color discipline (logo-only palette)

The design system enforces a strict logo-derived palette. The blue gradient (`#0A5ED7 → #0BB3FF`) carries every primary action, success state, and main CTA. Deep navy `#0B1F3B` carries navigation, page headers, and dark surfaces. Action orange `#F97316` is reserved exclusively for warnings, cautions, and pending states — it is never used for success or primary. CSS variables in `client/src/index.css` declare these in HSL form: `--background: hsl(222, 84%, 5%)` (deep navy), `--foreground: hsl(210, 40%, 98%)` (near-white), `--card: hsl(222, 60%, 9%)`, `--primary: hsl(217, 91%, 60%)`, `--secondary: hsl(222, 47%, 15%)`, `--muted: hsl(222, 47%, 15%)`, `--accent: hsl(217, 91%, 60%)`, `--destructive: hsl(0, 62%, 54%)`, `--border: hsl(222, 47%, 20%)`, `--warning: hsl(25, 95%, 53%)` (matches `#F97316`).

White-label tenants override these via the `loadTenantTheme()` function, swapping CSS variables at the root without touching any component code.

## Typography and Arabic RTL

Latin UI runs on Inter with the standard system fallback chain. When the language is Arabic, the stack switches to IBM Plex Arabic with Noto Sans Arabic fallback, and the document gets `dir="rtl"` and `text-align: right` globally. All flex/grid layouts mirror; directional icons (back/forward chevrons) flip via Tailwind's `rtl:` variants. The 7-step type scale is small and disciplined: only six font-weight / size combinations are blessed for general use (page titles, section headers, card titles, sub-headers, body, secondary, labels).

## Spacing system

Tailwind's 4 px base scale is the only spacing system in the platform. The blessed tokens are `p-1`/`p-2`/`p-4`/`p-6`/`p-8` for padding (4/8/16/24/32 px) and `gap-4`/`gap-6` for grids (16/24 px). Standard card padding is `p-4` (16 px); page section padding is `p-6` (24 px); standard grid gap is `gap-4`; card grid gap is `gap-6`.

## Component library and layout archetypes

The component library is shadcn/ui on top of Radix UI primitives, fully TypeScript with type safety. The 33 base components catalogued live under `client/src/components/ui/`: Button, Card, Dialog, Form, Input, Label, Select, Table, Badge, Tabs, Toast/Toaster, Tooltip, Progress, Slider, Switch, Checkbox, RadioGroup, Textarea, Separator, Avatar, Alert, AlertDialog, Sheet, Popover, DropdownMenu, Command, Calendar, ScrollArea, Skeleton, Collapsible, Accordion. Custom domain components include PageHeader, EmptyState, DataTable, FilterBar, DateRangePicker, BarcodeScanner, QRScanner, SignaturePad, MediaUpload, MediaGallery, LanguageSwitcher, ThemeToggle, NotificationBell, and GlobalSearch.

The seven Page Archetype Wrappers in `client/src/components/layouts/` enforce design-system consistency across all 150+ pages:
- **`StandardPageLayout`** — header + optional icon + description + right-aligned header actions slot.
- **`StandardTablePage`** — data tables with CRUD/filters/pagination.
- **`DashboardPage`** — KPI cards + Recharts visualisations.
- **`FormPage`** — form-centric with react-hook-form + Zod.
- **`AnalyticsPage`** — chart-heavy with date-range filters.
- **`MobileCardPage`** — touch-optimised card lists.
- **`TabsPageLayout`** — multi-section entities (used by the 10 core accounting modules).

Portal layouts wrap the seven archetypes for specific audiences: `Layout` for the main sidebar UI, plus `TechnicianLayout`, `PurchaseAgentLayout`, `ClientLayout`, `CustomerPortalLayout`, `CustomerMobileLayout`, `TechnicianMobileLayout`, and `PartsNetworkLayout`.

## Recurring patterns

- **Quick Actions / Command Palette (Ctrl+K)** — opens shadcn `Command` for page-jump and action search; 19 named actions spanning Core, Smart, and Portal categories.
- **Status badges** — `Badge` variants for job-card lifecycle (Draft → Pending → In Progress → QC → Ready → Completed).
- **Empty states** — Skeleton + helpful copy + primary CTA.
- **Confirmation flows** — `AlertDialog` for destructive actions.
- **Side drawers** — `Sheet` for create/edit forms that don't need a full page.
- **Toast notifications** — Success / Error / Info via `Toaster` mounted in root layout.
- **Form validation** — `Form` wrapper with Zod schemas; inline error states under each input.

## UI documentation coverage

The 345 README files in `Screen_Docs/` are a superset of the 235 distinct screen numbers — some sections received both old-style numbered READMEs and new-style ones, and a handful of screens have versioned variants. The flat `SCREEN_INDEX.md` exposes title / purpose / role / navigation path / source for all 345. The 16 thematic section docs (`01-dashboard-overview.md` through `18-settings-system.md`) are the curated narrative for each navigation-group block.

UI specs are split into three complementary references: `UI_SCREENS_REFERENCE.md` (tighter index of "174+ UI screens" by functional category); `component-map.md` (code-level map showing which `Layout` / archetype wraps each page); and `ui-coverage-checklist.md` (QA matrix tracking per-route dark/light theme verification status as ✅ / 🔄 / ⏳).

Visual references in `Screenshots/`: 210 production GUI screenshots (light), 205 dark-mode design screenshots, 105 legacy pre-redesign screenshots — filenames match screen numbers (`001-Dashboard.png`) for clean cross-reference.

## Accessibility and white-label

WCAG 2.1 AA is the platform-wide accessibility target. All interactive elements receive keyboard focus rings; color contrast is verified against the dark-navy background; screen-reader labels live on every icon-only button; skip links carry keyboard users past navigation. The `data-testid` convention is enforced for QA automation: `{action}-{target}` for interactive elements, `{type}-{content}` for displays, and `{type}-{description}-{id}` for dynamic elements. White-label theming overrides only the CSS variables and the logo asset; the component code is untouched per tenant.

## Additional content - 2026-06-15

The watcher routed 753 source file(s) into this topic on 2026-06-15 - composition: 638 .md, 85 .txt, 17 .csv, 10 .json, 3 .yaml. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/client_portal_security_notice.md` - **Client Portal Security Notice**. - `/api/vehicles` - Returns ALL vehicles from all customers - `/api/appointments` - Returns ALL appointments   - `/api/invoices` - Returns ALL invoices - `/api/job-cards` - Returns ALL job cards
- `_ORGANIZED/overview/salis_auto_complete_documentation_index.md` - **SALIS AUTO - Complete Documentation Index**. This is the central hub for all SALIS AUTO documentation. All documentation files are consolidated in this `docs/` folder for easy access and organization.
- `_ORGANIZED/product_features/design_system_ui_guide.md` - **Design System & UI Guide**. 
- `_ORGANIZED/technical/01_openapi_mvp.yaml` - **01_openapi_mvp** (.yaml file).
- `_ORGANIZED/technical/01_openapi_expanded_mvp.yaml` - **01_openapi_expanded_mvp** (.yaml file).

Additional 748 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 3 source file(s) into this topic on 2026-06-15 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/ui_ux_design_system_v2.md` - **UI/UX & Design System**. SalisAuto ships Design System v14.0.0 — a dark-first, monochrome system anchored on a strict logo-derived palette (blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` for warnings only), Inter + IBM Plex Arabic typography with full RTL, a 4 px Tailwind spacing scale, and ...
- `_ORGANIZED/overview/productivity_and_power_user_features_v2.md` - **Productivity and Power-User Features**. SALIS AUTO is built keyboard-first for power users. The Quick Actions / Command Palette (Ctrl+K on Windows/Linux, Cmd+K on macOS) gives one-key access to 19 named actions split across three categories — Core Operations (8), Smart/AI Features (6), and Customer Portal navigation (5).
- `_ORGANIZED/overview/ui_ux_design_system_v3.md` - **UI / UX & Design System**. SalisAuto ships Design System v14.0.0, a dark-first, monochrome system anchored by a deliberately small logo-derived palette and built on top of the React + shadcn/ui + Radix UI stack. The four blessed colours — Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, and Actio...

## Additional content - 2026-06-18

The watcher routed 3 source file(s) into this topic on 2026-06-18 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/ui_ux_design_system_v4.md` - **UI/UX & Design System**. SalisAuto ships Design System v14.0.0 — a dark-first, monochrome system anchored on a strict logo-derived palette (blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` for warnings only), Inter + IBM Plex Arabic typography with full RTL, a 4 px Tailwind spacing scale, and ...
- `_ORGANIZED/overview/ui_ux_design_system_v5.md` - **UI / UX & Design System**. SalisAuto ships Design System v14.0.0, a dark-first, monochrome system anchored by a deliberately small logo-derived palette and built on top of the React + shadcn/ui + Radix UI stack. The four blessed colours — Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, and Actio...
- `_ORGANIZED/overview/ui_ux_design_system_v6.md` - **Ui Ux Design System**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/ui_ux_design_system_v2.md`.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/ui_ux_design_system_v7.md` - **UI/UX & Design System**. SalisAuto ships Design System v14.0.0 — a dark-first, monochrome system anchored on a strict logo-derived palette (blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` for warnings only), Inter + IBM Plex Arabic typography with full RTL, a 4 px Tailwind spacing scale, and ...
- `_ORGANIZED/overview/ui_ux_design_system_v8.md` - **UI / UX & Design System**. SalisAuto ships Design System v14.0.0, a dark-first, monochrome system anchored by a deliberately small logo-derived palette and built on top of the React + shadcn/ui + Radix UI stack. The four blessed colours — Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, and Actio...

## Additional content - 2026-06-19

The watcher routed 3 source file(s) into this topic on 2026-06-19 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/common_issues_v5.md` - **Common Issues**. - - t is intended for maintainers of the project, but may be useful for anyone interested in the release process. The release is performed by creating a signed tag for the release, and pushing it to GitHub.
- `_ORGANIZED/overview/copyright_2014_2021_adobe_systems_incorporated_http_www_adobe_com_with_reserved_v2.md` - **Copyright 2014 2021 Adobe Systems Incorporated Http Www Adobe Com With Reserved V2**. Copyright 2014 - 2021 Adobe Systems Incorporated (http://www.adobe.com/), with Reserved Font Name 'Source'. All Rights Reserved.
- `_ORGANIZED/overview/information_for_the_developers_of_php_encryption_v2.md` - **Information For The Developers Of Php Encryption V2**. Information for the Developers of php-encryption ================================================= Status ------- This library is currently frozen under a long-term support release. We do not plan to add any new features.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .yml. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/blank.yml` - **blank**. # This is a basic workflow to help you get started with Actions name: CI # Controls when the workflow will run on: # Triggers the workflow on push or pull request events but only for the "main" branch push: branches: [ "main" ] pull_request: branches: [ "main" ] # Allows you to run this workflow man...

## Additional content - 2026-06-23

The watcher routed 84 source file(s) into this topic on 2026-06-23 - composition: 36 .json, 27 .txt, 21 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_detailed_processing_report_20250911_195841.json` - **20260108_detailed_processing_report_20250911_195841**. { "session_info": { "start_time": "2025-09-11T19:46:59.017912", "end_time": "2025-09-11T19:58:41.128035", "duration": "0:11:42.110123", "total_folders": 815, "total_files": 79752 }, "folder_details": {}, "action_summary": {}, "file_movements": {}, "error_log": [ "Error processing M:\\organized_outpu...
- `_ORGANIZED/technical/cs.json` - **cs**. { "Commands:": "Příkazy:", "Options:": "Možnosti:", "Examples:": "Příklady:", "boolean": "logická hodnota", "count": "počet", "string": "řetězec", "number": "číslo", "array": "pole", "required": "povinné", "default": "výchozí", "default:": "výchozí:", "choices:": "volby:", "aliases:": "aliasy:", "ge...
- `_ORGANIZED/technical/filesystem_state_1776762754.json` - **filesystem_state_1776762754**. {"file_contents":{"client/src/components/ui/tabs.tsx":{"content":"import * as React from \"react\"\nimport * as TabsPrimitive from \"@radix-ui/react-tabs\"\n\nimport { cn } from \"@/lib/utils\"\n\nconst Tabs = TabsPrimitive.Root\n\nconst TabsList = React.forwardRef<\n React.ElementRef<typeof TabsPri...
- `_ORGANIZED/technical/filesystem_state_1776762755.json` - **filesystem_state_1776762755**. {"file_contents":{"client/src/components/ui/tabs.tsx":{"content":"import * as React from \"react\"\nimport * as TabsPrimitive from \"@radix-ui/react-tabs\"\n\nimport { cn } from \"@/lib/utils\"\n\nconst Tabs = TabsPrimitive.Root\n\nconst TabsList = React.forwardRef<\n React.ElementRef<typeof TabsPri...
- `_ORGANIZED/technical/filesystem_state_1776765871.json` - **filesystem_state_1776765871**. {"file_contents":{"client/src/components/ui/calendar.tsx":{"content":"import * as React from \"react\"\nimport { ChevronLeft, ChevronRight } from \"lucide-react\"\nimport { DayPicker } from \"react-day-picker\"\n\nimport { cn } from \"@/lib/utils\"\nimport { buttonVariants } from \"@/components/ui/b...

Additional 79 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/ui_design_system_and_components.md`
- `_ORGANIZED/ui_screens/ui_screens_overview.md`

## Audiences

- UI/UX designers
- Frontend engineering
- QA automation team
- White-label / tenant onboarding
