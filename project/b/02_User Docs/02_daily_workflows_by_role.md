# Daily Workflows by Role

| | |
|---|---|
| **Audience** | Service advisors, technicians, managers, accountants, parts and purchasing staff, garage administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_getting_started_guide.md`, `03_frequently_asked_questions.md`, `../06_Product & Module Documentation/02_core_operations_modules.md` |

## Summary

This document describes a normal working day in SALIS AUTO. It starts with the end-to-end flow of one service job, which ties the Operations screens together, and then gives each role its own routine and the status workflows it drives. Every step is described from the live screens.

## The end-to-end service day

A normal job moves through these eleven steps. The role in bold is the one who usually performs the step.

1. **Advisor** books the customer on the Calendar with **New Appointment**. The appointment starts as Scheduled.
2. **Advisor** confirms the appointment ahead of the day.
3. **Advisor** creates an estimate with line items if needed, marks it Sent, and the customer approves it.
4. **Advisor** checks the appointment in when the customer arrives.
5. **Advisor** raises the job card, either with **Convert to Job Card** from the approved estimate or with **Create Job Card** directly.
6. **Manager** places the job on a free bay and assigns a technician.
7. **Technician** sets the job to In Progress (start time is stamped) and records parts and tasks on the job card.
8. **Advisor** shares the public tracking link and updates the ETA as work progresses.
9. **Technician** completes the QC inspection; a **Manager** signs it off.
10. **Technician** marks the job Completed (completion time is stamped); the appointment is marked Complete.
11. **Accountant or Advisor** converts the approved estimate or job to an invoice under Sales & Finance, records payment, and issues a gate pass once the invoice is Paid.

## Status workflows

**Job card statuses** (live screen): pending, assigned, in_progress, completed, cancelled. Priorities: low, medium, high, urgent. Technicians typically drive Assigned to In Progress to Completed; advisors and managers may set Pending or Cancelled. The product briefs also describe a six-state lifecycle (Draft, Pending Approval, In Progress, QC Check, Ready, Completed) used by the wider workflow engine; the Job Cards screen exposes the five statuses above.

**Appointment transitions** (only valid next actions are offered in the row menu):

| Current status | Allowed next actions |
|---|---|
| Scheduled | Confirm, Cancel |
| Confirmed | Start Service, Cancel, Mark No-Show |
| In Progress | Mark Complete, Cancel |
| Completed | none (terminal) |
| Cancelled | Reschedule (back to Scheduled) |
| No Show | Reschedule (back to Scheduled) |

**Estimate conversion rules.** An estimate can be converted only when it is Approved and not already converted. It becomes either a job card or an invoice, never both; after conversion the buttons disappear and a badge records what it became.

## Service advisor

| Time | Activity | Screen |
|---|---|---|
| Start of day | Review today's appointments and confirm any still Scheduled | Appointments, Calendar |
| Arrivals | Check in each customer; create or confirm the estimate | Appointments, Estimates |
| Mid-morning | Raise job cards from approved estimates; add vehicle details (make, model, year, plate; VIN optional) | Job Cards |
| Through the day | Generate tracking links, update ETAs, answer customer chat | Job Cards detail, Chat |
| Before delivery | Convert approved estimates to invoices; hand over to payments | Estimates, Invoices |
| End of day | Book follow-up appointments; send reminders | Calendar, Appointment Reminders |

Creating a job card requires a job number (for example JC-2025-001), a garage, vehicle information, a service type (Maintenance, Repair, Diagnostic, Inspection, Bodywork), and a description. Priority defaults to Medium. Assigning a technician, estimated hours, and scheduled date are optional at creation.

## Technician

Two entry points exist: the desktop portal for a workshop PC or tablet, and the phone-first mobile portal for the shop floor.

| Activity | Notes |
|---|---|
| Clock in | GPS attendance verifies you are physically at the garage; outside range the button is disabled |
| Open My Jobs | Assigned jobs only; the mobile Jobs tab adds a work timer with pause and resume |
| Start work | Set the job to In Progress; the start time is stamped once |
| Record work | Add parts used and tasks; upload photos and videos; follow service guides |
| Look up parts | Parts lookup and barcode scanning through the camera |
| Finish | Complete the QC checklist, mark Completed; the completion time is stamped once |
| Clock out | Same GPS check as clock in |

The technician profile is read-only. Level, hourly rate, speciality, and certifications are changed by a manager. No offline mode is documented in the live manual, so do not rely on working without a connection.

## Manager

| Activity | Screen |
|---|---|
| Assign technicians and bays; run schedule optimisation | Job Cards, Service Bays, Scheduling |
| Sign off Quality Control inspection results (manager or above) | Quality Control |
| Watch the Service Bay Monitor for real-time occupancy | Dashboard & Overview |
| Approve estimates, refunds, and time-off requests | Estimates, Refunds, HR |
| Review KPI Dashboard and today's snapshot | Dashboard, KPI Dashboard |
| Check for scheduling conflicts using technician and garage availability | Calendar |
| Manage subscription and backups | Settings, Data Backup |

## Accountant

| Activity | Screen |
|---|---|
| Create and send invoices; VAT 15% is calculated automatically on line items | Invoices |
| Validate ZATCA fields, generate the QR code, submit for clearance (CLEARED or REPORTED means success) | Invoices, Compliance Management |
| Record payments (Cash, Card, Bank Transfer, Check) and download PDF receipts | Payments |
| Set up payment plans with scheduled instalments | Invoices |
| Post journal entries; review Trial Balance, Income Statement, Balance Sheet, Cash Flow | Accounting suite (bilingual) |
| Monitor Accounts Receivable ageing (Current, 30, 60, 90+) and Accounts Payable 3-way matching | AR, AP |
| Month-end close following the seven-step procedure | General Ledger, Journal Entries |

Only ADMIN and MANAGER roles can delete an invoice, and deletion also removes line items and payments and cannot be undone. VAT returns are due by the end of the month following the tax period.

## Parts and purchasing staff

| Activity | Screen |
|---|---|
| Check low-stock alerts and auto-reorder suggestions | Inventory, Auto Reordering |
| Raise purchase orders; track supplier acknowledgements | Purchase Orders, Suppliers |
| Receive goods and update stock with the barcode scanner | Internal Warehouse, Barcode Scanner |
| Reserve parts for job cards; query multiple suppliers when out of stock | Job Cards, Parts Network |
| Review demand forecasts before seasonal peaks | Smart Inventory Forecasting |

Purchase agents use their own portal with Orders, Quotes, Suppliers, Prices, Inventory, Tracking, and Reports.

## Garage administrator

| Activity | Screen |
|---|---|
| Create users, assign roles, reset passwords | Settings, Role Management |
| Configure the subscription plan and payment gateway | Settings, Financial Settings |
| Set ZATCA live credentials (variable names `ZATCA_CSID` and `ZATCA_API_URL`) so clearance leaves stub mode | Compliance Management, environment configuration |
| Run backups and exports (ADMIN and MANAGER only) | Data Backup, Data Import/Export |
| Review audit history and security settings | Action History, Security |
| Turn notifications and sound effects on or off | Settings then General |

## Quick reference

| Task | Screen | Action |
|---|---|---|
| Create job card | Job Cards | Create Job Card |
| Change job status | Job Cards | Status dropdown on the card |
| Tracking link or ETA | Job Cards detail | Generate token, update ETA |
| Book appointment | Appointments then Calendar | New Appointment |
| Confirm, start, complete, cancel | Appointments | Row menu |
| Check in customer | Appointments | Check-in action |
| Create estimate | Estimates | Create Estimate |
| Estimate to job card or invoice | Estimates | Convert (approved only) |
| Optimise schedule | Scheduling | Run optimisation (manager) |
| QC sign-off | Quality Control | Update inspection result (manager or above) |
| Record payment | Payments | Record Payment |
| Issue gate pass | Invoices (Paid) | Issue gate pass; verify at exit (ADMIN, MANAGER, ADVISOR) |

## Open items

- Whether the six-state workflow-engine lifecycle will be surfaced on the Job Cards screen, replacing the five display statuses `[to confirm]`.
- Offline mode for the technician mobile portal is planned in the mobile roadmap but not documented as live `[to confirm]`.
