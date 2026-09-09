# Onboarding Reading Path for New Hires

| | |
|---|---|
| **Audience** | Every new employee in the first 30 days; hiring managers and onboarding buddies |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_company_and_product_overview.md](01_company_and_product_overview.md) · [../Training & Development/01_training_program_overview.md](../Training%20%26%20Development/01_training_program_overview.md) · [../User Documentation/01_user_manual_index.md](../User%20Documentation/01_user_manual_index.md) |

## Summary
This document is the ordered reading list for a new hire's first month. It sequences the company overview, the communication norms, the product manual and the role-specific material so that nobody has to guess where to start. It also sets the expectations that come with the reading: what you should be able to do at day 1, day 7 and day 30.

## Principles for onboarding

The internal communications plan sets five habits that the reading path reinforces:

1. Default to async; meetings are for what async cannot solve.
2. Decisions are written down; if it is not in the decision log it did not happen.
3. Public channels by default, direct messages only when sensitive.
4. Arabic and English are both first-class; material decisions are documented bilingually when the audience is mixed.
5. No customer PII in unsecured channels, ever.

On day 1 you receive a "how we communicate" document, the channel list, the meeting calendar, a walkthrough of the decision log, and a buddy for the first 30 days. Your manager sets the 1:1 cadence (bi-weekly, 30 minutes, per the company rhythm).

## Day 1 to day 3: everyone

| Order | Read | Why |
|---|---|---|
| 1 | [Company and product overview](01_company_and_product_overview.md) | Shared vocabulary and the scale of the platform |
| 2 | [Executive one-pager](../Executive_Pack/01_executive_one_pager.md) | The story we tell investors and partners |
| 3 | [OKR programme and operating rhythm](../02_Project%20Management%20%26%20Strategy/01_okr_program_and_operating_rhythm.md) | How goals cascade and how weeks are structured |
| 4 | Training Orientation (DOCWRITR training/00-orientation.md) | Roles, plans, sidebar, language switch, dashboard |
| 5 | [User manual index](../User%20Documentation/01_user_manual_index.md) | Map of the 16 manual chapters |

Expected outcome by day 3: you can log into the sandbox garage, switch to Arabic RTL, name the six in-app roles and the three in-app plan tiers, and explain what ZATCA Phase 2 means for a garage.

## Day 4 to day 10: by function

| Function | Core reading | Supporting reading |
|---|---|---|
| Engineering | DOCWRITR DEPLOYMENT.md, DATABASE.md, FRONTEND.md, ENDPOINTS.md | [Utilities_Openapi](../Utilities_Openapi/README.md), [Admin & Maintenance](../Admin%20%26%20Maintenance/README.md) |
| Product and design | Briefs 05 (navigation groups), 06 (modules catalogue), 08 (design system) | [Features_Garage](../Product%20%26%20Module%20Documentation/Features_Garage/README.md) |
| Customer success and support | Manual chapters 00 to 04, knowledge-base how-to articles | [Help Center & Support](../Help%20Center%20%26%20Support/README.md), [Best Practices](../Best%20Practices/README.md) |
| Sales and marketing | Brief 26 (sales and demo materials), brief 27 (pricing and SLA tiers), master strategic narrative | [Executive_Pack](../Executive_Pack/README.md), [Manufacturing_Media](../Manufacturing_Media/README.md) |
| Finance and operations | [Unit economics](../03_Business%20%26%20Financial%20Documentation/01_unit_economics.md), [Treasury, tax and Zakat notes](../03_Business%20%26%20Financial%20Documentation/03_treasury_tax_and_zakat_notes.md) | Manual chapter 05 (accounting), brief 16 |
| People and HR | [HR and payroll management](../Management_Functionalities/04_hr_and_payroll_management.md), brief 17 | [Employee development paths](../Training%20%26%20Development/03_employee_development_paths.md) |
| Compliance and security | Brief 09 (Saudi localisation and compliance), brief 12 (security) | [Data hygiene best practices](../Best%20Practices/03_data_hygiene_best_practices.md) |

Expected outcome by day 10: you have completed the role training track that matches your function (service advisor, technician, manager, accountant, or admin) in the sandbox, including its hands-on exercises.

## Day 11 to day 30: depth and rituals

- Attend one all-hands (bi-weekly, 30 minutes: founder opening, KPI snapshot, spotlight, function updates, Q&A).
- Sit in on two customer conversations. The founder's own rhythm is two per week; every function should hear the customer's voice in month one.
- Read the theme overview in the wave-1 expansion library that matches your function (for example theme 14 process excellence for operations, theme 09 HR and talent for people, theme 03 devops for engineering).
- Write one decision-log entry or one knowledge-base article. Producing a document is the fastest way to learn the documentation norms.
- Complete the security awareness module `[to confirm: module location in the LMS]`.

Expected outcome by day 30: your manager signs off the competency checklist for your role, you have shipped one artefact (code, document, campaign, or ticket resolution) and you know which OKR your work ladders up to.

## Reading the source libraries

The company keeps three documentation layers. Knowing which one to open saves hours.

| Layer | Location | Use it when |
|---|---|---|
| Topic briefs (30) | `docs/_WRITING/01_briefs/` | You need dense facts on one topic in ten minutes |
| Full topics and deep dives | `docs/_WRITING/02_full_topics/`, `03_wave1_expansion/`, `04_wave2_discoveries/` | You need buyer-grade or investor-grade depth |
| Project plans (101) | `docs/_WRITING/_PROJECT_PLANS/` | You need the operating plan for a function |
| Engineering docs and manual | `DOCWRITR/` | You need what the shipped software actually does |

When two sources disagree, the engineering docs win for product behaviour and the fact sheet in the writer brief wins for commercial numbers. Note the discrepancy in whatever you write.

## Onboarding checklist for managers

- [ ] Accounts created with the correct role and 2FA enforced for admin-level roles
- [ ] Sandbox garage access issued (never train on live tenant data)
- [ ] Buddy assigned and first-week calendar populated
- [ ] Reading path above adapted to the role and shared on day 1
- [ ] 30-day competency sign-off scheduled
- [ ] Onboarding NPS survey sent at day 30 (target above 4 out of 5)

## Open items
- Confirm the LMS location of the security awareness module and whether it is mandatory before production access.
- Decide whether the day-30 artefact requirement applies to part-time and contractor hires.
