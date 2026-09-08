# Stage H Checklist — Product Development

| | |
|---|---|
| **Audience** | Tech Lead, Product Manager, engineering team |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_stage_worksheet.md`, `../I Operations and Infrastructure/01_stage_checklist.md`, `../../Complete_Project_Business_Development/08_Product_or_Service_Development`, `../../07_Quality_Assurance_and_Testing` |

## Summary
The build gate checks that the product has a roadmap with kill criteria, a delivery cadence everyone follows, written definitions of ready and done that include Arabic and RTL review, an environment ladder, and a QA record before anything is called production-ready. It is re-run at every major release.

## Entry criteria
- Stage F design tokens are available to engineering.
- Stage G funding covers the planned engineering headcount.
- A Tech Lead is in seat.

## Deliverables checklist

| # | Deliverable | Owner role | Exit criteria | Evidence required | Gate | Status |
|---|---|---|---|---|---|---|
| H1 | Roadmap principles | Product Manager | Five or fewer principles; each release names one primary persona | Principles page | Gate | |
| H2 | Now / next / later scope | Product Manager | Each horizon lists features with a metric and a kill criterion | Roadmap table | Gate | |
| H3 | Delivery cadence | Tech Lead | Sprint length, ceremonies, release train, hot-fix rule written | Cadence page | Gate | |
| H4 | Definition of Ready | Product Manager | Acceptance criteria, Arabic copy, RTL screenshot, data-model impact, telemetry, test plan | DoR checklist | Gate | |
| H5 | Definition of Done | Tech Lead | Review, tests, lint and types, preview, Arabic review, telemetry in staging, docs updated | DoD checklist | Gate | |
| H6 | Environment ladder | DevOps | Local, CI, dev, staging, sandbox, prod, audit with data policy and refresh cadence | Environment table | Gate | |
| H7 | Architecture decision records | Tech Lead | Non-trivial decisions recorded with alternatives and consequences | ADR folder | | |
| H8 | Test strategy | QA | Pyramid split, frameworks, coverage thresholds, E2E hooks | Strategy page | Gate | |
| H9 | Branch and release policy | Tech Lead | Trunk-based, feature flags, two reviewers on hot paths, Conventional Commits | Policy page | | |
| H10 | Production-readiness report | QA | Dated report with module pass counts, open critical bugs, performance numbers | Report | Gate | |
| H11 | Localization coverage | Product Manager | Every string in all supported locale files; RTL verified | Coverage note | Gate | |
| H12 | Accessibility check | Product Designer | WCAG 2.1 AA target verified on core flows; touch targets 44 × 44 | Audit note | | |

## Exit gate
All Gate rows Done and H10 shows zero open critical defects for the release being gated. A release with unresolved critical API bugs may ship to beta but does not pass this gate for general availability.

## Sign-off

| Role | Name | Date | Decision |
|---|---|---|---|
| Tech Lead | | | Approve / Revise |
| Product Manager | | | |
| QA | | | |

## Worked example: how SALIS AUTO passed this gate

| Row | What SALIS AUTO recorded |
|---|---|
| H1 | Arabic first, English second; one persona per release; buy compliance, build differentiation; telemetry from day zero; no feature without a kill criterion |
| H2 | Now: auth and multi-tenant org, job-card lifecycle, customer and vehicle records, parts master, ZATCA B2C and B2B invoices, dashboard, customer portal v0. Next: roles, scheduling with bay capacity, reorder points, quote approval, photos, technician PWA, Mada / Apple Pay / STC Pay, reporting v1. Later: multi-branch consolidation, SSO, public API and webhooks, insurance claims, parts marketplace, loyalty, AI estimation, Arabic voice notes |
| H3 | Two-week sprints; demo every sprint; hard release every four weeks; planning Monday week 1, review and retro Friday week 2 |
| H6 | local (faker data), ci (per-PR), dev (synthetic, daily), staging (anonymized prod copy, weekly), sandbox (tenant-isolated), prod, audit (read-only monthly mirror) |
| H8 | 60% unit, 30% integration, 10% E2E; Jest with ts-jest and Testing Library; Supertest for API; Playwright or Cypress; 70% coverage thresholds; 958+ test IDs in the UI |
| H10 | October 17 2025 E2E: 36 of 36 modules pass, approved for deployment. December 26 2025: three critical API bugs and 17 missing routes surfaced. January 7 2026 system check: 246 routes, 215 tested, zero 404 and zero 500 |
| H11 | Seven UI languages, Arabic RTL primary, 2,000+ translation keys |

## Common failure modes
- Definition of Done skips Arabic review because the reviewer is unavailable.
- The environment ladder exists on paper but staging uses un-anonymized production data.
- Roadmap items have no kill criterion, so nothing is ever removed.

## Open items
- Source discrepancy: the technical architecture plan targets Next.js, Fastify, and Prisma, while the shipped code base uses React 18 with Vite, Express, and Drizzle; the shipped stack is treated as current.
- Confirm whether the three critical API bugs from the December 2025 report are closed `[to confirm]`.
