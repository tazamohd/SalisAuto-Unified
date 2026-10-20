# UI / UX & Design System

## Executive Summary

SalisAuto ships Design System v14.0.0, a dark-first, monochrome system anchored by a deliberately small logo-derived palette and built on top of the React + shadcn/ui + Radix UI stack. The four blessed colours — Primary Blue Start `#0A5ED7`, Primary Blue End `#0BB3FF`, Deep Navy `#0B1F3B`, and Action Orange `#F97316` — are enforced as a strict palette with hard usage rules: the blue gradient carries every primary action and success state, deep navy carries navigation and headers, and orange is reserved exclusively for warnings, cautions, and pending states. Typography is the Inter family for Latin text and the IBM Plex Arabic / Noto Sans Arabic stack for Arabic RTL, on a seven-step type scale. Spacing is the Tailwind 4 px base scale, used through six blessed tokens. The component library catalogues 33 shadcn-derived base components plus a dozen domain components (DataTable, BarcodeScanner, SignaturePad, MediaUpload, etc.). The page surface is organised through seven Page Archetype Wrappers (`StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `FormPage`, `AnalyticsPage`, `MobileCardPage`, `TabsPageLayout`) and seven Portal Layouts (one per audience). The platform documents 345 README files for 235 distinct screen numbers, backed by 520 screenshots split across three sets (210 production GUI / 205 dark-mode design / 105 legacy). The Quick Actions / Command Palette catalogue exposes 19 named actions on Ctrl+K. The accessibility target is WCAG 2.1 AA, enforced across keyboard focus, ARIA labelling, contrast on dark navy, and screen-reader skip links. White-label theming is implemented through a `loadTenantTheme()` call that swaps CSS variables at the root without touching any component code.

## Table of Contents

1. Brand Identity & Design Philosophy
2. The Logo-Only Colour Palette
3. CSS Variables & Theme Architecture
4. Typography (Latin & Arabic RTL)
5. The 4 px Spacing System
6. The Component Library (shadcn/ui + Radix)
7. Page Archetype Layouts
8. Portal Layouts
9. Recurring Patterns & Command Palette
10. The 345 Screens & Screenshot Catalogue
11. Accessibility (WCAG 2.1 AA)
12. White-Label Theming
13. Sources

---

## 1. Brand Identity & Design Philosophy

### 1.1 Pillars

The SalisAuto design system codifies four pillars that drive every visual decision. **Professional** — the platform is an enterprise-grade automotive ERP that sits alongside finance, HR, and operations systems; it has to read as serious software rather than as a consumer app. **Modern** — the dark-first theme and clean typography place SalisAuto in the same visual register as contemporary B2B software (Linear, Vercel, Stripe Dashboard). **Trustworthy** — consistent and predictable UI patterns; if a button looks like a primary CTA in one screen, it behaves like a primary CTA in every screen. **Accessible** — WCAG 2.1 AA compliance is a non-negotiable platform-wide requirement, not a per-screen aspiration.

### 1.2 Version & Theme

The current shipping design system is **v14.0.0**. The theme is dark-first: the default experience the user sees is dark navy with high-contrast near-white type, with light mode available but not the default. Brand accents are layered on top of the monochrome base in a disciplined way — colour is information, never decoration.

### 1.3 The Logo Asset

The logo lives at `client/src/assets/salis-auto-logo.png`. It is used in the sidebar header (visible to every authenticated user on every screen) and on the authentication screens (`/welcome`, `/login`, `/register`). For white-label tenants the logo is replaced via the same tenant-theme mechanism that handles the colour variables.

---

## 2. The Logo-Only Colour Palette

### 2.1 The Four Blessed Colours

| Colour | Hex | HSL | Allowed usage |
|---|---|---|---|
| Primary Blue Start | `#0A5ED7` | `hsl(217, 91%, 44%)` | Gradient start, primary buttons, success state base |
| Primary Blue End | `#0BB3FF` | `hsl(199, 100%, 52%)` | Gradient end, highlights, links |
| Deep Navy | `#0B1F3B` | `hsl(222, 75%, 14%)` | Sidebar, page headers, dark backgrounds, navigation |
| Action Orange | `#F97316` | `hsl(25, 95%, 53%)` | **Warnings only** — never success, never primary |

### 2.2 Hard Rules

The palette discipline is the single most important load-bearing rule in the system, and it is the rule that designers and frontend engineers most frequently want to break. The rules:

- The **blue gradient** (`#0A5ED7` → `#0BB3FF`) carries every primary action, every success state, and every main call-to-action. Primary buttons, "Save" actions, completed-state badges, and live KPI green flags all use the gradient.
- **Deep navy** carries navigation, page headers, and dark surfaces. The sidebar, the page-title bar, and the application chrome are all deep navy.
- **Action orange** is reserved exclusively for warnings, cautions, and pending states. A pending invoice badge, a "Required action" banner, and a "Stock running low" indicator are all orange.
- **Orange is never used for success or primary actions.** This rule exists because orange + green/blue success in the same screen creates a visual ambiguity that the platform refuses to ship.

### 2.3 Why This Restraint Matters

The discipline pays off in two places. First, it gives the platform a consistent visual identity across 235+ screens — every screen looks like part of the same product, not a federation of independently designed modules. Second, it makes the warning colour informationally meaningful: when orange appears, the user knows something requires attention. If orange were also used for success, the signal would be diluted to noise.

---

## 3. CSS Variables & Theme Architecture

### 3.1 The Root Variables

The CSS variables that define the theme live in `client/src/index.css`. They are declared in HSL form so that white-label tenants can tweak hue independently of saturation and lightness:

```css
:root {
  --background: hsl(222, 84%, 5%);       /* Deep navy background */
  --foreground: hsl(210, 40%, 98%);      /* Near-white text */
  --card: hsl(222, 60%, 9%);             /* Card surfaces */
  --card-foreground: hsl(210, 40%, 98%);
  --primary: hsl(217, 91%, 60%);         /* Brand blue */
  --primary-foreground: hsl(0, 0%, 100%);
  --secondary: hsl(222, 47%, 15%);       /* Secondary surfaces */
  --muted: hsl(222, 47%, 15%);
  --accent: hsl(217, 91%, 60%);          /* Accent blue */
  --destructive: hsl(0, 62%, 54%);       /* Error red */
  --border: hsl(222, 47%, 20%);          /* Border colour */
  --warning: hsl(25, 95%, 53%);          /* Orange warning (#F97316) */
}
```

### 3.2 The Theming Contract

Every component in the platform consumes colour through these variables, never through hard-coded hex values. This is the contract that makes white-labelling possible without modifying any component code. A tenant who wants their own brand colours overrides the variables at the root via `loadTenantTheme()` — that function lives in `client/src/lib/themeLoader.ts` and is called during application bootstrap once the tenant identifier has been resolved.

### 3.3 Theme Modes

Three theme modes are supported: **Light**, **Dark**, and **System** (auto-detected from the OS preference). The user preference is stored in `localStorage` under the key `theme-preference` and applied before the first render to avoid flash-of-unstyled-content. The default for unconfigured users is Dark — the platform is dark-first by design.

---

## 4. Typography (Latin & Arabic RTL)

### 4.1 Latin Stack

```
'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif
```

Inter is chosen for its excellent legibility at small sizes and its broad weight range. The system-font fallback chain matches the host operating system if Inter has not loaded, ensuring text never renders in serif.

### 4.2 Arabic Stack

When the user's language is Arabic (or the language detector resolves to Arabic), the stack switches:

```
'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif
```

Simultaneously the document direction is set to `rtl` and `text-align: right` is applied globally. All flex and grid layouts mirror automatically; icons that imply directionality (back / forward chevrons, "next" arrows, breadcrumb separators) flip via Tailwind's `rtl:` variants.

### 4.3 The Seven-Step Type Scale

The platform's blessed type scale is intentionally small. Only seven combinations of class and weight are allowed for general use; any other combination is a violation that must be either avoided or justified in code review.

| Class | Size | Weight | Usage |
|---|---|---|---|
| `text-3xl font-bold` | 30 px | 700 | Page titles |
| `text-2xl font-bold` | 24 px | 700 | Section headers |
| `text-xl font-semibold` | 20 px | 600 | Card titles |
| `text-lg font-medium` | 18 px | 500 | Sub-headers |
| `text-base` | 16 px | 400 | Body text |
| `text-sm` | 14 px | 400 | Secondary text |
| `text-xs` | 12 px | 400 | Labels, captions |

### 4.4 Roadmap Languages

The current shipping languages are English and Arabic. The roadmap adds Urdu, Hindi, Tagalog, Bengali, and Indonesian to cover the South-Asian workforce typical in Gulf garages, bringing the total to seven supported languages. Each new language inherits the same type scale; the only per-language work is the font stack and the translation keys.

---

## 5. The 4 px Spacing System

### 5.1 The Tailwind Base

SalisAuto's spacing system is Tailwind's 4 px base scale and nothing else. Every padding, margin, and gap in the platform pulls from this scale, and only six tokens are blessed for general use:

| Token | Value | Usage |
|---|---|---|
| `p-1` | 4 px | Tight internal padding (badge interior, icon-only button) |
| `p-2` | 8 px | Small component padding (compact buttons, dense list items) |
| `p-4` | 16 px | Standard card padding |
| `p-6` | 24 px | Page section padding |
| `p-8` | 32 px | Large section spacing (between major page regions) |
| `gap-4` | 16 px | Standard grid gap |
| `gap-6` | 24 px | Card-grid gap |

### 5.2 Why Discipline Matters

Spacing discipline produces a visual rhythm that makes the platform feel cohesive across 235+ screens. The temptation in any large product is to reach for "just one pixel more" — `p-5`, `pt-7`, custom margins. The system explicitly rejects this temptation; if a layout needs more breathing room, the answer is `p-6` (24 px) or `p-8` (32 px), not a custom value.

### 5.3 Standard Layout Rhythm

The defaults that emerge from disciplined use of the spacing tokens:

- A standard card has `p-4` (16 px) interior padding.
- A page section header sits on `p-6` (24 px) page-side padding.
- A grid of KPI cards uses `gap-6` (24 px) gap.
- A form's field rows use `gap-4` (16 px).
- Page-level vertical rhythm is enforced through `p-8` (32 px) between major sections.

---

## 6. The Component Library (shadcn/ui + Radix)

### 6.1 The Stack

The component library is built on **React 18 + shadcn/ui + Radix UI primitives**, all TypeScript with full type safety. Base components live at `client/src/components/ui/`. shadcn/ui provides the visual style and the integration with Tailwind; Radix provides the accessibility primitives (keyboard handling, focus management, ARIA wiring); React 18's concurrent features back the loading states and transitions.

### 6.2 The 33 Base Components

| Component | File | Purpose |
|---|---|---|
| Button | `button.tsx` | All clickable actions |
| Card | `card.tsx` | Content containers |
| Dialog | `dialog.tsx` | Modal overlays |
| Form | `form.tsx` | Form wrapper with validation |
| Input | `input.tsx` | Text inputs |
| Label | `label.tsx` | Form labels |
| Select | `select.tsx` | Dropdown selects |
| Table | `table.tsx` | Data tables |
| Badge | `badge.tsx` | Status indicators |
| Tabs | `tabs.tsx` | Tab navigation |
| Toast / Toaster | `toast.tsx` / `toaster.tsx` | Notifications |
| Tooltip | `tooltip.tsx` | Hover tooltips |
| Progress | `progress.tsx` | Progress bars |
| Slider | `slider.tsx` | Range sliders |
| Switch | `switch.tsx` | Toggle switches |
| Checkbox | `checkbox.tsx` | Checkbox inputs |
| RadioGroup | `radio-group.tsx` | Radio button groups |
| Textarea | `textarea.tsx` | Multi-line text |
| Separator | `separator.tsx` | Visual dividers |
| Avatar | `avatar.tsx` | User avatars |
| Alert | `alert.tsx` | Inline alerts |
| AlertDialog | `alert-dialog.tsx` | Destructive confirmations |
| Sheet | `sheet.tsx` | Side drawers |
| Popover | `popover.tsx` | Floating content |
| DropdownMenu | `dropdown-menu.tsx` | Context menus |
| Command | `command.tsx` | Command palette (Ctrl+K) |
| Calendar | `calendar.tsx` | Date pickers |
| ScrollArea | `scroll-area.tsx` | Custom scrollbars |
| Skeleton | `skeleton.tsx` | Loading placeholders |
| Collapsible | `collapsible.tsx` | Expandable sections |
| Accordion | `accordion.tsx` | FAQ-style sections |

### 6.3 Domain Components

In addition to the 33 base components, the platform ships a layer of custom domain components that are reused across modules:

- **PageHeader** — title + optional icon + description + right-aligned actions
- **EmptyState** — Skeleton + helpful copy + primary CTA, used everywhere a list could be empty
- **DataTable** — sortable, filterable, paginated table built on shadcn `Table`
- **FilterBar** — composable filter chips with state persistence
- **DateRangePicker** — twin-calendar range selector with quick presets
- **BarcodeScanner** — camera-based scanner used in inventory and job-card flows
- **QRScanner** — QR-specific variant (separate UI affordances)
- **SignaturePad** — touch-friendly signature capture for customer approval
- **MediaUpload** — drag-and-drop with progress, used for damage photos and documents
- **MediaGallery** — viewer for the captured media on a job card
- **LanguageSwitcher** — EN / AR toggle in the header
- **ThemeToggle** — Light / Dark / System toggle in the header
- **NotificationBell** — global notification surface in the header
- **GlobalSearch** — global search shortcut (and the entry point for Ctrl+K)

---

## 7. Page Archetype Layouts

### 7.1 The Seven Archetypes

The platform ships seven Page Archetype Wrappers in `client/src/components/layouts/`. Every one of the 235+ screens is built on top of exactly one of these archetypes. This produces the strong consistency that the design system promises.

| Archetype | Purpose | Typical content |
|---|---|---|
| `StandardPageLayout` | The canonical archetype — page header with optional icon, description, and right-aligned actions slot wrapping arbitrary content | Detail pages, hub pages |
| `StandardTablePage` | Data-table pages with CRUD, filters, pagination | Customer list, vehicle list, inventory |
| `DashboardPage` | KPI cards + Recharts visualisations | Main dashboard, accounting dashboard, BI dashboard |
| `FormPage` | Form-centric pages using react-hook-form + Zod | Create / edit invoice, customer, vehicle |
| `AnalyticsPage` | Chart-heavy with date-range filters | Reports, performance views |
| `MobileCardPage` | Touch-optimised card lists | Mobile portals, customer-app screens |
| `TabsPageLayout` | Multi-section entities with tabbed navigation | The 10 core accounting modules each use this |

### 7.2 The Canonical Archetype

`StandardPageLayout` is the most-used archetype and the one to study to understand the conventions:

```ts
interface StandardPageLayoutProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}
```

The header pattern is consistent across every page: title on the left at `text-3xl font-bold`, optional icon to the left of the title, optional description in `text-sm` muted-foreground below the title, and a right-aligned slot for page-level actions (a "Create" button, an export action, a filter trigger). This pattern is what makes a user moving between modules — say, from Job Cards to Inventory — instantly orient: the title is always in the same place, the actions are always in the same place, the chrome is always the same.

---

## 8. Portal Layouts

### 8.1 The Eight Portal Layouts

In addition to the seven page archetypes, the platform ships specialised Portal Layouts that wrap the archetypes for specific audiences. The portal determines the navigation shell (sidebar contents, header actions, mobile breakpoints) while the page archetype determines the content area.

| Portal Layout | Used by |
|---|---|
| `Layout` (main) | Default — the main sidebar UI for staff |
| `TechnicianLayout` | `/technician-portal/*` |
| `PurchaseAgentLayout` | `/purchase-agent/*` |
| `ClientLayout` | `/client/*` |
| `CustomerPortalLayout` | `/portal/*` |
| `CustomerMobileLayout` | `/customer-app/*` |
| `TechnicianMobileLayout` | `/technician-app/*` |
| `PartsNetworkLayout` | `/parts-network/*` |

### 8.2 The Main `Layout`

The default `Layout.tsx` (in `client/src/components/Layout.tsx`) is the most-used layout in the platform. It ships with:

- A resizable sidebar (drag handle, range 200–400 px, default 280 px)
- 18 workflow-based navigation groups
- Role-based filtering via `roleNavigationMap` — items the current user cannot access are hidden
- Language toggle (Arabic / English) in the header
- User avatar with a dropdown menu (profile, settings, logout)
- A notification bell wired to the WebSocket notification feed

### 8.3 Mobile-Specific Layouts

The two mobile layouts — `CustomerMobileLayout` and `TechnicianMobileLayout` — drop the sidebar entirely in favour of a bottom tab bar, increase touch-target sizes to a minimum of 44 px, and replace hover-driven affordances with explicit touch actions. They are used by the Phase 11 PWAs as well as by the Phase 8 React Native apps' web views.

---

## 9. Recurring Patterns & Command Palette

### 9.1 The Pattern Library

Seven recurring patterns appear across every module, and treating them as named patterns rather than ad-hoc designs is how the system maintains consistency.

- **Quick Actions / Command Palette (Ctrl+K).** Opens a shadcn `Command` overlay for fast page-jump and action search. Exposes 19 named actions across the Core / Smart / Portal categories.
- **Status badges.** `Badge` variants for the job-card lifecycle (Draft → Pending → In Progress → QC → Ready → Completed), plus lifecycle indicators for invoices, appointments, and inventory.
- **Empty states.** Whenever a list could be empty, the empty state is Skeleton + helpful copy + primary CTA. The CTA labels are intentionally action-led ("Add your first customer", "Create a job card").
- **Confirmation flows.** `AlertDialog` for any destructive action — delete, void, cancel. The destructive action is always the right button, never the left.
- **Side drawers.** `Sheet` for create/edit forms that do not need a full page. The drawer slides in from the right (or from the left in RTL).
- **Toast notifications.** Success / Error / Info via `Toaster` mounted in the root layout. Success toasts auto-dismiss after 3 seconds; errors require user dismissal.
- **Form validation.** `Form` wrapper with Zod schemas; inline error states under each input; the submit button is disabled until validation passes.

### 9.2 The 19 Named Quick Actions

The command palette catalogue surfaces 19 named actions on Ctrl+K, organised into three categories:

- **Core** — Create Customer, Create Vehicle, Create Job Card, Create Invoice, Create Appointment, Find Customer, Find Vehicle, Find Job Card.
- **Smart** — Smart Assignment, Smart Parts Recommendation, AI Service Advisor, AI Chatbot, Voice Commands, Predictive Maintenance.
- **Portal** — Open Customer Portal, Open Technician Portal, Open Manager Dashboard, Open Accounting, Open Parts Network.

The catalogue is the discoverable shortcut surface for power users who want to bypass the navigation tree.

### 9.3 The `data-testid` Convention

QA automation relies on a consistent `data-testid` naming pattern:

- Interactive elements: `{action}-{target}` — e.g. `button-submit`, `input-email`, `select-vehicle`.
- Display elements: `{type}-{content}` — e.g. `text-total-amount`, `badge-status`.
- Dynamic elements: `{type}-{description}-{id}` — e.g. `row-customer-1234`, `card-job-3402`.

This convention makes Playwright and Cypress tests stable across UI changes; the testids do not change when the visual design does.

---

## 10. The 345 Screens & Screenshot Catalogue

### 10.1 The Documentation Coverage

The platform documents **345 README files** under `Screen_Docs/`, covering **235 distinct screen numbers**. The gap exists because some sections received both old-style numbered READMEs (`001-Dashboard-Home.README.md`) and new-style ones (`01-dashboard.README.md`), and a handful of screens have versioned variants. The Screen_Docs folder is a superset; the canonical narrative for each navigation-group block lives in the **16 thematic section docs** named `01-dashboard-overview.md` through `18-settings-system.md`.

### 10.2 The Three Reference Indexes

UI specifications are split across three complementary references:

- **`UI_SCREENS_REFERENCE.md`** — a tighter index of "174+ UI screens" organised by functional category with route descriptions. Used as the quick reference for engineering.
- **`component-map.md`** — a code-level map showing exactly which `Layout` / page archetype wraps each page. Used to answer "where does this UI live in the code?"
- **`ui-coverage-checklist.md`** — a QA matrix tracking the per-route dark/light theme verification status as one of three states (verified, in progress, queued). Used to drive the visual-regression test plan.

### 10.3 The Flat Index

The flat `SCREEN_INDEX.md` exposes title, purpose, role, navigation path, and source file for all 345 screens. This is the index used when someone needs to look up a specific screen by name or URL pattern.

### 10.4 The Screenshot Sets

Visual references in `Screenshots/` are split into three sets totalling **520 screenshots**:

| Set | Count | Description |
|---|---|---|
| `GUI_Screenshots/` | 210 | Production GUI screenshots (light theme) |
| `UIUX_Darkmood/` | 205 | Dark-mode design screenshots |
| `Old_Design/` | 105 | Legacy designs (pre-v14 redesign) |

Each screenshot filename matches the corresponding screen number (`001-Dashboard.png`, `002-MainDashboard.png`, etc.) so that the cross-reference between the SCREEN_INDEX, the Screen_Docs READMEs, and the screenshots is mechanically clean.

### 10.5 The 18 Navigation Groups

The screen catalogue maps onto the platform's 18 workflow-based navigation groups:

| Group | Screens | Title |
|---|---|---|
| 01 | 001–003 | Dashboard & Overview |
| 02 | 004–011 | Customer Management & CRM |
| 03 | 012–018 | Appointments & Scheduling |
| 04 | 019–028 | Vehicle Management |
| 05 | 029–040 | Diagnostics & OBD |
| 06 | 041–046 | Job Cards & Service Execution |
| 07 | 047–052 | Estimates & Invoices |
| 08 | 053–056 | Payments |
| 09 | 057–078 | Inventory & Parts |
| 10 | 090–126 | Portals & Mobile Applications |
| 11 | 127–134 | Reports & Analytics |
| 12 | 135–144 | Team & HR Management |
| 13 | 145–161 | Accounting & Finance |
| 14 | 162–172 | Marketing & Communication |
| 15 | 173–185 | Compliance & Safety |
| 16 | 186–192 | AI & Automation |
| 17 | 193–218 | Emerging Technologies |
| 18 | 219–235 | Settings & System |

---

## 11. Accessibility (WCAG 2.1 AA)

### 11.1 The Platform-Wide Target

**WCAG 2.1 AA** is the platform-wide accessibility target. This is not an aspiration on the roadmap; it is the bar that every shipping screen is held to. The four pillars of AA compliance map onto specific design-system mandates:

- **Perceivable.** Colour contrast is verified against the dark-navy background for every text-on-background pairing. Icon-only buttons carry an ARIA label describing the action. Non-text content has text alternatives.
- **Operable.** All interactive elements receive keyboard focus rings. Tab order follows the visual order. Skip links carry keyboard users past the navigation block.
- **Understandable.** Form errors are announced inline under each input. Page titles are unique. Language attributes are set on the document root.
- **Robust.** Components are built on Radix primitives that ship with correct ARIA wiring; custom components inherit that wiring rather than reimplementing it.

### 11.2 Practical Implementation

The concrete checks that the QA team runs on every screen:

- Keyboard navigation completes the screen's primary task without a mouse.
- Tab order matches visual reading order (left-to-right top-to-bottom, mirrored under RTL).
- All icon-only buttons have an `aria-label` attribute.
- All form inputs are paired with a visible `Label` (or `aria-labelledby`).
- All images carry `alt` text.
- Colour contrast on text-on-background pairings is ≥ 4.5:1 for body text and ≥ 3:1 for large text.
- The skip-to-main-content link is present and reachable on the first tab from a fresh page load.
- Screen-reader testing on macOS VoiceOver and NVDA produces a sensible reading order.

### 11.3 Focus Management

Focus management is a place where Radix earns its keep. Dialogs trap focus on open and restore it on close. Dropdowns and popovers route arrow-key navigation correctly. The command palette (Ctrl+K) handles type-to-filter and arrow-to-select without any custom JavaScript in the consuming component.

---

## 12. White-Label Theming

### 12.1 The Theming Contract

White-label theming is enabled through the CSS variable contract described in Section 3. A tenant's brand is expressed as a set of variable overrides, which are loaded at application bootstrap by `loadTenantTheme()` in `client/src/lib/themeLoader.ts`. The function takes the tenant identifier (resolved from the subdomain or the authenticated user's tenant assignment), fetches the tenant's theme record, and applies the overrides as inline style on the document root.

### 12.2 What Tenants Can Override

The tenant theme can override:

- Every CSS colour variable (background, foreground, card, primary, secondary, accent, destructive, border, warning).
- The logo asset — the tenant can provide their own logo URL.
- The fav-icon — the tenant can provide their own favicon.
- The default theme mode (Light / Dark / System) for new users.

What tenants cannot override:

- The component library itself — the components remain the shadcn/ui implementation.
- The type scale — the seven blessed scale steps are immutable.
- The spacing tokens — the Tailwind 4 px scale is immutable.
- The page archetypes and portal layouts — the structural design system is immutable.

### 12.3 Why This Matters

This separation is what makes white-labelling tractable. A new tenant's brand goes live by editing a database record — no code change, no deployment, no per-tenant build. At the same time, the platform retains a coherent UX across tenants because the structure (layouts, components, type, spacing, accessibility) is invariant. A tenant can repaint the platform but they cannot redesign it.

### 12.4 Multi-Tenant Implementation

The tenant resolution flow:

```
User loads URL
       │
       ▼
Resolve tenant from subdomain or path
       │
       ▼
loadTenantTheme(tenantId)
       │
       ▼
Fetch theme record from API
       │
       ▼
Apply CSS variable overrides on document root
Apply logo asset URL
Apply favicon URL
       │
       ▼
Render the application with the tenant's theme live
```

---

## 13. Cross-References

- **Topic 04 — Platform Architecture.** Describes the React + Vite + TypeScript + Tailwind stack on which the design system sits.
- **Topic 09 — Saudi Localization.** Covers the Arabic RTL implementation in operational depth, the IBM Plex Arabic font choice, and the bilingual translation key catalogue.
- **Topic 11 — Mobile Apps.** Documents the React Native and PWA mobile experiences that consume the same design-system tokens.
- **Topic 19 — White-Label / Multi-Tenant.** Goes deeper into the theming and branding mechanics described in Section 12.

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

- `_ORGANIZED/product_features/ui_design_system_and_components.md` — Master design system reference (palette, CSS variables, typography, spacing, components, layouts, patterns, accessibility, code paths).
- `_ORGANIZED/ui_screens/ui_screens_overview.md` — Master screen catalogue (345 README files, 235 screen numbers, 520 screenshots, 18 navigation groups).
- `_ORGANIZED/ui_screens/screen_index.md` — Flat index of all 345 screens with title / purpose / role / navigation.

## Audiences

- **UI / UX designers** — for the palette discipline, the type scale, the spacing tokens, and the seven page archetypes.
- **Frontend engineering** — for the component library inventory, the layout wrappers, the CSS variable contract, the `data-testid` convention.
- **QA automation team** — for the testid pattern, the accessibility checklist, the visual-regression coverage matrix.
- **White-label / tenant onboarding** — for the theming contract, what tenants can override, and how `loadTenantTheme()` works at bootstrap.
