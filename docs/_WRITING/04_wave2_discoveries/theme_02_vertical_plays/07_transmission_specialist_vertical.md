# Transmission Specialist Vertical — The Long-Cycle Rebuild & Core-Exchange Playbook

## Executive Summary

The Transmission Specialist vertical is one of SalisAuto's **highest-skill, highest-margin, longest-cycle verticals**. Transmission rebuild and replacement is the most technically demanding mainstream automotive service, with 5-15 day job durations, specialist technicians earning 60-90% above the general-mechanic median, and per-ticket revenue averaging SAR 6,800-22,500. The KSA market is shaped by a vehicle parc heavily concentrated in automatic transmissions (98% of new sales since 2015), with Aisin (Toyota/Lexus), ZF (BMW/Audi/Land Rover), Jatco (Nissan/Mitsubishi), Allison (commercial), GM Powertrain, and Hyundai's Powertech as the dominant OEM units. Approximately **340-410 transmission-specialist workshops** operate in KSA, plus ~280 dealer service centres that perform transmission work in-house. The vertical is defined by long work-in-progress (WIP) cycles, **core-exchange parts economics** (turning in old units for credit toward rebuilt replacements), specialist diagnostic tooling, and a recurring shortage of certified rebuild technicians. SalisAuto wins this vertical with (a) long-cycle WIP job-card management that survives multi-week service stays, (b) core-exchange ledger with deposit tracking, (c) transmission-specific parts catalogue with rebuild-kit aggregation, (d) labour-time-standard libraries calibrated for KSA-condition vehicles, and (e) specialist technician productivity analytics. Typical ARR is SAR 52,000-115,000 per workshop tenant.

## Table of Contents

1. [Why This Vertical — High-Skill, High-Margin, Long-Cycle Economics](#1-why-this-vertical--high-skill-high-margin-long-cycle-economics)
2. [KSA Market Sizing](#2-ksa-market-sizing)
3. [Customer Archetypes — Rebuild Houses, Brand Specialists, Dealer Bays](#3-customer-archetypes--rebuild-houses-brand-specialists-dealer-bays)
4. [Module Configuration Profile](#4-module-configuration-profile)
5. [Custom Workflows — Multi-Week WIP, Core Exchange, Rebuild Kit Logic](#5-custom-workflows--multi-week-wip-core-exchange-rebuild-kit-logic)
6. [Integrations — Diagnostic Equipment, Parts Wholesalers, Core Banks](#6-integrations--diagnostic-equipment-parts-wholesalers-core-banks)
7. [Pricing & Go-to-Market](#7-pricing--go-to-market)
8. [Competitive Positioning](#8-competitive-positioning)
9. [Practical Use Cases](#9-practical-use-cases)
10. [Related Topics & Cross-References](#10-related-topics--cross-references)
11. [Sources & Further Reading](#11-sources--further-reading)
12. [Audiences](#12-audiences)

## 1. Why This Vertical — High-Skill, High-Margin, Long-Cycle Economics

Transmission work breaks every assumption baked into general workshop software. The job-card lifecycle is not a single-day cycle but a **5-15 day saga** punctuated by parts-arrival waits, customer authorisation gates, diagnostic recheck loops, and road-test validation. A Toyota Land Cruiser with a failed Aisin AB60 needs the unit removed (Day 1), inspected and stripped (Day 2), diagnosed and quoted (Day 3), waiting for OEM rebuild kit (Days 4-7), reassembled (Days 8-9), reinstalled and road-tested (Days 10-11), and finally delivered to the customer (Day 12-15). A workshop running 30-50 active jobs at any moment is managing 30-50 WIP files in parallel, each at a different stage.

The economic model is **core-exchange-driven**. When a customer brings in a failed transmission, the workshop typically offers two paths: a full rebuild of the customer's own unit (longer, more variable cost), or a swap to a pre-rebuilt exchange unit from the workshop's core bank (faster, more predictable). The customer's old unit becomes core stock that the workshop rebuilds at its own pace and adds to the exchange pool. The economics depend on tracking core deposits, refunds when cores are returned, rebuild costs against exchange-unit pricing, and the rolling core inventory value.

Three structural tailwinds support the vertical's growth. First, the **ageing vehicle parc** — KSA's average vehicle age has climbed from 7.2 years (2019) to 9.4 years (2025), pushing more cars past the 150,000-km mark where transmission failures concentrate. Second, the **complexity of modern automatics** — 8-speed, 9-speed, and 10-speed units require deeper specialist skill and discourage general workshops from attempting the work. Third, the **shortage of certified rebuild technicians** — the entire Kingdom has an estimated 1,800-2,200 fully qualified rebuild techs, supporting the specialist workshops' pricing power.

## 2. KSA Market Sizing

The KSA transmission service market totals approximately **SAR 1.4-1.8 billion** annually, of which roughly 60% is specialist workshop revenue and 40% is captured by OEM dealer service centres performing in-house. Of the specialist 60%:

| Segment | Avg Job Value (SAR) | Annual Volume | Annual Market (SAR M) |
|---|---|---|---|
| Light passenger rebuild (4-6 speed) | 4,500 - 7,500 | 38,000 | 228 |
| SUV / pickup rebuild (6-8 speed) | 7,800 - 14,500 | 42,000 | 467 |
| Heavy-duty / commercial rebuild | 14,000 - 28,000 | 11,000 | 231 |
| European premium (ZF 8HP, ZF 9HP) | 12,000 - 22,500 | 8,500 | 147 |
| Full-replacement exchange unit | 8,500 - 18,000 | 15,000 | 199 |
| Diagnostic-only / minor fluid service | 450 - 1,200 | 95,000 | 78 |
| **Specialist Total** | — | **~209,500** | **~1,350** |

The OEM-unit family share that drives parts inventory:

| OEM Unit Family | KSA Park Share | Typical Application | Specialist Coverage |
|---|---|---|---|
| Aisin (4-, 6-, 8-, 10-speed) | 41% | Toyota, Lexus, GM truck variants | Universal — every specialist |
| Jatco (CVT + step) | 16% | Nissan, Mitsubishi, Subaru | Strong in Riyadh/Eastern |
| ZF (6HP, 8HP, 9HP) | 11% | BMW, Audi, Range Rover, Jeep | Specialist subset |
| GM Powertrain (6L, 8L, 10L) | 9% | GMC, Chevrolet | Strong in Jeddah |
| Allison (1000-, 2000-, 3000-series) | 6% | Commercial trucks, buses | Heavy-duty specialists |
| Hyundai Powertech | 8% | Hyundai, Kia, Genesis | Mainstream |
| Mercedes-Benz 7G/9G-Tronic | 4% | Mercedes-Benz passenger | Premium specialists |
| ZF Ecolife / Voith DIWA | 3% | Buses, heavy commercial | Niche specialists |
| Other (Mazda Skyactiv-Drive, Honda) | 2% | — | Mainstream |

The addressable ARR pool across the 340-410 specialist workshops is approximately **SAR 24-38 million** at 12-20% penetration.

## 3. Customer Archetypes — Rebuild Houses, Brand Specialists, Dealer Bays

**Archetype A: Multi-brand rebuild houses.** The bedrock — 220-260 workshops, typically 4-8 bays with a dedicated transmission shop room, serving everything from Camrys to Land Cruisers. Owner-operator-led, deep mechanical heritage, strong word-of-mouth referral economics. ARR per tenant: SAR 52,000-82,000.

**Archetype B: Brand or OEM-unit-family specialists.** Workshops that have specialised in a particular OEM family — examples include ZF specialists targeting BMW/Range Rover, GM Powertrain specialists targeting truck fleets, and Allison specialists targeting commercial vehicles. Smaller volume, higher per-ticket revenue, deep parts-network relationships. ARR per tenant: SAR 65,000-95,000.

**Archetype C: Dealer service centre transmission departments.** Toyota (Abdul Latif Jameel), Nissan (Petromin Nissan), BMW (Mohamed Yousuf Naghi), Mercedes-Benz (Juffali) — each maintains transmission-rebuild capability in their flagship service centres. The buyer is the **service centre operations manager**, with the transmission department lead as primary user. Decision cycle 4-7 months. ARR per tenant: SAR 95,000-115,000.

**Archetype D: Core-exchange wholesalers.** Operations that primarily rebuild cores at scale and supply pre-built exchange units to other workshops. Lower job-card volume but enormous parts ledger complexity. ARR per tenant: SAR 70,000-105,000.

The sales motion concentrates on Archetype A as the prospecting flywheel and uses parts-distributor relationships to penetrate Archetype B specialist subsegments.

## 4. Module Configuration Profile

**Mandatory modules (33):** Customer & Vehicle CRM, Vehicle Management (with transmission-unit ID field), Job Cards (Long-WIP variant), Workshop Calendar, Bay & Equipment Allocation, Technician Management (with skill-tier tracking), Inventory (rebuild-kit aggregation), Parts Catalogue (transmission OEM + aftermarket), Reorder Rules, Core Exchange Ledger, Core Deposit Tracking, ZATCA E-Invoicing, VAT Module, Bilingual Accounting, HR with GOSI/Nitaqat, Roles & Permissions, Audit Log, Customer Portal, Quote & Authorisation Module (mid-job authorisation gates), Document Management, Digital Signatures, Multi-Stage Approval, Multi-Location, Photo & Video Job Documentation, Customer SMS/WhatsApp Notifications, ZATCA Phase-2, MADA Payment, Diagnostic Equipment Integration, Road-Test Logbook, Warranty Workflow, Recall Management, Loaner Vehicle Management, Marketing Hub.

**Recommended modules (12):** AI Service Advisor (parts-cross-reference), Predictive Maintenance AI (telematics-driven), Performance Reviews (technician productivity), B2B Parts Network, Wholesale Customer Portal (Archetype D critical), Loyalty (limited utility), AR Service Bay (for customer education), Video Consultations (remote diagnosis), Inspection (pre-acceptance), Body Shop Integration (rare), ADAS Calibration Handoff (rare), Tyre Manager (cross-sell).

**Custom fields:**

- `transmission_oem_family` (enum)
- `transmission_unit_code` (string — e.g., Aisin AB60E, ZF 8HP70)
- `transmission_serial_number` (string)
- `vehicle_mileage_at_failure` (integer)
- `failure_mode` (enum: slipping / no-engagement / hard-shift / fluid-leak / electronic / mechanical-noise / other)
- `rebuild_or_exchange` (enum: full-rebuild / core-exchange / partial-rebuild / replace-new)
- `core_deposit_sar` (decimal)
- `core_returned_date` (date)
- `rebuild_kit_sku` (string)
- `rebuild_tech_id` (foreign key)
- `road_test_km` (integer)
- `road_test_result` (enum: pass / fail / re-route)
- `warranty_months` (integer)

## 5. Custom Workflows — Multi-Week WIP, Core Exchange, Rebuild Kit Logic

The signature workflow is **Long-WIP Job Card Management**. A transmission job lives on the shop floor for 5-15 days. SalisAuto's Long-WIP variant breaks the job into named stages, each with its own status, technician assignment, photo evidence, customer-communication checkpoint, and parts-staging gate:

```
┌──────────────────────────────────────────────────────────────────────┐
│              LONG-WIP TRANSMISSION JOB FLOW                          │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  STAGE 1 — INTAKE (Day 1)                                            │
│    Vehicle arrival, initial diagnostic, customer-quote draft         │
│    Status: ARRIVED → DIAGNOSTIC                                      │
│                                                                      │
│  STAGE 2 — REMOVAL (Day 1-2)                                         │
│    Transmission removed from vehicle, photos captured                │
│    Status: REMOVED                                                   │
│                                                                      │
│  STAGE 3 — STRIP & INSPECT (Day 2-3)                                 │
│    Unit fully stripped, failure mode confirmed, parts list drafted   │
│    Status: STRIPPED                                                  │
│                                                                      │
│  STAGE 4 — CUSTOMER AUTH GATE (Day 3)                                │
│    Final quote sent to customer (SMS/WhatsApp + portal)              │
│    Customer digital approval required to continue                    │
│    Status: AWAITING-AUTH → AUTHORISED                                │
│                                                                      │
│  STAGE 5 — PARTS WAIT (Day 3-7)                                      │
│    Rebuild kit + special parts ordered, ETA tracked                  │
│    Status: AWAITING-PARTS                                            │
│                                                                      │
│  STAGE 6 — REBUILD (Day 7-9)                                         │
│    Specialist tech rebuilds unit, bench-test on completion           │
│    Status: REBUILDING → BENCH-TESTED                                 │
│                                                                      │
│  STAGE 7 — REINSTALL (Day 9-10)                                      │
│    Unit refitted, cooling-line flush, electrical reconnect           │
│    Status: REINSTALLED                                               │
│                                                                      │
│  STAGE 8 — ROAD TEST (Day 10-11)                                     │
│    Specialist road-test with diagnostic dongle attached              │
│    Status: ROAD-TESTING → PASS / FAIL (with re-route)                │
│                                                                      │
│  STAGE 9 — FINAL QC + DELIVERY PREP (Day 12)                         │
│    Detail, valet, paperwork bundle                                   │
│    Status: READY-FOR-DELIVERY                                        │
│                                                                      │
│  STAGE 10 — DELIVERY + WARRANTY ENROL (Day 12-15)                    │
│    Customer collects, warranty registration, follow-up scheduled     │
│    Status: DELIVERED → IN-WARRANTY                                   │
└──────────────────────────────────────────────────────────────────────┘
```

The Long-WIP module displays the workshop's entire active job list as a Kanban-style board, surfaces SLA breaches (e.g., a job stalled in AWAITING-PARTS for 5+ days), and triggers automated customer-communication checkpoints (e.g., a status SMS every 48 hours).

**Core Exchange Ledger.** Every core that enters the workshop is logged: source customer or wholesale partner, identification, condition rating, deposit value, rebuild status, and exit destination. The ledger reconciles core deposits owed to customers, rebuild-kit costs invested in core stock, and the rolling inventory value of finished exchange units. When a customer accepts an exchange unit, the core they leave behind enters the ledger; when their own unit is rebuilt and ready, they (or a future customer) receives it.

**Rebuild-Kit Aggregation.** A rebuild kit for an Aisin AB60E might contain 180+ individual SKUs. SalisAuto's Parts Catalogue maintains kit definitions per OEM unit family, so a single line on the job card ("AB60 Master Rebuild Kit") expands to the full parts-pull list. Workshop owners can override kit composition for partial rebuilds.

## 6. Integrations — Diagnostic Equipment, Parts Wholesalers, Core Banks

**Diagnostic Equipment Integration.** Transmission diagnosis requires specialist tools beyond generic OBD-II. The core integrations:

| Tool | OEM Coverage | Connectivity | SalisAuto Use |
|---|---|---|---|
| Toyota Techstream | All Toyota/Lexus | USB / Wi-Fi | Aisin DTC capture + adaptation log |
| Nissan Consult III+ | Nissan/Infiniti | USB | Jatco CVT + step-AT diagnostics |
| BMW ISTA | BMW + Mini | Ethernet | ZF unit logs + adaptation reset |
| GM GDS2 | GM portfolio | USB | GM Powertrain diagnostics |
| Mercedes Xentry | Mercedes-Benz | Ethernet | 7G/9G-Tronic diagnostics |
| Allison DOC | Allison heavy-duty | USB | Commercial diagnostics |
| Generic Autel MaxiSys | Multi-brand | Bluetooth | Coverage gap-filler |
| Bench-test rigs | Universal | Vendor-specific | Pre-install validation log |

SalisAuto captures the diagnostic event payload, time-stamps it on the job card, and surfaces it in the warranty bundle.

**Parts Wholesaler Integration.** The KSA transmission parts wholesale market is concentrated in 8-10 named distributors: TransParts Saudi, Riyadh Auto Drive, Al-Babtain Drivetrain, Najjar Transmission Supply, Eastern Transmission Wholesale, and the OEM distributors (Abdul Latif Jameel Parts for Aisin/Toyota OEM, Mohamed Yousuf Naghi Parts for ZF). SalisAuto's B2B Parts Network connector enables direct part-search, price-check, real-time inventory, and order-placement from the workshop's job card.

**Core Bank Network.** A growing network of independent core banks (TransCore Saudi, ReBuilt Drivetrain Network) aggregates exchange-unit stock across multiple workshops. SalisAuto integration enables a workshop without the right exchange unit in-house to source it from the network in real time.

## 7. Pricing & Go-to-Market

| Tier | Target Archetype | Monthly Subscription | Per-Job Fee | Notes |
|---|---|---|---|---|
| TransStart | Archetype A (1-3 bays) | SAR 1,650/month | None | Core long-WIP + ZATCA |
| TransPro | Archetype A (4+) + Archetype B | SAR 3,400/month | None | Adds core ledger + B2B parts |
| TransOEM | Archetype C dealer | SAR 7,200/month | None | Adds OEM diagnostic + warranty integration |
| TransWholesale | Archetype D core wholesalers | SAR 5,800/month | SAR 0.50 per exchange unit | Adds wholesale customer portal + core-bank network |

The GTM motion leans on three channels: (a) the **parts wholesaler channel** with TransParts Saudi and Al-Babtain Drivetrain as primary referral partners; (b) the **OEM dealer-network channel** for Archetype C; (c) **direct sales** in Riyadh's Industrial Area, Jeddah's Bawadi/Sinaiyah cluster, and Dammam's Al-Khaleej Road specialist concentration.

Marketing focuses on three plays: a **technician-skill-tier whitepaper** distributed via specialist-mechanic associations, **hands-on workshops** at the SAITEX automotive expo, and a **WhatsApp-based core-bank discovery tool** that becomes the integration on-ramp.

## 8. Competitive Positioning

**Generic workshop ERPs.** Cannot handle long-WIP jobs spanning days, lack core-exchange logic, and treat rebuild kits as single line items. SalisAuto wins on workflow depth.

**Paper-based job tickets.** Still dominant in Archetype A — the wedge is ZATCA Phase 2 compliance plus a customer-communication advantage (today's customers expect WhatsApp status updates that paper systems can't deliver).

**OEM dealer DMS (Toyota T-MSS, Nissan NDS).** Mandatory for Archetype C but single-brand. SalisAuto positions as the complementary specialist-workflow layer.

**International transmission-shop systems (TransTec, Cottman, Mister Transmission).** Strong in US/Canada, no KSA presence, no ZATCA, no Arabic.

The flagship positioning line: **"The workspace that manages every minute of a 15-day rebuild — from intake to road test to core exchange — without dropping a part, a customer call, or a warranty claim."**

## 9. Practical Use Cases

### Use Case 1: Al-Babtain Transmission Centre, Riyadh Industrial Area 2

Al-Babtain's transmission specialist arm operates 12 rebuild bays in Riyadh's Industrial Area 2, processing 180-220 rebuilds per month across Aisin, ZF, and GM Powertrain units. Pre-SalisAuto: customer status updates lagged by 36-48 hours, core deposit reconciliation took 6 hours per week of admin time, and average WIP days sat at 11.4. Post-SalisAuto TransPro deployment: customer status updates are automated every 48 hours, core ledger reconciles in 15 minutes, and average WIP days dropped to 8.7 by removing the parts-wait coordination friction. **ARR:** SAR 82,000.

### Use Case 2: BMW ZF Specialist — Mohamed Yousuf Naghi Service Centre, Jeddah

The MYNM BMW dealership in Jeddah's Tahliya district operates an in-house ZF transmission rebuild department processing 65-80 rebuilds per month on ZF 6HP, 8HP, and 9HP units. The centre deployed TransOEM with BMW ISTA integration, Aisin-equivalent BMW dealer parts integration, and warranty-claim direct-billing to BMW Saudi. Warranty claim rejection by BMW Germany dropped from 8% to 1.1% because every claim ships with the complete ISTA diagnostic capture and bench-test certificate. **ARR:** SAR 108,000.

### Use Case 3: TransCore Saudi — Core Exchange Network, Dammam

TransCore Saudi operates a core-bank wholesaling pre-rebuilt exchange units to 38 specialist workshops across the Eastern Province. The TransWholesale deployment enables customer workshops to query exchange-unit availability in real time, place orders, and trigger same-day delivery. The wholesaler tracks 4,200 active cores in various rebuild states across the ledger, with rebuild-cost-versus-exchange-revenue analytics surfaced per OEM family. **ARR:** SAR 96,000.

## 10. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md` — vertical sales strategy frame
- `theme_02_vertical_plays/09_used_car_reconditioning_vertical.md` — reconditioning intake transmission-check handoff
- `theme_02_vertical_plays/10_battery_electrical_specialist_vertical.md` — electrical-diagnostic crossover
- `_TOPIC_FULL/06_modules_catalogue.md` — module reference
- `_TOPIC_FULL/08_inventory_and_parts.md` — core-exchange ledger architecture
- `_TOPIC_FULL/12_long_wip_workflows.md` — multi-week job card patterns

## 11. Sources & Further Reading

- Aisin AW Middle East distributor materials
- ZF Saudi Arabia service-partner documentation
- Jatco technical service bulletins
- Allison Transmission Saudi heavy-duty network
- Abdul Latif Jameel transmission parts catalogue
- TransParts Saudi wholesale catalogue
- SalisAuto Long-WIP module specification

## 12. Audiences

- **Transmission vertical sales specialists** — own the prospecting motion
- **Parts wholesaler channel managers** — TransParts, Al-Babtain Drivetrain relationships
- **Implementation consultants** — apply the Transmission vertical configuration profile
- **Specialist workshop owner-operators** — primary buyer for Archetype A
- **OEM-family specialist managers** — primary buyer for Archetype B
- **Dealer service centre managers** — primary buyer for Archetype C
- **Core-bank wholesalers** — primary buyer for Archetype D
- **Marketing** — runs technician-skill whitepapers and core-bank discovery tools
- **Product management** — prioritises long-WIP and core-ledger feature requests
