# Who This Handbook Is For and How to Read It

| | |
|---|---|
| **Audience** | Every reader of the handbook, before starting any other chapter |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_what_is_salis_auto.md`, `../README.md`, `../11. References and Appendices/03_roles_and_modules_quick_tables.md` |

## Summary

This document maps readers to chapters. SALIS AUTO serves 24 professional roles across four scopes plus external portal users, and each group needs a different slice of the handbook. It also explains the conventions used in every chapter and how this handbook relates to the task-level user manual, the training tracks, and the engineering documentation.

## Reader personas and their chapters

The 24 roles group naturally into a few reading personas. The table pairs each persona with the chapters that matter most.

| Persona | Roles included | Read first | Read next |
|---|---|---|---|
| Owner and executive | Business Owner, Franchise Owner, General Manager | 1, 8, 10 | 3, 6 |
| Operations management | Garage Manager, Branch Manager, Service Manager | 2, 3 | 5, 8 |
| Front desk and advisors | Service Advisor, Receptionist, Call Center Agent, Customer Service Representative, BDC Specialist | 2, 5 | 9 |
| Workshop floor | Lead Technician, Technician, Apprentice Technician, Quality Control Inspector | 2, 4 | 6 |
| Parts and purchasing | Parts Manager, Inventory Controller, Purchase Agent, Warehouse Manager | 2, 9 | 8 |
| Finance | Finance Manager, Accountant | 2, 8 | 7 |
| People | HR Manager, Assistant | 3 | 7 |
| Growth and data | Marketing Manager, Customer Success Manager, Data Analyst | 5, 8 | 10 |
| Compliance and security | Compliance Officer, System Administrator | 7 | 6, 11 |
| Enterprise and fleet | Franchise Manager, Fleet Manager | 3, 9 | 4 |
| Technology | AI Automation Specialist, System Administrator | 4, 9 | 7 |
| External partners | Vendor/Supplier, Purchase Agent portal users, Parts Network members | 2 (inventory), 9 | 5 |

## Reading paths for common tasks

1. **Evaluating the platform for purchase.** Read Chapter 1, then the four documents in Chapter 2. Finish with Chapter 5 for the customer view and Chapter 8 for what the owner will see on dashboards.
2. **Preparing an enterprise or public-sector tender response.** Read Chapter 7 in full, then Chapter 6, then the quick tables in Chapter 11. Chapter 9 covers integration questions.
3. **Planning a franchise rollout.** Read Chapter 3 on multi-branch operations, Chapter 9 on white-label branding, and Chapter 8 on consolidated reporting.
4. **Onboarding as a new employee.** Read Chapter 1, then the Chapter 2 document closest to your job, then the glossary in Chapter 11. Move to the role-specific training track in the DOCWRITR training folder once you have a login.
5. **Briefing on AI and future direction.** Read Chapter 4 and Chapter 10.

## Conventions

| Convention | Meaning |
|---|---|
| Route in backticks, for example `/job-cards` | The screen path in the web app; use it to find the matching section of the user manual |
| Table with Audience, Status, Last updated, Related | Every document opens with this block so readers know who it is for and where to go next |
| `[to confirm]` | A fact the sources did not settle; treat as provisional |
| Discrepancy note | When two sources disagree the handbook picks one and says so in one line |
| Environment variable names such as `DATABASE_URL` | Named for orientation only; values are never printed anywhere in the handbook |
| SAR | Saudi riyal, the default currency on every financial screen |

Arabic-origin regulatory terms are used as they appear in Saudi practice: ZATCA (Zakat, Tax and Customs Authority), Fatoorah (the ZATCA e-invoicing programme), GOSI (General Organization for Social Insurance), Nitaqat (Saudization quota programme), PDPL (Personal Data Protection Law), SDAIA (Saudi Data and Artificial Intelligence Authority), NCA-ECC (National Cybersecurity Authority Essential Cybersecurity Controls), SAMA (Saudi Central Bank), Mada (the domestic debit card network), and Qiwa and Mudad (labour and payroll platforms).

## How this handbook relates to other documentation

The handbook is the narrative layer. Other libraries hold the detail.

| Library | What it holds | When to use it |
|---|---|---|
| This handbook (`h/`) | Concepts, why each module exists, how modules relate | Orientation, evaluation, briefings |
| User manual (`/c/DOCWRITR/manual/`) | Numbered click-by-click procedures per menu area, 16 chapters | Doing a task on a specific screen |
| Endpoint catalog (`/c/DOCWRITR/endpoints/`) | API routes by domain with auth guards | Integration and security review |
| Training tracks (`/c/DOCWRITR/training/`) | Orientation plus five role tracks and assessments | New-hire onboarding |
| Knowledge base (`/c/DOCWRITR/knowledge-base/`) | How-to for front and back office, FAQ, power-user tips | Support and self-service |
| Project docs (`../2/`) | PRD, SRS, user stories, architecture, RBAC matrix, business and sales plans | Product and commercial deep dives |
| Topic briefs (`/c/docs/_WRITING/01_briefs/`) | 30 dense briefs, one per topic | Fact-checking a chapter |

Chapter 11 lists these libraries with a fuller description of what each holds.

## What the handbook deliberately leaves out

- Step-by-step screen instructions. The manual owns those.
- Deployment commands, container configuration, and database migration steps. The engineering docs own those.
- Pricing tables beyond tier names and SLA figures. The sales playbook owns those.
- Any credential, token, or connection string.

## How to keep the handbook current

Each document carries a Status and Last updated line. When a product fact changes, update the affected document, adjust the Last updated date, and check the glossary and quick tables in Chapter 11 for the same fact. Discrepancy notes should be resolved and removed once the underlying sources agree.

A suggested review cadence:

| Trigger | Action |
|---|---|
| Major release or new navigation group | Update Chapter 2 or 3 and the module quick table |
| New regulation or ZATCA phase | Update Chapter 7 and the glossary |
| New country entry | Update Chapter 10 and the sustainability chapter's Vision 2030 references |
| Pricing or tier change | Update Chapter 1 commercial shape |

## Open items

- Whether a printed or PDF edition of the handbook is planned `[to confirm]`.
- Owner of the handbook for ongoing updates `[to confirm]`.
