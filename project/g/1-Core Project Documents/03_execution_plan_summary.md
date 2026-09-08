# Execution Plan Summary

| | |
|---|---|
| **Audience** | Engineering leads, PMO, delivery agents, QA |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_project_charter.md](01_project_charter.md) · [02_scope_objectives_and_success_criteria.md](02_scope_objectives_and_success_criteria.md) · `../../2/SALIS_AUTO_EXECUTION_PLAN.md` · `../2-Technical Documentation_/03_deployment_guide.md` |

## Summary

This is the executive digest of the Master Rebuild and Production Execution Plan, which governs how the React rebuild reaches a complete, secure, tested, production-ready product. It condenses the audit findings, the wave model, the delivery groups, the timeline and the final quality gate so that a reader can follow progress without opening the 1,300-line master plan. The master plan remains the source of truth for detail.

## Starting position (audit snapshot)

The audit was performed read-only over the rebuild repository. The numbers are dated and are superseded by the generated screen registry once it exists.

| Finding | Value at audit |
|---|---|
| Routed screens | 402 |
| Screens built | 113 (all desktop-only, mock-backed, untested) |
| Screens rendering a placeholder | 289 (114 designed, 175 feature-map) |
| Dead call-to-action buttons | 23 |
| Backend, database, auth, tests, CI | none implemented |
| Route coverage by smoke tests | about 19% |
| Missing integrations | ZATCA, payments, SMS, WhatsApp, email, OBD-II, SSO, storage, PDF, maps, push, OCR, accounting export |

Under the plan's Definition of Done, zero of the 113 built screens count as complete, because real data, persistence and audit are clauses of that definition.

## Governing principles

1. **Capability-first, not screen-first.** The primary KPI is verified business capabilities; route, mobile, RBAC, test and visual coverage are secondary indicators.
2. **Registry is the inventory.** `MASTER_SCREEN_REGISTRY` is generated from the repository on every run; no document may restate a hardcoded total.
3. **Source-of-truth hierarchy.** Design handoff files and spec shots for visuals; the spec folder for which capabilities exist; existing app code for behaviour; the data model, RBAC, API and flow specs for business authority.
4. **No invention.** Where sources are silent, an assumption is recorded in the registry.
5. **Frontend RBAC is not a security boundary.** Authorisation, tenant and branch isolation are enforced server-side.

## Wave model

| Wave | What runs | Exit condition |
|---|---|---|
| W0 Reconnaissance | Scope, design, architecture, data/API, testing and security audits | Scope registry, gap report, dependency graph and risk register exist; no mass implementation |
| W1 Foundation | UI primitives, repository + API + schema, authn/authz, test harness | Contracts stable; this is the critical path |
| W2 Product | Domain agents, dependency-permitting | Every domain capability implemented against real endpoints |
| W3 Hardening | Mobile, tablet, Arabic/RTL, accessibility, security, performance | Runs concurrently with W2 as soon as anything is reviewable |
| W4 Integration | Full regression across typecheck, build, unit, integration, E2E, RBAC, security, visual, responsive, RTL, performance | Regressions fixed immediately, never accumulated |
| W5 Certification | Registry verified, quality gates pass | Certification report generated |

The parallelism rule: the orchestrator runs independent work concurrently, protects shared files, prevents duplicate work, prioritises the critical path, and starts QA the moment something is reviewable. Contention on the route table, the repository module or the migrations folder is the named failure mode that stretches the schedule.

## Delivery groups and effort

Effort is in engineer-days for one senior full-stack engineer; the 3x column assumes two frontend and one backend engineer.

| Group | Deliverable | Days 1x | Days 3x |
|---|---|---|---|
| G1 | Registry, matrix, coverage generation, fake-completion gates | 3 | 2 |
| G2 | 24 primitives, state, form and modal systems, 4 shells, detail page, 23 CTAs, test infra | 18 | 8 |
| G3 | Server, schema and RLS, seed, auth lifecycle, server RBAC, tenancy, audit, concurrency, idempotency | 24 | 14 |
| G4 | Customer and vehicle CRUD, detail, documents, activity | 12 | 6 |
| G5 | Workshop chain, estimates, invoices, payments, feedback | 16 | 8 |
| G6 | Inventory and procurement | 12 | 6 |
| G7 | Accounting, tax, reconciliation | 12 | 6 |
| G8 | CRM, HR, insurance, loans | 16 | 7 |
| G9 | AI hub and administration | 14 | 6 |
| G10 | Four portals, kiosk, customer mobile depth, native frames | 20 | 9 |
| G11 | 33 public pages, landing system, SEO, marketing analytics | 18 | 8 |
| G12 | 175 feature screens in 7 tranches of 25 | 28 | 12 |
| G13 | Integrations, files, notifications, search, print/PDF, security, a11y, performance budgets | 26 | 12 |
| G14 | Full test suite, integrity suites, golden paths, visual regression, DR restore drill, CI/CD, staging, certification | 28 | 13 |
| Sweep | 57 mobile backfills, 7 breakpoints, 4 tablet widths, Arabic/RTL certification | 18 | 8 |
| **Total** | | **265 d (about 53 weeks)** | **125 d (about 25 weeks)** |

Critical path is G1 → G2 → G3. Groups G4 to G12 parallelise once G3 lands. Under the multi-agent model the day totals are unchanged but elapsed time is indicatively about 8 weeks, with W1 as the hard serial bottleneck.

## Milestones

| Milestone | Trigger | Approximate timing (1x) |
|---|---|---|
| M1 | End of G2: zero dead CTAs, full component system, CI running | 4 weeks |
| M2 | End of G3: real database and API, mocks retired, server-side authorisation | 9 weeks |
| M3 | End of G10: every product surface functional | 34 weeks (17 at 3x) |
| M4 | End of G12 plus sweep: every registry route at DoD, all breakpoints, EN and AR | 46 weeks |
| M5 | End of G14: production certification, restore drill passed | 53 weeks |

## Quality gate and release blockers

The final report is generated from the registry and CI artefacts. Every line of the production checklist must be true, including: all designed and responsive screens complete, modal system complete, dead CTAs removed, all portals and the kiosk complete, Arabic and RTL complete, real persistence and backend complete, multi-tenancy and branch isolation complete, server-side RBAC and audit complete, financial and inventory integrity verified, concurrency and idempotency verified, accessibility, visual, performance and security verified, backup and recovery verified, CI/CD verified, all test suites passing, no exposed secrets, documentation complete, production build passing.

Any single release blocker halts production regardless of score: P0 or P1 defect, critical golden-path failure, unauthorised tenant access, unauthorised financial operation, financial or inventory corruption, exposed secret, broken authentication, broken payment or invoice workflow, broken critical mobile workflow, major data loss, failed backup recovery, or critical security vulnerability.

## Reporting cadence

- Sprint model from the development plan: two-week sprints, demo every sprint, hard release every four weeks, 15% of capacity reserved for technical debt.
- Progress is reported as verified capabilities against the registry, plus the secondary coverage indicators.
- The execution plan's follow-up tracker (the SAHEL Command Deck) records open items per wave `[to confirm current tooling]`.

## Open items

- Confirm whether the rebuild plan (React Router, Zustand) or the production monolith described in the technical documentation (wouter, TanStack Query, Express) is the active codebase for the next release; the two documents describe different repositories.
- Publish the first generated `MASTER_SCREEN_REGISTRY` and retire the audit-snapshot counts above.
- Staff the three-engineer configuration if the 25-week schedule is required.
