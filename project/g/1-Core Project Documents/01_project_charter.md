# SALIS AUTO Project Charter

| | |
|---|---|
| **Audience** | Founder, steering committee, investors, engineering and product leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_scope_objectives_and_success_criteria.md](02_scope_objectives_and_success_criteria.md) · [03_execution_plan_summary.md](03_execution_plan_summary.md) · `../../2/prd.md` · `../../2/SALIS_AUTO_EXECUTION_PLAN.md` |

## Summary

This charter is the single-page authority for the SALIS AUTO programme: what the product is, why it exists, who owns it, and under what governance it is built and operated. It consolidates the Product Requirements Document (SA-REQ-PRD-001, approved 2026-09-01), the Master Rebuild and Production Execution Plan, and the project history and governance brief. Any later plan, backlog, or report should be traceable to a line in this charter.

## Product definition

| Item | Value |
|---|---|
| Product name | **SALIS AUTO** (also written SalisAuto; engineering branches use SLIS-GMS) |
| Tagline | "World-Class Garage Management System" |
| Category | Cloud-native, multi-tenant SaaS automotive ERP / Garage Management System |
| Primary market | Saudi Arabia, then GCC and wider MENA |
| Status | Production-ready, live in Saudi Arabia, ZATCA Phase 2 (Fatoorah) compliant |
| Support | support@salisauto.app · https://salisauto.app |
| Brand pillars | Professional · Modern · Trustworthy · Accessible |

**Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."

**Mission (PRD).** Deliver a ZATCA-compliant, bilingual workshop management platform that raises technician throughput by 25%, cuts estimate approval time from 48 hours to under 4 hours, and removes the regulatory risk of non-compliant invoicing for Saudi workshops.

## Problem statement

Saudi workshops largely run on paper job cards, WhatsApp coordination, disconnected accounting tools and manual estimate approvals. The PRD records that over half of workshops are not compliant with ZATCA Phase 2 e-invoicing, exposing each to penalties of SAR 5,000 or more per non-compliant invoice. No incumbent product combines native ZATCA Phase 2 compliance, workshop-specific workflows, Arabic-first RTL design and SAR halala-precision arithmetic in one platform.

## Business case in brief

| Dimension | Value (source) |
|---|---|
| Addressable market | Saudi automotive aftermarket SAR 85 to 95 billion per year; workshop services SAR 35 to 40 billion (PRD) |
| Customer base | 25,000 to 30,000 independent workshops, 2,000 to 3,000 multi-branch operators, 500 to 800 franchise dealerships, 300 to 500 fleet maintenance providers (PRD) |
| Revenue plan | $1.1M (Y1, Riyadh) → $2.25M (Y2, KSA cities) → $4.5M (Y3, GCC); break-even 18 to 24 months |
| Growth target | 25% per quarter |
| Reference ROI | Mid-size garage (5 bays, 10 technicians, 200 jobs/month): cost SAR 3,000/month, benefit SAR 20,200/month, payback under one month |
| Closure report actuals | MRR $120K vs $100K target; uptime 99.7% vs 99.5%; CSAT 88% vs 85%; retention 90% at 3 months vs 85% |

The two revenue figures above come from different documents (the financial plan projects $1.1M Y1 revenue; the post-launch closure report records $1.6M actual against a $1.5M projection). Treat the closure report as the later, actual-basis figure.

## Scope at charter level

In scope: the full vehicle service lifecycle (check-in, inspection, estimate, repair, quality check, delivery), customer and vehicle registry, finance and ZATCA invoicing, double-entry accounting, CRM and marketing, administration, authentication, AI platform, parts and inventory network, call centre, reports and analytics, team and HR, and the external portals.

Out of scope for Phase 1 (PRD 4.2): offline-first native mobile, multi-currency (SAR only), provisioning of physical hardware, direct OEM dealer-management integrations, and payroll disbursement (payroll data is prepared, bank transfers are external).

Detailed scope, objectives and acceptance thresholds are in [02_scope_objectives_and_success_criteria.md](02_scope_objectives_and_success_criteria.md).

## Governance and roles

| Role | Responsibility |
|---|---|
| Founder / sponsor | Owns vision, funding, release authority, final say on scope |
| Product Manager | Owns PRD, backlog priority, sprint themes from the product roadmap |
| Tech Lead / Architect | Owns architecture decisions, ADRs, Definition of Done |
| PMO | Maintains the document register (SA-REQ-PRD-001 style IDs), status reporting, risk register |
| QA / Test automation | Owns golden-path suites and release gate evidence |
| DevOps / Platform | Owns environments, CI/CD, backups, restore drills |
| Customer Success / Pilot Manager | Owns design-partner onboarding and CSAT |

Year 1 engineering and product headcount is 11 (development plan 04). Two reviewers are required for any change touching billing, ZATCA, authentication or row-level security policy.

### Decision rules

1. The PRD is the requirements authority; the execution plan is the delivery authority; the generated `MASTER_SCREEN_REGISTRY` is the only authoritative inventory of screens once it exists.
2. Counts quoted in any document are dated snapshots and must be re-derived from the registry before reuse.
3. The primary KPI is verified business capabilities, not screens completed.
4. Nothing is invented where sources are silent; ambiguity is recorded as an assumption, not resolved by fabrication.

## Compliance and risk posture

- Regulatory: ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, Saudi labour law, Nitaqat, PDPL, NCA-ECC, SAMA for payments, MoCI consumer protection, Hijri calendar support.
- AI governance: SALIS AUTO AI Governance framework v2.0.0 with SDAIA AI ethics alignment, mandatory human approval on AI recommendations, 5% weekly manual review of recommendation samples, quarterly internal compliance audit.
- Risk register: five categories (decision autonomy, data sensitivity, impact scope, plus operational and regulatory) rolled up to Low, Medium, High. Platform-level AI risk is rated low-to-medium because AI is advisory only.
- Incident response: five phases, detection within 1 hour, containment 1 to 4 hours, investigation 4 to 24 hours, notification 24 to 72 hours, recovery beyond 72 hours.
- Certifications targeted: ISO 27001 (planned Q2 2026) and SDAIA assessment (planned Q4 2025) per the governance brief; current status `[to confirm]`.

## Lessons carried forward

The post-launch closure report lists three lessons that shape this charter's governance clauses:

1. Invest early in user training and onboarding (see `../3-User and Training Guides_`).
2. Expand the beta-testing phase before wide release.
3. Plan infrastructure scalability from the outset rather than retrofitting.

## Open items

- Confirm the current ISO 27001 and SDAIA assessment status against the dates in the governance brief.
- Reconcile the PRD's rebuild-era counts (13 domains, 14 roles, 191+ screens) with the platform fact sheet (156+ modules, 235 pages, 24 roles); the fact sheet is treated as authoritative here.
- Assign a named owner for the PMO document register and the `MASTER_SCREEN_REGISTRY` generation job.
