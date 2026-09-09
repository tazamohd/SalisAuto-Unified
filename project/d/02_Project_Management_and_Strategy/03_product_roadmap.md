# Product Roadmap

| | |
|---|---|
| **Audience** | Product, engineering, sales, customer success, design partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_strategic_plan.md](02_strategic_plan.md) · [01_project_management_methodology.md](01_project_management_methodology.md) · [../06_Feature_Modules_and_Requirements/01_product_requirements_summary.md](../06_Feature_Modules_and_Requirements/01_product_requirements_summary.md) · [../12_Innovation_AI_and_Future_Trends/03_innovation_pipeline.md](../12_Innovation_AI_and_Future_Trends/03_innovation_pipeline.md) |

## Summary

This document records the roadmap principles, the Now / Next / Later view, the named release calendar, the feature decision rubric, the kill list, and the review rhythm. It reconciles the planning-era roadmap (which sequences an MVP to GA over 12 months) with the shipped product (v14.0.0, 156+ modules), so readers understand both where features came from and what governs what ships next.

## Roadmap principles

1. **Ship Arabic first, English second.** No feature is done until the Arabic UX is reviewed by a native owner-operator.
2. **One persona at a time.** Each release primarily serves one role; cross-role wiring follows.
3. **Buy compliance, build differentiation.** Use proven libraries for ZATCA XML, QR, and transport; build the workflow on top.
4. **Telemetry from day zero.** Every release ships with the events that prove it works.
5. **No feature without a kill criterion.** Every feature has a metric and a date by which it justifies itself or is removed.

## Now / Next / Later

| Horizon | Scope |
|---|---|
| NOW (months 0 to 3) | Authentication and multi-tenant org structure; job-card lifecycle; customer and vehicle master records; parts master and simple inventory; ZATCA-compliant B2C and B2B invoices with Phase 2 XML and QR; basic admin dashboard; read-only customer portal; Arabic and English UI with RTL default |
| NEXT (months 4 to 9) | Multi-role permissions; appointment scheduling with bay capacity; reorder points, supplier orders, GRN, supplier ledger; quote → approval → work order with SMS or WhatsApp approval; photos on every job card; technician mobile PWA; payments via Mada, Apple Pay, STC Pay, cash; accounting export; reporting v1; customer reminders |
| LATER (months 10 to 18) | Multi-branch consolidation; SSO; public REST API and webhooks; insurance claim attachment; parts marketplace; loyalty points; AI-assisted estimation; Arabic voice notes to text; NPS loop |
| EXPLORATORY (18+ months) | Embedded working-capital lending for parts; insurance underwriting partnerships; fleet APIs for corporate accounts; UAE and Bahrain compliance modules |

## Release calendar (planning baseline)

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
| 0.9 | Quds | M9 | Technician mobile PWA | Technician |
| 1.0 | Risala | M12 | GA | All |
| 1.1 | Wadi | M14 | Multi-branch consolidation | Multi-site owner |
| 1.2 | Naseem | M16 | Public API and webhooks | Integrator |
| 1.5 | Manarah | M18 | Parts marketplace beta | Parts agent |
| 2.0 | Mansoura | M24 | Multi-country compliance (UAE, Bahrain) | All |
| 2.5 | Tareeq | M30 | Financial-services beta | Owner, finance |
| 3.0 | Furqan | M36 | Fleet APIs and insurance integrations | Enterprise |

## Shipped product versus the planning roadmap

The shipped platform has moved well beyond the planning calendar. Release history runs from v0.1.0 (October 2024) to v14.0.0 (March 2026), with the production launch milestone at v1.0.0 / v10.0.0 in November 2025 (151+ modules, 290+ tables, 24 roles, 174 UI pages at that point).

| Version | Headline additions |
|---|---|
| v11.0.0 | Marketing Hub and loyalty phase |
| v12.0.0 | IoT, AR/VR, blockchain, drone, edge, quantum, sustainability modules |
| v13.0.0 | Franchise Command Center, multi-currency globalisation |
| v14.0.0 | Real-time bay occupancy, automated reordering, four-tier loyalty engine, drag-and-drop workshop calendar, AR Overlay phase 2, demand forecasting, customer LTV and churn, business heat maps |

Several items the planning roadmap listed as LATER or killed for the MVP (AI chatbot, AR overlay, blockchain provenance) now exist as shipped modules. The roadmap principles still apply: each such module must carry a metric and a kill criterion.

## Feature decision rubric

A feature qualifies for a release only if it meets all five tests:

1. **Persona evidence.** At least three design-partner garages confirm the pain.
2. **Compliance check.** No conflict with ZATCA, VAT, Zakat, or PDPL.
3. **Build estimate.** Engineering estimate fits the sprint budget.
4. **Telemetry plan.** Acceptance metric and kill criterion are written.
5. **Arabic completeness.** An owner can complete the workflow without seeing an English word.

## Kill list and roadmap risks

Cut from the MVP and kept on the innovation backlog or out of scope: cryptocurrency payments, drone parts delivery, and a built-in HR module in the planning baseline. Note that the shipped product does include an HR module; the planning-era decision to integrate with external payroll instead is superseded.

Roadmap risks: ZATCA Phase 3 landing ahead of plan; SAMA rules delaying the embedded-finance layer; PWA installability changes forcing native shells earlier; breaking API changes at the Fatoora portal between phases.

## Review rhythm

- **Quarterly.** Re-score every roadmap item against the rubric; failures move to icebox or kill.
- **Every six months.** Re-validate positioning with 25 owner interviews; rotate a lapsed design partner.
- **Annually.** Reset the Now / Next / Later columns from year-over-year telemetry.

Post-launch cadence: patch releases as needed, minor releases monthly, major releases quarterly.

## Open items

- Publish a reconciled roadmap that maps shipped v14 modules to the planning code names.
- Kill criteria for the emerging-technology modules shipped in v12 `[to confirm]`.
