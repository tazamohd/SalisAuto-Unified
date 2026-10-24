# Productivity And Power User Features

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/productivity_and_power_user_features_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 03 Devops Engineering angle in depth._

## Executive summary

SALIS AUTO is engineered keyboard-first. The Quick Actions / Command Palette, invoked with `Ctrl+K` on Windows and Linux or `Cmd+K` on macOS, gives one-keystroke access to 19 named actions split across three categories: Core Operations (8 actions), Smart and AI Features (6 actions), and Customer Portal navigation (5 actions). The palette is implemented as a shadcn `Command` component with fuzzy-keyword matching, recently-used surfacing in the empty state, and full keyboard navigation (Arrow Up/Down to traverse, Enter to execute, Escape to close). Beyond the palette, every page exposes its own context-specific shortcuts behind a `?` help overlay — for example, `N` for new on the customers list and `/` to focus the search box. A separate voice surface provides hands-free shop-floor operation: the `/voice-commands` route configures six baseline commands ("New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status"), and the `/voice-command-interface` route runs continuous voice sessions for technicians with greasy hands. Multi-tab interfaces are provided by the shared `TabsPageLayout` component used across every module. List views are 

## 1. Theme 03 Devops Engineering - regulatory and policy context

This document expands every productivity feature into reference form, with the full action catalogue, the voice command pipeline, the multi-tab patterns, and a worked example of the keyboard-first power-user flow. [The Command Palette](#1-the-command-palette) 2. [Quick Actions Catalogue (19 Total)](#2-quick-actions-catalogue-19-total) 3. [Global and Per-Screen Keyboard Shortcuts](#3-global-and-per-screen-keyboard-shortcuts) 4.

## 2. Source-document key facts

[Voice Commands for Hands-Free Operation](#4-voice-commands-for-hands-free-operation) 5. [Multi-Tab Workspaces (TabsPageLayout)](#5-multi-tab-workspaces-tabspagelayout) 6. [Bulk Operations and Saved Searches](#6-bulk-operations-and-saved-searches) 7. [Custom Dashboards and Reports](#7-custom-dashboards-and-reports) 8.

## 3. Technical surface area

[Worked Power-User Flow](#8-worked-power-user-flow) --- `Ctrl+K` (on Windows and Linux) or `Cmd+K` (on macOS) opens the Command Palette as a centred overlay above the current page. The palette is built on the shadcn `Command` primitive (which in turn wraps `cmdk`) and supports the standard palette interaction model: | Key | Action | |---|---| | `Ctrl+K` / `Cmd+K` | Open the palette | | `Escape` | Close the palette (or close any open modal) | | `Enter` | Execute the highlighted action | | `Arrow Up` / `Arrow Down` | Navigate the result list | | Any printable character | Filter results by fuzzy keyword match | The palette is the single most heavily-used productivity feature in the platform. A trained power user typically opens the palette 50-100 times per shift. Each registered action carries three discoverability fields: an icon (from the Lucide icon set — `Wrench`, `Calendar`, `Users`, `FileText`, `Car`, `UserCog`, `ShoppingCart`, `Receipt`, `Brain`, `Sparkles`, `Package`, `Shield`, `TrendingUp`, `Zap`), a destination route path, and a list of keywords for fuzzy match.

## 4. Operational workflows

Typing any subsequence of an action's keywords highlights the top match. For example, typing `jc` matches "**J**ob **C**ard"; typing `sjm` matches "**S**mart **J**ob Assign**m**ent". The fuzzy match algorithm is rank-by-keyword-distance, with exact prefix matches scoring highest. When the palette is opened with no query text, the empty state surfaces the most recently used actions at the top.

## 5. Compliance and audit posture

Frequent operations — typically "New Job Card", "Customer Lookup", "Schedule Appointment" — collapse to two keystrokes: `Ctrl+K` plus `Enter`. The recently-used list is persisted per user, not per session, so it survives logout. The implementation lives in the shared UI Design System under "Recurring UI Patterns — Command palette". The component is registered globally in the application layout shell and listens for the platform-appropriate hotkey via a `useEffect` keyboard listener.

## 6. Risk and exposure analysis

Action registrations are declared in a single `quickActions.ts` config file: ```typescript export const quickActions: QuickAction[] = [ { id: 'new-job-card', label: 'New Job Card', icon: Wrench, path: '/job-cards/new', keywords: ['job', 'card', 'new', 'create', 'service'], category: 'core', }, // ... ]; ``` Adding a new action requires only adding to this list — the palette picks it up automatically. --- The 19 Quick Actions split across three categories. The eight Core Operations actions are the daily-driver shortcuts used by receptionists, service advisors, and managers.

## 7. Stakeholder map

| Action | Icon | Path | Keywords | |---|---|---|---| | New Job Card | Wrench | `/job-cards/new` | job, card, new, create, service | | Schedule Appointment | Calendar | `/appointments` | appointment, schedule, booking, calendar | | Customer Lookup | Users | `/customers` | customer, lookup, search, client | | Invoice Management | FileText | `/invoices` | invoice, billing, payment, receipt | | Vehicle Registry | Car | `/vehicles` | vehicle, car, registry, lookup | | Staff Management | UserCog | `/users` | staff, user, employee, team | | Parts Inventory | ShoppingCart | `/inventory` | parts, inventory, stock, supplies | | Billing & Receipts | Receipt | `/billing` | billing, receipt, payment, transaction | The Core Operations actions are sequenced to map to the operational workflow: a customer calls (Customer Lookup), books a service (Schedule Appointment), arrives and gets a job card (New Job Card), the technician requests parts (Parts Inventory), and the service completes with an invoice and payment (Invoice Management → Billing & Receipts). The six Smart and AI Features actions surface the AI hub via the same palette interaction, ensuring AI features are discoverable to power users without forcing them through a separate menu. | Action | Icon | Path | Keywords | |---|---|---|---| | Smart Job Assignment | Brain | `/smart-job-assignment` | smart, ai, job, assignment, technician, auto | | Smart Parts Recommendations | Sparkles | `/smart-parts-recommendations` | smart, ai, parts, recommendation, suggest | | Smart Parts Recommender | Package | `/smart-parts-recommender` | smart, parts, recommender, match, suggest, inventory | | Smart Damage Assessment | Shield | `/smart-damage-assessment` | smart, ai, damage, assessment, analysis, vehicle, inspection | | Smart Inventory Forecasting | TrendingUp | `/smart-inventory-forecasting` | smart, ai, inventory, forecast, prediction, demand, stock | | Smart Contracts | Zap | `/smart-contracts` | smart, contracts, blockchain, agreement, service, digital | The two parts-related actions ("Smart Parts Recommendations" and "Smart Parts Recommender") are distinct features in the catalogue — the first is the AI-driven recommendation list shown inline on a job card, the second is the standalone matcher tool that takes a vehicle and returns recommended parts. The Master Plan flagged these two as candidates for consolidation (Phase 4 §4.3), but as of v14 they remain separate routes.

## 8. Implementation checklist

The five Customer Portal actions are shortcuts to the customer-facing portal entry points. These are used by service advisors who need to demonstrate the customer view, by quality-assurance staff verifying the customer flow, and (less often) by Premium-tier customer-success teams supporting customers directly. | Action | Icon | Path | Keywords | |---|---|---|---| | Customer Portal Dashboard | Layout | `/portal/dashboard` | portal, customer, dashboard, client | | Client Home | Home | `/client` | client, customer, home, portal | | Client Appointments | Calendar | `/client/appointments` | client, appointment, portal, booking | | Client Vehicles | Car | `/client/vehicles` | client, vehicles, my, garage | | Client Invoices | FileText | `/client/invoices` | client, invoices, billing, payment | (The original `42-KEYBOARD_SHORTCUTS_GUIDE.md` archive catalogues the precise five with full keyword sets; the table above reproduces the intent.) ``` +----------------------------+---------+ | Category | Count | +----------------------------+---------+ | Core Operations | 8 | | Smart and AI Features | 6 | | Customer Portal Navigation | 5 | | TOTAL | 19 | +----------------------------+---------+ ``` The distribution intentionally favours core operations to ensure the first impression of the palette is "this is for daily work" rather than "this is for AI demos". --- Five global keyboard shortcuts apply on every page: | Shortcut | Action | |---|---| | `Ctrl+K` / `Cmd+K` | Open the Command Palette | | `Escape` | Close any open modal, dialog, or palette | | `Enter` | Execute the selected Quick Action (when palette open) | | `Arrow Up` / `Arrow Down` | Navigate the Quick Actions list (when palette open) | | `?` | Open the per-page help overlay showing per-screen shortcuts | The `?` overlay is the discovery mechanism for per-screen shortcuts.

## 9. KPIs and observability

Pressing `?` on any page surfaces a modal listing the keyboard shortcuts active on that specific page, with brief descriptions. Per-screen shortcuts follow a small set of conventions to keep the user's mental model consistent: | Shortcut | Convention | |---|---| | `N` | New (create) — on list views | | `/` | Focus the search box — on list views with search | | `E` | Edit — when a row is selected | | `D` | Delete — when a row is selected | | `Space` | Toggle selection — when a row is highlighted | | `Shift+Space` | Toggle selection in range — for multi-select | | `Ctrl+A` | Select all visible — on list views | | `Ctrl+Shift+A` | Select all (across pagination) — on list views | | `Ctrl+S` | Save — on form views | | `Ctrl+Enter` | Submit form — on form views | | `1`-`9` | Switch to the Nth tab — on multi-tab pages | These conventions are documented in the per-page `?` overlay; users can rely on the conventions without memorising the full per-page table. The customers list page (`/customers`) surfaces six shortcuts behind `?`: | Shortcut | Action | |---|---| | `N` | Create a new customer | | `/` | Focus the search box | | `E` | Edit the selected customer | | `D` | Delete the selected customer | | `Enter` | Open the selected customer's detail view | | `Space` | Toggle selection | A receptionist taking a phone call from a returning customer can run the entire workflow with the keyboard: `Ctrl+K` → `cu` (selects "Customer Lookup") → `Enter` → `/` (focuses search) → type the customer's name → `Enter` (opens the detail view) → click into vehicle to begin the job-card flow. The platform shortcuts respect platform conventions: `Ctrl` on Windows and Linux, `Cmd` on macOS.

## 10. Roadmap and open questions

The implementation detects the platform via `navigator.platform` and adjusts the help-overlay text accordingly. Touch-screen kiosks (the `/kiosk` route) deliberately disable keyboard shortcuts to avoid surprises on a touch-first interface. All keyboard shortcuts are layered on top of native browser focus management — they extend the experience for power users without disabling the standard tab-and-enter flow for accessibility users. The Command Palette is announced as a dialog to assistive technologies.

## Practical use cases

1. **Theme 03 Devops Engineering compliance review** - Use this expansion to brief auditors and regulators on the Productivity And Power User Features surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Productivity And Power User Features module's Theme 03 Devops Engineering angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Productivity And Power User Features architecture from a Theme 03 Devops Engineering lens.

## Related topics

- Brief and full-topic counterparts for `Productivity And Power User Features` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_03_devops_engineering`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`.

## Sources

- `_ORGANIZED/overview/productivity_and_power_user_features_v3.md`

## Audiences

- Compliance officers and theme 03 devops engineering subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
