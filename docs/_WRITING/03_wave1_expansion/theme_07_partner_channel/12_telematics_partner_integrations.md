# Telematics Partner Integrations — Geotab, Samsara, Verizon Connect, Locally-Licensed KSA Telematics, Vehicle-Data Partner Channels

> **Theme 7 sub-topic.** Telematics is the data infrastructure that powers fleet-customer acquisition, vehicle-health predictive service, vehicle-history-report enrichment, and connected-vehicle commercial models. The Saudi telematics market combines global-platform providers (Geotab — the largest commercial-vehicle telematics platform globally, Samsara — the publicly-listed connected-operations platform, Verizon Connect — the legacy fleet-telematics franchise from Verizon's enterprise division, Trimble, Webfleet, Lytx) with locally-licensed Saudi telematics providers operating under the Communications, Space and Technology Commission (CST) and Saudi Transport General Authority (TGA) frameworks. The locally-licensed players include Petromin Tracking, Asyad (the Lean Business Services telematics product), Awtad, Salama Tracking, and emerging entrants tied to government-mandated fleet-monitoring programmes. SalisAuto's telematics-partner channel architecture is bidirectional: telematics providers supply vehicle-data feeds that enrich SalisAuto's service-and-maintenance products; SalisAuto provides fulfilment capacity (workshop network, mobile mechanics, parts logistics) that telematics providers and their fleet customers consume.

---

## Executive Summary

The telematics-partner channel is the highest-value B2B-data integration for SalisAuto's fleet-customer segment and a critical enrichment surface for the consumer vehicle-history product. The Saudi telematics market has been shaped by three structural forces: (1) the TGA mandate for telematics installation on commercial vehicles in regulated categories (heavy-goods transport, passenger transport, hazardous-materials), which has driven near-universal telematics penetration in regulated fleets and created a class of licensed local telematics providers; (2) the global-platform expansion of Geotab, Samsara, and Verizon Connect into the Saudi commercial-fleet segment, with these platforms now serving the international-multinational fleet customers operating in the Kingdom (Aramco contractor fleets, multinational logistics operations, large industrial operators); (3) the rise of OEM-embedded telematics (Toyota Connected, Hyundai Bluelink, Nissan Connect, GM OnStar) as a parallel data-source for consumer-vehicle fleets and shared-mobility operators. The partnership architecture for SalisAuto includes data-ingestion partnerships (telematics provider exposes API; SalisAuto consumes vehicle health signals to schedule predictive service), fulfilment-partnership flows (telematics provider's fleet customer needs maintenance; SalisAuto network fulfils), co-sold bundles (telematics + maintenance + roadside as a fleet-operator package), and white-label arrangements where SalisAuto's branded service product is delivered through telematics-platform channels. This document maps the telematics landscape, the partner-by-partner integration construct, the data architecture, the commercial economics, and the regulatory and data-residency considerations specific to the KSA context.

---

## Table of Contents

1. Saudi Telematics Market Landscape
2. Global-Platform Partner Constructs (Geotab, Samsara, Verizon Connect)
3. Locally-Licensed KSA Telematics Partner Constructs
4. OEM-Embedded Telematics Channel
5. Vehicle-Data Integration Architecture
6. Commercial Models — Data, Fulfilment, Co-Sold Bundles
7. Regulatory and Data-Residency Posture
8. Use Cases — Telematics-Channel in Practice
9. Related Topics and Adjacent Documents
10. Sources
11. Audiences

---

## 1. Saudi Telematics Market Landscape

The Saudi telematics market is structurally segmented into four operational tiers: regulated-fleet telematics (compliance-driven), enterprise-fleet telematics (operational-efficiency-driven), consumer-vehicle telematics (OEM-embedded), and shared-mobility telematics (operator-installed).

| Tier | Drivers | Vehicle population | Penetration |
|---|---|---|---|
| Regulated-fleet (heavy transport, passenger, hazmat) | TGA mandates; insurance | ~350k vehicles | ~85-95% |
| Enterprise-fleet (logistics, services, industrial) | Operations, fuel cost | ~600k vehicles | ~45-60% |
| Consumer-vehicle (OEM-embedded) | OEM-standard feature | ~3-4M vehicles | Growing rapidly |
| Shared-mobility (ride-hailing, leasing) | Operator-installed | ~150-200k vehicles | ~90-95% |

The regulated-fleet tier is the structural anchor of the local-provider market — the TGA mandate creates a recurring-subscription revenue base for licensed local telematics providers, and the licensed-provider list constrains the competitive set in this segment. Global platforms (Geotab, Samsara, Verizon Connect) face import-and-licensing friction in the regulated-fleet tier but compete freely in the enterprise-fleet tier where compliance constraints are less binding.

**Data-richness gradient.** Modern telematics platforms expose 40-200+ data signals per vehicle per minute including GPS position, speed, acceleration profiles, harsh-event detection (braking, cornering, acceleration), engine RPM, engine load, fuel level, fuel consumption, coolant temperature, battery voltage, diagnostic-trouble-codes (OBD-II DTCs), odometer, and (on equipped vehicles) driver-identification, tyre-pressure, ADAS event logs, and camera-derived signals. The depth and quality of this data is the primary determinant of telematics-derived predictive-service-quality.

## 2. Global-Platform Partner Constructs (Geotab, Samsara, Verizon Connect)

The global-platform telematics providers operate enterprise-grade telematics platforms with deep API surfaces, well-developed partner ecosystems, and existing programmatic frameworks for service-partner integration.

**Geotab.** Canadian-origin commercial-vehicle telematics platform with approximately 4+ million connected vehicles globally and one of the most extensive automotive-data marketplaces. Geotab's "Marketplace" programme is the canonical integration channel — SalisAuto would be listed as a "Service Partner" with a documented API integration where Geotab fleet customers can authorise data sharing to SalisAuto in exchange for proactive maintenance scheduling. The Geotab partnership construct includes API access (Geotab's MyGeotab SDK), a Marketplace listing, a co-marketing motion, and revenue-share for net-new customers acquired through the Geotab Marketplace.

**Samsara.** US-publicly-listed connected-operations platform with strong penetration in mid-market commercial fleets globally. Samsara's "App Marketplace" is the parallel integration surface — SalisAuto integrates Samsara's vehicle-data APIs, exposes a Samsara-app-marketplace listing for maintenance-management, and operates a co-sold motion for Samsara fleet customers needing maintenance fulfilment. Samsara's growing Middle East presence (regional sales team, regional partner channel) makes this a higher-leverage partnership for SalisAuto specifically.

**Verizon Connect.** Long-established commercial-fleet telematics franchise with deep penetration in US and Western European mid-market fleets and a smaller but established Middle East commercial-fleet presence. Verizon Connect's partner programme is more traditional (less marketplace-oriented, more sales-team-driven) and the partnership construct is therefore more bilateral.

**Other global players relevant to SalisAuto's partner stack:**
- **Trimble** — strong in heavy-transport and construction-fleet segments; locally relevant for Aramco contractor fleets.
- **Webfleet** (TomTom-owned) — European-origin; modest Saudi presence.
- **Lytx** — driver-safety and video-telematics specialist; growing presence in safety-critical Saudi fleet segments.
- **MiX Telematics** — South African-origin with strong Middle East footprint; significant Saudi presence in the enterprise-fleet tier.

```
GLOBAL-PLATFORM PARTNERSHIP MODEL
+----------------------+     +----------------------+
| Fleet customer       |     | SalisAuto            |
| (Samsara subscriber) |     | Workshop network     |
+----------------------+     +----------------------+
         |                              ^
         | authorises data share        |
         v                              |
+----------------------+                |
| Samsara platform     |                |
| - GPS, DTC, telemetry|                |
+----------------------+                |
         |                              |
         | API stream                   |
         v                              |
+----------------------+                |
| SalisAuto Telematics |---predicts-----+
| Ingestion Service    |   maintenance,
| - normalisation      |   schedules
| - DTC interpretation |   service
| - rule engine        |
+----------------------+
```

## 3. Locally-Licensed KSA Telematics Partner Constructs

The locally-licensed KSA telematics providers operate within the regulatory framework established by TGA and CST for fleet telematics services. The license-tier-list is the canonical reference set; major players include:

| Provider | Profile | Partnership angle |
|---|---|---|
| Petromin Tracking | Telematics arm of Petromin (fuel and lubricants giant); strong fleet footprint | Mutual fulfilment — Petromin fleet customers consume SalisAuto maintenance; SalisAuto refers to Petromin fuel/lube |
| Asyad / Lean Business Services | Telematics product within broader fleet-management offering | Co-sold bundle for mid-market fleet operators |
| Salama Tracking | Saudi-origin commercial-fleet provider | API-integration partnership for fleet-customer service-routing |
| Awtad | Mid-market commercial fleet | Mutual lead-exchange |
| Tashilat / Watchcom / locally-licensed entrants | Smaller players in regulated-fleet segment | SDK-based standardised integration |

The local-provider partnership construct typically operates as a bilateral commercial agreement rather than through a global-style marketplace, with the integration mechanics often involving custom-API work (the local providers' APIs are less standardised than Geotab/Samsara) and the commercial model often being co-sold rather than referral-fee-based.

**Regulatory consideration:** for regulated-fleet customers (TGA-mandated tiers), the telematics data is in some cases legally required to flow through the licensed local provider; SalisAuto's data ingestion from these vehicles must therefore route through the licensed-provider relationship rather than attempting direct OBD-II integration.

## 4. OEM-Embedded Telematics Channel

Modern OEMs ship vehicles with embedded telematics modules and connected-vehicle services as standard equipment. The relevant OEM telematics programmes in the Saudi market:

- **Toyota Connected** — Toyota and Lexus connected-vehicle service.
- **Hyundai Bluelink** — Hyundai connected-vehicle service.
- **Kia Connect** — Kia connected-vehicle service.
- **Nissan Connect** — Nissan connected-vehicle service.
- **GM OnStar** — Chevrolet, GMC, Cadillac connected-vehicle service.
- **MBUX / Mercedes me** — Mercedes-Benz connected service.
- **BMW ConnectedDrive** — BMW connected service.

The OEM-telematics partnership construct is more constrained than the third-party telematics partnership construct — OEMs typically operate their own service-provider networks and partner selectively with third-party service platforms. The relevant partnership patterns are:

- **Vehicle-data API access** — OEM exposes a limited API surface for authorised service partners; SalisAuto integrates to consume service-event signals and DTC data.
- **Out-of-warranty service-network partnership** — for vehicles outside the OEM warranty period (typically 3-5 years post-purchase), OEMs often look for third-party service-network partners; SalisAuto positions as a quality-tier alternative.
- **Connected-vehicle service-recommendation feed** — OEM in-vehicle UX shows service-recommendation; SalisAuto network is the recommendation target.

## 5. Vehicle-Data Integration Architecture

The SalisAuto telematics-data integration architecture comprises four layers:

```
TELEMATICS DATA INTEGRATION STACK
+-----------------------------------------------+
| Layer 4: Predictive-service intelligence       |
|  - DTC interpretation, service-rule engine     |
|  - predictive maintenance scoring              |
+-----------------------------------------------+
| Layer 3: Normalisation and enrichment          |
|  - vendor-specific signal -> canonical model   |
|  - vehicle-master-record linkage               |
+-----------------------------------------------+
| Layer 2: Provider-specific connectors          |
|  - Geotab connector                            |
|  - Samsara connector                           |
|  - Petromin Tracking connector                 |
|  - OEM connectors (Toyota Connected, ...)      |
+-----------------------------------------------+
| Layer 1: Raw telematics ingest                 |
|  - streaming ingest, message queue             |
|  - data-residency-compliant storage            |
+-----------------------------------------------+
```

**Data-signal canonical model.** SalisAuto normalises vendor-specific signals into a canonical vehicle-data model spanning identity (VIN, vehicle classification), position (GPS, address), motion (speed, heading, acceleration), engine (RPM, load, coolant temp), fuel (level, consumption), diagnostics (DTCs, MIL state), odometer, driver behaviour (harsh-event aggregates), and (where available) advanced telemetry (tyre-pressure, battery health, charge state for EVs).

**Service-rule engine.** The canonical signal stream feeds a service-rule engine that triggers service-recommendation events based on configurable rules — example rules include "DTC P0420 (catalyst-efficiency) persists for 14 days → schedule catalyst diagnostic", "engine coolant temperature exceeds 100°C for 3 consecutive trips → schedule cooling-system inspection", "odometer-crosses-next-service-interval → schedule scheduled-maintenance event". The rule engine is fleet-customer-configurable, with default rules per vehicle category and OEM-recommended-service-schedule integration.

## 6. Commercial Models — Data, Fulfilment, Co-Sold Bundles

| Model | Revenue flow | Customer-acquisition mechanic |
|---|---|---|
| Data-ingestion partnership | SalisAuto pays per-vehicle data-ingestion fee (typically SAR 5-15/vehicle/month) | Inbound from telematics provider's fleet customers |
| Fulfilment partnership | Fleet customer pays SalisAuto for maintenance; telematics provider receives referral fee (10-15% of service revenue) | Telematics provider refers their fleet customer |
| Co-sold bundle | Joint commercial offer (telematics + maintenance + roadside) sold to mid-market fleet | Joint sales motion |
| White-label maintenance product | SalisAuto fulfilment delivered under telematics provider's brand | Telematics provider sales channel |
| Predictive-maintenance SaaS | SalisAuto's predictive-maintenance product sold to telematics provider's fleet customers | Marketplace listing or direct sell |

**Typical channel economics for a co-sold bundle:** a 50-vehicle fleet customer subscribes to Geotab telematics (SAR 80/vehicle/month) and SalisAuto predictive-maintenance-and-fulfilment (SAR 220/vehicle/month including parts and labour). Annual customer value: 50 × (80 + 220) × 12 = SAR 180,000. SalisAuto gross margin on maintenance bundle approximately 30-40% = SAR 39,600-52,800.

## 7. Regulatory and Data-Residency Posture

Saudi data-protection and telecommunications regulations require careful posture for telematics-data flows:

- **Saudi Personal Data Protection Law (PDPL)** — telematics data containing driver-identifiable signals (driver-identification, harsh-event with driver attribution) is personal data; consent and processing controls apply.
- **Data-residency considerations** — TGA-regulated fleet telematics data is in some cases legally required to be stored within Saudi Arabia.
- **CST regulatory framework** — telematics providers operating in regulated tiers must hold the appropriate license; SalisAuto's data-ingestion partnerships must respect these licensing arrangements.
- **National Cybersecurity Authority (NCA) ECC controls** — for sensitive-sector fleets (Aramco contractors, military-supplier fleets), additional cybersecurity controls apply.

## 8. Use Cases — Telematics-Channel in Practice

**Use Case A: Geotab-equipped logistics fleet (180 vehicles) opts in to SalisAuto predictive-maintenance.** Fleet operations director authorises data-share through Geotab MyGeotab. SalisAuto ingest service receives streaming signal; rule engine identifies 23 vehicles with overdue or imminent service events within first 30 days; service is scheduled across SalisAuto workshop network. Fleet operator achieves 18% reduction in unplanned-downtime over 6 months; SalisAuto generates SAR 380,000 in service revenue from the fleet over the first year.

**Use Case B: Petromin Tracking fleet customer added to SalisAuto network.** Petromin Tracking's fleet customer (a Riyadh distribution operator with 60 vehicles) needs maintenance partner. Petromin refers customer to SalisAuto; data-feed integration is configured via Petromin's API; SalisAuto becomes customer's primary maintenance partner. Petromin receives 12% referral fee on service revenue.

**Use Case C: Toyota Connected post-warranty service migration.** Customer's 2020 Toyota Camry reaches end of 5-year warranty period. Toyota Connected in-vehicle service-recommendation surfaces SalisAuto as a recommended post-warranty service partner; customer accepts; data-feed continues through Toyota Connected with SalisAuto as authorised consumer; SalisAuto schedules service per OEM-recommended schedule.

## 9. Related Topics and Adjacent Documents

- Document 11 (Used-Car Marketplace Channel) — telematics data enriches vehicle-history reports.
- Document 13 (Fuel-Card Partnerships) — telematics + fuel-card joint fleet offering.
- Document 14 (Roadside-Assistance Partnerships) — telematics-triggered roadside dispatch.
- Theme 04 (Vehicle Data Strategy) — broader vehicle-data architecture.
- Theme 09 (Fleet Customer Segment) — fleet customer commercial motion.

## 10. Sources

- Geotab Marketplace and Partner Programme documentation.
- Samsara App Marketplace and integration documentation.
- Verizon Connect partner programme materials.
- Saudi Transport General Authority (TGA) — fleet telematics regulations.
- Saudi Communications, Space and Technology Commission (CST) — telematics-provider licensing framework.
- Saudi Personal Data Protection Law (PDPL).
- Saudi National Cybersecurity Authority (NCA) ECC framework.
- OEM connected-vehicle service documentation (Toyota Connected, Hyundai Bluelink, GM OnStar, etc.).

## 11. Audiences

| Audience | Use of this document |
|---|---|
| Partnership / BD leadership | Telematics partner-by-partner construct |
| Product / Engineering | Data architecture, normalisation, rule engine |
| Commercial / Finance | Channel economics, co-sold bundle pricing |
| Operations | Fleet-fulfilment integration |
| Compliance / Legal | PDPL, data-residency, TGA-CST regulatory posture |
| Sales (Fleet) | Co-sold motion and lead-exchange mechanics |
