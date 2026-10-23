# Productivity And Power User Features

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/productivity_and_power_user_features_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO is built keyboard-first for power users. The Quick Actions / Command Palette (Ctrl+K on Windows/Linux, Cmd+K on macOS) gives one-key access to 19 named actions split across three categories — Core Operations (8), Smart/AI Features (6), and Customer Portal navigation (5). The palette is implemented as a shadcn Command component with fuzzy-keyword matching and surfaces recently used actions at the top when opened empty. Beyond Ctrl+K, the platform supports voice commands for hands-free shop-floor use, page-specific shortcuts surfaced via the `?` overlay, the TabsPageLayout for multi-tab workspaces, bulk operations on list views, global full-text search with saved filters, and customisable dashboards. - Command palette shortcut: `Ctrl+K` (Windows/Linux), `Cmd+K` (macOS). - Palette navigation keys: `Escape` (close), `Enter` (execute), `Arrow Up/Down` (navigate list).

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/productivity_and_power_user_features_v2.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Total Quick Actions: 19 across 3 categories. - Quick Actions — Core Operations (8): New Job Card (`/job-cards/new`), Schedule Appointment (`/appointments`), Customer Lookup (`/customers`), Invoice Management (`/invoices`), Vehicle Registry (`/vehicles`), Staff Management (`/users`), Parts Inventory (`/inventory`), Billing & Receipts (`/billing`). - Quick Actions — Smart/AI (6): Smart Job Assignment (`/smart-job-assignment`), Smart Parts Recommendations (`/smart-parts-recommendations`), Smart Parts Recommender (`/smart-parts-recommender`), Smart Damage Assessment (`/smart-damage-assessment`), Smart Inventory Forecasting (`/smart-inventory-forecasting`), Smart Contracts (`/smart-contracts`). - Quick Actions — Customer Portal (5): shortcuts to `/portal/dashboard`, `/client`, and related customer-portal entry points.

## Connection to the parent theme

- Recently used Quick Actions float to the top of the empty palette state. - Each Quick Action carries an `icon`, `path`, and `keywords` field for fuzzy match. - Per-screen shortcuts surfaced by pressing `?` (help overlay). - Common page shortcuts: `N` for new on the customers list, `/` to focus search.

## Differences from existing wave-1 expansions

- Voice command configuration screen: `/voice-commands` — six pre-configured commands. - Voice commands available: "New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status". - Hands-free voice interface: `/voice-command-interface` for live voice sessions ("Log 5 liters of Castrol 5W-30 to job 347", "Job 347 complete", "Request front brake pads for job 362"). - Voice pipeline: wake word → speech-to-text → intent recognition → command execution → voice confirmation.

## Open questions raised

- Additional supported voice phrases: "Start timer for job 1234", "Request brake pads", "Call service advisor", "Take photo", "Add note: found oil leak". - Multi-tab interfaces: every module uses the `TabsPageLayout` component (`components/layouts/TabsPageLayout.tsx`). - Bulk operations: vehicle list view is explicitly optimized for bulk operations; also covered in feature catalog as Search & Filter + Bulk Update / Bulk Delete on list endpoints (`/api/bulk-update`, `/api/bulk-delete`). - Saved searches: global full-text search across customers, vehicles, job cards, invoices, parts, appointments — with smart filters and saved searches.

## Recommended next steps

- Custom dashboards: per-user dashboard widgets and reports via the Custom Report Builder. - All modules include: TabsPageLayout, Responsive Design, Dark Theme, `data-testid` attributes, Arabic translations (bilingual labels), Print/Export (PDF & Excel), Search & Filter, Form Validation (Zod schemas with react-hook-form / zodResolver). `Ctrl+K` opens a shadcn `Command` palette overlay. Each registered action carries three discoverability fields: an icon (Lucide-style — Wrench, Calendar, Users, FileText, Car, UserCog, ShoppingCart, Receipt, Brain, Sparkles, Package, Shield, TrendingUp, Zap), a destination path, and a list of keywords for fuzzy match.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/productivity_and_power_user_features_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
