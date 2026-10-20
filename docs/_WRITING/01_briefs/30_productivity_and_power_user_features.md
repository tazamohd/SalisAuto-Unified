# Productivity and Power-User Features

SALIS AUTO is built keyboard-first for power users. The Quick Actions / Command Palette (Ctrl+K on Windows/Linux, Cmd+K on macOS) gives one-key access to 19 named actions split across three categories — Core Operations (8), Smart/AI Features (6), and Customer Portal navigation (5). The palette is implemented as a shadcn Command component with fuzzy-keyword matching and surfaces recently used actions at the top when opened empty. Beyond Ctrl+K, the platform supports voice commands for hands-free shop-floor use, page-specific shortcuts surfaced via the `?` overlay, the TabsPageLayout for multi-tab workspaces, bulk operations on list views, global full-text search with saved filters, and customisable dashboards.

## Key facts

- Command palette shortcut: `Ctrl+K` (Windows/Linux), `Cmd+K` (macOS).
- Palette navigation keys: `Escape` (close), `Enter` (execute), `Arrow Up/Down` (navigate list).
- Total Quick Actions: 19 across 3 categories.
- Quick Actions — Core Operations (8): New Job Card (`/job-cards/new`), Schedule Appointment (`/appointments`), Customer Lookup (`/customers`), Invoice Management (`/invoices`), Vehicle Registry (`/vehicles`), Staff Management (`/users`), Parts Inventory (`/inventory`), Billing & Receipts (`/billing`).
- Quick Actions — Smart/AI (6): Smart Job Assignment (`/smart-job-assignment`), Smart Parts Recommendations (`/smart-parts-recommendations`), Smart Parts Recommender (`/smart-parts-recommender`), Smart Damage Assessment (`/smart-damage-assessment`), Smart Inventory Forecasting (`/smart-inventory-forecasting`), Smart Contracts (`/smart-contracts`).
- Quick Actions — Customer Portal (5): shortcuts to `/portal/dashboard`, `/client`, and related customer-portal entry points.
- Recently used Quick Actions float to the top of the empty palette state.
- Each Quick Action carries an `icon`, `path`, and `keywords` field for fuzzy match.
- Per-screen shortcuts surfaced by pressing `?` (help overlay).
- Common page shortcuts: `N` for new on the customers list, `/` to focus search.
- Voice command configuration screen: `/voice-commands` — six pre-configured commands.
- Voice commands available: "New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status".
- Hands-free voice interface: `/voice-command-interface` for live voice sessions ("Log 5 liters of Castrol 5W-30 to job 347", "Job 347 complete", "Request front brake pads for job 362").
- Voice pipeline: wake word → speech-to-text → intent recognition → command execution → voice confirmation.
- Additional supported voice phrases: "Start timer for job 1234", "Request brake pads", "Call service advisor", "Take photo", "Add note: found oil leak".
- Multi-tab interfaces: every module uses the `TabsPageLayout` component (`components/layouts/TabsPageLayout.tsx`).
- Bulk operations: vehicle list view is explicitly optimized for bulk operations; also covered in feature catalog as Search & Filter + Bulk Update / Bulk Delete on list endpoints (`/api/bulk-update`, `/api/bulk-delete`).
- Saved searches: global full-text search across customers, vehicles, job cards, invoices, parts, appointments — with smart filters and saved searches.
- Custom dashboards: per-user dashboard widgets and reports via the Custom Report Builder.
- All modules include: TabsPageLayout, Responsive Design, Dark Theme, `data-testid` attributes, Arabic translations (bilingual labels), Print/Export (PDF & Excel), Search & Filter, Form Validation (Zod schemas with react-hook-form / zodResolver).

## Command palette mechanics

`Ctrl+K` opens a shadcn `Command` palette overlay. Each registered action carries three discoverability fields: an icon (Lucide-style — Wrench, Calendar, Users, FileText, Car, UserCog, ShoppingCart, Receipt, Brain, Sparkles, Package, Shield, TrendingUp, Zap), a destination path, and a list of keywords for fuzzy match. Typing any subsequence of an action's keywords highlights the top match; `Enter` navigates immediately. The palette tracks recently used actions and surfaces them at the top of the empty state, so frequent operations (e.g., "New Job Card", "Customer Lookup") collapse to two keystrokes. `Escape` closes the palette and any open modal; the arrow keys navigate the result list. Beyond the palette, every page exposes its own context-specific shortcuts behind a `?` overlay — for example, `N` creates a new record on the customers list and `/` focuses the search box. The implementation lives in the shared UI Design System under "Recurring UI Patterns" — Command palette.

## Voice commands for technicians

The voice surface is split between configuration (`/voice-commands`) and live use (`/voice-command-interface`). Configuration enumerates the six baseline commands — "New job card" (opens job card creation), "Find customer [name]" (customer DB search), "Check stock [part]" (inventory lookup), "Clock in" (attendance), "Next appointment" (next scheduled), "Bay [n] status" (bay status report) — and lets admins enable or extend them. The live interface runs a continuous voice session aimed at technicians on the shop floor with greasy hands. Real-world utterances captured in the docs include logging parts to a job ("Log 5 liters of Castrol 5W-30 to job 347"), marking jobs done ("Job 347 complete"), requesting inventory ("Request front brake pads for job 362"), starting timers ("Start timer for job 1234"), calling advisors ("Call service advisor"), capturing photos ("Take photo"), and dictating notes ("Add note: found oil leak"). The pipeline is wake word → speech-to-text → intent recognition → command execution → voice confirmation. Voice is the third leg of the platform's input strategy alongside keyboard and touch, completing the hands-free shop-floor experience.

## Multi-tab, bulk ops, and search

Every module page uses the shared `TabsPageLayout` component (`components/layouts/TabsPageLayout.tsx`), which provides a consistent multi-tab interface — for example, a Customer Detail screen can expose Overview / Vehicles / Job History / Invoices / Loyalty / Feedback tabs without each module re-implementing the chrome. List views are bulk-operation-optimized: the vehicle list explicitly supports bulk operations, and the platform exposes generic `POST /api/bulk-update` and `POST /api/bulk-delete` endpoints for any registered entity. Global Search is implemented as full-text search across customers, vehicles, job cards, invoices, parts, and appointments with smart filters and saved searches. Power users can save complex multi-field searches once and recall them from the search overlay or the Quick Actions palette. Export from any list goes through `POST /api/export` with downloadable PDF/Excel/CSV outputs and an `/api/export-jobs/:id` job-status endpoint for large extracts.

## Custom dashboards and reports

Power users can build their own dashboards through the Custom Report Builder (data source + filters + columns + groupBy + aggregations + chart type), which feeds the same `custom_reports` and `report_schedules` tables that power scheduled cron-style exports to multiple email recipients. Each user can pin widgets, save column layouts, and re-order tabs in the TabsPageLayout. Combined with keyboard shortcuts and voice commands, this lets a power user — for example a Service Manager — open the platform, hit Ctrl+K, type "smart inv" to reach Smart Inventory Forecasting in two keystrokes, scan the saved "Brake Parts — Riyadh — 30 day forecast" view, voice-command a reorder for the affected SKUs, then jump back to the bay dashboard via Ctrl+K again — all without ever reaching for the mouse.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/technical/manifest.json` - **manifest** (.json file).

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_general_document_test_user_guide_multi_folder_processing_v001_20251010.json` - **salisauto_general_document_test_user_guide_multi_folder_processing_v001_20251010**. { "title": "Multi-folder Processing Guide User Guide", "metadata": { "generated_at": "2025-08-30T18:06:14.059216", "topic": "Multi-Folder Processing Guide", "type": { "structure": [ "title", "introduction", "getting_started", "system_overview", "feature_walkthrough", "advanced_features", "customizat...

## Sources

- `user_guides/keyboard_shortcuts.md` (Quick Actions catalogue + global shortcuts)
- `product_features/ai_automation_and_workflows.md` (Voice Commands sections — Screens 197, 198, and Flow 7.1)
- `product_features/feature_catalog_and_modules.md` (TabsPageLayout / bulk patterns)
- `overview/project_overview.md` (Global Search + saved searches)

## Audiences

- Power users (Service Managers, Receptionists, Lead Technicians)
- Training and onboarding teams teaching keyboard-first workflows
- Accessibility leads validating non-mouse navigation
- UX designers extending the command-palette pattern
