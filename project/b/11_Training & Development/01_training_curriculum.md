# Training Curriculum

| | |
|---|---|
| **Audience** | Trainers, HR managers, Customer Success managers running onboarding, implementation partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_role_tracks_summary.md](./02_role_tracks_summary.md), [03_certification_and_assessment.md](./03_certification_and_assessment.md), `../Learning & Certification/`, `../Help Center & Support/` |

## Summary

This document describes the complete SALIS AUTO training curriculum: the 30-minute Quick Start, the orientation everyone completes, the five role-based tracks, the video library, the in-app learning management system, and the delivery modes. It consolidates the codebase training course and the training and onboarding brief. Demo account identifiers and passwords are deliberately omitted; trainers obtain them from the environment owner.

## Curriculum at a glance

| Step | Course | Audience | Approximate time |
|---|---|---|---|
| 0 | Quick Start | Any first-time user | 30 minutes |
| 0 | Orientation | All new users | about 1 hour |
| A | Track 01 Service Advisor | ADVISOR | 4 to 5 hours |
| B | Track 02 Technician | TECHNICIAN | about 4 hours |
| C | Track 03 Manager | MANAGER | 6 to 8 hours |
| D | Track 04 Accountant | ACCOUNTANT | 6 to 7 hours |
| E | Track 05 Admin and Platform Admin | ADMIN, PLATFORM_ADMIN | 7 to 8 hours |
| — | Assessments (quizzes, capstones, sign-off) | Trainers | as needed |

Every track uses the same structure: Modules contain Lessons; every Lesson has an Objective, Steps using real menu paths, a Hands-on Exercise, and a Knowledge Check; every track ends with a Final Assessment checklist and cross-references the matching User Manual chapter.

## The 30-minute Quick Start

Six parts of five minutes each cover the canonical loop.

1. **First steps.** Open the URL, sign in, explore the dashboard (Revenue Today, Active Jobs, Pending Appointments, Low Stock Alerts).
2. **Create the first customer.** Customers, Add Customer, name, email, phone, save.
3. **Add a vehicle.** From the customer profile, Vehicles tab, make, model, year, VIN, plate.
4. **Book an appointment.** Appointments, New, customer, vehicle, service type, date and time, confirm.
5. **Create a job card from the appointment.** Convert on arrival, assign a technician, track to completion.
6. **Tour the key modules.** Invoices, Inventory, Reports, Settings.

## Orientation (all users)

| Module | Lessons |
|---|---|
| 1 Meet the platform | What SALIS AUTO is; logging in |
| 2 Roles, plans, and visibility | Understanding roles; understanding plans and plan gating |
| 3 Getting around | Sidebar, global search, notifications; language, RTL, profile |
| 4 Dashboard and help | Reading the dashboard; getting help |
| Glossary and final checklist | |

Key teaching points: what a user sees is decided by role and by the garage's plan; Arabic switches the whole layout to RTL; global search is the fastest way to reach any record.

## Role tracks (summary)

Detailed module lists are in the role tracks document. In brief:

- **Service Advisor.** Front-desk daily flow, search-first working, customers and vehicles with VIN decode, appointments and check-in, estimates, job cards, tracking links, invoicing and payment, reminders, reviews and loyalty, a full walk-in-to-paid workflow.
- **Technician.** Portal on desktop and mobile, availability, clock-in with Face ID and GPS, job list and status changes, photos and digital walkaround, parts lookup and requests, service guides and knowledge base.
- **Manager.** Dashboard oversight, scheduling and technician assignment, inventory and purchasing oversight, team and HR (attendance, leave, reviews, payroll basics), analytics and BI, marketing and growth.
- **Accountant.** Invoicing and payments, VAT and ZATCA e-invoicing, the accounting suite (chart of accounts, journals, ledger, trial balance, statements, AR and AP), multi-currency, month-end close, refunds and reconciliation.
- **Admin and Platform Admin.** Tenant setup, users and RBAC, permissions and 2FA, subscription and plan gating, feature flags, platform billing, integrations and payment gateways, backup, export and import, system health, audit trail.

## Video library

Ten core videos, 5 to 30 minutes each, organised into five series.

| Series | Count | Examples |
|---|---|---|
| Getting Started | 5 | Getting Started (5 min), Dashboard Deep Dive (15 min) |
| Core Operations | 8 | Creating Job Cards (25 min), Task Management Workflow (20 min) |
| Advanced Features | 6 | Inventory Management (18 min), Customer Relationship Management (22 min) |
| Role-Based Training | 5 | Administrator Complete Training (30 min), Manager Training (25 min), Technician Training (20 min) |
| Administration | 4 | Invoicing and Payments (20 min) |

Every script follows the same arc: intro with logo and welcome, logging in, main content for the role's workflow, closing with next steps and a call to action.

## In-app LMS and onboarding program

- The in-app learning management system lives on the training page inside the platform; mandatory courses are attached to each of the 24 roles at user creation, and the HR manager dashboard surfaces completion rates.
- Employee onboarding sequence: Welcome, Employee Handbook, Initial Setup, Platform Introduction, Role-Specific Overview.
- MFA-enabled account setup is a seven-step flow: register, verify email, enable MFA, scan QR, enter code, complete profile, sign in.
- Refresher cadence: quarterly and annual.

## Delivery modes

| Mode | Use |
|---|---|
| Instructor-led | Onboarding cohorts, multi-branch rollouts |
| Self-paced | Videos plus how-to articles |
| Interactive simulation | Sandbox garage with seeded data |
| Ongoing support | Knowledge base, quarterly refreshers, CSM touchpoints |

Older documentation also describes three context tracks (Garage Management, Spare Parts, CRM) switched from the top navigation, with two sample scenarios each.

## Sandbox for training

The seeded demo environment provides 141+ modules, 6,250+ sample records, 70 staff users across the 24 roles, 200 customers, and 35+ stock images. Rules:

- Never train on live data.
- Reset the sandbox before each cohort.
- Credentials come from the environment owner and are never written into training materials.

## Running a training session

1. Give each trainee the training folder and the User Manual.
2. Provision a demo garage and one account per trainee role.
3. Work through the trainee's track in order, completing every hands-on exercise in the app.
4. Run the quiz open-book (80% to pass), then the capstone in the sandbox.
5. Complete the trainer sign-off table and record completion in the LMS.

## Open items

- Confirm the seeded demo counts (141+ modules versus the fact sheet's 156+) reflect the current build.
- Confirm whether the three context tracks (GMS, SP, CRM) are still in the product navigation.
- Confirm Arabic voice-over availability for all ten core videos.
