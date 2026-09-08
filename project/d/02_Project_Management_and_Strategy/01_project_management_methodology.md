# Project Management Methodology

| | |
|---|---|
| **Audience** | Engineering leads, product managers, delivery managers, implementation consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_strategic_plan.md](02_strategic_plan.md) · [03_product_roadmap.md](03_product_roadmap.md) · [../07_Quality_Assurance_and_Testing/01_qa_strategy.md](../07_Quality_Assurance_and_Testing/01_qa_strategy.md) · [../08_Deployment_Maintenance_DevOps/01_cicd_pipeline.md](../08_Deployment_Maintenance_DevOps/01_cicd_pipeline.md) |

## Summary

This document defines how SALIS AUTO plans and delivers work. Product engineering runs on Agile with Scrum mechanics; customer implementations follow a plan-driven PMBOK-style structure; SAFe is held in reserve for when the organisation exceeds roughly ten teams. The document sets the sprint cadence, definitions of ready and done, branch and release policy, environments, and the engineering KPIs that govern delivery.

## Methodology selection

The company keeps reference notes on more than twenty methodologies (Agile, Scrum, Kanban, Lean, SAFe, LeSS, PMBOK, PRINCE2, Waterfall, DevOps, Six Sigma, and others). Three are in active use.

| Context | Methodology | Why |
|---|---|---|
| Product engineering | Agile with Scrum | Evolving requirements, fast user-feedback loops, working software over plans |
| Customer implementations (mid-size and enterprise) | PMBOK-style plan-driven | Fixed scope, structured stakeholder management, formal sign-offs; PMs use the templates verbatim |
| Scaling beyond ~10 teams | SAFe (not yet adopted in 2026) | Portfolio-level alignment through Agile Release Trains; overhead exceeds benefit below ~50 engineers |

Agile is not used for fixed-bid public-sector contracts or hard regulatory waterfalls. Scrum is not used for solo developers or hardware-bound deliveries.

## Delivery model for product engineering

Two-week sprints, a demo at the end of every sprint, and a hard release every four weeks. The product roadmap drives sprint themes.

**Sprint ceremonies**

| Ceremony | When | Duration | Notes |
|---|---|---|---|
| Sprint planning | Monday, week 1 | 90 min | Sprint backlog locked |
| Daily standup | Daily | 15 min | Async-first via chat threads; sync only when needed |
| Mid-sprint grooming | Thursday, week 1 | 60 min | Refine next sprint's stories |
| Sprint review | Friday, week 2 | 60 min | Demo to design partners when relevant |
| Retrospective | Friday, week 2 | 45 min | Held after the review |

The Product Owner role is held by the product lead; the Scrum Master role rotates.

**Year-1 team structure (planning baseline)**

| Role | Headcount |
|---|---|
| Tech Lead / Architect | 1 |
| Senior full-stack | 2 |
| Mid full-stack | 2 |
| Junior full-stack | 1 |
| QA / test automation | 1 |
| DevOps / platform | 1 |
| Product designer (Arabic-fluent) | 1 |
| Product manager | 1 |
| Customer success / pilot manager | 1 |
| Founder | 1 |

## Definitions of Ready and Done

**Definition of Ready** (a story may enter a sprint):

- [ ] Acceptance criteria written
- [ ] Arabic copy drafted
- [ ] RTL screenshot attached for any UI work
- [ ] Data model impact documented
- [ ] Telemetry events listed
- [ ] Test plan summary listed

**Definition of Done** (a story may be merged):

- [ ] Code reviewed by one reviewer (two for hot paths: billing, ZATCA, auth, tenant isolation)
- [ ] Unit tests passing
- [ ] Integration tests passing on CI
- [ ] Linter and type check clean (TypeScript strict, zero errors)
- [ ] Component preview attached for UI
- [ ] Arabic copy reviewed by an Arabic-fluent reviewer
- [ ] Telemetry events firing in staging
- [ ] Documentation updated

## Branch, release, and environment policy

- `main` is always shippable. Feature branches off `main`; merges only through reviewed pull requests.
- Trunk-based development with feature flags for unfinished work.
- Release train every four weeks; hotfix branches off the release tag; Conventional Commits for changelog automation.
- Releases affecting billing, ZATCA, or tenant isolation require a pre-release smoke test and a written rollback plan.

| Environment | Purpose | Data | Refresh |
|---|---|---|---|
| local | Developer workstations | Generated | On checkout |
| ci | Per-PR ephemeral | Snapshot fixtures | Per build |
| dev | Integration | Synthetic | Daily |
| staging | Pre-production | Anonymised, PDPL-cleansed copy | Weekly |
| sandbox | Customer-facing test mode | Tenant-isolated | Never |
| prod | Live | Live | Never |
| audit | Read-only mirror for auditors | Last full month | Monthly |

## Engineering KPIs and technical debt

| KPI | Target |
|---|---|
| PR merge time (P50 / P95) | < 24 h / < 72 h |
| CI green rate on `main` | > 95% |
| Sprint commitment hit rate | > 80% |
| Defect escape rate | < 5% |
| Sev-1 incidents per quarter | 1 or fewer |
| Production deploy frequency | Weekly or better after GA |

Technical debt policy: every sprint reserves 15% of capacity for debt; a quarterly review ranks items by (impact × reach) / cost and the top five enter the next quarter; Architecture Decision Records live in the repository and each debt item references the ADR it violates.

## Implementation projects (customer side)

Customer rollouts use a plan-driven structure with a charter, work breakdown, risk register, and stakeholder register.

| Engagement | Duration | Phases |
|---|---|---|
| Mid-size garage (SaaS) | 4 to 6 weeks | Setup (1 wk) → data migration (1 to 2 wks) → training (1 to 2 wks) → monitored go-live (1 wk) |
| Enterprise or franchise | 8 to 10 months | Planning (3 wks) → development (10 wks) → migration (5 wks) → configuration and testing (4 wks) → training (3 wks) → pilot (4 wks) → go-live (2 wks) |

Multi-branch chains follow a 90-day, five-phase rollout with a steering committee (see section 10).

## Risk-driven ordering and build-versus-buy

Work with external dependencies starts first because it carries the most uncertainty: ZATCA Fatoora sandbox integration, then payment rails (Mada), then SMS and WhatsApp providers, then in-Kingdom hosting, then internal product work.

Build-versus-buy guidance: build the ZATCA signer (keys must stay in Kingdom), reporting, and Postgres full-text search; buy email delivery, SMS and WhatsApp, payment processing, Mada tokenisation, and product analytics.

## Open items

- SAFe adoption trigger (team count) to be revisited at the next annual review.
- Whether implementation PMs are certified (PMP or PRINCE2) `[to confirm]`.
