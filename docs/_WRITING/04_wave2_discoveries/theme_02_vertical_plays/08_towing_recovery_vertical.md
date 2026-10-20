# Towing & Recovery Vertical — The Dispatch-Optimised, Insurance-Network 24/7 Playbook

## Executive Summary

The Towing & Recovery vertical is SalisAuto's **most operationally intense vertical** — 24/7 dispatch operations, real-time fleet location tracking, insurance-network SLA compliance, and a customer in distress at every interaction. The KSA market is shaped by SAR 980 million in annual towing and roadside assistance spend, with Tawuniya Najm Roadside, Bupa Assistance, ACE Roadside, and SAB Insurance Roadside operating as the primary B2B revenue sources, while direct-consumer call-outs (paid out of pocket) form the second revenue stream. Approximately **520-640 licensed towing operators** operate in KSA, ranging from single-truck independents to fleet operations exceeding 80 vehicles. The vertical's distinguishing characteristics are minute-by-minute dispatch decisions, the KSA highway network (King Fahd Road, Riyadh-Dammam Highway, Makkah-Jeddah Expressway, Madinah-Tabuk Highway), seasonal Hajj/Umrah and summer-heat spikes, and the centrality of insurance-network membership for steady volume. SalisAuto wins this vertical with (a) real-time dispatch console with GPS tracking, (b) insurance-network API integrations with Tawuniya Najm, Bupa Assistance, ACE, (c) driver mobile app with arrival-status workflow, (d) towing-and-recovery-specific pricing engine (per-km, flat fee, recovery tariff), and (e) photographic evidence chain for insurer claims. Typical ARR is SAR 42,000-180,000 per operator depending on fleet size.

## Table of Contents

1. [Why This Vertical — Dispatch, SLA, and Insurance-Network Economics](#1-why-this-vertical--dispatch-sla-and-insurance-network-economics)
2. [KSA Market Sizing](#2-ksa-market-sizing)
3. [Customer Archetypes — Independents, Fleet Operators, Insurance-Bundled Providers](#3-customer-archetypes--independents-fleet-operators-insurance-bundled-providers)
4. [Module Configuration Profile](#4-module-configuration-profile)
5. [Custom Workflows — Dispatch Console, Driver App, Recovery Pricing](#5-custom-workflows--dispatch-console-driver-app-recovery-pricing)
6. [Integrations — Insurer Roadside APIs, Telematics, Mapping](#6-integrations--insurer-roadside-apis-telematics-mapping)
7. [Pricing & Go-to-Market](#7-pricing--go-to-market)
8. [Competitive Positioning](#8-competitive-positioning)
9. [Practical Use Cases](#9-practical-use-cases)
10. [Related Topics & Cross-References](#10-related-topics--cross-references)
11. [Sources & Further Reading](#11-sources--further-reading)
12. [Audiences](#12-audiences)

## 1. Why This Vertical — Dispatch, SLA, and Insurance-Network Economics

Towing & recovery is the most operationally dense vertical in the SalisAuto portfolio because every job is a clock-running emergency. A driver stranded on the King Fahd Road with a blown radiator wants an ETA, not an appointment slot. An insurance claims handler at Tawuniya wants to assign the job to the nearest available recovery truck and watch its location update in real time until customer hand-off. The transactional economics depend on dispatch efficiency: a truck idling 38 minutes between jobs is losing revenue at SAR 180-280 per hour of run-time.

Three structural drivers shape the vertical. First, the **roadside assistance bundling** that insurers have added to comprehensive policies since 2022 — Tawuniya Najm Roadside, Bupa Assistance, ACE Roadside Saudi, and Walaa Roadside Plus together pre-pay roughly 62% of the towing market through subscription-bundled coverage. Second, the **KSA highway expansion** under Vision 2030 (Riyadh-Dammam Express, Makkah-Madinah High-Speed Corridor, Jeddah-Yanbu Coastal Highway, NEOM access roads) which extends the geographic dispatch footprint without proportional density of recovery operators. Third, the **summer-heat breakdown profile** — KSA's June-September average temperatures (45-52°C in inland regions) drive cooling-system failures, tyre blowouts, and battery failures at 2.3× the winter rate.

The operational consequence is a vertical where SalisAuto must deliver true real-time dispatch, true 24/7 reliability, and tight integration with insurer assignment systems — none of which is solved by generic workshop ERP software.

## 2. KSA Market Sizing

The KSA towing & recovery market totals approximately **SAR 980 million annually**, split across:

| Segment | Avg Ticket (SAR) | Annual Volume | Annual Market (SAR M) |
|---|---|---|---|
| Insurance-bundled tow (passenger car, < 50 km) | 240 - 380 | 1,450,000 | 460 |
| Insurance-bundled tow (heavy / long-distance) | 850 - 2,400 | 95,000 | 155 |
| Pay-out-of-pocket tow (urban) | 380 - 650 | 380,000 | 196 |
| Pay-out-of-pocket recovery (off-road, accident scene) | 1,200 - 6,500 | 28,000 | 108 |
| Heavy vehicle recovery (truck, bus, equipment) | 4,500 - 22,000 | 7,500 | 99 |
| **Total** | — | **~1,960,500** | **~1,018** |

The roughly 520-640 licensed towing operators sit across a long tail: ~280 single-truck independents, ~200 fleet operators (2-15 trucks), ~60 large fleet operations (16-50 trucks), and ~20-30 institutional operators (50+ trucks, often insurance-network exclusives like Tawuniya's fleet partners). Geographic concentration tracks population: Riyadh region (32%), Jeddah-Makkah corridor (26%), Eastern Province (18%), Madinah (8%), and the remaining Kingdom (16%) — with significant Hajj-season volume spikes in Makkah/Madinah corridor (April-July depending on Hijri year).

The addressable ARR pool for SalisAuto across the operator base is approximately **SAR 32-58 million** at 16-26% penetration.

The truck-capacity-class mix:

| Truck Class | Share of KSA Fleet | Typical Use |
|---|---|---|
| Flatbed (light-duty, < 3.5 t) | 58% | Passenger car recovery |
| Wheel-lift / hook (light-duty) | 14% | Quick passenger pickup |
| Flatbed (medium-duty, 3.5-7.5 t) | 16% | SUV, light truck, equipment |
| Heavy-duty rotator (15+ t) | 6% | Heavy commercial, bus recovery |
| Off-road recovery (4×4, winch-equipped) | 4% | Desert, mountain recovery |
| Underlift (heavy hook) | 2% | Truck-and-trailer towing |

## 3. Customer Archetypes — Independents, Fleet Operators, Insurance-Bundled Providers

**Archetype A: Single-truck independent operators.** Owner-driver businesses, often family-run, working a combination of direct call-outs and casual insurance-network referrals. Mobile-first, WhatsApp-centric. Decision cycle 2-4 weeks. ARR per tenant: SAR 14,000-28,000 (entry tier).

**Archetype B: Mid-fleet recovery companies (2-15 trucks).** The bedrock — companies like Al-Najm Recovery, Riyadh Towing Services, Eastern Province Recovery, Jeddah Auto Rescue. Mix of insurance-network membership, walk-up customers, and corporate fleet contracts. Dispatch becomes operationally meaningful at this scale. ARR per tenant: SAR 45,000-78,000.

**Archetype C: Large fleet recovery operators (16-50 trucks).** Multi-city operations, formal HR organisation, multiple insurance-network memberships, often a B2B contract sales arm. Examples: Saudi Roadside Services Co., Najm Assistance Network, Al-Mutlaq Recovery. ARR per tenant: SAR 95,000-145,000.

**Archetype D: Institutional / insurance-exclusive operators.** Operations contracted as the primary roadside-assistance provider to a specific insurer or assistance brand — Tawuniya's preferred recovery network, Bupa Assistance's primary operator partners, ACE Roadside's fulfilment fleet. Very tight SLA expectations, exclusive territorial coverage. ARR per tenant: SAR 145,000-180,000.

The GTM motion uses insurance-network partnerships as the primary wedge for Archetypes C and D, parts-distributor and fuel-card-distribution channel for Archetype B, and a self-serve onboarding flow for Archetype A.

## 4. Module Configuration Profile

**Mandatory modules (36):** Customer & Vehicle CRM (single-event records — towing is event-driven, not vehicle-lifecycle-driven), Job Cards (Dispatch variant), Dispatch Console (real-time map), Driver Mobile App, Fleet GPS Tracking, Insurance Network Membership, FNOL Intake (insurer-routed), SLA Monitoring, Auto-Assignment Engine, Geocoding (KSA-tuned), Route Planning, Photo Evidence Capture, ZATCA E-Invoicing, VAT Module, Bilingual Accounting, HR with GOSI/Nitaqat (driver shift management critical), Roles & Permissions, Audit Log, Customer Portal (status tracking link), Customer SMS/WhatsApp Notifications, Document Management, Digital Signatures, Multi-Location, ZATCA Phase-2, MADA Payment, On-Vehicle Payment Reader, Insurance Direct-Billing, Driver Shift Management, Fuel Card Integration, Recovery Pricing Engine, Tariff Library, Marketing Hub, Incident Reporting (Najm cross-reference), Damage Photo Workflow, Tow Authorisation Capture, Driver Safety Module.

**Recommended modules (10):** AI Service Advisor (dispatch optimisation), Predictive Maintenance AI (fleet truck health), Performance Reviews, Loyalty (limited applicability — corporate accounts), AR Service Bay (not relevant), Body Shop Integration (downstream referral), Video Consultations (remote pre-arrival triage), Inspection (post-recovery condition log), Workshop Network Referral (handoff to repair shops), Mobile Diagnostic Toolkit (for roadside fixes).

**Custom fields:**

- `dispatch_event_id` (string)
- `dispatch_source` (enum: insurance-app / call-centre / direct-walk-up / corporate-account)
- `insurer_or_brand` (enum: tawuniya-najm / bupa-assistance / ace / walaa-roadside / sab / direct / corporate)
- `incident_location` (geolocation + address)
- `incident_type` (enum: breakdown / accident / out-of-fuel / flat-tyre / battery / lockout / other)
- `truck_assigned_id` (foreign key)
- `driver_assigned_id` (foreign key)
- `eta_minutes` (integer, updated in real time)
- `arrival_timestamp` (datetime)
- `customer_handoff_timestamp` (datetime)
- `destination_workshop` (string)
- `distance_km` (decimal)
- `tariff_applied` (enum: standard / heavy / off-road / overnight / hajj-surge)
- `najm_incident_number` (string — for accident-related tows)

## 5. Custom Workflows — Dispatch Console, Driver App, Recovery Pricing

The Dispatch Console is the heartbeat of the vertical. The console presents:

```
┌──────────────────────────────────────────────────────────────────────┐
│   SALISAUTO DISPATCH CONSOLE — KSA TOWING & RECOVERY                 │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────────────────┐  ┌────────────────────────────────┐    │
│  │   INBOUND DISPATCH       │  │   ACTIVE JOBS (12)             │    │
│  │   ───────────────────    │  │   ────────────────────         │    │
│  │ • Tawuniya Najm #4421    │  │ #J-302 — En Route — ETA 8 min  │    │
│  │   Riyadh, KFR km 42      │  │ #J-303 — On Scene              │    │
│  │   Flat tyre, sedan       │  │ #J-304 — Loaded — RTB          │    │
│  │   Triage: AUTO-ASSIGN    │  │ #J-305 — Handed off            │    │
│  │                          │  │ ...                            │    │
│  │ • Bupa Assist #1882      │  └────────────────────────────────┘    │
│  │   Khobar, 30th St        │                                        │
│  │   Battery, SUV           │  ┌────────────────────────────────┐    │
│  │                          │  │   FLEET MAP (live GPS)         │    │
│  │ • Walk-up direct         │  │   [22 trucks visualised]       │    │
│  │   Riyadh, Tahliya St     │  │   Idle: 6  Active: 12  Off: 4  │    │
│  └──────────────────────────┘  └────────────────────────────────┘    │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │   SLA STATUS PANEL                                           │    │
│  │   ───────────────                                            │    │
│  │   Tawuniya Najm SLA: 32 min target — Current avg 27 min ✓    │    │
│  │   Bupa Assistance SLA: 38 min target — Current 41 min ⚠      │    │
│  │   ACE Roadside SLA: 45 min target — Current 36 min ✓         │    │
│  │   Direct walk-up SLA: best-effort — Current avg 19 min ✓     │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
```

The Auto-Assignment Engine combines truck proximity, capacity class match (heavy job → heavy truck only), driver shift status, current load, and SLA priority. The dispatcher can override the suggestion with one click. Each assignment kicks the job through the lifecycle: DISPATCHED → EN-ROUTE → ON-SCENE → LOADED → DELIVERED → HANDED-OFF.

**Driver Mobile App.** The driver's Android-tablet app handles: receiving the assignment, navigating via integrated Google Maps / HERE Maps, capturing arrival photos, applying the tow authorisation (customer signature on screen), capturing pre-loading damage photos (critical for liability protection), capturing handoff photos at the destination workshop, and processing payment if the customer is paying out-of-pocket via MADA reader.

**Recovery Pricing Engine.** KSA towing pricing is complex: a base tariff per truck class, per-kilometre charges with thresholds, surcharges for overnight (10 p.m.-6 a.m.), surcharges for Hajj-season and Friday-prayer hours, off-road premium, accident-scene premium, and storage fees for impound. The Pricing Engine encapsulates these rules per customer type (insurer A, insurer B, corporate contract, walk-up), generates the price quote at assignment, and locks the price at customer-acknowledged handoff.

## 6. Integrations — Insurer Roadside APIs, Telematics, Mapping

**Insurer Roadside APIs.** The critical integrations:

| Insurer / Brand | API | Capabilities |
|---|---|---|
| Tawuniya Najm Roadside | Najm Dispatch API v4 | Inbound job, status push, photo upload, direct billing |
| Bupa Assistance | BUPA Assistance Connect | Job routing, status, billing |
| ACE Roadside Saudi | ACE Dispatch Connector | Job routing, SLA reporting, billing |
| Walaa Roadside Plus | Walaa Roadside API | Job routing, billing |
| SAB Insurance | SAB Roadside Portal | Job routing, billing |
| Najm Accident Reporting | Najm Incident API | Accident-report cross-reference |
| Allianz Saudi Fransi | Roadside Connector | Job routing, billing |

The integration is genuinely bidirectional: assignment events arrive in real time, location updates push to the insurer's customer-facing tracking screen, photo evidence flows to the insurer's claim record, and billing executes through the insurer's payment rails.

**Telematics & Fleet Management.** Fleet GPS via Lokatab, Wialon, Geotab, or vendor-specific units (Mix Telematics, Webfleet). SalisAuto's Telematics Connector ingests location and vehicle health telemetry at 15-30 second intervals.

**Mapping.** Google Maps Platform for consumer-facing tracking, HERE Maps for in-app navigation (better KSA street-level accuracy in newer developments and rural roads), and Mapbox for the dispatch console's heat-map view.

**Workshop Network Referral.** Once a vehicle is delivered to a destination workshop, SalisAuto can hand-off the job-card data to the destination's workshop system (cross-reference verticals 06, 07, 09) for warranty continuity and claim audit.

## 7. Pricing & Go-to-Market

| Tier | Target Archetype | Monthly Subscription | Per-Job Fee | Notes |
|---|---|---|---|---|
| TowStart | Archetype A (1 truck) | SAR 480/month | SAR 1.00 per job | Driver app + basic dispatch |
| TowFleet | Archetype B (2-15 trucks) | SAR 1,950/month + SAR 280 per truck | SAR 0.50 per job | Full dispatch + insurer integration |
| TowEnterprise | Archetype C (16-50 trucks) | SAR 4,800/month + SAR 240 per truck | SAR 0.30 per job | Adds SLA analytics + driver shift mgmt |
| TowExclusive | Archetype D institutional | SAR 8,500/month + custom | Custom per contract | Adds insurer-exclusive SLA monitoring + custom integrations |

The GTM motion leans on three channels: (a) the **insurer-network channel** — Tawuniya Najm, Bupa Assistance, ACE each maintain preferred-vendor lists and SalisAuto positions as the recommended dispatch platform on those lists; (b) the **truck dealer channel** — Hino, Isuzu, MAN, Mercedes-Benz Trucks dealers selling new flatbed trucks include SalisAuto's TowStart tier in their finance package; (c) **direct sales** in Riyadh, Jeddah, and Eastern Province for Archetypes C and D.

Marketing focuses on three plays: a **SLA performance whitepaper** distributed to insurer claims directors, **field demos** at the Saudi Logistics Conference and Hajj Logistics Symposium, and a **WhatsApp-based incident reporter tool** that becomes the integration on-ramp.

## 8. Competitive Positioning

**Generic dispatch platforms (Onfleet, Bringg, Routific).** Built for delivery logistics, not roadside recovery — no insurer integration, no recovery-pricing engine, no Arabic UI, no ZATCA. SalisAuto wins on vertical depth.

**International towing software (TowBook, Beacon, RanchoPlus).** US/Canada-built, no KSA presence, no insurer integration, no Arabic.

**Custom-built insurer dispatch portals.** Insurer-side only — Tawuniya's Najm Dispatch portal serves the insurer but not the operator's own fleet management needs. SalisAuto positions as the operator-side workspace that integrates with all insurer portals.

**Excel + WhatsApp + Google Maps.** Still common in Archetypes A and B — the SalisAuto wedge is the ZATCA Phase 2 deadline plus insurance-network SLA reporting requirements that paper-based systems cannot meet.

The flagship positioning line: **"The dispatch console that hears every insurer, watches every truck, and bills every job — at desert highway speed, 24/7."**

## 9. Practical Use Cases

### Use Case 1: Al-Najm Recovery, Riyadh — Tawuniya Najm Roadside Preferred Operator

Al-Najm Recovery operates 38 flatbed trucks across Greater Riyadh and is a Tawuniya Najm preferred-network operator handling roughly 14,000 dispatch events per month. Pre-SalisAuto: dispatch was managed via a custom Excel + WhatsApp setup, SLA compliance ran at 79%, and Tawuniya was threatening volume rebalancing. Post-SalisAuto TowEnterprise deployment with Najm API integration: SLA compliance rose to 96.4% in the first quarter, dead-mileage dropped 24% via auto-assignment, and Tawuniya increased Al-Najm's monthly assignment cap by 22%. **ARR:** SAR 142,000.

### Use Case 2: Jeddah Auto Rescue — Mid-Fleet Hajj-Surge Operator

Jeddah Auto Rescue runs 11 trucks across Jeddah and the Makkah/Madinah corridor. The operator's seasonal peak is the Hajj season (April-July depending on Hijri year) when volume rises 280% on the Makkah-Madinah highway. SalisAuto's Pricing Engine handles the Hajj-surge tariff, the Dispatch Console's heat-map view shows the highway-corridor demand pattern, and the SLA panel surfaces ACE Roadside (the primary Hajj-time insurer partner) compliance. The operator added 4 seasonal-contract trucks for Hajj 1447 (2026) and processed the surge without manual overflow. **ARR:** SAR 78,000.

### Use Case 3: Saudi Roadside Services Co., Dammam — Multi-Insurer Institutional Operator

Saudi Roadside Services operates 62 trucks across Eastern Province, with contracts as preferred operator for Bupa Assistance, Walaa Roadside Plus, and SAB Insurance simultaneously. The TowExclusive deployment surfaces a per-insurer SLA dashboard, segregated billing pipelines, and a Saudi Aramco fleet-services contract (separate B2B segment) processed through the same console. The operator's daily revenue/truck rose from SAR 1,420 to SAR 1,810 within four months of deployment. **ARR:** SAR 178,000.

## 10. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md` — vertical sales strategy frame
- `theme_02_vertical_plays/06_auto_glass_vertical.md` — collision-related glass referral handoff
- `theme_02_vertical_plays/09_used_car_reconditioning_vertical.md` — recovered-to-recon handoff workflow
- `_TOPIC_FULL/06_modules_catalogue.md` — module reference
- `_TOPIC_FULL/10_integrations.md` — insurer roadside and telematics integration patterns
- `_TOPIC_FULL/16_dispatch_console_architecture.md` — dispatch engine deep-dive

## 11. Sources & Further Reading

- Tawuniya Najm Roadside operational disclosures
- Bupa Assistance KSA dispatch network materials
- ACE Roadside Saudi network documentation
- Walaa Cooperative Insurance Roadside Plus
- Najm Accident Reporting integration specs
- Saudi Transport General Authority (TGA) towing licensing framework
- SalisAuto Dispatch Console architecture specification

## 12. Audiences

- **Towing vertical sales specialists** — own the prospecting motion
- **Insurance roadside channel managers** — Tawuniya Najm, Bupa Assistance, ACE relationships
- **Implementation consultants** — apply the Towing vertical configuration profile
- **Single-truck owner-operators** — primary buyer for Archetype A
- **Recovery company fleet managers** — primary buyer for Archetypes B and C
- **Institutional operator GMs** — primary buyer for Archetype D
- **Insurer claims dispatch teams** — integration counterparts
- **Marketing** — runs SLA-performance whitepapers and field-demo events
- **Product management** — prioritises dispatch and SLA feature requests
