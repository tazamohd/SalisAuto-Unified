# Lesson Plans — Role Tracks

| | |
|---|---|
| **Audience** | Trainers delivering Tracks 01 to 05; team leads running onboarding |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_course_catalogue.md](01_course_catalogue.md) · [02_lesson_plans_orientation.md](02_lesson_plans_orientation.md) · [../Learning & Certification/02_learning_paths.md](../Learning%20%26%20Certification/02_learning_paths.md) |

## Summary

This document gives trainers a session plan for each of the five role tracks: module order, time per module, the hands-on exercise that proves each module, and the final assessment checklist. Every exercise runs in a demo or sandbox garage. Each lesson keeps the standard shape (objective, steps with real menu paths, exercise, knowledge check); the plans below state what the trainee must be able to do at the end of each module.

## Track 01 — Service Advisor (~4 to 5 hours, 8 modules)

| Module | Time | Trainee can... | Proof exercise |
|---|---|---|---|
| 1 Front-desk basics | 25 min | Describe the daily flow; work search-first | Find a test customer by phone via global search |
| 2 Customers and vehicles | 40 min | Add a customer and a note; add a vehicle with VIN decode; read history | Add a vehicle from a 17-character VIN and confirm auto-filled make, model, year |
| 3 Appointments and booking | 35 min | Book, confirm, check in, reschedule | Book on the Calendar, confirm, then reschedule |
| 4 Estimates | 35 min | Create with correct VAT; send; approve; convert | Convert an approved estimate to a job card |
| 5 Job cards | 40 min | Create and assign; track status and ETA; share the tracking link | Generate a tracking link and update the ETA |
| 6 Invoicing and taking payment | 35 min | Raise the invoice from the job; record a payment | Invoice at 15% VAT and record a cash payment to Paid |
| 7 Customer communication | 25 min | Set service reminders; find reviews and loyalty | Create one reminder |
| 8 Walk-in to paid | 40 min | Run one visit end to end | Full chain from walk-in to paid invoice and next reminder |

Knowledge-check anchors for Module 8: the customer approves at the estimate step; the job card's services and parts pre-fill the invoice; follow-up closes with a reminder and a review request.

## Track 02 — Technician (~4 hours, 8 modules)

| Module | Time | Trainee can... | Proof exercise |
|---|---|---|---|
| 1 Portal basics | 25 min | Sign in on desktop and mobile; set Available or Busy | Toggle status and read the four counters |
| 2 Clocking in and out | 25 min | Clock in with Face ID and GPS; review the week | One clock-in and clock-out pair |
| 3 My Jobs | 35 min | Read assigned vs active; start, pause, complete; check vehicle history | Start and complete a job with the timer |
| 4 Documenting work | 35 min | Attach photos and video; 4-side plus odometer walkaround; progress note | Before and after photos on one job |
| 5 Parts | 25 min | Look up by name, SKU, category; draft a parts request | One request against a job |
| 6 Guides and knowledge base | 25 min | Find and follow a service guide; read a bulletin; search the KB | Open one guide and one article |
| 7 Quality checks | 25 min | Complete the pre-handover checklist with "after" evidence | One completed checklist |
| 8 Gamification | 15 min | Read badges and skill levels; find the leaderboard | Locate own leaderboard position |

Reminder for trainers: Pay, Leave, Field, Extra, Loan, and achievement figures show sample values in the current build; jobs, timers, and status updates are live.

## Track 03 — Manager (~6 to 8 hours, 7 modules)

Deliver over two or three sessions of 45 to 60 minutes per module.

| Module | Trainee can... | Proof exercise |
|---|---|---|
| 1 Dashboard and daily oversight | Run a 5-minute start-of-day scan and name the first action | Scan and state one action |
| 2 Scheduling and assignment | Read technician and bay capacity; assign or rebalance | Rebalance one job |
| 3 Inventory and purchasing oversight | Decide reorder vs wait using turnover; create a PO and an auto-reorder rule; run a reorder check | One PO, one rule |
| 4 Team and HR | Review attendance; fix a missing clock entry; approve or reject leave with a coverage plan; complete a performance review; locate payroll summary | One leave decision, one review |
| 5 Analytics and BI | Match five manager questions to the right report; separate top-revenue from top-profit services | Five correct matches |
| 6 Marketing and growth | Read recent reviews; draft a targeted reminder campaign | One campaign draft |
| 7 Approvals | Move an estimate through approval; walk a refund through verification, decision, audit trail | One estimate, one refund |

## Track 04 — Accountant (~6 to 7 hours, 6 modules)

| Module | Trainee can... | Proof exercise |
|---|---|---|
| 1 Invoicing and payments | Create an invoice with line items; understand the status workflow; record full and partial payments | Two invoices, one partial payment |
| 2 VAT and ZATCA | Validate, generate QR, submit for clearance; issue a gate pass after payment | Validate → QR → submit on one invoice |
| 3 Accounting suite | Chart of accounts; balanced journal entries; general ledger; trial balance; income statement, balance sheet, cash flow; AR and AP | Post an adjusting entry and confirm the trial balance balances |
| 4 Currency | Read rates; convert; set display settings | One conversion |
| 5 Reports and month-end | Revenue and executive reports; month-end close checklist | Export a revenue report and the VAT summary |
| 6 Refunds and reconciliation | Reverse a payment as a refund; bank reconciliation | One refund with correcting entry |

Quiz anchors: SAR 300 net at 15% VAT gives VAT SAR 45 and total SAR 345; every journal entry must balance; the balance sheet is "as of a date", the income statement and cash flow are "for a period"; the three ZATCA steps are validate, QR, submit.

Capstone: "Close the month for one customer" (three jobs invoiced, payments recorded, ZATCA cleared, gate passes issued, adjusting entry posted, reports exported, one refund reversed). Pass when the trial balance balances and VAT totals reconcile.

## Track 05 — Admin & Platform Admin (~7 to 8 hours, 7 modules)

| Module | Trainee can... | Proof exercise |
|---|---|---|
| 1 Garage and tenant setup | Create and configure a garage (PLATFORM_ADMIN); set garage settings (ADMIN) | Register a demo garage with TRN and plan |
| 2 Users and RBAC | Add users; assign roles; set permissions; enable 2FA | One user per role |
| 3 Subscription and billing | Explain plan gating; use feature flags; platform billing | Force one plan change on the demo tenant |
| 4 Integrations and gateways | Connect an integration; enable a payment gateway | Configure and test one integration by name |
| 5 Backup, export, import | Run a backup; export and import records | One backup, one export |
| 6 System health and audit | Read subsystem health; trace an action in the audit trail | Find one audited change |
| 7 Security and compliance | Secure operations; Saudi compliance posture | Complete the security checklist |

Capstone: "Onboard a new garage end to end". Never paste integration values into training material; refer to variables by name only.

## Trainer sign-off table (per track)

| Competency | Observed date | Trainer | Result |
|---|---|---|---|
| Final assessment checklist complete | | | Pass / Retry |
| Quiz score (≥ 80%) | | | |
| Capstone completed in sandbox | | | |

## Open items

- Manager quiz and capstone to be added to the consolidated assessment pack `[to confirm]`.
- Confirm timing for Track 05 modules; the source gives a total but not per-module times.
