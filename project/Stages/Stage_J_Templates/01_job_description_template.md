# Job Description Template

| | |
|---|---|
| **Audience** | Hiring managers, operations or people lead, founder, recruiters and job boards |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_onboarding_plan_template.md`, `../Stage_K_Team_Organization_Pack/01_org_chart_and_the_24_roles.md`, `/c/docs/_WRITING/_PROJECT_PLANS/10_hr_team_plan.md`, `/c/docs/_WRITING/_PROJECT_PLANS/93_interview_question_library.md`, `/c/docs/_WRITING/_PROJECT_PLANS/44_performance_career_ladder_manual.md` |

## Summary
This template produces a job description that states outcomes rather than duties, places the role on the ladder, defines the interview loop, and records the Saudization and compensation posture. It follows the people principles in the HR plan: hire for ownership and judgment, Saudi-resident and Arabic-fluent first, pay competitive not extravagant. The worked example is a senior full-stack engineer, the second hire in the Y1 sequence.

## Purpose and when to use
Write one before opening any requisition. The hiring sequence in the HR plan (20 roles across Y1) supplies the order; this template supplies the content. Reuse the same document for the job board (public section) and the interview panel (internal section).

## Fill-in structure

### Public section
| Field | Entry |
|---|---|
| Title and level (ladder code) | |
| Reports to | |
| Location and work mode | |
| Why this role exists (2 sentences) | |
| Outcomes in the first 12 months (3 to 5) | |
| What you will do (5 to 8 bullets) | |
| What you bring (must-have, nice-to-have) | |
| Languages | |
| Compensation and equity posture | |
| Saudization note | |
| How we hire (loop summary) | |

### Internal section
| Field | Entry |
|---|---|
| Target start month from the hiring sequence | |
| Budget band and equity band | |
| Interview loop: stages, interviewers, questions from the library | |
| Scorecard dimensions | |
| Sourcing channels | |

## SALIS AUTO worked example: Senior Full-stack Engineer (E3)

### Public section
**Title.** Senior Full-stack Engineer (E3). Reports to the Tech Lead / VP Engineering. Riyadh, hybrid; Saudi-resident preferred.

**Why this role exists.** SALIS AUTO is the Arabic-first, ZATCA-native garage management platform for Saudi Arabia. This role reinforces delivery velocity on a React 18 + TypeScript + Node/Express + PostgreSQL codebase that is being decomposed from a legacy monolith into modular domain routes.

**Outcomes in the first 12 months.**
1. Own one product domain end to end (for example parts and inventory or the technician PWA) with zero Sev-1 incidents attributable to it.
2. Ship ZATCA-conformant changes through the release checklist with no clearance regressions.
3. Raise test coverage in your domain to the team threshold and keep TypeScript errors at zero.
4. Mentor one mid-level engineer to independent feature ownership.

**What you will do.**
- Design and build features across the React front end (shadcn/ui, Tailwind, TanStack Query) and the Express API with Drizzle ORM and Zod validation.
- Enforce tenant isolation by `garageId` at storage, API, and session layers in everything you ship.
- Build Arabic RTL-first screens and add every string to all seven locale files.
- Write unit, integration, and end-to-end tests; participate in on-call with the runbooks.
- Review code, write architecture decision records, and improve the engineering handbook.

**What you bring.** Must have: 5+ years shipping production TypeScript across front end and back end; relational database design; experience with multi-tenant SaaS or equivalent isolation concerns; evidence of owning a production incident from signal to fix. Nice to have: e-invoicing or fiscal compliance integrations; RTL and i18n experience; PWA or mobile web; Arabic reading ability.

**Languages.** English working proficiency required; Arabic strongly preferred.

**Compensation and equity.** Base benchmarked to the Riyadh and Jeddah market; equity grant for roles 1 to 10 in the hiring sequence; annual performance bonus per the compensation philosophy.

**Saudization.** Saudi nationals are actively encouraged to apply; HRDF programmes may apply. Compensation bands are identical for Saudi and non-Saudi staff.

**How we hire.** Recruiter screen, hiring manager conversation, technical exercise on a realistic slice of the codebase, system design and incident discussion, values and Saudi-context conversation with the Founder, references.

### Internal section
| Field | Entry |
|---|---|
| Target start | M1 in the Y1 hiring sequence (role 2 of 20) |
| Budget band | `[to confirm]` |
| Loop | Stage 1: 30-minute screen. Stage 2: 60-minute technical exercise. Stage 3: 60-minute system design. Stage 4: 45-minute Founder conversation. Stage 5: references. |
| Questions from the library (E3) | "Describe a system you designed from scratch; what did you get right and wrong?" "Tell me about a time you mentored or pulled a peer along." "How do you decide when to introduce a new dependency versus build in-house?" "Walk me through a production incident you owned; what did you change after?" |
| Saudi-context questions | Familiarity with ZATCA e-invoicing concepts; experience building for Arabic users |
| Scorecard | Technical depth, ownership, communication, mentoring, Saudi-context fit; each 1 to 4 with written evidence |
| Never ask | Questions on religion, marital status, family plans, age, nationality beyond work-authorisation, or health |
| Sourcing | LinkedIn Saudi-resident targeting, Bayt, Mihnati, referrals with bonus, university networks (KSU, KAU, KFUPM, PSU) |

### Calibration
The panel meets within 24 hours of the last interview; each interviewer submits the scorecard before discussion; the hiring manager decides; the Founder approves lead hires only.

## Open items
- Set the budget band and equity band for E3 `[to confirm]`.
- Confirm the technical exercise repository and time limit with the Tech Lead.
