# Phase 2 Scope and Objectives

| | |
|---|---|
| **Audience** | Executive sponsor, product and engineering leads, country leads, board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_phase2_workstreams_and_timeline.md`, `03_phase2_acceptance_criteria.md`, `../02_Project Management & Strategy/03_strategic_plan_summary.md`, `../11_Training & Development/` |

## Summary

Phase 1 delivered a production platform live in Saudi Arabia with ZATCA Phase 2 compliance. Phase 2 is the post-launch expansion: it takes the product onto native mobile, across the border into the UAE and Bahrain, onto the physical hardware of the workshop, finishes the decomposition of the legacy route monolith, and raises AI governance to its second version. This document fixes the scope, the objectives, the principles, and what is explicitly excluded.

## Phase 2 in one table

| Workstream | Outcome | Primary owner |
|---|---|---|
| A. Native mobile | Technician, Customer, and Manager apps on iOS and Android, alongside the existing PWAs | Mobile lead |
| B. Multi-country (UAE, Bahrain) | Legal entity, compliance pack, localisation, payments, and go-to-market in each country | Country leads with compliance |
| C. Hardware integrations | Certified workstation, tablet, POS, customer-facing, and IoT device estate with MDM | Hardware and implementation lead |
| D. Route decomposition completion | Legacy route monolith fully migrated to modular domain routers and deleted | Backend lead |
| E. AI Governance v2 | Second-generation governance framework, evaluation, and controls across all AI surfaces | AI lead with compliance |

## Objectives and success measures

| # | Objective | Measure |
|---|---|---|
| 1 | Put the product in technicians' and customers' pockets natively | 80%+ technician adoption of the mobile app; 40%+ of appointments booked through the customer app; 90%+ manager daily active use; 4.5+ store rating |
| 2 | Prove the compliance shell travels | FTA e-invoicing live and compliant in the UAE; Bahrain NBR alignment live; zero compliance issues in either country |
| 3 | Win first cross-border customers | 8 paying UAE tenants and 1 chain by M30; 5 Bahrain tenants by M33; 20 UAE and 8 Bahrain tenants by end of Year 3 |
| 4 | Make hardware a designed part of the product | Published three-tier hardware specifications; compatibility and certification matrix; MDM enrolment for every tablet and kiosk; hardware appendix attached to every SLA |
| 5 | Retire the monolith | Legacy route file deleted; all endpoints in modular routers with auth guards; no duplicate paths |
| 6 | Govern AI to the next standard | AI Governance v2 published; every AI feature has a measurable outcome and kill criterion; Arabic-specific evaluation for every model; SDAIA alignment maintained |

## Why these five

- **Mobile** is where technicians and customers already are; the mobile roadmap treats the phone as the entry point rather than a squeezed desktop. The native decision criteria (app-store distribution as a sales necessity, native camera or BLE OBD access, push reliability) are expected to be met by enterprise and franchise deals.
- **UAE and Bahrain** are the first two countries in the GCC sequence: the UAE for the deepest payment infrastructure and a mature e-invoicing pilot, Bahrain as the efficient test bed for portability before Kuwait, Qatar, and Oman.
- **Hardware** caused a recurring pattern of support escalations in 2024 and 2025 that had nothing to do with the software (under-specified advisor PCs, dropped Wi-Fi during photo upload, jammed receipt printers); a hardware playbook prevents repeat incidents.
- **Decomposition** is engineering debt with security consequences: the legacy monolith carries about 1,100 endpoints, and the modular catalogue already shows unguarded and duplicate routes that consolidation will fix.
- **AI Governance v2** follows the v2.0.0 framework of March 2025 and the legal documents effective April 2026, and must cover the AI features Phase 2 adds (estimate suggestion, churn prediction, anomaly detection, reply suggestions, support copilots).

## Dependencies on Phase 1

| Phase 2 needs | From Phase 1 |
|---|---|
| Stable mobile API namespace | `/api/mobile/*` with JWT, push-token table, offline sync queue design |
| Compliance abstraction | ZATCA signer that can be adapted to UAE UBL and Bahrain NBR specifications |
| Multi-currency and globalisation module | Enterprise and Franchise navigation group; tenant branding tables |
| Modular router pattern and endpoint catalogue | Hybrid router, about 110 modular files, documented findings |
| AI hub with toggles and metrics | AI & Automation Hub, 13 production features, governance v2.0.0 |
| IoT and device modules | MQTT IoT dashboard, digital signage, kiosk, LPR, MDM screens |

## Principles

1. Arabic first still applies; UAE Arabic register differs slightly, and Bahrain is close to Saudi.
2. PWA first; native shells only where the decision criteria are met, using a shared-code shell with native modules for camera, push, and biometrics.
3. Buy compliance, build differentiation: adapt the signer, do not rewrite it.
4. Every feature ships with telemetry and a kill criterion.
5. No expansion of the AI safety envelope without governance approval; AI remains advisory with mandatory human approval.
6. Counts are regenerated from the repository, never copied between documents.

## Explicitly out of scope

- Kuwait, Qatar, and Oman entry (partner-first in Year 3 or later); Egypt and Jordan (Series B horizon).
- The embedded financial-services layer (working-capital lending, insurance underwriting), scheduled after M30.
- Replacing the live Express monolith with the Fastify rebuild; Phase 2 decomposes within the live architecture.
- Frontier modules on the innovation backlog (holographic instructions, autonomous robots, quantum encryption).
- A built-in HR module rewrite; existing HR stays as is.

## Phase 2 at a glance for the board

| Question | Answer |
|---|---|
| When | Roughly M13 to M33 of the strategic plan, aligned to releases 1.1 through 2.0 |
| How much | Series A use of funds: engineering and product, GCC entry, mobile native, senior hires |
| What proves it worked | Objectives 1 to 6 above, verified by the acceptance criteria in `03_phase2_acceptance_criteria.md` |
| Biggest risks | FTA timeline shifts, PWA installability changes forcing earlier native work, small Bahrain TAM, migration regressions during decomposition, AI evaluation gaps in Arabic |

## Open items

- Confirm the Phase 2 start month against the current calendar; the plans anchor to strategic-plan months rather than dates.
- Confirm whether the Manager native app is in Phase 2 or deferred; the mobile brief includes it, the mobile roadmap prioritises technician, service advisor, customer, and parts agent surfaces.
