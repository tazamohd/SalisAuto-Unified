# Scooter Sharing Fleet Maintenance Vertical — The Swap-Battery, Micro-Mobility, City-Streets Playbook

## Executive Summary

The Scooter Sharing Fleet Maintenance vertical is SalisAuto's **swap-battery, micro-mobility, city-streets B2B vertical**, defined by serving the operators deploying shared electric kick-scooters across Saudi cities — global brands entering or considering KSA entry (Lime, Bird, Tier, Voi) and the home-grown KSA operators (Gazal, Tuul, Circ-successor operations, and city-specific concessionaires emerging through Royal Commission and Municipality tender programmes). The vertical is shaped by Vision 2030's last-mile mobility commitments, by the Royal Commission for Riyadh City's micro-mobility lane build-out, by the smart-city programmes at NEOM, Diriyah, and the Red Sea Project, and by Jeddah's coastal-strip pilots. The operational signature is high-volume low-revenue-per-unit maintenance (thousands of scooters in a city fleet generating SAR 8-22 in daily revenue each), battery-swap operations as the dominant workflow, on-street redistribution and recovery, vandalism and theft management, and weather-sensitivity (Saudi summer ground temperatures damaging battery life). SalisAuto wins this vertical with (a) battery-swap and charging-station workflow, (b) IoT integration for scooter telematics and geofencing, (c) field-technician dispatch for on-street recovery, (d) high-volume parts management for tyres-brakes-handlebars, and (e) Municipality concession reporting. Typical ARR is SAR 180,000-340,000 per operation.

## Table of Contents

1. [Why This Vertical — Vision 2030 Mobility & Smart City Programs](#1-why-this-vertical--vision-2030-mobility--smart-city-programs)
2. [KSA Market Sizing](#2-ksa-market-sizing)
3. [Customer Archetypes — Global Operators, KSA-Native, Concession Holders](#3-customer-archetypes--global-operators-ksa-native-concession-holders)
4. [Module Configuration Profile](#4-module-configuration-profile)
5. [Custom Workflows — Battery Swap, Field Recovery, Vandalism, Heat](#5-custom-workflows--battery-swap-field-recovery-vandalism-heat)
6. [Integrations — IoT Telematics, Municipality Concession, Payment Rails](#6-integrations--iot-telematics-municipality-concession-payment-rails)
7. [Pricing & Go-to-Market](#7-pricing--go-to-market)
8. [Competitive Positioning](#8-competitive-positioning)
9. [Practical Use Cases](#9-practical-use-cases)
10. [Related Topics & Cross-References](#10-related-topics--cross-references)
11. [Sources & Further Reading](#11-sources--further-reading)
12. [Audiences](#12-audiences)

## 1. Why This Vertical — Vision 2030 Mobility & Smart City Programs

Three structural shifts have created a serviceable Saudi micro-mobility opportunity. First, **Vision 2030's last-mile mobility commitments** have moved scooter-sharing from a regulatory grey zone into a permissioned operating space in selected cities. The Royal Commission for Riyadh City has implemented dedicated micro-mobility lanes along the Wadi Hanifah corridor, the King Salman Park perimeter, and selected diplomatic-quarter routes. Jeddah's Corniche development and Diriyah Gate's pedestrianised zones include scooter-sharing accommodation. NEOM's design integrates micro-mobility as a primary intra-zone transport mode.

Second, **the giga-project urban environments** are creating concession-tender opportunities for scooter-sharing operators. NEOM's mobility-services tender includes micro-mobility scopes. Diriyah Gate Development Authority and the Red Sea Project have run pilot programmes with selected operators. Each tender produces an operator with an operational commitment and a fleet to maintain.

Third, **the heat-adapted demand profile** — substantial early-morning and late-evening utilisation in the hot months, all-day utilisation in the November-March cool window — has created a workable demand pattern distinct from European city-centre patterns. Operators have adapted their commercial models to the Saudi rhythm; the operational support infrastructure has had to follow.

The economic signature is **the unit-economics tightness**. A scooter generating SAR 8-22 in daily revenue carries little tolerance for high-cost maintenance interventions. Maintenance cost per scooter per day must stay in single SAR digits to support the business model. The operational discipline accordingly emphasises high-volume swap workflows (battery exchange as a 90-second standardised operation), in-warehouse refurbishment (rather than per-incident on-street fix), and aggressive parts standardisation.

The second economic driver: **the on-street recovery cost**. Scooters end the day distributed across the operational geography; many require recovery to charging or maintenance facilities; the recovery logistics is a substantial cost line. Geofencing discipline, recovery-route optimisation, and partnership with last-mile logistics operators are key levers.

## 2. KSA Market Sizing

The KSA shared micro-mobility maintenance market totals approximately SAR 240 million to SAR 420 million annually at scale (with significant near-term variation as the operator landscape stabilises):

| Cost Category | Per-Scooter Annual Spend (SAR) | Fleet Count (Steady State) | Annual Market (SAR M) |
|---|---|---|---|
| Battery swap operations (labour + facilities) | 1,800 - 2,800 | 28,000 scooters | 64 |
| Battery cell replacement (per battery cycle) | 1,200 - 2,400 (amortised) | 28,000 scooters | 50 |
| Tyre and tube replacement | 240 - 420 | 28,000 scooters | 9 |
| Brake pad / cable replacement | 180 - 320 | 28,000 scooters | 7 |
| Handlebar and grip replacement | 120 - 240 | 28,000 scooters | 5 |
| Deck and frame repair (impact / vandalism) | 380 - 720 | 28,000 scooters | 15 |
| IoT module replacement | 280 - 480 | 28,000 scooters | 11 |
| On-street recovery and logistics | 4,200 - 7,800 | 28,000 scooters | 168 |
| Warehouse operations and facility costs | — | spread | 35 |
| Spare parts and consumables overhead | — | spread | 16 |
| **Total** | — | — | **~380** |

The operator base:

| Operator Type | Approximate KSA Count | Avg ARR per Tenant (SAR) |
|---|---|---|
| Global brand KSA operations (Lime, Bird, Tier, Voi if entering/operating) | 1-3 | 280,000 - 340,000 |
| KSA-native operators (Gazal, Tuul, regional concessionaires) | 3-6 | 220,000 - 290,000 |
| Giga-project concession operators (NEOM, Diriyah, Red Sea) | 2-4 | 240,000 - 320,000 |
| Independent city-specific operators | 2-5 | 180,000 - 240,000 |

Total addressable operator population: 8-18. SalisAuto's addressable ARR pool: approximately **SAR 2.4-5.5 million** at 35-50% penetration.

## 3. Customer Archetypes — Global Operators, KSA-Native, Concession Holders

**Archetype A: Global Brand KSA Operations.** Lime, Bird, Tier, Voi, or successor brands operating Saudi subsidiaries under the global brand. Operating with global SOPs adapted to KSA, regional ops leadership, expat technical management, KSA-localised parts and labour. Buyer is the **Country Operations Director**. Decision cycle 6-10 months. ARR per tenant: SAR 280,000-340,000.

**Archetype B: KSA-Native Operators.** Gazal, Tuul, and regional-concessionaire operations established by Saudi entrepreneurs or PIF-backed mobility ventures. Saudi management, KSA-tuned operational models, faster decision cycles, often with regulatory advantages. Buyer is the **Co-founder/Operations Lead**. Decision cycle 3-6 months. ARR per tenant: SAR 220,000-290,000.

**Archetype C: Giga-Project Concession Operators.** Operators winning the NEOM mobility tender, the Diriyah Gate scooter concession, the Red Sea Project micro-mobility concession. Operating within the giga-project's master ecosystem with strong reporting and integration requirements. ARR per tenant: SAR 240,000-320,000.

**Archetype D: Independent City-Specific Operators.** Operators running smaller geographic concessions — Jeddah Corniche, specific Eastern Province municipalities, Madinah pilot zones. ARR per tenant: SAR 180,000-240,000.

## 4. Module Configuration Profile

**Mandatory modules (40):** Customer & Vehicle CRM (B2C rider plus B2B operator variant), Equipment Management (scooter serial / battery serial / IoT module serial), Job Cards (high-volume swap-style workflow), Workshop Calendar (warehouse-batch and on-street-dispatch), Bay/Field Allocation (warehouse bays plus geographic field), Technician Management (warehouse staff plus field technician), Inventory (high-velocity parts), Parts Catalogue (Segway-Ninebot / Okai / Acton common platforms), Reorder Rules (China supply-chain long lead times), ZATCA E-Invoicing, VAT Module, Bilingual Accounting, HR with GOSI/Nitaqat, Roles & Permissions, Audit Log, Customer Portal (operator dashboard with fleet KPIs), Asset Lifecycle Module (scooter-lifecycle short 18-30 months), Battery Cycle Tracking, IoT Telematics Integration, GPS-Trace Module, Geofence Compliance Module, Mobile Technician App (field-recovery, swap-workflow), Preventive Maintenance Scheduler, Reactive Dispatch Module, Multi-Location (multi-warehouse), ZATCA Phase-2, MADA Payment, B2B Direct-Billing, Frame Contract Module, SLA Tracking, Document Management, Digital Signatures, Recall Management, Vandalism/Theft Incident Module, Heat-Exposure Battery-Degradation Tracking, Municipality Concession Reporting, On-Street Recovery Workflow, Charging-Station Operations Module, Battery-Swap Operations Module, Rider-Reported-Issue Triage.

**Recommended modules (8):** Predictive Maintenance AI (telemetry-driven), Performance Reviews, Counterfeit-Parts Detection, AR Service Workflow, Video Consultations, Drone-Inspection of Concentration Zones, Vibration-Analysis Integration, Acoustic-Emission Monitoring (battery thermal events).

**Custom fields:**

- `scooter_platform` (enum: ninebot-max / okai-es400 / acton-pro / proprietary)
- `battery_cycle_count` (integer)
- `battery_health_pct` (decimal)
- `iot_module_imei` (string)
- `last_swap_timestamp` (datetime)
- `last_swap_location_geofence` (string)
- `vandalism_incident_count` (integer)
- `heat_exposure_index` (decimal)
- `concession_zone_id` (string referencing the Municipality concession)
- `recovery_priority_score` (integer)

## 5. Custom Workflows — Battery Swap, Field Recovery, Vandalism, Heat

### 5.1 Battery Swap Workflow

The battery swap is the dominant maintenance operation: a depleted scooter is recovered to a swap point or the swap technician dispatches to the on-street location, the depleted battery is removed and tagged with the cycle count, a charged battery is installed and the scooter is returned to service. The SLIS-GMS swap workflow captures the swap event in under 30 seconds of operator time, increments the cycle counter on both batteries, and surfaces battery-health analytics over the cycle history.

### 5.2 On-Street Field Recovery

End-of-day recovery moves scooters from low-utilisation to high-utilisation zones, removes scooters from out-of-geofence locations, and brings damaged scooters to the warehouse. The SLIS-GMS recovery workflow optimises the recovery route, dispatches the recovery vehicle and crew, captures each pickup with the scooter ID and condition, and supports the warehouse triage on return.

### 5.3 Vandalism and Theft Incident Management

Vandalism (cosmetic damage, deliberate disabling, parts removal) and theft (scooter relocation away from the operational zone, complete disappearance) are recurring issues. The SLIS-GMS incident module captures each event, supports the police reporting workflow where applicable, computes the incident-trend analytics by geographic zone, and supports the geofencing-tightening response.

### 5.4 Heat Adaptation Workflow

Saudi summer ground temperatures exceeding 60-65 degrees Celsius damage lithium-ion battery cycle life. The SLIS-GMS heat-adaptation workflow tracks the per-scooter heat-exposure index from the IoT telemetry, surfaces scooters with adverse cumulative exposure for accelerated battery replacement, and supports the operational shift away from peak-heat hours through the demand-modelling integration.

```
+--------------------------------------------------------------+
|       Scooter-Sharing Daily Operational Cycle                |
+--------------------------------------------------------------+
|                                                              |
|  Early morning                                               |
|       Warehouse dispatch -> Charged batteries to swap teams  |
|              |                                               |
|              v                                               |
|  Morning operations                                          |
|       Swap teams cover geographic zones                      |
|       Field technicians address damaged scooters             |
|              |                                               |
|              v                                               |
|  Peak utilisation windows                                    |
|       Continuous swap-and-replace                            |
|       Real-time geofence monitoring                          |
|              |                                               |
|              v                                               |
|  End of day                                                  |
|       Recovery routes optimise pickup                        |
|       Warehouse triage: ready / repair / battery swap        |
|              |                                               |
|              v                                               |
|  Overnight                                                   |
|       Charging cycles complete                               |
|       Repair workshop addresses damage queue                 |
|       IoT update push                                        |
|                                                              |
+--------------------------------------------------------------+
```

## 6. Integrations — IoT Telematics, Municipality Concession, Payment Rails

### 6.1 IoT Telematics Integration

Each scooter's IoT module provides location, battery state, motion, alarm, and diagnostic data. The SLIS-GMS integration receives the telemetry through the operator's IoT platform (Segway-Ninebot's cloud, Okai's cloud, or operator-proprietary backends), correlates with the asset record, and supports the operational workflows from the data.

### 6.2 Municipality Concession Reporting

City Municipality concessions impose reporting obligations: fleet size, utilisation metrics, incident counts, complaint resolution, compliance evidence. The SLIS-GMS reporting workflow assembles the monthly and quarterly reports from the underlying data with the prescribed format for each city's Municipality.

### 6.3 Payment Rails and Rider Settlement

The rider-payment platform is the operator's responsibility, but the operational settlement (revenue allocation across rides, dispute resolution, refund execution) integrates with the SLIS-GMS commercial intelligence module for the operator's view of unit economics.

### 6.4 Insurance Integration

The fleet insurance — third-party liability for rider incidents, comprehensive cover for fleet damage — integrates with the SLIS-GMS incident module for claim documentation and settlement.

## 7. Pricing & Go-to-Market

| Tier | Fleet Size | ARR (SAR) | Modules |
|---|---|---|---|
| Pilot | <500 scooters | 180,000-220,000 | Core + Swap + IoT |
| Growth | 500-2,500 scooters | 220,000-280,000 | Core + Swap + IoT + Recovery + Municipality |
| Established | 2,500-7,500 scooters | 280,000-340,000 | All mandatory + recommended |

Go-to-market emphasis: direct sales to operator headquarters, with proof-of-concept pilots typically of 3-6 month duration before full deployment.

## 8. Competitive Positioning

The competitive landscape includes global micro-mobility software vendors (Segway-Ninebot's operator software, Joyride, Comodule), and traditional fleet-management platforms with scooter adaptations. SalisAuto's position is the **Saudi-specific operational fit**: Municipality concession reporting, ZATCA Phase-2, Arabic-bilingual technician app, KSA labour-law alignment, and the heat-adaptation workflows specific to Gulf climate operations.

## 9. Practical Use Cases

**Use Case 1 — Lime KSA Operations Onboarding.** Lime's KSA subsidiary deploys SalisAuto to support a 4,200-scooter Riyadh operation. The deployment includes the IoT integration with Lime's global cloud, the Municipality-concession reporting workflow for the Riyadh permit, and the warehouse-and-field operational orchestration across three warehouses and 11 swap zones. The full deployment closes in 14 weeks; the first month of operation shows a 28% reduction in average recovery cost per scooter versus the prior tooling baseline.

**Use Case 2 — Gazal Heat-Adaptation Programme.** Gazal's Jeddah operation experiences accelerated battery degradation in the July-August window with corresponding reduction in scooter-uptime. The SLIS-GMS heat-adaptation workflow surfaces the per-zone heat-exposure index and identifies the high-degradation zones along the Corniche where direct-sun exposure on parking concentrations is concentrated. The operational response shifts the parking concentrations to shaded zones and accelerates the swap cadence in the high-exposure zones. The August month-on-month uptime improves by 7.4 percentage points.

**Use Case 3 — NEOM Mobility-Tender Concessionaire Mobilisation.** A consortium-led concessionaire wins the NEOM Oxagon micro-mobility tender with a 1,800-scooter initial deployment growing to a planned 6,000-scooter fleet over 18 months. SalisAuto supports the mobilisation: the warehouse setup at the Oxagon logistics zone, the IoT integration with NEOM's smart-city platform, the Municipality-equivalent reporting through NEOM's operational governance, and the scaling cadence over the deployment period. The concession enters operation on schedule with the prescribed KPI commitments and meets month-three SLA targets with no critical findings.

## 10. Related Topics & Cross-References

- E-bike and bicycle vertical (theme_02 file 18)
- Last-mile delivery fleet vertical (theme_02)
- IoT integration architecture (theme_03)
- Municipality concession reporting frameworks (theme_01)
- Battery management and second-life programmes
- ZATCA Phase-2 for high-volume low-value transactions

## 11. Sources & Further Reading

- Royal Commission for Riyadh City micro-mobility programme
- NEOM mobility services tender documentation
- Diriyah Gate Development Authority pilot programme
- Vision 2030 transport diversification commitments
- Global micro-mobility operator playbooks (Lime, Bird, Tier)
- Saudi summer climate operational guidance for lithium-ion fleets

## 12. Audiences

- Scooter-sharing operator country-leaders
- Operations directors at micro-mobility ventures
- Giga-project mobility-concession holders
- SalisAuto vertical lead for micro-mobility
- Field-operations and warehouse leaders
- Municipality concession compliance officers
