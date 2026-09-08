# Release History and Phases

| | |
|---|---|
| **Audience** | Engineering and product leads, founder, investors, diligence reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_development_process.md](01_product_development_process.md), [../01_Ideation_and_Conceptualization/02_concept_origin_and_validation.md](../01_Ideation_and_Conceptualization/02_concept_origin_and_validation.md), [../03_Strategic_Planning/01_strategic_plan_and_major_bets.md](../03_Strategic_Planning/01_strategic_plan_and_major_bets.md), <../../Lettered_Project_Structure/H Product Development/> |

## Summary

This document reconstructs the SALIS AUTO release history from the six-module first product to the 156+ module platform, drawing on the planned twelve-month phase plan, the founder's timeline, the five formal engineering handoffs and the post-launch closure report. Where the plan and the record differ, both are shown.

## The planned first year (planning library)

| Phase | Months | Scope |
|---|---|---|
| 0: Foundation | 0 | Repository bootstrap, CI, infrastructure as code, dev environment; authentication, multi-tenant row-level security, audit-log skeleton; ZATCA Phase 2 signer prototype against the Fatoora sandbox |
| 1: Private beta MVP | 1 to 3 | Core entities (tenant, user, customer, vehicle, job card, invoice); job-card lifecycle UI; ZATCA invoicing end to end (B2C and B2B); five design partners onboarded |
| 2: Public beta | 4 to 6 | Multi-role RBAC; parts inventory; customer portal v0; payment integration; reporting v1 |
| 3: Paid launch | 7 to 9 | Appointments and bay capacity; technician mobile PWA; reminders and re-engagement; pricing and billing back office |
| 4: General availability | 10 to 12 | Multi-branch consolidation; public REST API; performance pass; hardening |

Later library milestones name releases by codename: multi-branch consolidation ("Wadi 1.1", month 14), public API and webhooks ("Naseem 1.2", month 16), parts marketplace beta ("Manarah 1.5", month 18).

## What actually shipped, 2023 to 2026 (founder record)

| When | Release |
|---|---|
| Q3 2023 | Architecture decision: modular monolith |
| Q4 2023 | First commercial version: job card, customer, inventory, ZATCA Phase 2 invoicing, reporting, five roles; Basic and Premium tiers |
| Q1 2024 | First ten paying customers live |
| Q2 2024 | AI Service Advisor; GPT-4o standardised behind a multi-provider abstraction |
| Q3 2024 | White-label multi-tenant; "AI-powered" becomes a headline message; B2B Parts Network build decision |
| Q4 2024 | Full HR module; 100 customers (November); production stack in place |
| Q1 2025 | Tabby and Tamara BNPL integrations; hosting migration completed |
| March 2025 | AI Governance v2.0.0 published |
| Q3 2025 | AI Insurance Claims Assistant; Series A closed |
| Through 2025 | IoT, Digital Twin and AR repair-guide stack launched selectively in the Enterprise tier |
| March 2026 | 200 customers; $100K MRR |
| April 2026 | AI governance legal documents effective |

Still on the roadmap at the time of the record: native iOS and Android apps, and OEM data integrations beyond the early stage.

## The fourteen engineering phases and the five handoffs

Engineering reports describe the platform as 156+ modules delivered across 14 phases (8-phase and 13-phase views also exist in older documents). Five formal handoffs consolidate the record: Group A KIHS-SALISAUTO, Group A SALISAUTO, Group B SLIS-GMS, Group B XZGENT and Group C SLIS-GMS.

| Handoff | Delivered |
|---|---|
| Groups B and C (main application) | Phase 1 Security: an authentication bypass removed, WebSockets hardened, security headers, rate limiting, 18 test files covering auth, customers, vehicles, job cards, invoices and inventory. Phase 2 Backend Decomposition: a 10,680-line schema file split into a schema directory, an 11,752-line storage file split into modules, 17+ domain route files behind a hybrid router. Phase 3 Frontend Fixes: 70+ reversed API-request calls fixed across 36 files, a generic CRUD mutation hook, four duplicate page pairs merged |
| Feature deliveries in the same stream | BullMQ workflow engine and event bus, Command Center, AI business-intelligence layer, seven real-data financial endpoints, ZATCA Phase 2 with GOSI, end-of-service and Hijri support and a Saudi compliance dashboard, Digital Twin and IoT over WebSocket, AI scheduling, franchise management, customer portal, technician mobile portal |
| Group A (agent tooling) | 22 bug fixes in a desktop launcher, an MVC refactor, a vector-search "brain" component, twelve features including headless CLI, plugin architecture and a web dashboard, 145+ passing tests, documentation and packaging |
| Group B XZGENT (audit tooling) | A five-agent browser-automation audit crawling 154 sidebar modules, validating invoice VAT, emitting a spreadsheet report and alerts, verified 154 of 154 modules and 5 of 5 invoices passing |

Handoff blockers recorded at the time: 150+ modified files uncommitted on the working branch, a repository token missing the scopes needed for PRs and CI, and the audit tooling existing only locally without a remote.

## Scale at each snapshot

| Snapshot | Pages | Tables | Endpoints | Roles | Languages |
|---|---|---|---|---|---|
| Handoff | ~238 | ~175+ | ~250+ modular | 24 | 7 with Arabic RTL |
| Current fact sheet | 235 UI pages | 320+ (schema now 407) | 1,000+ (legacy monolith ~1,100; modular catalogue ~483 across ~110 route files) | 24 | 7 |

Sources differ because the modular catalogue and the legacy monolith are counted separately; the fact sheet's figures are used externally.

## Closure report: targets versus actuals

| Metric | Target | Actual |
|---|---|---|
| MRR | $100K | $120K |
| Uptime | 99.5% | 99.7% |
| CSAT | At least 85% | 88% |
| Feature adoption (first 3 months) | 70% | 75% |
| Support first response | Under 4 h | 3.5 h |
| Three-month retention | 85% | 90% |
| Year 1 revenue | $1.5M | $1.6M |
| CAC | $200 | $180 |
| CLTV | $2,000 | $2,300 |
| Net profit margin | 20% | 22% |

Five achievements were formally recognised (adoption, a 20% cut in fleet downtime from predictive maintenance, CSAT, financial milestones, stability). Three lessons: invest in role-based training and onboarding; expand the early-beta phase; plan infrastructure scalability from the start.

## Open items

- Map the 14 engineering phases to the release timeline above; the phase list itself is not in the sources read for this document `[to confirm]`.
- Confirm whether the codenamed releases (Wadi, Naseem, Manarah) were used in practice or remained planning labels `[to confirm]`.
- Confirm that the handoff blockers (uncommitted files, token scopes, local-only audit tooling) have been resolved.
