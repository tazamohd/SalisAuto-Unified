# How to Study This Platform

| | |
|---|---|
| **Audience** | New staff, trainers, customer-success onboarding leads, anyone reading the PROJECT set for the first time |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_module_by_module_study_notes.md`, `03_glossary_of_terms.md`, `04_self_check_questions.md`, `../09_Expert_Training/01_expert_curriculum_overview.md`, `../05_UIUX/02_navigation_and_information_architecture.md` |

## Summary

SALIS AUTO is large: 156+ modules, 235 UI pages, 18 workflow-based navigation groups, and a 16-chapter user manual. Nobody learns it screen by screen. This document gives a study strategy that starts from the operating chain every garage follows, layers on the role and plan filters that decide what you can see, and then walks the manual and training tracks in a deliberate order. Follow it and you will be ready for the self-check questions in four weeks of part-time study.

## Start with the mental model, not the menus

Memorise three things before opening any screen.

1. **The tenant.** Every business on the platform is a *garage*. Your login belongs to one garage and you only ever see that garage's data. Isolation is enforced by `garageId` at the storage, API, session, and database layers. Multi-branch groups add branch scoping and, on the top plan, franchise features.
2. **The five-step chain.** Work flows Appointment → Estimate → Job Card → Invoice → Payment. Every role owns part of that chain, and every manual chapter is a zoom-in on one link of it.
3. **The customer journey.** At the process level the chain is described as Intake → Service → Quality → Delivery. Job cards move through six states: Draft → Pending Approval → In Progress → QC Check → Ready → Completed.

If you can draw the chain and the six job-card states from memory, the rest of the platform becomes a set of tools attached to those steps.

## Know what shapes your view: role and plan

Two facts decide which sidebar groups a user sees.

| Factor | What it does | Where to check |
|---|---|---|
| **Role** | Filters menu groups and actions. The engineering manual uses six application roles (PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN, ACCOUNTANT); the product catalogue describes 24 professional roles across SYSTEM, GARAGE, BRANCH, and FRANCHISE scopes. | Profile page role badge |
| **Plan** | Gates whole feature groups. The manual uses STARTER, PRO, ENTERPRISE; commercial docs use Basic, Standard, Premium plus bespoke Enterprise. PRO-level unlocks Emerging Technologies; ENTERPRISE-level unlocks Enterprise & Franchise. | System & Settings → Subscription |

Discrepancy note: the six-role and three-plan names come from the engineering manual, while the 24-role and Basic/Standard/Premium names come from the product fact sheet. Treat the manual names as what you will see on screen today and the 24-role catalogue as the RBAC template library behind them.

A missing menu is almost always a role or plan restriction, not a bug. Feature flags can additionally switch individual features on or off within a plan.

## The four-week study plan

Each week assumes roughly four hours. Use a test or sandbox garage; never practise on real invoices or job cards.

| Week | Focus | Read | Do |
|---|---|---|---|
| 1 | Orientation and navigation | Manual 00 Getting Started; Training 00 Orientation | Log in, change password on Profile, list two sidebar groups you can see and one you cannot, find the Quick Actions button and press Ctrl/Cmd + K |
| 2 | The front office | Manual 01 Operations, 02 Customers & Vehicles, 14 Customer Portal | Create a test customer and vehicle, book an appointment, raise an estimate, convert it to a job card |
| 3 | Money and parts | Manual 03 Inventory & Purchasing, 04 Finance & Invoicing, 05 Accounting | Create an invoice with 15% VAT, record a partial payment, issue a gate pass on a paid invoice, post one balanced journal entry |
| 4 | People, insight, and administration | Manual 06 Team & HR, 07 Analytics, 09 Compliance, 12 System & Settings, 13 Platform Admin, 15 Technician Portal | Run a custom report and export it, review the audit trail, clock in on the mobile technician portal |

After week 4, attempt `04_self_check_questions.md`, then choose a role track in `../09_Expert_Training/`.

## Reading order for the source material

The manual is organised to match the sidebar, so read it in the order the sidebar presents the work.

1. **Manual chapter 00** — login, logout, role visibility, navigation, Dashboard, help.
2. **Chapters 01 and 02** — job cards, appointments, estimates, scheduling, bays and QC; then customers, vehicles, fleet, reminders.
3. **Chapters 03 to 05** — inventory and restocking, invoicing and ZATCA, and the accounting suite.
4. **Chapters 06 to 09** — HR and payroll, analytics, marketing, compliance and audit.
5. **Chapters 10 and 11** — AI features and plan-gated advanced technology.
6. **Chapters 12 to 15** — settings, platform administration, and the two portals.

Pair each chapter with the matching training track lesson. The training is built as Modules → Lessons, and every lesson has four parts: Objective, Steps with the real menu path, a Hands-on Exercise, and a Knowledge Check. Menu paths are written as `Sidebar group → Item`, for example Operations → Job Cards.

## Study habits that work on this platform

- **Filter first, then act.** Job Cards, Invoices, Estimates, Appointments, and Payments all have garage and status filters plus a search box. Narrow the list before clicking.
- **Learn the keyboard early.** Ctrl/Cmd + K opens Quick Actions; forms save with Ctrl/Cmd + S; Esc closes. Turn the full set on under Settings → Shortcuts.
- **Bookmark routes.** Every page is reachable by URL even if it is not in your sidebar. Note the route shown in each manual heading, such as `/job-cards`.
- **Watch the status badges.** Most learning mistakes come from acting on a record in the wrong state (an unapproved estimate, an unpaid invoice). The manual and secrets guide spell out the precondition for every action.
- **Note what is gated.** Where a feature needs an integration key (SMS, WhatsApp, email, OpenAI, ZATCA credentials, online card payment) the manual says so. Do not assume a preview screen is live.
- **Switch to Arabic once.** Choose Arabic from the top bar and watch the whole layout mirror to RTL. Arabic is the primary language; six others are supported.

## Where to go when stuck

| Need | Go to |
|---|---|
| A quick how-to | Knowledge base front-office and back-office articles (66 short articles) |
| A symptom → cause → fix table | Knowledge base FAQ and troubleshooting |
| Hidden features | Knowledge base "secrets" guide (45 power-user tips), summarised in `../09_Expert_Training/02_power_user_techniques.md` |
| Word meanings | `03_glossary_of_terms.md` |
| Human help | In-app Help, then support@salisauto.app |

## Open items

- Confirm which role model (six application roles vs 24 catalogue roles) a given deployment exposes in Profile, so trainers can align exercises. `[to confirm]`
- Confirm the current plan names shown in System & Settings → Subscription for the live tenant used in training. `[to confirm]`
