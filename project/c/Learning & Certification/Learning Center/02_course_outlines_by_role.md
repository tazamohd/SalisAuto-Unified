# Course Outlines by Role

| | |
|---|---|
| **Audience** | Trainers building sessions, managers assigning tracks, learners previewing what a track covers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_learning_center_catalogue.md](01_learning_center_catalogue.md) · [03_assessment_bank_overview.md](03_assessment_bank_overview.md) · [../../Training & Development/02_trainer_guide.md](../../Training%20%26%20Development/02_trainer_guide.md) |

## Summary
This document expands each track in the internal curriculum into its modules and lessons, with the competencies a learner must demonstrate at the end. It is derived from the orientation and five role tracks in the engineering training docs. Trainers use it to plan sessions; managers use the competency lists for sign-off.

## Orientation (all roles, about 1 hour)

| Module | Lessons | Competency |
|---|---|---|
| 1. Meet the platform | What SALIS AUTO is; logging in | Sign in, land on the dashboard, sign out |
| 2. Roles, plans and visibility | Understanding roles; understanding plans | Name the six in-app roles and three plan tiers; explain why a menu may be missing |
| 3. Getting around | Sidebar, search and notifications; language, RTL and profile | Use global search and Quick Actions; switch to Arabic and back |
| 4. Dashboard and help | Reading the dashboard; getting help | Read the job pipeline and KPI cards; find the knowledge base |

Ends with a glossary and a final checklist.

## Track 01: Service Advisor (4 to 5 hours)

| Module | Lessons | Competency |
|---|---|---|
| 1. Front-desk basics | Daily flow; search-first working | Run the day as sign in → find → book → quote → run → bill → follow up |
| 2. Customers and vehicles | Adding a customer; adding a vehicle with VIN decode; vehicle history | Create records without duplicates; decode a VIN; read history |
| 3. Appointments | Booking; check-in and rescheduling | Book on the Calendar; handle no-shows and reschedules |
| 4. Estimates | Creating; sending, approving and converting | Produce a VAT-correct estimate and convert it to a job card or invoice |
| 5. Job cards | Creating and assigning; tracking status; customer tracking link | Assign per garage; keep status current; share the tracking link and ETA |
| 6. Invoicing and payment | Raising the invoice; recording a payment | Raise from the job card; record payment; print the receipt; issue the gate pass |
| 7. Customer communication | Service reminders; reviews and loyalty | Send a reminder; request a review; enrol in loyalty |
| 8. Putting it together | Walk-in to paid | Complete an end-to-end scenario unaided |

## Track 02: Technician (about 4 hours)

| Module | Lessons | Competency |
|---|---|---|
| 1. Portal set-up | Sign in and open the portal; set availability | Reach both desktop and mobile portals; set availability |
| 2. Attendance | Clock in with Face ID and GPS; clock out and review the week | Explain why check-in fails outside the garage |
| 3. My jobs | Read the job list; start, pause and complete; check vehicle history | Use the work timer; move Assigned → In Progress → Completed |
| 4. Documenting work | Photos and videos; digital walkaround and progress notes | Attach evidence and notes that the advisor and customer can use |
| 5. Parts | Look up a part; request parts for a job | Check stock; raise a parts request against the job |
| 6. Guides and knowledge base | Find and follow a service guide; search the KB | Follow standard work |
| 7. Quality checks | Complete the checklist before handover | Submit a QC checklist for manager sign-off |
| 8. Gamification | Points, badges and skill levels; leaderboard | Explain how performance is scored |

## Track 03: Manager (6 to 8 hours)

| Module | Lessons | Competency |
|---|---|---|
| 1. Dashboard and oversight | Reading the dashboard; from signal to action | Turn a red KPI into an action |
| 2. Scheduling and assignment | Seeing capacity; assigning and balancing | Use bays-with-sessions before committing work |
| 3. Inventory oversight | Low stock and reorder discipline; purchase orders and auto-reorder | Approve a PO; set an auto-reorder rule |
| 4. Team and HR | Attendance; leave approvals; reviews and payroll basics | Approve leave; understand which HR tabs are beta |
| 5. Analytics and BI | Which report answers which question; profit and technician performance | Choose live reports over sample-data screens |
| 6. Marketing and growth | Loyalty and reviews; campaigns | Run a campaign once the channel is configured |
| 7. Approvals | Estimate approval; refunds and expenses | Approve with an audit-safe habit; know when to escalate to ADMIN |

Appendix lists the manager's menu groups.

## Track 04: Accountant (6 to 7 hours)

| Module | Lessons | Competency |
|---|---|---|
| 1. Invoicing and payments | Creating an invoice; recording payments | Follow the invoice status workflow |
| 2. VAT and ZATCA | Validate, QR and clearance; gate pass after payment | Clear an invoice; explain the stub result without live credentials |
| 3. Accounting suite | Chart of accounts and journals; general ledger and trial balance; financial statements; AR and AP | Post a journal entry; read P&L, balance sheet, cash flow, trial balance; run AR aging |
| 4. Currency | Settings and conversion | Handle multi-currency invoices |
| 5. Reports and month-end | Revenue and executive reports; month-end close checklist | Run the close |
| 6. Refunds and reconciliation | Refunds; bank reconciliation | Reconcile and refund with a paper trail |

## Track 05: Admin and Platform Admin (7 to 8 hours)

| Module | Lessons | Competency |
|---|---|---|
| 1. Tenant set-up | Create and configure a garage (PLATFORM_ADMIN); garage settings (ADMIN) | Onboard a tenant end to end |
| 2. Users and RBAC | Users and roles; permissions and 2FA | Assign least-privilege roles; enforce 2FA |
| 3. Subscription and billing | Plans and gating; feature flags; platform billing | Explain plan gates; force a plan change responsibly |
| 4. Integrations and gateways | Integrations; payment gateways | Configure a channel without exposing keys |
| 5. Backup, export and import | Backups; export and import | Create, download and store a backup; run a template import |
| 6. Health and audit | System health; audit trail | Read health probes; filter the audit log; know the audit-endpoint security caveat |
| 7. Security and compliance | Secure operations; Saudi compliance posture | Explain ZATCA, PDPL and NCA-ECC responsibilities of a tenant admin |

## Session planning guidance

- Each lesson runs 15 to 30 minutes including the hands-on exercise.
- Group lessons into half-day sessions of three to four modules.
- Run exercises in the sandbox garage; refresh it between cohorts.
- End every module with its knowledge check; end every track with the final assessment checklist and, where available, the quiz and capstone.

## Open items
- Confirm whether the advisor, technician and manager quizzes exist or must be written (the assessments pack currently covers accountant and admin).
- Confirm the sandbox refresh procedure between cohorts.
