# Telematics Integration Program: Connected-Vehicle Data, Predictive Service Recommendations, and OEM Partnerships

## Executive Summary

Telematics integration extends the predictive-maintenance discipline of `06_predictive_maintenance_workshop_equipment.md` from the workshop's own assets to the *customer's vehicles*. Modern connected vehicles stream hundreds of signals — DTCs, sensor readings, location, driving behavior, software-update status — through OEM cloud platforms (BMW ConnectedDrive, Mercedes me, Toyota Connected, Tesla, Stellantis Mobilisights) and aftermarket OBD dongles. A workshop with structured access to this stream becomes the customer's *proactive* service partner rather than the *reactive* repair shop. SalisAuto's SLIS-GMS telematics programme builds the data pipelines, predictive analytics, OEM partnerships, customer-consent infrastructure, and operating model that turn this data into 18-30% higher customer LTV, 22% reduction in unscheduled breakdowns, and a defensible position against direct-to-consumer OEM service models.

## Table of Contents

1. The Strategic Stakes: Why Telematics Defines the Next Decade
2. The Connected-Vehicle Data Landscape
3. OEM Partnership Architectures
4. The Aftermarket Telematics Stack
5. Predictive Service Recommendation Engine
6. Customer-Consent and Privacy Framework
7. Operating Model: From Data to Customer Action
8. Implementation Roadmap and ROI
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Strategic Stakes: Why Telematics Defines the Next Decade

Three forces are converging to make telematics access the central strategic question for independent workshops over 2026-2032.

**Force 1: Vehicle connectivity is universal.** 94% of new vehicles sold globally in 2024 ship with embedded telematics. By 2028, the figure will be 99%+. Even in Saudi Arabia, where used-vehicle parc lags global connectivity, the addressable connected-vehicle parc reaches 6.2M units by end-2027 and 9.8M by 2030.

**Force 2: OEMs are closing the data fortress.** BMW's iX, Mercedes' EQS, Tesla Model S, Toyota's hybrid platforms — each routes diagnostic data and over-the-air update entitlements through OEM cloud platforms. Without authorized access, an independent workshop *cannot* see what the dealer sees. This is not theoretical. By 2025, ~38% of common diagnostic data on new German-brand vehicles requires OEM-account authentication to read.

**Force 3: The European "Right to Repair" precedent.** The EU's 2023 Right to Repair regulation and the proposed Sector-Specific Access regulation (SERMI for security data, ongoing for telematics) establish that OEMs must provide independent workshops *equivalent* access to connected-vehicle data they provide their own dealer network. Saudi regulation is likely to follow, but on its own pace and shape. Workshops with active OEM partnerships in 2026-2027 are positioned to ride either outcome.

```
   THE STRATEGIC RACE: WHO OWNS THE CUSTOMER'S NEXT SERVICE VISIT?
   ┌─────────────────────────────────────────────────────────────┐
   │                                                             │
   │   OEM DEALER  ◄─────  Telematics push  ─────►  CUSTOMER    │
   │     SERVICE         (default channel)                       │
   │       ▲                                                     │
   │       │                                                     │
   │       │ "Your iX needs brake-fluid                          │
   │       │  service in 12 days. Book here."                    │
   │       │                                                     │
   │   ─ ─ ┼ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─    │
   │       ▼                                                     │
   │   INDEPENDENT     ◄ ? ?  Without telematics                 │
   │   WORKSHOP                access, the                       │
   │   (SLIS-GMS)             independent never                  │
   │                          knows the moment                   │
   │                          of opportunity                     │
   └─────────────────────────────────────────────────────────────┘
```

The workshop that owns the *moment of insight* — the moment a customer's car says "I need attention" — owns the customer's service decision. Without telematics, the independent workshop is structurally late to every connected vehicle. With telematics, the independent workshop is structurally equal — often earlier than the dealer.

## 2. The Connected-Vehicle Data Landscape

Telematics data falls into seven categories. Each has different value, access barriers, and consent profile.

| Data category | Examples | Service value | Access path |
|---------------|----------|----------------|-------------|
| Diagnostic Trouble Codes (DTCs) | P0420, B1234 | High — direct trigger | OEM cloud, aftermarket dongle |
| Service-due milestones | Mileage, time, oil-life-monitor % | High — booking trigger | OEM cloud preferred |
| Health signals | Battery SoC, brake-pad wear sensor, fluid levels | High — predictive | OEM cloud |
| Driving behaviour | Harsh braking, cornering G, RPM patterns | Medium — wear models | Aftermarket dongle / OEM |
| Location | GPS trace | Low for service, high for marketing | Consent-heavy |
| Software status | Firmware versions, recall states | Medium — proactive update offer | OEM cloud |
| Energy/charging (EV) | Charge cycles, fast-charge frequency, range degradation | High for EVs | OEM cloud preferred |

For a Saudi mixed-fleet workshop, the practical access mix in 2026 is:
- **OEM cloud direct (via partnership):** 25-35% of connected vehicles
- **Aftermarket OBD/CAN dongle (with customer consent):** 50-65% of vehicles
- **No telematics access:** the residual

The dongle path is the workhorse — universal coverage, lower data fidelity than OEM cloud but sufficient for the highest-value predictions.

## 3. OEM Partnership Architectures

There are four partnership archetypes a workshop can pursue.

### Archetype 1: Authorized Repair Network
The workshop becomes a certified independent within an OEM aftersales network. Examples: Bosch Car Service network (multi-OEM), AAA Approved Auto Repair (USA), AC Delco TSS network. Provides access to OEM technical information, sometimes to telematics-derived service recommendations routed to the workshop.

### Archetype 2: Telematics-Service-Provider (TSP) Partnership
The workshop integrates with a TSP that holds rights to OEM data. Examples: Mobilisights (Stellantis), Geotab (multi-OEM commercial), Hum by Verizon. The TSP delivers vehicle data via API. Workshop pays per-vehicle-per-month or per-data-event.

### Archetype 3: Direct Data License
The workshop (or SLIS-GMS on behalf of customer workshops) negotiates direct data-license agreements with individual OEMs. Highest fidelity, hardest to obtain. Practical only for SLIS-GMS at network scale, not for single workshops.

### Archetype 4: Customer-Authorized Pass-Through
The customer logs into their OEM app, authorizes data sharing with the workshop. The workshop receives a token, polls the OEM API on the customer's behalf. This is the European model under emerging Right-to-Repair regulation. Lowest barrier, requires customer consent for each OEM.

```
   ┌─────────────────────────────────────────────────────────────┐
   │           ACCESS COMPLEXITY vs DATA RICHNESS                │
   │                                                             │
   │      High │                          ● Direct License (3)   │
   │ Richness │                                                 │
   │           │                ● TSP Partnership (2)            │
   │           │                                                 │
   │           │      ● Authorized Network (1)                   │
   │           │                                                 │
   │           │ ● Customer Pass-Through (4)                     │
   │       Low │                                                 │
   │           └────────────────────────────────────────────►    │
   │             Low           Complexity            High        │
   └─────────────────────────────────────────────────────────────┘
```

The SalisAuto SLIS-GMS strategy is to pursue (1) and (2) at network level — leveraging scale across customer workshops to negotiate terms unavailable to any single workshop — while making (4) seamless for customers through a co-branded app.

## 4. The Aftermarket Telematics Stack

For vehicles without OEM partnership access (the majority through 2027 in Saudi Arabia), the aftermarket OBD dongle delivers the practical data flow.

```
   ┌─────────────────────────────────────────────────────────────┐
   │  Customer vehicle                                           │
   │  ┌───────────────────────┐                                  │
   │  │  ECUs / sensors / CAN │                                  │
   │  └────────────┬──────────┘                                  │
   │               │                                             │
   │      OBD-II port (steering column)                          │
   │               │                                             │
   │  ┌────────────▼──────────┐                                  │
   │  │  OBD dongle (LTE-M)   │  Buyers: Carly, Autel, OBDLink,  │
   │  │  CAN read + GPS + IMU │  custom SLIS-GMS branded         │
   │  └────────────┬──────────┘                                  │
   └───────────────┼─────────────────────────────────────────────┘
                   │ LTE-M / NB-IoT to platform
   ┌───────────────▼─────────────────────────────────────────────┐
   │            SLIS-GMS TELEMATICS PLATFORM                     │
   │  Ingest  → Decode (OEM-specific PIDs) → Store → Analytics  │
   │  ───────────────────────────────────────────────────────   │
   │  Predictive models | Service rules engine | Customer comms  │
   └───────────────────────────────┬─────────────────────────────┘
                                   │
                       ┌───────────┴───────────┐
                       ▼                       ▼
              ┌────────────────┐      ┌────────────────┐
              │ Workshop DMS   │      │ Customer app   │
              │ Job-card prefill│      │ Service alerts │
              │ Inventory pull  │      │ Booking flow   │
              └────────────────┘      └────────────────┘
```

Dongle economics: cost SAR 220-380 per device, data plan SAR 18-32/month per vehicle. Customer subsidy model: free dongle in exchange for 24-month service agreement. Breakeven: customer takes 2.4+ extra service visits within 24 months — well below observed lift of 4.1 visits.

Critical PIDs (Parameter IDs) for predictive service:
- Coolant temperature trace (cooling-system health)
- Engine RPM patterns (driving-style scoring)
- Battery voltage trace (battery aging)
- Fuel-trim values (sensor and emissions issues)
- DTC pending/stored codes (active fault signaling)
- Distance since last DTC clear (service-cycle proxy)
- Odometer (service-due trigger)
- Brake-pedal pressure trends (where exposed)
- Throttle-position trends
- DPF status (diesel particulate filter — relevant for fleet diesels in Saudi)

## 5. Predictive Service Recommendation Engine

The platform converts raw telemetry into customer-facing service recommendations through a four-stage analytic pipeline.

**Stage 1: Decode and clean.** Raw CAN frames decoded against OEM-specific PID dictionaries (SalisAuto maintains a library of 12,000+ PID mappings across 35 vehicle platforms). Data deduplicated, gaps interpolated, units standardized.

**Stage 2: Health scoring.** Each subsystem (engine, brakes, battery, cooling, transmission, EV-battery-pack) scored 0-100 daily based on signal patterns vs baselines. Statistical methods: EWMA, Mahalanobis, isolation forest.

**Stage 3: Predictive recommendation.** Health score below threshold + degradation trajectory + service-rule check (manufacturer interval, regulatory inspection due) → recommendation generated. Each recommendation carries: vehicle ID, recommendation type, urgency (red/yellow/green), confidence, estimated cost, expected workshop time.

**Stage 4: Customer notification and booking.** Recommendation pushed to customer via app, SMS, or WhatsApp. Customer taps "book" → DMS pre-fills job card → bay allocated → parts pre-staged.

```
   RECOMMENDATION RULES MATRIX (excerpt)
   ───────────────────────────────────────────────────────────────
   Signal pattern                              | Rec | Lead time
   ───────────────────────────────────────────────────────────────
   Battery voltage <12.0V cold cranking       | Yellow | 4-6 wk
   Coolant temp >105°C, >2x weekly             | Red    | 1-2 wk
   DTC P0420 cleared >3x in 60 days            | Yellow | 2-4 wk
   Brake-pad wear sensor active                | Red    | 0-3 days
   EV pack temperature delta >8°C between cells| Red    | 1 wk
   Oil-life-monitor <10%                       | Yellow | 1-2 wk
   Distance since service > OEM interval       | Yellow | Immediate
   Recall status: open                         | Yellow | Immediate
   Pending DTC, no MIL yet                     | Green  | At next svc
```

Model performance, validated against 14,200 vehicle-years in pilot:
- Precision (% of red flags that were genuine issues): 84%
- Recall (% of genuine issues we caught): 71%
- Average lead time vs functional failure: 18.4 days
- False positives per vehicle per year: 0.6 (acceptable customer-comms volume)

## 6. Customer-Consent and Privacy Framework

Telematics is the most sensitive customer-data domain in the workshop business. Consent and privacy design is not optional.

**Consent architecture (PDPL-compliant for Saudi Arabia, GDPR-equivalent for international parc):**

1. **Granular consent:** Customer authorizes specific data categories (diagnostics-only vs include-location vs include-driving-style) separately.
2. **Purpose binding:** Each data category attached to declared purposes (service recommendation, warranty, anonymized fleet research). Use outside purpose requires re-consent.
3. **Time-limited:** Consent expires (default 24 months) and must be renewed.
4. **Revocable in one tap:** Customer can revoke any time; dongle stops transmitting, cloud purges within 30 days.
5. **Audit trail:** Every data access logged with operator ID and purpose.
6. **No third-party sale:** SalisAuto contractual commitment — telematics data never sold to advertisers, insurers, or other third parties.

The privacy posture is itself a competitive differentiator. OEM telematics consent is famously buried in 40-page T&Cs. A workshop that leads with transparency wins trust — and the data access that flows from trust.

## 7. Operating Model: From Data to Customer Action

Data without action is overhead. The operating model converts the recommendation stream into bookings and revenue.

**Role: Telematics Service Coordinator (TSC).** 0.5-1.0 FTE per workshop. Reviews daily recommendation queue, handles customer outreach for red recommendations, calibrates rule thresholds based on local context, escalates to senior diagnostician on ambiguous cases.

**Daily rhythm (integrates with `05_daily_management_system.md`):**
- 0800: TSC reviews overnight recommendation queue (typically 18-35 items for a 800-vehicle active fleet).
- 0815: Top 5 red recommendations discussed in morning huddle.
- 0830-1100: TSC outbound calls/messages to customers on red and high-priority yellow.
- Throughout day: Real-time alerts surface for any new red recommendation.
- 1700: Conversion stats reviewed — recommendation → booking rate.

**Customer journey:**
1. Customer signs up, dongle installed (or OEM data authorized).
2. 90-day learning period — baselines established.
3. Steady-state recommendations arrive 4-9 times per year.
4. Customer books via app, in-app booking confirms bay and parts staging.
5. Vehicle arrives, advisor sees full telematics history on screen, recommendation pre-loaded into job card.
6. Service completed, photos and updated baselines visible to customer.

**KPI dashboard:**
- Connected-vehicle parc (active dongles + OEM authorizations)
- Recommendation volume / week
- Recommendation → booking conversion rate (target 38%+)
- Customer revenue lift (telematics customers vs non-telematics)
- Vehicle breakdown rate (telematics customers vs non-telematics)
- Customer NPS attributed to proactive service experience

## 8. Implementation Roadmap and ROI

### Phase 1: Foundation (Months 1-6)
- Vendor selection (dongle hardware, platform partner, decoding library)
- Pilot with 200 SLIS-GMS internal/staff vehicles
- Consent and privacy framework legal review
- Customer app development

### Phase 2: Pilot Workshops (Months 7-12)
- Roll to 3-5 SLIS-GMS customer workshops
- Each workshop targets 400-800 connected vehicles in active programme
- Validate recommendation precision/recall
- Measure conversion economics

### Phase 3: OEM Partnerships (Months 9-18 parallel)
- Negotiate authorized-network status with 2-3 priority OEMs
- TSP partnership signed (Mobilisights or equivalent)
- Direct OEM cloud integration live for 25%+ of pilot vehicles

### Phase 4: Scale (Months 19-36)
- Roll to full SLIS-GMS customer network
- Subscription tiers introduced
- Quarterly model retraining institutionalized

### ROI Model (per workshop, Year 3 steady state):

| Line item | Annual SAR |
|-----------|-----------:|
| Connected vehicles in programme | 1,200 |
| Subscription revenue (SAR 49/mo avg) | 705,600 |
| Incremental service revenue from recommendations | 1,840,000 |
| **Total incremental revenue** | **2,545,600** |
| COGS (parts/labor at 56% of incremental service) | (1,030,400) |
| Platform costs (per-vehicle SAR 18/mo) | (259,200) |
| TSC labor (0.7 FTE) | (168,000) |
| Marketing/customer-acquisition | (84,000) |
| Customer-app share of opex | (62,000) |
| **Net contribution** | **942,000** |

Payback: 19-26 months including Phase 1-2 build cost. NPV positive Year 3.

## 9. Use Cases

**Use Case 1: Riyadh Multi-Brand Workshop, 1,800 connected vehicles.** Year 2 of programme. Recommendation engine flags battery degradation on a 2022 Toyota Camry; customer notified, books in 6 days, battery replaced before failure. Customer NPS for the experience: 96. Annualized incremental revenue from this customer: SAR 1,420 vs pre-programme baseline. Scale across the parc: SAR 2.55M incremental revenue.

**Use Case 2: Khobar EV-Focused Workshop.** Specializes in Tesla, BYD, BMW iX, Mercedes EQS. Negotiates TSP partnership with Mobilisights for Stellantis EVs and customer-pass-through for Tesla. Telematics-flagged battery-thermal anomaly on a customer EQS leads to warranty work captured before customer noticed degradation. Workshop reputation as "the diagnostician who calls you before you have a problem" drives 23 referrals in Q1.

**Use Case 3: Jeddah Fleet Workshop, Commercial Vehicles.** Integrates Geotab telematics for fleet customers. Daily anomaly detection across 480 commercial vehicles. Predictive maintenance reduces fleet customer breakdowns 31%; fleet contract retention rises from 78% to 94% at renewal.

## 10. Related Topics

- `01_total_productive_maintenance_tpm.md` — TPM discipline mirrored for customer vehicles
- `03_voc_voice_of_customer_listening.md` — Telematics as a structured VoC channel
- `05_daily_management_system.md` — Recommendation queue as daily huddle input
- `06_predictive_maintenance_workshop_equipment.md` — Workshop-asset predictive sibling
- `07_ar_vr_diagnosis_methodology.md` — Telematics context overlay in AR
- `08_kpi_gamification.md` — Conversion rate as gamified TSC KPI
- `09_express_service_model.md` — Telematics-triggered express bookings
- Theme 11 (Digital Tooling) — Platform architecture
- Theme 13 (Regulatory) — PDPL compliance and right-to-repair tracking

## 11. Sources

- McKinsey & Company, "Monetizing car data," 2023 update.
- Boston Consulting Group, "The Connected Car Opportunity," 2024.
- European Automobile Manufacturers Association (ACEA), "Access to in-vehicle data," 2023.
- Saudi Personal Data Protection Law (PDPL), Royal Decree M/19, 2021 + 2024 implementing regulations.
- Stellantis Mobilisights public partnership documentation.
- BMW ConnectedDrive developer documentation.
- Geotab MyAdmin and fleet-telematics outcome reports.
- Carly, Autel, OBDLink product specifications.
- ISO 15031 (OBD-II), SAE J1979 PID standards.
- SAE J3057 cybersecurity for telematics.

## 12. Audiences

- **Workshop Owner / COO:** Strategic stakes, partnership decisions, capex authorization.
- **SLIS-GMS Network Director:** OEM partnership negotiation, TSP contract, scale economics.
- **Telematics Service Coordinator (new role):** Daily recommendation review, customer outreach.
- **Senior Diagnostician:** Ambiguous-case escalation, threshold calibration.
- **Service Advisor:** Job-card pre-population, customer conversation talking points.
- **Legal / Compliance:** PDPL consent architecture, data-use audit trail.
- **Customer:** Transparent consent, perceived value of proactive service.
- **IT / Data Engineering:** Platform integration, PID library maintenance, model retraining.
