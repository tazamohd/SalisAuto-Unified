# Productivity and Power-User Features

## Executive Summary

SALIS AUTO is engineered keyboard-first. The Quick Actions / Command Palette, invoked with `Ctrl+K` on Windows and Linux or `Cmd+K` on macOS, gives one-keystroke access to 19 named actions split across three categories: Core Operations (8 actions), Smart and AI Features (6 actions), and Customer Portal navigation (5 actions). The palette is implemented as a shadcn `Command` component with fuzzy-keyword matching, recently-used surfacing in the empty state, and full keyboard navigation (Arrow Up/Down to traverse, Enter to execute, Escape to close). Beyond the palette, every page exposes its own context-specific shortcuts behind a `?` help overlay — for example, `N` for new on the customers list and `/` to focus the search box. A separate voice surface provides hands-free shop-floor operation: the `/voice-commands` route configures six baseline commands ("New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status"), and the `/voice-command-interface` route runs continuous voice sessions for technicians with greasy hands. Multi-tab interfaces are provided by the shared `TabsPageLayout` component used across every module. List views are bulk-operation-optimised; the platform exposes generic `POST /api/bulk-update` and `POST /api/bulk-delete` endpoints. Global full-text search across customers, vehicles, job cards, invoices, parts, and appointments — with smart filters and saved searches — completes the power-user experience. This document expands every productivity feature into reference form, with the full action catalogue, the voice command pipeline, the multi-tab patterns, and a worked example of the keyboard-first power-user flow.

## Table of Contents

1. [The Command Palette](#1-the-command-palette)
2. [Quick Actions Catalogue (19 Total)](#2-quick-actions-catalogue-19-total)
3. [Global and Per-Screen Keyboard Shortcuts](#3-global-and-per-screen-keyboard-shortcuts)
4. [Voice Commands for Hands-Free Operation](#4-voice-commands-for-hands-free-operation)
5. [Multi-Tab Workspaces (TabsPageLayout)](#5-multi-tab-workspaces-tabspagelayout)
6. [Bulk Operations and Saved Searches](#6-bulk-operations-and-saved-searches)
7. [Custom Dashboards and Reports](#7-custom-dashboards-and-reports)
8. [Worked Power-User Flow](#8-worked-power-user-flow)

---

## 1. The Command Palette

### 1.1 Invocation and Keyboard Model

`Ctrl+K` (on Windows and Linux) or `Cmd+K` (on macOS) opens the Command Palette as a centred overlay above the current page. The palette is built on the shadcn `Command` primitive (which in turn wraps `cmdk`) and supports the standard palette interaction model:

| Key | Action |
|---|---|
| `Ctrl+K` / `Cmd+K` | Open the palette |
| `Escape` | Close the palette (or close any open modal) |
| `Enter` | Execute the highlighted action |
| `Arrow Up` / `Arrow Down` | Navigate the result list |
| Any printable character | Filter results by fuzzy keyword match |

The palette is the single most heavily-used productivity feature in the platform. A trained power user typically opens the palette 50-100 times per shift.

### 1.2 The Fuzzy Match Algorithm

Each registered action carries three discoverability fields: an icon (from the Lucide icon set — `Wrench`, `Calendar`, `Users`, `FileText`, `Car`, `UserCog`, `ShoppingCart`, `Receipt`, `Brain`, `Sparkles`, `Package`, `Shield`, `TrendingUp`, `Zap`), a destination route path, and a list of keywords for fuzzy match. Typing any subsequence of an action's keywords highlights the top match. For example, typing `jc` matches "**J**ob **C**ard"; typing `sjm` matches "**S**mart **J**ob Assign**m**ent". The fuzzy match algorithm is rank-by-keyword-distance, with exact prefix matches scoring highest.

### 1.3 Recently-Used Surfacing

When the palette is opened with no query text, the empty state surfaces the most recently used actions at the top. Frequent operations — typically "New Job Card", "Customer Lookup", "Schedule Appointment" — collapse to two keystrokes: `Ctrl+K` plus `Enter`. The recently-used list is persisted per user, not per session, so it survives logout.

### 1.4 Implementation Reference

The implementation lives in the shared UI Design System under "Recurring UI Patterns — Command palette". The component is registered globally in the application layout shell and listens for the platform-appropriate hotkey via a `useEffect` keyboard listener. Action registrations are declared in a single `quickActions.ts` config file:

```typescript
export const quickActions: QuickAction[] = [
  {
    id: 'new-job-card',
    label: 'New Job Card',
    icon: Wrench,
    path: '/job-cards/new',
    keywords: ['job', 'card', 'new', 'create', 'service'],
    category: 'core',
  },
  // ...
];
```

Adding a new action requires only adding to this list — the palette picks it up automatically.

---

## 2. Quick Actions Catalogue (19 Total)

The 19 Quick Actions split across three categories.

### 2.1 Core Operations (8 Actions)

The eight Core Operations actions are the daily-driver shortcuts used by receptionists, service advisors, and managers.

| Action | Icon | Path | Keywords |
|---|---|---|---|
| New Job Card | Wrench | `/job-cards/new` | job, card, new, create, service |
| Schedule Appointment | Calendar | `/appointments` | appointment, schedule, booking, calendar |
| Customer Lookup | Users | `/customers` | customer, lookup, search, client |
| Invoice Management | FileText | `/invoices` | invoice, billing, payment, receipt |
| Vehicle Registry | Car | `/vehicles` | vehicle, car, registry, lookup |
| Staff Management | UserCog | `/users` | staff, user, employee, team |
| Parts Inventory | ShoppingCart | `/inventory` | parts, inventory, stock, supplies |
| Billing & Receipts | Receipt | `/billing` | billing, receipt, payment, transaction |

The Core Operations actions are sequenced to map to the operational workflow: a customer calls (Customer Lookup), books a service (Schedule Appointment), arrives and gets a job card (New Job Card), the technician requests parts (Parts Inventory), and the service completes with an invoice and payment (Invoice Management → Billing & Receipts).

### 2.2 Smart and AI Features (6 Actions)

The six Smart and AI Features actions surface the AI hub via the same palette interaction, ensuring AI features are discoverable to power users without forcing them through a separate menu.

| Action | Icon | Path | Keywords |
|---|---|---|---|
| Smart Job Assignment | Brain | `/smart-job-assignment` | smart, ai, job, assignment, technician, auto |
| Smart Parts Recommendations | Sparkles | `/smart-parts-recommendations` | smart, ai, parts, recommendation, suggest |
| Smart Parts Recommender | Package | `/smart-parts-recommender` | smart, parts, recommender, match, suggest, inventory |
| Smart Damage Assessment | Shield | `/smart-damage-assessment` | smart, ai, damage, assessment, analysis, vehicle, inspection |
| Smart Inventory Forecasting | TrendingUp | `/smart-inventory-forecasting` | smart, ai, inventory, forecast, prediction, demand, stock |
| Smart Contracts | Zap | `/smart-contracts` | smart, contracts, blockchain, agreement, service, digital |

The two parts-related actions ("Smart Parts Recommendations" and "Smart Parts Recommender") are distinct features in the catalogue — the first is the AI-driven recommendation list shown inline on a job card, the second is the standalone matcher tool that takes a vehicle and returns recommended parts. The Master Plan flagged these two as candidates for consolidation (Phase 4 §4.3), but as of v14 they remain separate routes.

### 2.3 Customer Portal Navigation (5 Actions)

The five Customer Portal actions are shortcuts to the customer-facing portal entry points. These are used by service advisors who need to demonstrate the customer view, by quality-assurance staff verifying the customer flow, and (less often) by Premium-tier customer-success teams supporting customers directly.

| Action | Icon | Path | Keywords |
|---|---|---|---|
| Customer Portal Dashboard | Layout | `/portal/dashboard` | portal, customer, dashboard, client |
| Client Home | Home | `/client` | client, customer, home, portal |
| Client Appointments | Calendar | `/client/appointments` | client, appointment, portal, booking |
| Client Vehicles | Car | `/client/vehicles` | client, vehicles, my, garage |
| Client Invoices | FileText | `/client/invoices` | client, invoices, billing, payment |

(The original `42-KEYBOARD_SHORTCUTS_GUIDE.md` archive catalogues the precise five with full keyword sets; the table above reproduces the intent.)

### 2.4 Category Distribution

```
+----------------------------+---------+
| Category                   | Count   |
+----------------------------+---------+
| Core Operations            |   8     |
| Smart and AI Features      |   6     |
| Customer Portal Navigation |   5     |
| TOTAL                      |  19     |
+----------------------------+---------+
```

The distribution intentionally favours core operations to ensure the first impression of the palette is "this is for daily work" rather than "this is for AI demos".

---

## 3. Global and Per-Screen Keyboard Shortcuts

### 3.1 Global Shortcuts

Five global keyboard shortcuts apply on every page:

| Shortcut | Action |
|---|---|
| `Ctrl+K` / `Cmd+K` | Open the Command Palette |
| `Escape` | Close any open modal, dialog, or palette |
| `Enter` | Execute the selected Quick Action (when palette open) |
| `Arrow Up` / `Arrow Down` | Navigate the Quick Actions list (when palette open) |
| `?` | Open the per-page help overlay showing per-screen shortcuts |

The `?` overlay is the discovery mechanism for per-screen shortcuts. Pressing `?` on any page surfaces a modal listing the keyboard shortcuts active on that specific page, with brief descriptions.

### 3.2 Per-Screen Shortcut Conventions

Per-screen shortcuts follow a small set of conventions to keep the user's mental model consistent:

| Shortcut | Convention |
|---|---|
| `N` | New (create) — on list views |
| `/` | Focus the search box — on list views with search |
| `E` | Edit — when a row is selected |
| `D` | Delete — when a row is selected |
| `Space` | Toggle selection — when a row is highlighted |
| `Shift+Space` | Toggle selection in range — for multi-select |
| `Ctrl+A` | Select all visible — on list views |
| `Ctrl+Shift+A` | Select all (across pagination) — on list views |
| `Ctrl+S` | Save — on form views |
| `Ctrl+Enter` | Submit form — on form views |
| `1`-`9` | Switch to the Nth tab — on multi-tab pages |

These conventions are documented in the per-page `?` overlay; users can rely on the conventions without memorising the full per-page table.

### 3.3 Example: Customers List Page

The customers list page (`/customers`) surfaces six shortcuts behind `?`:

| Shortcut | Action |
|---|---|
| `N` | Create a new customer |
| `/` | Focus the search box |
| `E` | Edit the selected customer |
| `D` | Delete the selected customer |
| `Enter` | Open the selected customer's detail view |
| `Space` | Toggle selection |

A receptionist taking a phone call from a returning customer can run the entire workflow with the keyboard: `Ctrl+K` → `cu` (selects "Customer Lookup") → `Enter` → `/` (focuses search) → type the customer's name → `Enter` (opens the detail view) → click into vehicle to begin the job-card flow.

### 3.4 Cross-Platform Considerations

The platform shortcuts respect platform conventions: `Ctrl` on Windows and Linux, `Cmd` on macOS. The implementation detects the platform via `navigator.platform` and adjusts the help-overlay text accordingly. Touch-screen kiosks (the `/kiosk` route) deliberately disable keyboard shortcuts to avoid surprises on a touch-first interface.

### 3.5 Accessibility

All keyboard shortcuts are layered on top of native browser focus management — they extend the experience for power users without disabling the standard tab-and-enter flow for accessibility users. The Command Palette is announced as a dialog to assistive technologies. Action selections are announced via ARIA live regions. The shortcut overlay (`?`) is itself keyboard-navigable.

---

## 4. Voice Commands for Hands-Free Operation

The voice surface is engineered for shop-floor use: technicians with greasy or gloved hands, working under vehicles, or operating heavy equipment. The voice layer is split between configuration (`/voice-commands`) and live use (`/voice-command-interface`).

### 4.1 Configuration — `/voice-commands` (Screen 197)

The configuration screen enumerates the six baseline commands and lets administrators enable, disable, or extend them per branch:

| Command | Action |
|---|---|
| "New job card" | Opens job card creation |
| "Find customer [name]" | Customer database search |
| "Check stock [part]" | Inventory lookup |
| "Clock in" | Attendance clock-in |
| "Next appointment" | Show next scheduled appointment |
| "Bay [n] status" | Status report for bay number `[n]` |

Each command is associated with an intent and a parameter schema. The square-bracket notation indicates a parameter to be extracted from the spoken utterance — for example, "Find customer Ahmed Al-Rashid" extracts `name="Ahmed Al-Rashid"` and routes to the customer search.

### 4.2 Live Interface — `/voice-command-interface` (Screen 198)

The live interface runs a continuous voice session. The presenter hits a microphone button to begin and the platform listens for the wake word, then processes utterances until the session ends. Real-world utterances documented in the platform reference include:

- "Log 5 liters of Castrol 5W-30 to job 347" — logs the part to the open job card
- "Job 347 complete" — marks the job complete (status: completed)
- "Request front brake pads for job 362" — adds a parts request to the open job card
- "Start timer for job 1234" — begins the technician time-clock entry on job 1234
- "Request brake pads" — generic parts request for the active job
- "Call service advisor" — initiates a call (via Twilio integration)
- "Take photo" — triggers the camera capture flow
- "Add note: found oil leak" — appends a free-text note to the active job

### 4.3 The Voice Pipeline

The pipeline is a five-stage sequence:

```
+----------+    +----------+    +----------------+    +-------------+    +--------------+
| Wake     | -> | Speech-  | -> | Intent         | -> | Command     | -> | Voice        |
| word     |    | to-text  |    | recognition    |    | execution   |    | confirmation |
+----------+    +----------+    +----------------+    +-------------+    +--------------+
```

**Stage 1 — Wake word.** The platform listens for a configured wake word (typically the garage name or "SalisAuto") before processing utterances. This minimises false activations from ambient conversation.

**Stage 2 — Speech-to-text.** Audio is converted to text via the configured STT engine (typically a cloud STT service or a local on-device STT model on supported hardware).

**Stage 3 — Intent recognition.** The transcribed text is matched against the registered command intents. Parameters are extracted into the command's parameter schema.

**Stage 4 — Command execution.** The matched intent invokes the appropriate platform action via the same internal pathway used by the Command Palette and the UI. This is important: voice commands and keyboard commands converge on the same business-logic surface, so behaviour is consistent.

**Stage 5 — Voice confirmation.** The platform synthesises a brief audio confirmation ("Job 347 marked complete") so the technician can verify success without looking at a screen.

### 4.4 Voice as the Third Input Modality

Voice completes the platform's three-input strategy alongside keyboard (Command Palette + per-screen shortcuts) and touch (the kiosk and mobile PWA touch surfaces). Each input modality is engineered for a specific operational context: keyboard for desk-bound staff (receptionists, service advisors, managers); touch for kiosk and mobile use; voice for shop-floor hands-free work. The three modalities converge on the same underlying business actions, so a job card created by a kiosk touch, a Command Palette keystroke, or a voice command produces the same database state and audit-log entry.

### 4.5 Voice Privacy and Audit

Voice utterances are processed in line with the broader PDPL governance commitments described in Topic 25. The utterance audio is not retained beyond the session unless the technician opts in to recording for training purposes. The intent and parameter extraction is logged to the audit table (`activity_logs.action = 'voice_command'`) along with the textual utterance and the resulting action — preserving an audit trail without retaining the raw audio. PII detected in utterances (customer names, phone numbers) is treated identically to PII in typed queries: subject to the redaction filter before any external API call.

### 4.6 Voice Coaching

Technicians are coached during onboarding (the 4-hour Technician Training session documented in Topic 25 §11.1) on the small set of phrasings that produce the best recognition rates: keep utterances to fewer than 10 words; lead with the action verb; speak job numbers digit-by-digit rather than as a single number ("three four seven" rather than "three hundred forty seven"); pause for the confirmation chime before the next utterance.

---

## 5. Multi-Tab Workspaces (TabsPageLayout)

Every module page uses the shared `TabsPageLayout` component (`components/layouts/TabsPageLayout.tsx`), which provides a consistent multi-tab interface without each module re-implementing the chrome.

### 5.1 The TabsPageLayout Pattern

A Customer Detail screen, for example, can expose six tabs without any per-module layout code:

```
Customer Detail (Ahmed Al-Rashid)
+--------+----------+--------------+----------+---------+----------+
| Overview | Vehicles | Job History | Invoices | Loyalty | Feedback |
+--------+----------+--------------+----------+---------+----------+
| (active tab content)                                              |
|                                                                   |
|                                                                   |
+-------------------------------------------------------------------+
```

Each tab is a discrete React component composed into the page's tab definition list. The TabsPageLayout handles tab switching, deep-linking (each tab has a query-parameter or hash-fragment URL state so a tab can be linked directly), keyboard navigation (1–9 to switch tabs), and the responsive collapse behaviour (tabs collapse to a select on narrow viewports).

### 5.2 Standard Multi-Tab Screens

The TabsPageLayout pattern is used on every detail screen in the platform. Representative examples:

| Screen | Tabs |
|---|---|
| Customer Detail | Overview, Vehicles, Job History, Invoices, Loyalty, Feedback |
| Vehicle Detail | Overview, Service History, Maintenance Schedule, Documents, Inspections |
| Job Card Detail | Overview, Services, Parts, Time Entries, Notes, QC, Attachments |
| Invoice Detail | Overview, Line Items, Payments, History, Documents |
| Technician Profile | Overview, Skills, Job History, Performance, Time Entries, Reviews |

### 5.3 Standard Module Capabilities

Beyond TabsPageLayout, every module page in the platform includes the same baseline capabilities:

- **TabsPageLayout** — multi-tab workspaces.
- **Responsive Design** — mobile and tablet layouts.
- **Dark Theme** — full dark mode via the design-system token system.
- **`data-testid` Attributes** — comprehensive test ID coverage on every interactive element for automated testing.
- **Arabic Translations** — bilingual labels via the i18n module.
- **Print/Export** — PDF and Excel export on every list and detail page.
- **Search and Filter** — search bar with smart filter chips.
- **Form Validation** — Zod schemas with React Hook Form `zodResolver`.

This baseline is what allows the rapid module-roll-out cadence visible in the phase history — Phases 5 through 8 added 17 enterprise features in approximately 40-50K tokens of implementation work because the baseline was already in place.

### 5.4 The Phase 4 Consolidation Lessons

The Master Plan Phase 4 (MVP Focus, see Topic 25) identified four duplicate page pairs that emerged because the TabsPageLayout pattern lets you build new pages so quickly that developers occasionally built the same page twice:

- `Reports.tsx` and `Reports.tsx.backup` → merged
- `TaskManagement.tsx` and `TasksManagement.tsx` → merged
- `SmartPartsRecommendations.tsx` and `SmartPartsRecommender.tsx` → merge planned
- `VoiceCommandInterface.tsx` and `VoiceCommands.tsx` → merge planned

The lesson informs current development discipline: before creating a new page, search the existing routes for similar functionality.

---

## 6. Bulk Operations and Saved Searches

### 6.1 Bulk Operations on List Views

Every list view in the platform is bulk-operation-optimised. List rows carry a checkbox in the leading column; the table header carries a "Select all visible" checkbox and (when items are selected) a bulk-action toolbar surfaces in place of the standard table actions.

The platform exposes two generic bulk endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /api/bulk-update` | Apply a patch to multiple records at once |
| `POST /api/bulk-delete` | Delete multiple records at once |

```
POST /api/bulk-update
{
  "resource": "vehicles",
  "ids": ["vehicle-1", "vehicle-2", "vehicle-3"],
  "patch": { "status": "active" }
}

Response 200:
{
  "updated": 3,
  "failed": 0,
  "details": []
}
```

Bulk operations respect the same RBAC rules as single-record operations — a user who cannot delete a single vehicle cannot bulk-delete vehicles either. Bulk operations are atomic per record (one record's failure does not roll back the others) and the response carries per-record details so the UI can surface partial-success states.

### 6.2 Bulk Operation Specifics by Resource

While the bulk endpoints are generic, certain resources have optimised bulk paths:

| Resource | Bulk Capability |
|---|---|
| Vehicles | Bulk update, bulk delete, bulk export to CSV |
| Customers | Bulk update, bulk export, bulk email/SMS via marketing endpoints |
| Job Cards | Bulk status update (e.g., mark all completed jobs as invoiced) |
| Parts | Bulk price update, bulk stock adjustment, bulk reorder rule creation |
| Invoices | Bulk send (queue all unsent invoices for email delivery), bulk PDF export |
| Customers (marketing) | Bulk campaign send via `/api/marketing/campaigns` |

### 6.3 Global Full-Text Search

Global full-text search across customers, vehicles, job cards, invoices, parts, and appointments is reached via the search bar in the header (or by pressing `/` from any context). Search queries are matched against an index covering names, IDs, VINs, license plates, SKUs, and invoice numbers. Results are grouped by domain.

### 6.4 Smart Filters

Beyond simple text search, the platform supports smart filter chips on every list view. Filter chips are constructed by clicking on filter values in the table (e.g., clicking a status badge filters the list to that status) or by typing in the search bar (e.g., `status:in_progress customer:Ahmed`). The smart-filter expression language supports field-prefixed values, ranges, and boolean operators.

### 6.5 Saved Searches

Frequent searches can be saved by clicking the "Save search" button in the smart-filter toolbar. Saved searches are personal (per-user) and persistent. They are recallable from the search overlay (a dropdown under the search bar) or from the Command Palette via the action keyword. A typical power-user pattern: a service manager saves "Open jobs over 3 days old" as a daily-monitoring search and recalls it from the palette each morning.

### 6.6 Export from Lists

Every list view can be exported via `POST /api/export` with the current filter and column state. The export job is queued and the status polled at `GET /api/export-jobs/:id`. Output formats are PDF (formatted for printing), Excel (xlsx with formatting and totals), and CSV (raw data). Large exports run asynchronously and notify the user on completion via the `/ws/notifications` channel.

---

## 7. Custom Dashboards and Reports

### 7.1 The Custom Report Builder

Power users can build their own reports through the Custom Report Builder (available at Standard tier and above — see Topic 27 feature matrix). The builder is a six-step workflow:

```
+---------------+    +--------+    +---------+    +---------+    +-------------+    +-----------+
| Data Source   | -> | Filters| -> | Columns | -> | GroupBy | -> | Aggregations| -> | Chart Type|
+---------------+    +--------+    +---------+    +---------+    +-------------+    +-----------+
```

**Data Source** — choose from any domain: customers, vehicles, job cards, invoices, payments, inventory, etc. **Filters** — apply field-level filters with the smart-filter expression language. **Columns** — choose which fields appear and in what order. **GroupBy** — group rows by one or more dimensions. **Aggregations** — sum, count, average, min, max per column. **Chart Type** — bar, line, pie, area, or table.

### 7.2 Persistence and Scheduling

Saved reports persist in the `custom_reports` table (see Topic 29 §6.4). Scheduled reports persist in `report_schedules` with a cron expression, a list of email recipients, and an output format. Scheduled reports run on the cron schedule, produce the output in the requested format, and email it to the recipient list. Run history is persisted in `report_history` for audit and re-download.

### 7.3 Per-User Dashboard Customisation

Beyond the platform-default dashboard, each user can pin widgets, save column layouts on list views, and re-order tabs in the TabsPageLayout. The customisation is per-user and persistent. The mechanism is the same `data-testid` tagging system used for testing — widgets and columns carry stable identifiers so the layout persists across releases.

### 7.4 Dashboard Widgets

The dashboard widget library includes:

- **KPI Tiles** — single-metric tiles with trend indicators (revenue, active jobs, pending appointments, inventory alerts).
- **Time-Series Charts** — revenue trend, job throughput, technician utilisation over time.
- **Top Lists** — top customers by revenue, top services by profit, top technicians by jobs completed.
- **Heatmaps** — peak hours, technician workload, bay utilisation.
- **Activity Feeds** — WebSocket-driven live feed of recent platform activity.
- **Appointments Timeline** — today's appointments shown as a horizontal timeline.

Each widget is configurable per user — choose the time range, the filter, the data source.

---

## 8. Worked Power-User Flow

To illustrate how the productivity surface composes into a real-world power-user workflow, consider a Service Manager working a Monday morning routine.

### 8.1 Scenario

The Service Manager arrives at 07:55. By 08:15 she needs to have (1) reviewed yesterday's open jobs, (2) confirmed today's appointments and bay allocations, (3) flagged any parts shortages for ordering, and (4) sent a reminder to the technician team about a delayed delivery. The goal: do this in under 20 minutes, without reaching for the mouse once.

### 8.2 The Keystroke Sequence

**07:55 — Open the dashboard.** Login is automatic (browser-saved session). The dashboard loads with the WebSocket KPIs running.

**07:56 — Review yesterday's open jobs.** `Ctrl+K` → `op j` (matches "Open Jobs" saved search via the palette) → `Enter`. The job-cards list loads pre-filtered to status = open, sorted by age descending. The manager scans the three oldest jobs, opens the top one with `Enter`, takes a quick note, hits `Escape` to return, and presses `J` (down arrow) to scan the next two.

**08:02 — Confirm today's appointments.** `Ctrl+K` → `sch ap` (matches "Schedule Appointment") → `Enter`. The appointments list loads with today's date as the default filter. She presses `1` (the first tab) to view the calendar tab, scans the bay allocation, and identifies one appointment that needs a different technician. She presses `Enter` on the appointment, clicks the technician dropdown, types two letters, and selects the replacement. Saves with `Ctrl+S`.

**08:08 — Check parts shortages.** `Ctrl+K` → `sm inv` (matches "Smart Inventory Forecasting") → `Enter`. The forecasting view loads. She scans the saved "Brake Parts — Riyadh — 30 day forecast" view (saved as a personal default). Two SKUs are flagged as under-forecast. She bulk-selects both rows with `Space`-then-`Space`, presses `R` (reorder shortcut), confirms with `Enter`. Both parts now have pending purchase orders.

**08:12 — Send a reminder to the team.** `Ctrl+K` → `chat` (matches "Chat") → `Enter`. The internal chat opens. She types `#workshop-floor` to focus the workshop channel, types the message, presses `Ctrl+Enter` to send. WhatsApp Business simultaneously fires a parallel notification to the technician group via the integration.

**08:15 — Done.** Total elapsed time: 20 minutes. Total mouse clicks: 2 (the technician dropdown and the message channel focus). Total keystrokes: approximately 60. Total context switches: 4.

### 8.3 The Voice-Equivalent Flow

The same workflow can be executed via voice on the technician interface — typically by a Lead Technician walking the shop floor with a wireless headset:

```
"Show open jobs over 24 hours"
"Show today's appointments"
"Check stock brake pads"
"Reorder front brake pads, 20 units"
"Message workshop floor: parts shortage on brake pads, reorder placed"
```

The voice equivalent takes longer than the keyboard equivalent because of the speech-to-text and confirmation latencies. The keyboard flow is the gold standard for desk-bound managers; the voice flow is the gold standard for shop-floor staff.

### 8.4 Training the Power-User Skill Set

The productivity surface is only valuable to a user who has internalised it. The training programme documented in Topic 25 §11.1 specifically targets keyboard-first workflows in the manager and service-advisor sessions. The training materials include a "Keyboard-First Drill" — a 20-minute scripted exercise that walks the user through ten common workflows using only the keyboard. Post-training surveys show that drilled users complete the same workflows 2.3x faster than baseline users.

### 8.5 Power-User Audience

The intended power-user audience consists of:

- **Service Managers** — running the morning routine, monitoring throughput, intervening in problem cases.
- **Receptionists** — handling phone calls and walk-ins simultaneously, where keystroke speed translates directly to customer-service quality.
- **Lead Technicians** — supervising the shop floor, often using the voice interface in parallel with the keyboard.
- **Customer Success Managers** — Premium-tier CSMs supporting multiple customers simultaneously, where Command Palette navigation across tenants is the speed-limiting factor.
- **Training and Onboarding Teams** — teaching the productivity surface as a skill in its own right.

### Cross-References

- For the demo narrative that introduces the Command Palette to prospects see Topic 26 (Sales and Demo Materials).
- For the AI Hub features that the Smart action category surfaces see Topic 07 (AI and Automation).
- For the role-based RBAC determining which Quick Actions are visible to which roles see Topic 13 (The 24 Roles).
- For the underlying API endpoints that the bulk operations invoke see Topic 28 (API Surface) — `/api/bulk-update`, `/api/bulk-delete`, `/api/export`.
- For the `custom_reports` and `report_schedules` tables backing the Custom Report Builder see Topic 29 (Data Model) §6.4.
- For the training programme that builds the power-user skill set see Topic 20 (Training and Onboarding) and Topic 25 (Project History and Governance) §11.1.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/technical/manifest.json` - **manifest** (.json file).

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_general_document_test_user_guide_multi_folder_processing_v001_20251010.json` - **salisauto_general_document_test_user_guide_multi_folder_processing_v001_20251010**. { "title": "Multi-folder Processing Guide User Guide", "metadata": { "generated_at": "2025-08-30T18:06:14.059216", "topic": "Multi-Folder Processing Guide", "type": { "structure": [ "title", "introduction", "getting_started", "system_overview", "feature_walkthrough", "advanced_features", "customizat...

## Sources

- `_ORGANIZED/user_guides/keyboard_shortcuts.md` — Quick Actions catalogue (Core Operations 8, Smart/AI 6, Customer Portal 5), global shortcuts (Ctrl+K / Cmd+K / Escape / Enter / Arrow keys), per-screen shortcuts (`N` for new, `/` for focus), the fuzzy match implementation, recently-used surfacing.
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` — Voice Commands sections (Screens 197 and 198, Flow 7.1 Voice-Activated Actions) with the six baseline commands, the live-interface utterances, the five-stage pipeline.
- `_ORGANIZED/product_features/feature_catalog_and_modules.md` — TabsPageLayout pattern, standard module capabilities (responsive, dark theme, `data-testid`, Arabic translations, print/export, search/filter, Zod form validation), bulk operations.
- `_ORGANIZED/overview/project_overview.md` — Global Search across customers/vehicles/job cards/invoices/parts/appointments with smart filters and saved searches.

## Audiences

- Power users (Service Managers, Receptionists, Lead Technicians, Customer Success Managers)
- Training and onboarding teams teaching keyboard-first workflows
- Accessibility leads validating non-mouse navigation
- UX designers extending the command-palette pattern to new actions
- Mobile and tablet teams designing equivalent touch and voice experiences
