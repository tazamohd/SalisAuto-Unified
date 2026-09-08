# User Manual Overview

| | |
|---|---|
| **Audience** | All platform users, trainers, customer success, support staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_role_based_training_tracks.md](02_role_based_training_tracks.md) · [03_quick_reference_cards.md](03_quick_reference_cards.md) · `/c/DOCWRITR/manual/README.md` · `../2-Technical Documentation_/02_database_and_api_reference_guide.md` |

## Summary

This overview explains how the SALIS AUTO user manual is organised, who each chapter serves, and how to read it. The full manual lives in the engineering documentation set (`/c/DOCWRITR/manual/`) as sixteen chapters that mirror the application's own sidebar menu. Each chapter is task-oriented: what a screen is for, who can use it by role and plan, and numbered steps for the common jobs. This document is the map; the chapters are the territory.

## How the manual is organised

The manual follows the sidebar groups of the main dashboard, so a user who can see a menu item can find its chapter by name. Chapters were written against the live screens and the API endpoint catalog. Where a feature shows sample data or is gated behind an integration key (SMS, WhatsApp, email, OpenAI, ZATCA credentials, card payments), the chapter says so instead of implying it is fully live. Screenshots are not included; screen elements are described in words so the text stays valid across UI refreshes and works in both English and Arabic RTL.

| # | Chapter | Primary readers |
|---|---|---|
| 00 | Getting Started | Everyone |
| 01 | Operations: job cards, appointments, estimates | Advisor, Manager, Technician |
| 02 | Customers and Vehicles | Advisor, Manager |
| 03 | Inventory and Purchasing | Manager, parts staff |
| 04 | Finance and Invoicing (VAT / ZATCA) | Advisor, Accountant, Manager |
| 05 | Accounting | Accountant, Admin |
| 06 | Team and HR | Admin, Manager |
| 07 | Analytics and Business Intelligence | Admin, Manager, Accountant |
| 08 | Marketing and Growth | Manager, marketing staff |
| 09 | Compliance and Safety | Manager, Admin |
| 10 | AI and Automation | All, feature-dependent |
| 11 | Advanced and Emerging Tech | PRO and ENTERPRISE plans |
| 12 | System and Settings | All, some admin-only |
| 13 | Platform Administration | Platform Admin |
| 14 | Customer Portal | End customers |
| 15 | Technician Portal (desktop and mobile) | Technicians |

## Roles and plans as the manual uses them

The manual's chapters are written around six operational roles and three plan names as they appear in the current application: roles PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN and ACCOUNTANT; plans STARTER, PRO and ENTERPRISE. The wider platform defines 24 professional roles and the commercial tiers Basic, Standard and Premium; the manual uses the shorter set because that is what the role badge and plan label show on screen. Treat the six as the training-level grouping of the 24.

| Role badge | What the user typically sees |
|---|---|
| ADVISOR | Operations, Customers and Vehicles, Customer Experience and Growth |
| TECHNICIAN | Technician portal: My Jobs, Time Clock, Parts, Guides, Attendance |
| MANAGER | Everything an advisor sees plus Inventory, Team and HR, Analytics, Marketing, Approvals |
| ACCOUNTANT | Finance, Accounting, VAT and ZATCA, reports |
| ADMIN | Garage setup, users and RBAC, subscription, integrations, backups, audit |
| PLATFORM_ADMIN | Cross-tenant administration |

## Reading path by situation

1. **New to the platform.** Read Getting Started (logging in, understanding your role, navigating, the dashboard, getting help), then the chapter for your daily work.
2. **Looking for one task.** Go to the chapter matching the sidebar group; every section is a numbered procedure with the menu path in `Sidebar group → Item` notation and the route in backticks (for example `/job-cards`).
3. **Training a team.** Pair the manual with the role-based training tracks in [02_role_based_training_tracks.md](02_role_based_training_tracks.md); each track lists the matching chapters under Further Reading.
4. **Supporting a customer.** Support staff start from the FAQ and how-to sets in the knowledge base folder next to the manual, then drop into the chapter for detail.

## Anatomy of a chapter

Every chapter uses the same skeleton so users can predict where to look.

| Element | Purpose |
|---|---|
| Roles at a glance | Which roles and plans can open the screens in the chapter |
| Numbered sections per screen | One section per sidebar item, headed with the route |
| Numbered procedures | Steps in the order the UI presents them, with the exact button labels |
| Tabs and detail panels | Described in words: what each tab lists and what actions it offers |
| Typical day flow | An end-to-end narrative for the role (for example the advisor's Appointment → Estimate → Job Card → Invoice → Payment chain) |
| Quick reference | A closing table of the most-used actions and paths |

Example from Chapter 2: the Customers screen is a two-panel layout with a searchable list on the left and the selected profile on the right, four summary cards across the top (total customers, total vehicles, active jobs, unpaid invoices), and tabs for Vehicles, Job History, Invoices and Payments, and Notes. Adding a vehicle starts with a 17-character VIN decode that auto-fills make, model and year, with a warning if the VIN is the wrong length.

## Conventions

- **Bilingual.** English and Arabic RTL are primary; five more languages are in progress. Menu labels are quoted in English in the manual; Arabic labels follow the translation keys.
- **Never practise on live data.** Every chapter and track assumes a demo or sandbox garage for exercises.
- **Integration-gated features are flagged.** Chapters call out when a button depends on an external key or a plan level.
- **Cross-references.** Chapters link to the endpoint catalog so a power user or integrator can see the API behind the screen.

## Maintaining the manual

1. When a screen changes, update the matching chapter in the same change set as the code (the development plan's Definition of Done requires documentation updates).
2. Keep menu paths and route names exact; they are what users search for.
3. Re-check role and plan gating tables after any RBAC matrix change.
4. Record the manual version alongside the Design System version in release notes.

## Open items

- Confirm whether the manual's six-role, three-plan naming or the platform's 24-role, Basic/Standard/Premium naming should appear on screen going forward.
- Add Arabic-language chapter equivalents; the bilingual report in the governance brief found almost no Arabic-only documentation.
- Decide whether screenshots will be added once the Design System v14 screens are frozen.
