# Tutorial Index

| | |
|---|---|
| **Audience** | New users of any role, Customer Success trainers, partner implementers, help-centre editors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_tutorial_service_advisor_day_one.md`, `03_tutorial_technician_mobile_day_one.md`, `04_tutorial_accounting_month_end.md`, `../../salisauto_Training_Academy_Bundle16/02_curriculum_map.md` |

## Summary

This index tells a reader which tutorial to open, how the tutorials relate to the fuller user manual and training tracks, and the conventions every tutorial follows. SALIS AUTO ships a sixteen-chapter user manual organised by sidebar menu area and a training course of an orientation plus five role tracks; the tutorials in this bundle are the shortest path through that material for a person's first day. Everyone should complete the orientation basics (about one hour) before a role tutorial.

## 1. Which tutorial is for me

| Your role badge | Start with | Then read |
|---|---|---|
| ADVISOR (front desk, service writer) | `02_tutorial_service_advisor_day_one.md` | Manual chapters 01 Operations, 02 Customers and Vehicles, 14 Customer Portal |
| TECHNICIAN | `03_tutorial_technician_mobile_day_one.md` | Manual chapter 15 Technician Portal, chapter 01 for job-card statuses |
| ACCOUNTANT | `04_tutorial_accounting_month_end.md` | Manual chapters 04 Finance and Invoicing, 05 Accounting, 09 Compliance and Safety |
| MANAGER | Skim 02 and 03 to understand the front line | Training Track 03 (dashboard, scheduling, inventory, HR, BI, approvals) |
| ADMIN or PLATFORM_ADMIN | Skim all three | Training Track 05 (tenant setup, RBAC, plans and feature flags, integrations, backups, audit trail) |

The sidebar a user sees is filtered by two things: their role and the garage's plan. If a menu group named in a tutorial is missing, check both before raising a ticket.

## 2. Source map

| Source set | What it contains | How the tutorials use it |
|---|---|---|
| User manual `00-getting-started` to `15-technician-portal` | One chapter per sidebar area: Operations, Customers and Vehicles, Inventory and Purchasing, Finance and Invoicing, Accounting, Team and HR, Analytics and BI, Marketing and Growth, Compliance and Safety, AI and Automation, Advanced Tech, System Settings, Platform Admin, Customer Portal, Technician Portal | Menu paths, page names, field meanings |
| Training orientation | Platform concepts, logging in, dashboard, sidebar, the Appointment → Estimate → Job Card → Invoice → Payment chain | Assumed knowledge |
| Training Track 01 Service Advisor (3.5 to 4.5 hours, 8 modules) | Front desk, customers and vehicles, appointments, estimates, job cards, invoicing, communication, walk-in to paid | Tutorial 02 |
| Training Track 02 Technician (about 4 hours, 8 modules) | Mobile and desktop portal, attendance, jobs, documentation, parts, guides, quality, gamification | Tutorial 03 |
| Training Track 04 Accountant (6 to 7 hours, 6 modules) | Invoicing and payments, VAT and ZATCA, accounting suite, currency, reports and month-end, refunds and reconciliation | Tutorial 04 |
| Assessments pack | Open-book quizzes (80% to pass), capstone scenarios, trainer sign-off tables | Referenced at the end of each tutorial |

## 3. Conventions used in every tutorial

- **Menu paths** are written `Sidebar group → Item`, with the URL in parentheses the first time, for example **Operations → Job Cards** (`/job-cards`).
- **Roles** are written in capitals as they appear on the role badge: ADVISOR, TECHNICIAN, ACCOUNTANT, MANAGER, ADMIN, PLATFORM_ADMIN.
- **Statuses** are shown in italics: *draft → issued → paid* for invoices; Open → In Progress → Quality Check → Completed → Invoiced for the job-card demo flow (the API uses lowercase codes such as `in_progress` and `completed`).
- **Money** is in SAR with 15% VAT; the worked example throughout is a SAR 200 labour line plus a SAR 100 part, giving SAR 45 VAT and a SAR 345 total.
- **Practice safely.** Every hands-on step assumes a test garage or clearly marked test customers. Never practise on live invoices, because issued and ZATCA-cleared invoices cannot be quietly undone.
- Each tutorial ends with a **Day-one checklist** the trainer can tick, matching the training track's final assessment items.

## 4. Sandbox setup for trainers (15 minutes)

1. Ask an ADMIN to create a test garage, or a clearly named test customer set inside the live garage if a separate tenant is not available.
2. Confirm VAT is set to 15% and a TRN is entered, otherwise estimates and invoices will not show the expected totals.
3. Create one user per role being trained; confirm each sees only their expected sidebar groups.
4. Add two test customers, two vehicles (one with a real 17-character VIN for the decode exercise), and a handful of parts with SKUs.
5. For technicians, make sure the phone has camera and location permissions enabled and can reach the mobile portal.

## 5. Time budget

| Tutorial | Reading | Hands-on | Total |
|---|---|---|---|
| Orientation basics (login, dashboard, sidebar, search) | 20 min | 20 min | about 40 min |
| 02 Service advisor day one | 30 min | 60 to 90 min | about 2 hours |
| 03 Technician mobile day one | 20 min | 45 to 60 min | about 1.5 hours |
| 04 Accounting month end | 40 min | 90 min | about 2.5 hours |

These are first-day slices; the full training tracks take 4 to 7 hours per role and are the basis of certification in the Training Academy bundle.

## 6. Where to get help

- In-product help links to the academy and manual chapter for the current page `[to confirm which pages carry help links]`.
- Support: support@salisauto.app; give the garage name, your role, the page URL, and the record number.
- Knowledge base: browse categories, then search articles; opening an article raises its view count so popular answers surface for the whole team.

## Open items

- Confirm which manual chapter numbers are exposed in the public help centre versus internal only `[to confirm]`.
- Confirm whether a hosted sandbox garage is offered to every new tenant for training `[to confirm with Customer Success]`.
