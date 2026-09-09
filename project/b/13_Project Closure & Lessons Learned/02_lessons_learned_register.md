# Lessons Learned Register

| | |
|---|---|
| **Audience** | Founder, engineering and product leads, project managers, new senior hires |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_project_closure_report.md](./01_project_closure_report.md), [03_retrospective_actions.md](./03_retrospective_actions.md), `../Lessons Learned & Industry Knowledge/02_lessons_from_deployments.md`, `../12_Future Trends & Innovation/02_innovation_program.md` |

## Summary

This register collects the lessons recorded across the SALIS AUTO program: the three headline lessons from the closure report, the reflections from the 100-plan milestone retrospective, and the engineering, documentation, and hardware lessons found in handoffs and QA reports. Each entry states the lesson, the evidence, and the practice adopted so the lesson is not merely noted but applied.

## How to read this register

| Field | Meaning |
|---|---|
| Id | L-nn, stable across documents |
| Area | Product, Engineering, Compliance, Customer, Documentation, Strategy, Hardware |
| Lesson | One sentence |
| Evidence | Where it showed up |
| Practice adopted | What changed as a result |

## Headline lessons (closure report)

| Id | Area | Lesson | Evidence | Practice adopted |
|---|---|---|---|---|
| L-01 | Customer | Invest in user training and onboarding early | Adoption lagged where onboarding was light; support load correlated with untrained tenants | Role tracks, Quick Start, activation definition with day-21 escalation, Customer Academy |
| L-02 | Product | Expand the early beta testing phase | Defects surfaced late in the December 2025 report that a longer beta would have caught | Design-partner cohort in the decade roadmap; P0 journeys gated in staging |
| L-03 | Engineering | Plan infrastructure scalability from the outset | Slow endpoints and pool pressure appeared under real load | Performance regression gate (no P95 degradation over 10%), k6 before releases, Redis-backed rate limiting |

## Strategy lessons (100-plan retrospective)

| Id | Area | Lesson | Evidence | Practice adopted |
|---|---|---|---|---|
| L-04 | Strategy | Saudi-first is an engineering constraint, not a marketing flavour | Plans written generically then localised were consistently weaker | Arabic first draft; compliance in the spine; Hijri, ZATCA, PDPL designed in |
| L-05 | Strategy | Discipline compounds; each plan makes the next easier | Later plans slotted into structure built by earlier ones | Annual re-baseline of Tier 1 plans, quarterly refresh of Tier 2, backlog file for what is owed |
| L-06 | Strategy | Moat thinking and the master narrative should come first | Moat analysis and narrative were written late (plans 70 and 68) | Any new venture starts with moat and narrative documents |
| L-07 | Strategy | Do not over-weight Year 2 surfaces | AI and ML strategy received more attention than its adoption warranted | Investment follows adoption signals; innovation stage gates |
| L-08 | Documentation | Plans are scaffolding, not the company | When plan and reality diverged, reality won | Plans refresh on every material decision; numbers cite sources |
| L-09 | Documentation | Some plans repeat and some KPIs conflict | Governance fragments across three plans; KPIs not aligned | Consolidation pass; single KPI source per metric |

## Engineering lessons (handoffs and QA)

| Id | Area | Lesson | Evidence | Practice adopted |
|---|---|---|---|---|
| L-10 | Engineering | Query-key to URL conversion must handle objects | Two critical bugs from filter objects flattened to `[object Object]` in URLs | Rewritten key handling; regression tests for single, query-param, and multi-segment keys |
| L-11 | Engineering | Argument order in shared helpers must be enforced by types | 70+ reversed API-call argument orders across 36 files | Generic mutation hook; typed helper signatures |
| L-12 | Engineering | Monolithic files block parallel work | 10,680-line schema and 11,752-line storage files | Split into domain modules with barrel exports; 500-line file guideline |
| L-13 | Engineering | Never leave work uncommitted or unpushed | 150+ modified files uncommitted; audit tooling repository with no remote | Daily push rule; token scopes verified at onboarding |
| L-14 | Engineering | Script names in images must match the manifest | Container entrypoint calls a migration script the manifest lacked | Build-time check that every script referenced by the image exists |
| L-15 | Engineering | Missing routes hide behind a passing UI | 17 missing routes found while pages rendered | Route-to-endpoint check in CI; system check counts 404 and 500 responses |
| L-16 | Security | Tenant scoping must be verified, not assumed | HR module and some portal endpoints flagged for scoping | Multi-tenant fuzz suite on every RLS-touching change |
| L-17 | Testing | Every fixed bug becomes a test | Regressions reappeared between reports | Bug lifecycle requires a regression test before closure |

## Customer and operations lessons

| Id | Area | Lesson | Evidence | Practice adopted |
|---|---|---|---|---|
| L-18 | Customer | Reporting and mobile are the weak spots | Both rated 3.8 of 5 while scheduling and inventory rated 4.6 to 4.7 | Customisable reporting workstream; mobile polish priority |
| L-19 | Customer | Support responsiveness drives satisfaction more than features | CSAT 4.6 of 5 with responsiveness as top driver | SLA timers, breach alarms at 75%, weekly SLA report |
| L-20 | Customer | Word of mouth between city garage owners drives growth and churn | Lifecycle theme finding | Reference program, Customer Advisory Board, customer of the quarter |
| L-21 | Hardware | Under-specified hardware breaks more onboardings than bugs | Recurring 2024 and 2025 onboarding failures traced to PCs, WiFi, printers | Hardware playbook attached to every SLA; site survey before go-live |
| L-22 | Documentation | English-only documentation does not serve an Arabic-first market | 98% of 11,790 files English-only | Arabic first-draft rule; translation operations plan |
| L-23 | Documentation | Large unnamed folders and giant exports are not duplicates until proven | April 2026 review found real content in apparent clutter | Diff before delete; archive policy in the 99_Archive folder |
| L-24 | Compliance | Compliance code deserves the highest test density | ZATCA and VAT errors are Sev-1 by definition | Golden-file VAT tests; ZATCA schema validation gated in CI |

## Register maintenance

- Owner: product lead, reviewed quarterly with the risk register.
- New entries come from postmortems (due within 5 business days of an incident), release retrospectives, and the annual offsite.
- An entry is closed only when its practice is verifiably in place; closed entries remain in the register for reference.

## Open items

- Confirm that L-13 blockers (uncommitted files, token scopes, missing remote) are fully resolved.
- Assign owners to L-09 consolidation and L-22 translation practice.
- Add postmortem-derived entries from any incidents since January 2026 `[to confirm]`.
