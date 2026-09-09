# Innovation Program

| | |
|---|---|
| **Audience** | Founder, product leadership, engineering leads, Customer Advisory Board facilitators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_emerging_technology_roadmap.md](./01_emerging_technology_roadmap.md), `../13_Project Closure & Lessons Learned/`, `../10_Customer Experience & Support/03_csat_nps_program.md` |

## Summary

This document defines how SALIS AUTO decides which new ideas to pursue, how pilots are run and measured, and how the company keeps innovation disciplined against its ten-year strategy. It draws on the ten-year vision, the decade roadmap, the emerging technologies brief, and the AI governance framework. The program is deliberately small: a few well-measured pilots at a time, each tied to a stated pillar.

## Strategic pillars that every idea must serve

| Pillar | Test an idea must pass |
|---|---|
| Compliance as forever-moat | Does it deepen ZATCA, PDPL, or upcoming GCC e-invoicing readiness, or at least not weaken it? |
| Vertical depth then breadth | Does it make the garage workflow better first, and only later port to tyre, body, or EV service? |
| Embedded financial services | Does it move toward insurance, parts financing, or working capital through licensed partners? |
| Data as institutional asset | Does it produce anonymised, opt-in data that becomes a benchmark product later? |
| Talent compounding | Does it build Saudi-national capability rather than outsource it? |
| Open ecosystem | Does it expose or consume a public API rather than a closed integration? |

An idea that serves none of the six is parked. An idea that conflicts with the "will not do" list (insurer, distributor, hardware company, dealer DMS, consumer app, crypto settlement, unrelated verticals) is declined.

## Idea intake

| Source | Channel | Cadence |
|---|---|---|
| Customers | Customer Advisory Board sessions; in-app feature requests; annual survey open text | Quarterly board; continuous |
| Support | Tagged `feature_request` tickets | Weekly triage |
| Field | Engineer site visits, implementation partners | Per visit report |
| Engineering | Hack days, dependency and platform watch | Quarterly |
| Market | Competitor intelligence refresh, industry events (Automechanika Riyadh and Dubai, LEAP, Saudi Auto-Aftermarket Show) | Quarterly |
| Regulators | ZATCA Phase 3 specification, SDAIA guidance, NCA updates | As published |

## Stage gates

| Gate | Question | Evidence required | Decider |
|---|---|---|---|
| 0 Idea | Which pillar? Which persona? | One-page brief | Product lead |
| 1 Discovery | Is the problem real and frequent? | 5 customer conversations; ticket volume; survey signal | Product lead |
| 2 Pilot design | Can it be measured in one quarter? | Success metric, baseline, pilot tenants, safety envelope | Product lead and Tech Lead |
| 3 Pilot | Did it move the metric without harming compliance or isolation? | Measured result, incident log, customer feedback | Founder |
| 4 General availability | Which plan tier, which docs, which training? | Release gate, help articles, track update, pricing decision | Founder and leads |
| 5 Retire or scale | Is usage justifying maintenance? | Usage and support cost after two quarters | Product lead |

## Pilot rules

1. Pilot tenants are named and consenting; never silently enabled.
2. Every pilot has a feature flag so it can be switched off per garage without a release.
3. Frontier modules that display representative sample data must say so on screen until wired to live data.
4. AI pilots follow the governance framework: human approval for consequential actions, 5% weekly sample review, Arabic quality checked separately from English.
5. Anything touching invoices, payments, or tenant isolation goes through the heightened-risk release path.
6. Pilots end on a date; extension is a decision, not a drift.

## Current pilot portfolio (from the emerging technologies surface)

| Pilot | Metric to watch | Pillar |
|---|---|---|
| Quantum-style optimisation for scheduling and routing | Technician utilisation; route efficiency (trial figures 42% and 35%) | Vertical depth |
| Smart contracts for fleet billing and supplier payment | Days-sales-outstanding on fleet invoices | Embedded finance |
| Edge QC and plate recognition | Check-in time; QC defects caught | Vertical depth |
| Drone inspection | Intake time; damage disputes | Vertical depth |
| Sustainable energy monitoring | Energy cost per vehicle | Data asset |
| Next-generation surface (holographic display, brain-computer interface, autonomous inspection drones) | Exploratory only | None yet; watch list |

## Measuring innovation

| Measure | Target |
|---|---|
| Pilots active at once | 3 to 5 |
| Pilots with a written success metric before start | 100% |
| Pilots reaching a decision within two quarters | 80% |
| Ideas sourced from customers or support | at least half |
| Frontier-module support tickets per tenant | not above core-module rate |

## Lessons already learned

- The AI and ML strategy plan was over-weighted early for a Year 2 surface; investment should follow adoption signals.
- Reporting and mobile score lowest in customer ratings (3.8 of 5); innovation effort is better spent closing those gaps than adding a new frontier module.
- Hardware under-specification broke more onboardings than software bugs did; every innovation with a physical component ships with a hardware checklist.
- Saudi-first is an engineering constraint: features written generically and localised later were consistently weaker.

## Ecosystem and partners

- Public APIs from Year 1; partner marketplace by Year 3; third-party app store on the platform by Year 5.
- Developer relations is a named function in the API strategy plan.
- Vocational pipeline with TVTC and the Customer Academy supplies trained operators for new modules.

## Open items

- Confirm the current list of consenting pilot tenants.
- Confirm whether a formal innovation budget line exists in the financial plan `[to confirm]`.
- Confirm the Customer Advisory Board's next session date and agenda owner.
