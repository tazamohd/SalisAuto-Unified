# 58 — Vehicle Telematics Integration Strategy

## 1. Purpose

Define how SLIS-GMS connects to vehicles and fleets via telematics data — OBD-II, OEM connected-car APIs, third-party fleet platforms — to unlock workflow value without becoming a telematics provider ourselves.

## 2. Principles

1. We integrate; we don't build telematics hardware.
2. Customer consent and PDPL govern all vehicle data.
3. We surface insights only when they help our workflow (job creation, preventive maintenance, fleet billing).
4. Vendor optionality matters — no single telematics provider lock-in.
5. Defer build until Y3; partner before then.

## 3. Use cases

| Use case | Audience | Value |
|---|---|---|
| Auto-fill VIN, mileage at check-in | Service advisor | Faster intake |
| Pre-arrival diagnostics (DTCs) | Service advisor + technician | Earlier estimate accuracy |
| Service-due alert from telematics → quote draft | Owner + customer | Proactive revenue |
| Fleet maintenance scheduling from telematics | Fleet manager | Reduced downtime |
| Maintenance-cost-per-mile fleet reporting | Fleet manager + CFO | Procurement value |
| Insurance evidence (mileage, usage) | Insurance adjuster | Faster claims |
| Recall and TSB matching from VIN | Owner + customer | Compliance |
| Driver behavior (speed, harsh braking) | Fleet only with consent | Coaching |

## 4. Integration tiers

### Tier 1 (Y2): partner adapter
- Two telematics partners integrated via API
- One Saudi-licensed (regional fleet aggregator)
- One international (e.g., Geotab, Samsara, Verizon Connect)
- Tenant configures which provider per fleet customer
- Read-only data flow into SLIS-GMS

### Tier 2 (Y3): OEM connected-car APIs
- Per-OEM agreements (Toyota, Hyundai, Lexus, etc.) for the most popular Saudi nameplates
- Customer consent flow
- Vehicle-level data subscribed per VIN

### Tier 3 (Y3+): OBD-II hardware partner
- Optional dongle program for non-connected vehicles
- Partner-supplied, SLIS-GMS configured
- Not manufactured by us

## 5. Architecture

- Internal "Vehicle Insights Service" abstracts providers
- Provider adapters per integration (Geotab, Samsara, OEM A, etc.)
- Normalised event model (vehicle.location, vehicle.dtc, vehicle.odometer, vehicle.fault)
- Event bus distributes to consumers (job-card service, fleet-billing service, owner alerts)
- Storage: time-series + last-known per vehicle
- Privacy controls per data class

## 6. Consent and PDPL

- Tenant collects vehicle owner / fleet consent
- Consent log stored
- Data minimisation: only fetch what's needed for declared use cases
- Customer-facing transparency
- Right-to-erasure cascades to telematics caches

## 7. Data residency

- Saudi-hosted storage
- Cross-border processing minimized
- Vendor data-processing addenda in place

## 8. Pricing

- Telematics integration available on Pro tier and above
- Fleet customers may incur additional fees pass-through from telematics provider
- Hardware costs (Tier 3) borne by customer

## 9. Roll-out plan

| Phase | Window | Outcome |
|---|---|---|
| Discovery & partner shortlisting | Q3 Y2 | 2 partners selected |
| Pilot with 1 fleet customer | Q4 Y2 | Live |
| Tier-1 GA | Q1 Y3 | Broad availability for Pro+ |
| Tier-2 OEM integrations | Q2 Y3 | 2 OEM brands live |
| Tier-3 hardware option | Q4 Y3 | Hardware-partner integration |

## 10. Risks

- OEM data programs commercially expensive
- PDPL changes affecting consent rules
- Vehicle-owner anxiety about data tracking
- Telematics provider downtime
- Data quality variance across providers

## 11. Customer education

- Plain-language consent UI
- "What we see / what we don't" explainer
- Opt-in toggles per data class
- Clear opt-out path

## 12. Competitive landscape

- GaragePlug has light telematics
- Fleet-only vendors have deep telematics but no garage workflow
- OEM dealer DMS has direct manufacturer data, locked-in
- Our wedge: garage workflow + telematics-aware, not telematics-led

## 13. Internal capability

- 1 product manager partial allocation Y2; full Y3
- 1 engineer Y2; 2 by Y3
- Data engineering as needed

## 14. KPIs

| KPI | Target |
|---|---|
| Tenants with telematics enabled (Pro+) | >= 30% by EOY3 |
| Vehicles connected | >= 5,000 by EOY3 |
| DTC-to-quote-draft turnaround | < 24 h |
| Fleet maintenance-cost-per-mile reports generated | weekly per fleet customer |
| Consent-related complaints | 0 |
| Provider SLA hit rate | >= 99% |
| Customer NPS lift among telematics-using tenants | >= +10 pts |
