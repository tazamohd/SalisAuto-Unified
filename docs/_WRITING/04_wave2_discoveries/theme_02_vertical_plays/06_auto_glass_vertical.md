# Auto Glass Vertical — The Insurance-Claim & Mobile-Service Playbook

## Executive Summary

The Auto Glass vertical is one of SalisAuto's most **insurance-dependent revenue streams** and one of the few verticals where the end customer pays virtually nothing out of pocket. Windshield repair and replacement in KSA is dominated by comprehensive-insurance coverage, with Tawuniya, Bupa, Walaa, Al Rajhi Takaful, and Salama processing an estimated SAR 540-680 million in glass claims annually across 380,000-470,000 incidents. The named OEM glass brands are Saint-Gobain Sekurit, Pilkington (NSG Group), AGC (Asahi Glass), Fuyao, and Xinyi Glass — with ADAS-camera-equipped windshields driving 38-44% of replacement value. The buyer profile splits between **fixed-bay specialist workshops** (Carglass-style operations) and **mobile-service operators** who fulfil at customer location. Approximately 720-840 auto-glass-capable workshops operate in KSA, of which 180-220 are pure specialists. SalisAuto wins this vertical with (a) deep insurance-network integrations supporting digital First Notice of Loss (FNOL), (b) VIN-decoded windshield identification with ADAS-camera variant detection, (c) mobile dispatch optimisation with route planning, (d) ADAS recalibration workflow handoff, and (e) OEM/aftermarket parts catalogue depth. Typical ARR is SAR 38,000-95,000 per workshop tenant, with insurance-volume operators commanding the high end.

## Table of Contents

1. [Why This Vertical — Insurance Economics & ADAS-Driven Value Inflation](#1-why-this-vertical--insurance-economics--adas-driven-value-inflation)
2. [KSA Market Sizing](#2-ksa-market-sizing)
3. [Customer Archetypes — Fixed Bays, Mobile Vans, Insurance Networks](#3-customer-archetypes--fixed-bays-mobile-vans-insurance-networks)
4. [Module Configuration Profile](#4-module-configuration-profile)
5. [Custom Workflows — FNOL, Mobile Dispatch, ADAS Recalibration Handoff](#5-custom-workflows--fnol-mobile-dispatch-adas-recalibration-handoff)
6. [Integrations — Insurer Claims APIs and Glass OEM Catalogues](#6-integrations--insurer-claims-apis-and-glass-oem-catalogues)
7. [Pricing & Go-to-Market](#7-pricing--go-to-market)
8. [Competitive Positioning](#8-competitive-positioning)
9. [Practical Use Cases](#9-practical-use-cases)
10. [Related Topics & Cross-References](#10-related-topics--cross-references)
11. [Sources & Further Reading](#11-sources--further-reading)
12. [Audiences](#12-audiences)

## 1. Why This Vertical — Insurance Economics & ADAS-Driven Value Inflation

Auto glass is structurally unique among automotive aftermarket categories because the customer's price sensitivity is **functionally zero**. A driver whose windshield is cracked by a stone on King Fahd Road files a claim with Tawuniya, Tawuniya pre-authorises the workshop, the workshop installs the replacement, and the customer pays only a nominal deductible — sometimes nothing. The economic decision is made by the insurer's claims-handling protocols, the workshop's network membership, and the OEM-versus-aftermarket parts policy.

Three structural shifts make this vertical especially attractive in 2026. First, the **comprehensive insurance penetration rate** in KSA has climbed from 31% in 2019 to an estimated 52% by 2025, driven by SAMA regulatory tightening, vehicle finance bundle requirements, and consumer adoption. Second, the **average windshield value has inflated by 64% over five years** because of mandatory ADAS calibration on vehicles with forward-collision-warning, lane-departure-warning, and adaptive-cruise-control systems — a 2024 Toyota Land Cruiser windshield ships at SAR 2,800-4,100 OEM and adds SAR 400-700 in recalibration cost. Third, the **mobile-service business model** has gained legitimacy as insurers actively prefer mobile fulfilment to reduce customer-experience friction, with Tawuniya and Bupa Assistance routing roughly 35% of glass jobs to mobile-capable workshops.

The operational consequence is a vertical where workshop economics rest on **claim throughput rather than direct customer relationships**. The winning operators run high-volume, low-friction operations integrated with insurer networks; the SalisAuto platform must enable that integration as table stakes.

## 2. KSA Market Sizing

The total addressable opportunity comprises three layers: incident volume, average claim value, and workshop concentration.

Annual glass incidents in KSA total approximately **380,000-470,000**, split across windshield damage (62%), side-window damage (24%), rear-window damage (8%), and sunroof/panoramic-roof damage (6%). Incident frequency concentrates in Riyadh (32%), Jeddah/Makkah corridor (28%), Eastern Province (16%), and the rest of the Kingdom (24%) — with seasonal spikes during sandstorm season (March-May) and during the Hajj period (high vehicle traffic on stone-laden routes).

Average claim values:

| Segment | Avg Claim Value (SAR) | Annual Volume | Annual Market (SAR M) |
|---|---|---|---|
| Standard windshield (no ADAS) | 1,200 - 1,800 | 145,000 | 217 |
| ADAS-equipped windshield | 3,400 - 5,200 | 90,000 | 387 |
| Side window | 480 - 950 | 100,000 | 71 |
| Rear window | 850 - 1,600 | 32,000 | 39 |
| Sunroof / panoramic | 4,200 - 12,000 | 23,000 | 187 |
| Repair (chip / small crack) | 280 - 480 | 80,000 | 30 |
| **Total** | — | **470,000** | **~931** |

The total KSA market is thus SAR 540-930 million depending on incident-mix assumptions. Of the 720-840 auto-glass-capable workshops, the addressable ARR pool sits at approximately **SAR 26-44 million** at 14-22% penetration.

The OEM glass brand split:

| Brand | KSA OEM-Spec Share | Notes |
|---|---|---|
| Saint-Gobain Sekurit | 28% | Toyota, Lexus, BMW European-spec |
| Pilkington (NSG) | 24% | Nissan, Ford, GM, Land Rover |
| AGC (Asahi Glass) | 21% | Honda, Mazda, Mitsubishi, Subaru |
| Fuyao | 18% | Aftermarket leader, OEM for Hyundai/Kia portion, Chinese brands |
| Xinyi | 6% | Aftermarket, Chinese brands |
| Other | 3% | — |

## 3. Customer Archetypes — Fixed Bays, Mobile Vans, Insurance Networks

The Auto Glass vertical has four named archetypes.

**Archetype A: Specialist fixed-bay workshops.** Carglass-style operations dedicated exclusively to glass — Saudi Glass Center, Riyadh Auto Glass, Madar Glass, Al-Zahrani Glass Centers. Typically 2-4 bays, an integrated ADAS recalibration bay (or contracted recalibration partner), and a primary revenue stream from insurer-routed jobs. The buyer is the **workshop owner-operator** or the operations manager. Decision cycle 4-8 weeks. ARR per tenant: SAR 45,000-75,000.

**Archetype B: Mobile-service operators.** Vans equipped with glass cutting, urethane application, and basic calibration check tooling, dispatched to the customer's location (home, office, mall parking). The economic profile is higher revenue per van (low overhead, full-day utilisation), but operational complexity is heavy — dispatch routing, parts pre-staging, weather contingency, and on-site invoicing must all work seamlessly on mobile devices. Examples: Najim Glass Mobile, Auto Glass Express KSA. The buyer is the **fleet operations lead**. Decision cycle 6-12 weeks. ARR per tenant: SAR 55,000-95,000 (often higher than fixed-bay because of multi-van licensing).

**Archetype C: Insurance-network preferred workshops.** Workshops formally enrolled in Tawuniya's, Bupa's, Walaa's, or Al Rajhi Takaful's preferred-vendor networks. Volume is guaranteed by the insurer's claim routing, in exchange for negotiated rates and strict SLA compliance. These can be Archetype A or B operators who have crossed an enrollment threshold. The buyer is the **workshop owner** but the integration is **insurer-led**. ARR per tenant: SAR 55,000-95,000.

**Archetype D: Multi-brand workshops adding glass capability.** General workshops, body shops, and dealerships that add glass replacement to their service menu — typically because customers ask, and because adjacent body-shop revenue (collision repair) benefits from in-house glass capability. Lower volume but higher average ticket because they often own the full repair journey. ARR per tenant: SAR 38,000-58,000.

The GTM motion centres Archetypes A and B (the specialists where SalisAuto's verticalised workflows generate the most value) and uses insurer partnerships as the wedge for Archetype C.

## 4. Module Configuration Profile

**Mandatory modules (34):** Customer & Vehicle CRM, Vehicle Management (with VIN decoder), Job Cards (Glass variant — pre-populated with glass codes), Workshop Calendar, Mobile Dispatch (for Archetype B), Technician Management, Inventory (with windshield SKU dimensions), Parts Catalogue (full glass OEM + aftermarket), Reorder Rules, ZATCA E-Invoicing, VAT Module, Bilingual Accounting, HR with GOSI/Nitaqat, Roles & Permissions, Audit Log, Customer Portal, Insurance Claim Workflow, FNOL Intake, Insurer Network Membership, Pre-Authorisation Engine, Loss-Adjuster Photo Workflow, Document Management, Digital Signatures, Multi-Location, ZATCA Phase-2, MADA Payment, Insurance Direct-Billing, Marketing Hub, ADAS Recalibration Handoff, Photo Capture App (before/after evidence), VIN-to-Windshield Decoder, Glass OEM Catalogue Integration, Customer SMS/WhatsApp Notifications, Recall Management.

**Recommended modules (14):** Mobile Technician App (Archetype B critical), Route Optimisation, Live ETA Tracking, AR Service Bay (rear visualisation), Loaner Vehicle (premium dealer cases), Loyalty (rare in glass but used by Archetype D), AI Service Advisor (parts-match advisor), Predictive Maintenance AI (rarely relevant), Tyre Manager (Archetype D cross-sell), Battery Manager (Archetype D cross-sell), Inspection (pre/post photo workflow), B2B Parts Network, Body Shop Integration, ADAS Calibration Module (if in-house).

**Custom fields:**

- `glass_part_position` (enum: windshield / driver-front / passenger-front / driver-rear / passenger-rear / rear-window / sunroof / panoramic)
- `oem_brand` (enum)
- `aftermarket_brand` (enum)
- `has_adas_features` (boolean)
- `adas_features` (multi-select: forward-collision / lane-departure / adaptive-cruise / heads-up-display / rain-sensor / heated-windshield)
- `requires_recalibration` (boolean)
- `recalibration_type` (enum: static / dynamic / both)
- `insurance_claim_number` (string)
- `insurer` (enum: tawuniya / bupa / walaa / al-rajhi-takaful / salama / other)
- `pre_authorisation_code` (string)
- `customer_deductible_sar` (decimal)
- `mobile_service_flag` (boolean)
- `mobile_dispatch_location` (geolocation)

## 5. Custom Workflows — FNOL, Mobile Dispatch, ADAS Recalibration Handoff

The Auto Glass vertical pivots on three signature workflows.

**FNOL (First Notice of Loss) Intake.** When an insured customer reports glass damage, the FNOL can arrive via three channels: the insurer's mobile app, the insurer's call centre, or the workshop's own intake. SalisAuto's FNOL module accepts all three pathways and normalises them.

```
┌──────────────────────────────────────────────────────────────────────┐
│                  FNOL TO COMPLETION FLOW                             │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  CUSTOMER REPORTS DAMAGE                                             │
│      │                                                               │
│      ├─► Via Insurer App ──► Tawuniya/Bupa API ──► SalisAuto inbox   │
│      ├─► Via Call Centre ──► Insurer dispatches to network workshop  │
│      └─► Direct to Workshop ──► Workshop initiates FNOL              │
│                                                                      │
│      ▼                                                               │
│  VIN CAPTURE + PHOTO EVIDENCE                                        │
│      Customer or technician uploads damage photos + VIN              │
│      Glass-Decoder identifies exact SKU + ADAS variant               │
│                                                                      │
│      ▼                                                               │
│  PRE-AUTHORISATION REQUEST                                           │
│      SalisAuto submits structured PA request to insurer              │
│      Insurer returns PA code + approved part + approved labour       │
│      Target SLA: < 8 minutes for routine; < 35 minutes for ADAS      │
│                                                                      │
│      ▼                                                               │
│  PARTS ORDER + SCHEDULING                                            │
│      Auto-order from preferred OEM/aftermarket distributor           │
│      Schedule fixed-bay slot OR dispatch mobile van                  │
│      Customer receives SMS/WhatsApp with ETA + deductible amount     │
│                                                                      │
│      ▼                                                               │
│  SERVICE EXECUTION                                                   │
│      Pre-installation photos + odometer + ADAS-status capture        │
│      Glass installation + 60-minute urethane cure window             │
│      Post-installation photos + ADAS recalibration trigger           │
│                                                                      │
│      ▼                                                               │
│  RECALIBRATION (IF REQUIRED)                                         │
│      Static / dynamic recalibration completed                        │
│      ADAS health-check report stamped on job card                    │
│                                                                      │
│      ▼                                                               │
│  CLAIM SUBMISSION + DIRECT BILLING                                   │
│      SalisAuto pushes complete claim package to insurer              │
│      Insurer pays workshop directly within SLA window                │
│      Customer pays only deductible                                   │
└──────────────────────────────────────────────────────────────────────┘
```

**Mobile Dispatch Workflow.** For Archetype B operators, the dispatch workflow optimises route, parts pre-staging, weather contingency, and on-site invoicing. The Mobile Technician App on Android tablet supports offline operation (KSA inland and coastal-fringe areas still see signal gaps). The route optimiser balances jobs by geography, urethane-cure windows, parts-stock-on-van availability, and SLA priority. Re-routing triggers automatically when a customer cancels or a high-priority insurer job appears.

**ADAS Recalibration Handoff.** Workshops without in-house ADAS recalibration capacity hand off the recalibration leg to a partner specialist (cross-reference the ADAS Calibration vertical). The handoff workflow generates a structured calibration order, transfers vehicle ownership of the job-card to the recalibration partner, captures the partner's completion certificate, and reattaches the certificate to the master glass job card for insurer audit purposes.

## 6. Integrations — Insurer Claims APIs and Glass OEM Catalogues

Three integration families define the vertical.

**Insurer Claims APIs.** SalisAuto maintains certified integrations with the major KSA insurers' claim-handling stacks:

| Insurer | Integration Surface | Capabilities |
|---|---|---|
| Tawuniya | Motor Claims API v3 | FNOL, PA request, photo submission, direct billing |
| Bupa Assistance | Auto Claims Connect | FNOL routing, mobile dispatch sync, billing |
| Walaa | Walaa Workshop Portal API | PA request, document upload, billing |
| Al Rajhi Takaful | Motor Takaful API | PA, billing, customer notification |
| Salama Insurance | Salama Workshop Hub | FNOL, billing |
| Saudi Re | Reinsurance audit feed | Audit-only, no transactional |
| Najm | Accident Report Integration | Incident report pull for windshield-with-collision claims |

The integration is bidirectional: claims data flows in (FNOL, PA, customer details), evidence and billing flow out (photos, completion docs, invoices, ZATCA QR codes).

**Glass OEM and Aftermarket Catalogue Integration.** SalisAuto's Parts Catalogue ships with VIN-decoded windshield identification covering Saint-Gobain Sekurit, Pilkington/NSG, AGC, Fuyao, and Xinyi parts cross-references. The catalogue surfaces:

- OEM part number + aftermarket equivalent
- ADAS variant flags (mandatory mounting brackets, rain sensor pads, heads-up-display optics)
- Urethane SKU compatibility
- Recalibration requirement matrix per VIN

The catalogue is refreshed quarterly with OEM updates and weekly with aftermarket availability/pricing pulls.

**Mobile-First Tooling Integrations.** Maps (Google Maps + HERE Maps for KSA-specific street accuracy), telematics (van location tracking via Lokatab/Wialon), inventory mirror (van-stock vs central-warehouse reconciliation), and payment (MADA mobile reader, STC Pay, on-demand bank transfer).

## 7. Pricing & Go-to-Market

| Tier | Target Archetype | Monthly Subscription | Per-Claim Fee | Notes |
|---|---|---|---|---|
| GlassStart | Archetype A (1-2 bays) | SAR 1,250/month | None | Core glass workflow + ZATCA + 1 insurer integration |
| GlassPro | Archetype A (3+ bays) + Archetype D | SAR 2,800/month | None | All KSA insurer integrations + analytics |
| GlassMobile | Archetype B mobile operators | SAR 3,200/month + SAR 850 per van | SAR 1.20 per dispatched job | Adds dispatch + route + offline mobile app |
| GlassNetwork | Archetype C insurer-network | SAR 5,800/month | SAR 0.80 per claim | Adds priority insurer SLA monitoring + audit module |

The GTM motion leans on three channels: (a) the **insurer-network channel** where SalisAuto signs MoUs with Tawuniya, Bupa, etc. and is listed as a recommended workshop software for newly enrolled workshops; (b) the **glass distributor channel** — primary distributors like Mohamed Yousuf Naghi Glass Division, Saudi Glass Industries, and Al-Babtain Glass who reach workshops through parts sales; (c) **direct field sales** in Riyadh and Jeddah where Archetype B and C density justifies named reps.

Marketing centres on three plays: an **insurer claim-efficiency whitepaper** distributed via SAMA channels, **field demos** at the Saudi Insurance Symposium and IAA Saudi Arabia, and a **WhatsApp-distributed VIN-decoder tool** that workshops use for free and which seeds the integration funnel.

## 8. Competitive Positioning

**Generic workshop ERPs.** Either ignore glass entirely or treat it as a parts swap with no insurer-claim depth. SalisAuto wins on FNOL, PA, and direct-billing integration.

**Custom-built insurer portals.** Tawuniya and Bupa each offer workshop portals — these are insurer-specific and don't aggregate cross-insurer volume. SalisAuto's pitch: "one workspace across all insurers, plus your own operations."

**International glass-specialist platforms (GlasWeld, Glaxis, Belron Mobile Tech).** Strong in mature markets but no ZATCA, no Arabic UI, no KSA-insurer integration. SalisAuto positions as the KSA-native equivalent.

**Excel + WhatsApp.** Still common in Archetype D — the SalisAuto wedge is the ZATCA Phase 2 deadline plus the loss of insurance-network eligibility for workshops that can't produce structured claim packages.

The flagship positioning line: **"One workspace, every insurer, every windshield SKU, mobile-first — your glass workshop runs on auto-pilot."**

## 9. Practical Use Cases

### Use Case 1: Saudi Glass Center, Riyadh Al-Malaz — Tawuniya Preferred Network

Saudi Glass Center operates 5 fixed bays in Al-Malaz and a 2-van mobile fleet covering greater Riyadh. The workshop is a Tawuniya preferred-network member processing approximately 2,200 claims per month. Pre-SalisAuto: claim packages assembled manually in 18-22 minutes each, with a 7% rejection rate from incomplete documentation. Post-SalisAuto GlassNetwork deployment: claim assembly drops to 90 seconds, rejection rate falls to 0.8%, and the mobile fleet utilisation rises from 4.2 jobs/van/day to 6.8 jobs/van/day through route optimisation. **ARR:** SAR 87,000 plus integration services.

### Use Case 2: Najim Glass Mobile, Jeddah Corniche — Mobile-First Operator

Najim Glass Mobile runs an 8-van fleet across Jeddah's Corniche, Tahliya, and Al-Salama districts. The operator deployed SalisAuto GlassMobile with route optimisation, offline mobile job-card capture, and live customer ETA notifications via WhatsApp. The route engine cut dead-mileage by 31% and lifted insurer SLA compliance from 87% to 99.1%. Bupa Assistance subsequently increased Najim's claim allocation by 40% based on SLA performance. **ARR:** SAR 78,000.

### Use Case 3: Al-Babtain Auto Glass + ADAS Recalibration Partner, Dammam

Al-Babtain's Eastern Province glass operation handles 850 claims/month including a high proportion of ADAS-equipped Lexus, Toyota, and GMC vehicles. The workshop runs SalisAuto with the ADAS Recalibration Handoff workflow connected to Eastern Province ADAS Specialists (cross-reference vertical 05). Glass job cards transfer cleanly to the recalibration partner, calibration certificates auto-attach to the master claim, and the package submits to Tawuniya in a single bundle. Recalibration-related claim-rejection rate dropped from 14% to 1.6%. **ARR:** SAR 71,000.

## 10. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md` — vertical sales strategy frame
- `theme_02_vertical_plays/05_adas_calibration_specialist_vertical.md` — ADAS recalibration handoff partner
- `theme_02_vertical_plays/08_towing_recovery_vertical.md` — collision-driven glass damage referral
- `_TOPIC_FULL/06_modules_catalogue.md` — module reference
- `_TOPIC_FULL/10_integrations.md` — insurer and OEM integration patterns
- `_TOPIC_FULL/14_insurance_workflows.md` — claim economics deep-dive

## 11. Sources & Further Reading

- SAMA Insurance Authority Motor Claims annual reports
- Tawuniya Investor Relations disclosures (motor claim ratios)
- Bupa Assistance auto-glass network materials
- Saint-Gobain Sekurit Middle East product catalogues
- Pilkington/NSG Middle East dealer documentation
- AGC Asahi Glass distributor materials
- SalisAuto Insurer Connector specifications

## 12. Audiences

- **Auto-glass vertical sales specialists** — own the prospecting motion
- **Insurance channel managers** — Tawuniya, Bupa, Walaa, Al Rajhi Takaful relationships
- **Implementation consultants** — apply the Glass vertical configuration profile
- **Glass workshop owners** — primary buyer for Archetypes A, B, D
- **Mobile-fleet operations leads** — primary buyer for Archetype B
- **Insurer claims-network managers** — referral source and integration counterpart
- **Marketing** — runs insurer-symposium events and VIN-decoder funnel
- **Product management** — prioritises glass-specific catalogue and FNOL enhancements
