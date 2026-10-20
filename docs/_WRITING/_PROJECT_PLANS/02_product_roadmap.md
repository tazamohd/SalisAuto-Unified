# 02 — Product Roadmap

## 1. Roadmap principles

1. **Ship Arabic first, English second.** No feature is "done" until the Arabic UX is reviewed by a native owner-operator.
2. **One persona at a time.** Each release primarily serves ONE role. Cross-role wiring comes after the role-specific UX is solid.
3. **Buy compliance, build differentiation.** Use external libraries for ZATCA XML, QR codes, e-invoicing transport. Build the workflow on top.
4. **Telemetry from day zero.** Every release ships with the events that prove it works.
5. **No feature without a kill criterion.** Every feature has a metric and a date by which it justifies its existence or gets removed.

## 2. Now / Next / Later view

### NOW (months 0–3) — Private beta MVP
- Authentication & multi-tenant org structure
- Job-card lifecycle: create, assign, in-progress, hold, complete, invoice
- Customer & vehicle master records (with VIN, plate, ownership history)
- Parts master + simple inventory (in/out, no reorder logic yet)
- ZATCA-compliant simplified tax invoice (B2C) — Phase 2 XML + QR
- ZATCA-compliant tax invoice (B2B) — Phase 2 XML + QR + signed via Fatoora portal
- Basic admin dashboard (today's revenue, open job cards, technician load)
- Customer portal v0 (read-only): job status, history, invoices, pay link
- Arabic + English UI, RTL default

### NEXT (months 4–9) — Public beta + first paid tier
- Multi-role permissions (admin, manager, technician, accountant, customer-service, parts agent)
- Appointment scheduling with bay capacity model
- Parts: reorder points, supplier orders, GRN, supplier ledger
- Quote -> approval -> work-order flow (customer SMS/WhatsApp approval)
- Photos on every job card (before/during/after) with EXIF stripping
- Technician mobile view (PWA, offline-tolerant)
- Payment integration: Mada, Apple Pay, STC Pay, manual cash
- Accounting export: standardized JSON + ZATCA-compatible XML
- Reporting v1: revenue by service, by technician, by branch
- Customer reminders (next service, MOT-equivalent, oil change)

### LATER (months 10–18) — Scale tier + ecosystem
- Multi-branch consolidation
- SSO (SAML / Microsoft 365 / Google Workspace)
- Public REST API + webhooks (versioned, documented, rate-limited)
- Insurance claim attachment (B2B garage workflow)
- Parts marketplace (cross-garage parts sharing / supplier rebates)
- Loyalty / repeat-customer points
- AI-assisted job estimation (from VIN + symptoms)
- Voice notes -> text on job cards (Arabic STT)
- Customer rating / NPS loop

### EXPLORATORY (months 18+) — Financial-services layer
- Embedded working-capital lending for parts purchases
- Insurance underwriting partnerships
- Fleet APIs (corporate accounts: telecoms, government, logistics)
- Cross-border (UAE, Bahrain) compliance modules

## 3. Release calendar

| Release | Code-name | Ship date | Headline features | Persona served |
|---|---|---|---|---|
| 0.1 | Najm | M1 | Auth + tenant + job-card skeleton | Admin |
| 0.2 | Falak | M2 | Vehicles + customers + simple invoice (no ZATCA yet) | Service advisor |
| 0.3 | Mizan | M3 | ZATCA Phase-2 invoicing, QR, XML | Accountant |
| 0.4 | Misbah | M4 | Customer portal v0 + payment link | Customer |
| 0.5 | Mehraz | M5 | Parts inventory + supplier orders | Parts agent |
| 0.6 | Mursi | M6 | Public beta, multi-role permissions | All |
| 0.7 | Sariya | M7 | Appointments + bay capacity | Manager |
| 0.8 | Bayan | M8 | Reporting v1 + dashboards | Owner |
| 0.9 | Quds | M9 | Mobile PWA for technicians | Technician |
| 1.0 | Risala | M12 | GA — full Growth tier | All |
| 1.1 | Wadi | M14 | Multi-branch consolidation | Multi-site owner |
| 1.2 | Naseem | M16 | Public API + webhooks | Integrator |
| 1.5 | Manarah | M18 | Parts marketplace beta | Parts agent |
| 2.0 | Mansoura | M24 | Multi-country compliance (UAE, BH) | All |
| 2.5 | Tareeq | M30 | Financial-services beta | Owner / Finance |
| 3.0 | Furqan | M36 | Fleet APIs + insurance integrations | Enterprise |

## 4. Feature decision rubric

A feature qualifies for a release only if it meets ALL of:

1. **Persona evidence.** At least 3 design-partner garages confirm the pain in interviews.
2. **Compliance check.** Doesn't conflict with ZATCA, VAT, Zakat, PDPL.
3. **Build estimate.** Engineering estimate within sprint budget.
4. **Telemetry plan.** Acceptance metric and kill criterion are written.
5. **Arabic completeness.** Owner can complete the workflow without seeing an English word.

## 5. De-scope and kill list (already cut from MVP)

- AI chatbot — premature, defers to LATER
- Cryptocurrency payments — not relevant to KSA aftermarket
- VR/AR repair overlay — keep on innovation backlog
- Blockchain part provenance — keep on innovation backlog
- Drone parts delivery — fun, not relevant
- Built-in HR module — out of scope, integrate with existing payroll tools instead

## 6. Roadmap risks

- ZATCA Phase-3 (cross-border / sector-specific) lands ahead of plan -> compliance team needs to surge
- Saudi Arabian Monetary Authority (SAMA) rules for embedded finance may delay Y3 financial layer
- Apple / Google PWA installability changes could push us to native shells earlier
- Saudi e-invoicing portal (Fatoora) breaking API changes between phases

## 7. Quarterly product reviews

- **Quarterly.** Re-score every roadmap item against the rubric. Anything that fails moves to icebox or kill.
- **Every 6 months.** Re-validate top-level positioning with 25 owner interviews; rotate one design partner if engagement has lapsed.
- **Annual.** Reset the Now/Next/Later columns based on Y/Y telemetry.
