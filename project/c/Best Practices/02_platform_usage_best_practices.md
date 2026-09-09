# Platform Usage Best Practices

| | |
|---|---|
| **Audience** | All platform users; trainers and customer-success staff running power-user sessions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_workshop_operations_best_practices.md](01_workshop_operations_best_practices.md) · [03_data_hygiene_best_practices.md](03_data_hygiene_best_practices.md) · [../Admin & Maintenance/02_system_settings_reference.md](../Admin%20%26%20Maintenance/02_system_settings_reference.md) |

## Summary
This document gathers the power-user techniques documented in the knowledge base's "secrets" article and the productivity brief: keyboard-first navigation, quick actions, voice commands, bulk operations, reporting shortcuts and mobile habits. Each tip names the feature, why it matters and how to use it. Availability depends on role and plan, and some communication and AI features need an integration configured by an administrator.

## Keyboard and navigation

| Technique | How |
|---|---|
| Quick Actions palette | Ctrl+K (Cmd+K on Mac) opens 19 named actions in three groups: core operations (new job card, appointment, customer lookup, invoices, vehicles, staff, parts, billing), smart/AI features (smart assignment, parts recommendations, damage assessment, inventory forecasting, smart contracts) and customer-portal entry points. Recently used actions float to the top; fuzzy keyword matching; Esc closes, Enter executes, arrows navigate |
| Global search | One box in the top bar finds customers, vehicles and parts by name, plate or part detail |
| Form shortcuts | Ctrl/Cmd+S saves, Ctrl/Cmd+P prints, Esc closes; enable the full set under Settings → Shortcuts |
| Per-page shortcuts | Press `?` for the page overlay; on lists, `N` creates a new record and `/` focuses search |
| Direct URLs | Every page is routable even when not in the sidebar; bookmark routes you use daily such as custom reports |
| Sidebar | Drag the handle to resize (the width persists); collapse groups you never use |
| Multi-tab layouts | Every module uses a tabbed page layout; keep the overview tab for status and the detail tabs for work |

## Display and comfort

- Compact Mode (Settings → Appearance) fits more rows on small shop monitors; font size is adjustable.
- Dark mode suits dim workshop lighting; the top-bar toggle flips instantly and the System option follows the device.
- Arabic switches the entire layout to right-to-left; some languages are still rolling out, so untranslated fragments are expected.

## Voice commands for the shop floor

The voice-command configuration screen ships six pre-configured commands ("New job card", "Find customer [name]", "Check stock [part]", "Clock in", "Next appointment", "Bay [n] status"), and the hands-free interface supports live sessions such as logging fluids to a job, marking a job complete or requesting parts. The pipeline is wake word → speech-to-text → intent recognition → command execution → voice confirmation. Use voice for logging and status changes with dirty hands; use the keyboard for anything involving money.

## Bulk operations and imports

- Bulk import customers, vehicles and parts from the Data Import/Export page using the downloadable template; preview before importing and keep the source file until results are spot-checked.
- List views support bulk update and bulk delete; the vehicle list is optimised for bulk work. Filter first so the selection is exactly what you intend.
- Saved searches and smart filters across customers, vehicles, job cards, invoices, parts and appointments avoid rebuilding the same filter every day.

## Getting paid faster

- Convert approved estimates to invoices or job cards in one click.
- Raise invoices from completed job cards.
- Record payments immediately and hand over the PDF receipt.
- Use payment plans for staged billing.
- Enable a payment gateway (administrator) so customers can pay online; until then, record payments manually and tell customers the portal's Pay Now shows a contact message.

## Reporting habits

| Need | Use |
|---|---|
| Real financial numbers | Reports and Advanced Reports (live data) |
| Richest live cross-section (profit by service, peak hours, technician utilisation, top customers) | Business Intelligence |
| Shape of a metric while the screen is still on sample data | Profit Analysis, Customer LTV, Heat Maps, BI Dashboard (confirm against live reports before deciding) |
| A cut no screen provides, exported to PDF or Excel | Custom Reports |
| Recurring executive reports | Pre-built templates (daily revenue, weekly performance, monthly financial statement, quarterly business review) and scheduled delivery by email |

Custom reports can be saved, scoped per tenant and marked public for colleagues.

## Mobile habits

- Technicians use the phone-first mobile portal on the floor: GPS-verified clock in, work timer with pause and resume, photo and video capture, parts requests, service guides.
- Check-in is disabled outside the garage's GPS range by design.
- There is no documented offline mode; do not rely on working without a connection.
- Customers use the PWA for booking and the seven-day tracking link for status.

## Notifications

- The bell shows recent alerts; Notification Center keeps the history.
- Keep Notifications on for job, payment, appointment and invoice events; turn sound effects off on shared front-desk machines if they distract.
- Channel reminders (SMS, WhatsApp, email) require the provider integration; toggling a channel on does not send until it is configured.

## Role and plan awareness

If a colleague sees a menu you do not, the cause is almost always role (Analytics is ADMIN, MANAGER and ACCOUNTANT; Team & HR is ADMIN and MANAGER) or plan (Emerging Technologies needs PRO; Enterprise & Franchise needs ENTERPRISE). Ask the administrator rather than sharing accounts.

## Security habits for every user

- Log out on shared shop-floor computers; the sidebar Log out button ends the session.
- Never share passwords; administrators reset access.
- Keep customer PII out of WhatsApp screenshots and personal email.
- Treat AI outputs as assistance, not authority; verify before acting.

## Open items
- Confirm which of the 19 quick actions are visible per role in the current build.
- Confirm the current list of fully translated languages for the language switcher.
