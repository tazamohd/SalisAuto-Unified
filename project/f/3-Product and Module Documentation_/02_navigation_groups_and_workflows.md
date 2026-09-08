# Navigation Groups and Workflows

| | |
|---|---|
| **Audience** | Product, sales engineers, trainers, onboarding leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_module_catalogue.md`, `../../a/05_UIUX/02_navigation_and_information_architecture.md`, `../../h/2. Core Functionalities/` |

## Summary

The interface is organised into 18 navigation groups arranged by workflow rather than by data type. A service advisor moves down the sidebar roughly in the order the work happens, which is why the product demonstrates well: the menu is the process.

## Why workflow order matters

Most garage software groups screens by entity, so a user hunting for the next step in a repair has to know which noun owns it. SALIS AUTO groups by the sequence of work. The customer arrives, the vehicle is identified, a job card opens, parts are drawn, the work is checked, an invoice is issued, payment is taken, and follow-up happens. Each of those steps has a home in the sidebar, in that order, and each role sees only the groups its permissions allow.

## The service lifecycle end to end

1. **Appointment or walk-in.** Booked in the portal, by phone into the calendar, or created at the kiosk on arrival.
2. **Check-in.** Customer and vehicle confirmed or created; VIN decoded; digital walkaround captured with photographs.
3. **Job card.** Opened from the appointment, using a service template where one fits. Technician assigned manually or by smart assignment. Bay allocated.
4. **Diagnostics.** On-board diagnostics read where relevant; findings recorded on the job card; predictive diagnostics may add expected follow-up work.
5. **Estimate.** Labour and parts priced, optionally with a video estimate. Sent to the customer.
6. **Customer approval.** Approved or declined in the portal, or recorded at the counter. Work does not proceed on unapproved lines.
7. **Parts.** Reserved from stock, ordered from a supplier, or requested across the parts network. Purchase agent handles quotation and delivery where the workflow is used.
8. **Work and quality control.** Technician clocks on and off against the job. Quality control checkpoints, including computer-vision checks where enabled, close the work.
9. **Invoice.** Generated from the job card, VAT applied at 15 percent, ZATCA validation, QR generation, and clearance submission.
10. **Payment.** Captured through the payment integration or recorded at the counter. Refunds follow the same trail.
11. **Handover and follow-up.** Ready-for-pickup notification, collection, satisfaction survey, loyalty points, and the next-service reminder.

Every step writes to the audit trail, and every customer-facing step can trigger a message over SMS, WhatsApp, email, or in-app notification.

## The 18 groups

| Group | What lives there |
|---|---|
| Dashboard | Role-appropriate landing view, key figures, today's work |
| Customers and CRM | Customers, segments, leads, pipeline, tasks, calendar, feedback, loyalty |
| Appointments and scheduling | Appointments, calendars, reminders, kiosk check-in, smart scheduling |
| Vehicles | Vehicle records, history, inspections, VIN, walkaround, health monitoring |
| Fleet | Fleet management, tracking, contracts, loaners, towing |
| Diagnostics | Diagnostics hub, reports, predictive diagnostics and maintenance, telematics |
| Service operations | Job cards, service bay dashboard, templates, live tracking, quality control |
| Estimates and approvals | Estimates, video estimates, customer approval, approval inbox |
| Inventory and parts | Inventory, spare parts, warehouse, barcode, forecasting, recommendations |
| Purchasing and suppliers | Suppliers, purchase orders, vendor portal, purchase agent workspace, parts network |
| Sales and invoicing | Invoices, payments, refunds, pricing |
| Accounting | Chart of accounts, ledger, journals, trial balance, reconciliation, expenses, statements |
| People and HR | Staff, scheduling, timesheets, payroll, leave, performance, training |
| Technicians | Technician management, portal, mobile, performance, leaderboards, guides |
| Reports and business intelligence | Reports, custom reports, executive reports, dashboards, heatmaps, profit analysis |
| Marketing and communication | Campaigns, email marketing, segments, notifications, conversation history |
| AI and automation | Assistant, chatbot, analytics, automation rules, agent registry, model settings |
| Settings and administration | Branches, departments, integrations, audit log, backup, security, white-label, advanced settings |

## Role-based visibility

The 24-role model decides which groups appear. A technician sees the technician workspace, their jobs, the time clock, and parts lookup. A service advisor sees the front-office chain from appointments through invoicing. An accountant sees finance and accounting without the workshop floor. An owner or manager sees everything in their branches plus reporting. A platform administrator sees tenancy and configuration.

## Workflow variations by segment

| Segment | Variation |
|---|---|
| Independent single site | Advisor performs check-in, estimate, and invoicing; parts drawn from own stock |
| Multi-branch | Work may be transferred between branches; reporting rolls up; stock visible across sites |
| Franchise | Tenant hierarchy with brand-level standards and per-site operation |
| Fleet contract | Job cards raised against a contract rather than a retail customer; approval flows to the fleet manager |
| Insurance repair | Claim reference attached; estimate goes to the insurer for approval; parts sourcing may be specified |

## Open items

- The exact sidebar labels differ slightly between the current build and older documentation. Use the running system as the authority for wording. `[to confirm]`
