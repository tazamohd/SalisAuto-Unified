# Training Curriculum

| | |
|---|---|
| **Audience** | Trainers, HR, customer success, new staff at customer garages and at SALIS AUTO |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_certification_program.md](02_certification_program.md) · [03_onboarding_by_persona.md](03_onboarding_by_persona.md) · [../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md](../06_Feature_Modules_and_Requirements/03_user_stories_by_role.md) · [../10_Customer_Support_and_Experience/01_support_model_and_tiers.md](../10_Customer_Support_and_Experience/01_support_model_and_tiers.md) |

## Summary

The SALIS AUTO training course is a role-based curriculum built from the user manual. Everyone starts with Orientation, then completes the track for their role. Each track is organised as modules and lessons; every lesson has an objective, steps using real menu paths, a hands-on exercise, and a knowledge check. Each track ends with a final assessment checklist and an estimated duration. This document is the curriculum map.

## Curriculum overview

| Step | Course | Audience | Approximate time |
|---|---|---|---|
| 0 | Orientation | All new users | ~1 hour |
| A | Track 01 Service Advisor | ADVISOR | 4 to 5 hours |
| B | Track 02 Technician | TECHNICIAN | ~4 hours |
| C | Track 03 Manager | MANAGER | 6 to 8 hours |
| D | Track 04 Accountant | ACCOUNTANT | 6 to 7 hours |
| E | Track 05 Admin and Platform Admin | ADMIN, PLATFORM_ADMIN | 7 to 8 hours |
| — | Assessments (quizzes, capstones, sign-off) | Trainers | — |

Recommended paths: Service Advisor → Orientation, Track 01, assessments. Technician → Orientation, Track 02, assessments. Manager → Orientation, Track 03 (skim Tracks 01 and 02). Accountant → Orientation, Track 04. Admin → Orientation, Track 05 (skim all others for support duties).

## How to run the training

1. Give each trainee the training folder plus the user manual.
2. Set up a demo or sandbox garage so exercises never touch live data.
3. Work through the trainee's track in order; complete every hands-on exercise in the app.
4. Use the assessment pack for the quiz, capstone scenario, and trainer competency sign-off.
5. Cross-reference the manual chapters listed under Further Reading in each track.

## Orientation (all users)

| Module | Lessons |
|---|---|
| 1 Meet the platform | What SALIS AUTO GMS is; logging in and first-login password change |
| 2 Roles, plans, and visibility | The six core roles (PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN, ACCOUNTANT) and why menus are hidden; plans (STARTER, PRO, ENTERPRISE) and which groups they unlock |
| 3 Getting around | Sidebar, search, notifications; language, RTL, and profile |
| 4 Dashboard and help | Reading the dashboard; where to get help |
| Glossary and final checklist | Terms and sign-off |

The six-role orientation set is a subset of the platform's 24 professional roles.

## Track 01 Service Advisor

Modules: front-desk basics and search-first working; customers and vehicles (adding a customer, VIN decode, vehicle history); appointments and booking (booking, check-in, rescheduling); estimates (creating, sending, approving, converting); job cards (creating and assigning, tracking status, the customer tracking link); invoicing and taking payment (raising the invoice, recording payment); customer communication (service reminders, reviews and loyalty); putting it together (walk-in to paid). Final assessment checklist.

## Track 02 Technician

Modules: getting started on the technician portal (desktop and mobile); clocking in and out and attendance; My Jobs (viewing and updating assigned jobs); documenting work (photos, notes, progress, digital walkaround); parts lookup and requesting parts; following service guides and the knowledge base; quality checks; gamification (points, badges, leaderboard). Final assessment checklist.

## Track 03 Manager

Modules: manager dashboard and daily oversight; scheduling and technician assignment; inventory and purchasing oversight; team and HR; analytics and business intelligence; marketing and growth; approvals workflow. Final assessment checklist.

## Track 04 Accountant

Modules: invoicing and payments; VAT and ZATCA e-invoicing (validate → generate QR → submit for clearance); the accounting suite (ten modules); currency and multi-currency; financial reports and month-end; refunds and reconciliation. Final assessment. Representative knowledge checks: VAT on a SAR 300 net invoice is SAR 45 for a SAR 345 total; every journal entry must balance; the balance sheet is "as of a date" while the income statement and cash flow are "for a period"; a gate pass requires a fully paid invoice and can be verified by Admin, Manager, or Advisor.

## Track 05 Admin and Platform Admin

Modules: garage and tenant setup and onboarding; user management and RBAC; subscription and billing; integrations and payment gateways; data backup, export, and import; system health and audit trail; security and compliance basics. Final assessment.

## Lesson template

```
Lesson N.N — Title
Objective: one line
Steps: numbered, using real menu paths and routes
Hands-on exercise: performed in the sandbox garage
Knowledge check: three questions
Further reading: manual chapter
```

## Internal staff training (SALIS AUTO employees)

| Programme | Audience | Cadence |
|---|---|---|
| Security awareness | All staff | Annual, with quarterly phishing simulations and biannual role-specific sessions |
| AI use policy and SDAIA awareness | All staff | Annual (SDAIA report 11) |
| Support agent rhythm | Support | Week-one productivity target; macros and queue rules |
| Engineering onboarding | Engineers | Repository READMEs, ADRs, runbooks, Definition of Done |
| Arabic UX review practice | Product and design | Per release |

## Content standards

- Arabic-first content with English available; every screen name given in both languages where the UI is bilingual.
- Short, modular, mobile-friendly; practice over theory.
- Examples drawn from Saudi context (Saudi plates, SAR amounts, Hijri dates, ZATCA flows).
- Updated on every major release; certification refresh follows.

## Open items

- Tracks 01 to 03 carry their own quizzes; the consolidated assessment pack covers Tracks 04 and 05. Add the missing rows to the sign-off table `[to confirm]`.
- Confirm the sandbox refresh cadence for training tenants.
