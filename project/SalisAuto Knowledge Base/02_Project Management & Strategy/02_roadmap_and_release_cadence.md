# Roadmap and Release Cadence

| | |
|---|---|
| **Audience** | Customers planning implementations, partners, sponsors, product and engineering staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_how_we_plan_and_ship.md`, `../03_Business & Financial Documentation/01_pricing_plans_explained.md`, `../04_Investor & Shareholder Documentation/01_company_overview_for_investors.md`, `../../2/strategic-plan.md` |

## Summary

This article explains how the SALIS AUTO roadmap is built and communicated: the principles that decide what gets built, the Now / Next / Later view, the named release calendar, the rubric a feature must pass, the list of ideas deliberately cut, and the risks that could move dates. It also describes how customers learn about releases. Dates are expressed as months from programme start (M1, M2, and so on) because the roadmap is a planning instrument, not a contractual promise.

## Roadmap principles

1. **Ship Arabic first, English second.** No feature is done until the Arabic experience is reviewed by a native owner-operator.
2. **One persona at a time.** Each release primarily serves one role; cross-role wiring follows once the role-specific experience is solid.
3. **Buy compliance, build differentiation.** Use proven libraries for ZATCA XML, QR codes, and e-invoicing transport; build the workflow on top.
4. **Telemetry from day zero.** Every release ships with the events that prove it works.
5. **No feature without a kill criterion.** Every feature has a metric and a date by which it justifies itself or is removed.

## Now / Next / Later

| Horizon | Window | Themes |
|---|---|---|
| **Now** | Months 0 to 3, private beta | Authentication and multi-tenant structure; job-card lifecycle; customer and vehicle records with VIN and plate; parts master and simple inventory; ZATCA Phase 2 B2C and B2B invoices with XML and QR; basic admin dashboard; read-only customer portal with pay link; Arabic and English UI, RTL default |
| **Next** | Months 4 to 9, public beta and first paid tier | Multi-role permissions; appointment scheduling with bay capacity; reorder points, supplier orders, goods receipt, supplier ledger; quote → approval → work order with SMS or WhatsApp approval; photos on every job card; technician mobile PWA; Mada, Apple Pay, STC Pay, and cash payments; accounting export; reporting v1; customer reminders |
| **Later** | Months 10 to 18, scale tier and ecosystem | Multi-branch consolidation; SSO; public REST API and webhooks; insurance claim attachment; parts marketplace; loyalty points; AI-assisted estimation from VIN and symptoms; Arabic voice notes to text; customer rating and NPS loop |
| **Exploratory** | Month 18 onward | Embedded working-capital lending for parts; insurance underwriting partnerships; fleet APIs for corporate accounts; UAE and Bahrain compliance modules |

The shipped platform already exceeds several "Later" items (for example the customer portal, technician mobile portal, franchise management, and AI scheduling are live). Treat the table as the sequencing logic that still governs prioritisation rather than a list of missing features.

## Named release calendar

| Release | Code name | Month | Headline | Persona served |
|---|---|---|---|---|
| 0.1 | Najm | M1 | Auth, tenant, job-card skeleton | Admin |
| 0.2 | Falak | M2 | Vehicles, customers, simple invoice | Service advisor |
| 0.3 | Mizan | M3 | ZATCA Phase 2 invoicing, QR, XML | Accountant |
| 0.4 | Misbah | M4 | Customer portal v0 and payment link | Customer |
| 0.5 | Mehraz | M5 | Parts inventory and supplier orders | Parts agent |
| 0.6 | Mursi | M6 | Public beta, multi-role permissions | All |
| 0.7 | Sariya | M7 | Appointments and bay capacity | Manager |
| 0.8 | Bayan | M8 | Reporting v1 and dashboards | Owner |
| 0.9 | Quds | M9 | Mobile PWA for technicians | Technician |
| 1.0 | Risala | M12 | General availability | All |
| 1.1 | Wadi | M14 | Multi-branch consolidation | Multi-site owner |
| 1.2 | Naseem | M16 | Public API and webhooks | Integrator |
| 1.5 | Manarah | M18 | Parts marketplace beta | Parts agent |
| 2.0 | Mansoura | M24 | Multi-country compliance (UAE, Bahrain) | All |
| 2.5 | Tareeq | M30 | Financial-services beta | Owner and finance |
| 3.0 | Furqan | M36 | Fleet APIs and insurance integrations | Enterprise |

## Release cadence and how customers hear about it

1. A release train leaves every four weeks; sprints are two weeks. Hot fixes ship between trains when needed.
2. Each release has a code name and a version; customers see the version in release notes.
3. Release notes are generated from Conventional Commits and then edited into plain language in Arabic and English. They list new features, changed behaviour, fixes, and any action a garage administrator must take (for example configuring a new integration key).
4. Release notes are published in the in-app Knowledge Base, sent in the lifecycle email programme, and summarised in the customer newsletter.
5. Breaking API changes are announced with a deprecation window through the public API programme; the API is versioned and rate-limited.

## Feature decision rubric

A feature qualifies for a release only if it meets all five tests:

| Test | What must be true |
|---|---|
| Persona evidence | At least three design-partner garages confirm the pain in interviews |
| Compliance check | No conflict with ZATCA, VAT, Zakat, or PDPL |
| Build estimate | Engineering estimate fits the sprint budget |
| Telemetry plan | Acceptance metric and kill criterion are written down |
| Arabic completeness | An owner can complete the workflow without seeing an English word |

## Deliberately cut from the MVP

The roadmap keeps an explicit kill list so that the same debates are not reopened every quarter. Cut from the MVP scope were an AI chatbot (deferred to Later), cryptocurrency payments, VR and AR repair overlays, blockchain part provenance, drone parts delivery, and a built-in HR module. Note that the shipped enterprise product has since delivered several of these as modules (AI chatbot, AR guide, blockchain service history, HR). The kill list reflects MVP sequencing discipline, not a permanent ban.

## Roadmap risks

- ZATCA Phase 3 (cross-border and sector-specific rules) landing ahead of plan, requiring the compliance team to surge.
- SAMA rules on embedded finance delaying the year-three financial-services layer.
- Changes to PWA installability on iOS or Android forcing native shells earlier than planned.
- Breaking changes in the Fatoorah portal API between phases.

## Review rhythm

| Cadence | Activity |
|---|---|
| Quarterly | Re-score every roadmap item against the rubric; failures move to icebox or kill |
| Every six months | Re-validate positioning with 25 owner interviews; rotate a lapsed design partner |
| Annually | Reset Now / Next / Later from year-over-year telemetry |

## Open items

- Map the month-based release calendar to actual calendar dates for the current fiscal year `[to confirm]`.
- Confirm where customers can subscribe to release notes outside the app `[to confirm]`.
