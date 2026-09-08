# Product Roadmap

| | |
|---|---|
| **Audience** | Product management, engineering leads, sales (for "when" questions), customer advisory board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_emerging_technologies_roadmap.md](02_emerging_technologies_roadmap.md) · [03_decade_outlook.md](03_decade_outlook.md) · `/c/docs/_WRITING/_PROJECT_PLANS/02_product_roadmap.md` · `../1-Core Project Documents/03_execution_plan_summary.md` |

## Summary

This document is the product roadmap in Now / Next / Later form with the named release calendar, the rubric every feature must pass, the kill list and the review cadence. It condenses the Product Roadmap (plan 02). Note that plan 02 describes the roadmap for the rebuilt platform from a private-beta starting point, while the fact sheet describes a production platform already live with 156+ modules; the roadmap therefore reads as the sequence in which capabilities are hardened and re-certified, not as first-time construction. Where the two views conflict, the execution plan summary in the core documents folder governs delivery order.

## Roadmap principles

1. Ship Arabic first, English second; nothing is done until a native owner-operator reviews the Arabic UX.
2. One persona at a time; each release primarily serves one role.
3. Buy compliance, build differentiation: external libraries for ZATCA XML, QR and transport; workflow on top.
4. Telemetry from day zero; every release ships with the events that prove it works.
5. No feature without a kill criterion: a metric and a date by which it justifies itself or is removed.

## Now / Next / Later

| Horizon | Window | Scope |
|---|---|---|
| Now | Months 0 to 3, private beta | Authentication and multi-tenant org structure; job-card lifecycle (create, assign, in progress, hold, complete, invoice); customer and vehicle master records with VIN, plate and ownership history; parts master and simple inventory; ZATCA-compliant simplified (B2C) and standard (B2B) tax invoices with Phase 2 XML and QR, signed via Fatoora; basic admin dashboard; read-only customer portal v0; Arabic and English UI with RTL default |
| Next | Months 4 to 9, public beta and first paid tier | Multi-role permissions; appointment scheduling with bay capacity; parts reorder points, supplier orders, GRN, supplier ledger; quote → approval → work order with SMS or WhatsApp approval; photos on every job card with EXIF stripping; technician mobile PWA, offline-tolerant; payments via Mada, Apple Pay, STC Pay and cash; accounting export (JSON and ZATCA-compatible XML); reporting v1 by service, technician and branch; customer reminders |
| Later | Months 10 to 18, scale tier and ecosystem | Multi-branch consolidation; SSO (SAML, Microsoft 365, Google Workspace); public REST API and webhooks, versioned and rate-limited; insurance claim attachment; parts marketplace; loyalty points; AI-assisted job estimation from VIN and symptoms; Arabic voice notes to text; customer rating and NPS loop |
| Exploratory | Months 18+, financial-services layer | Embedded working-capital lending for parts; insurance underwriting partnerships; fleet APIs for corporate accounts; cross-border compliance modules (UAE, Bahrain) |

## Release calendar

| Release | Code name | Month | Headline | Persona |
|---|---|---|---|---|
| 0.1 | Najm | 1 | Auth, tenant, job-card skeleton | Admin |
| 0.2 | Falak | 2 | Vehicles, customers, simple invoice | Service advisor |
| 0.3 | Mizan | 3 | ZATCA Phase 2 invoicing, QR, XML | Accountant |
| 0.4 | Misbah | 4 | Customer portal v0, payment link | Customer |
| 0.5 | Mehraz | 5 | Parts inventory, supplier orders | Parts agent |
| 0.6 | Mursi | 6 | Public beta, multi-role permissions | All |
| 0.7 | Sariya | 7 | Appointments, bay capacity | Manager |
| 0.8 | Bayan | 8 | Reporting v1, dashboards | Owner |
| 0.9 | Quds | 9 | Technician mobile PWA | Technician |
| 1.0 | Risala | 12 | GA, full Growth tier | All |
| 1.1 | Wadi | 14 | Multi-branch consolidation | Multi-site owner |
| 1.2 | Naseem | 16 | Public API and webhooks | Integrator |
| 1.5 | Manarah | 18 | Parts marketplace beta | Parts agent |
| 2.0 | Mansoura | 24 | Multi-country compliance (UAE, Bahrain) | All |
| 2.5 | Tareeq | 30 | Financial-services beta | Owner, finance |
| 3.0 | Furqan | 36 | Fleet APIs, insurance integrations | Enterprise |

Cadence from the development plan: two-week sprints, demo every sprint, release train every four weeks, hot-fix branches off the release tag, 15% of each sprint reserved for technical debt.

## Feature decision rubric

A feature enters a release only if it meets all five:

1. **Persona evidence.** At least three design-partner garages confirm the pain in interviews.
2. **Compliance check.** No conflict with ZATCA, VAT, Zakat or PDPL.
3. **Build estimate.** Within sprint budget.
4. **Telemetry plan.** Acceptance metric and kill criterion written.
5. **Arabic completeness.** An owner can complete the workflow without seeing an English word.

## Kill list and innovation backlog

Cut from the MVP scope by plan 02: AI chatbot (deferred to Later), cryptocurrency payments, VR/AR repair overlay, blockchain part provenance, drone parts delivery, built-in HR module. The production platform already exposes several of these as emerging-technology modules (see the sibling document); treat them as innovation-backlog surfaces that must pass the rubric before they count toward a certified release.

## Roadmap risks

- ZATCA Phase 3 (cross-border, sector-specific) lands ahead of plan and the compliance team must surge; the Phase 3 technical reference is plan 94.
- SAMA rules for embedded finance delay the Year 3 financial layer.
- Apple or Google PWA installability changes force native shells earlier than planned (native iOS and Android are on the plan).
- Fatoora portal breaking API changes between phases.

## Review cadence

- Quarterly: re-score every roadmap item against the rubric; failures move to icebox or kill.
- Every six months: re-validate positioning with 25 owner interviews; rotate one design partner.
- Annually: reconcile with the ten-year vision on the incorporation anniversary (see decade outlook).

## Open items

- Confirm the current release number and code name of the live platform so the calendar can be re-based from actual dates.
- Decide whether the emerging-technology modules stay on the innovation backlog or are certified through the rubric.
- Confirm native iOS and Android timing against the mobile and PWA roadmap (plan 38).
