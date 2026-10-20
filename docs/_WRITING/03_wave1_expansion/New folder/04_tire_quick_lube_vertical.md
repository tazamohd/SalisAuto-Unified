# Tire & Quick-Lube Vertical — The High-Throughput / Low-Ticket Playbook

## Executive Summary

The Tire & Quick-Lube vertical is SalisAuto's **highest-velocity sales motion** — fastest deal cycles (2-4 weeks single-call to close for owner-operators), simplest implementations (1-2 weeks to go-live), and the most reliable recurring revenue (sticky, low-churn customers once activated). The vertical addresses approximately **18,000 KSA operators** generating SAR 2.4 billion in annual revenue: ~11,000 dedicated tyre shops (single-bay independent through 25-location chains), ~4,500 quick-lube outlets (Q8 Express, Petromin Express, Hanco, Al-Jomaih Lube, plus the independent 1-3 bay operators), and ~2,500 combined tyre-and-lube operators. The vertical is defined by **operational simplicity**: every visit is one of a small number of standardised service types (tyre replacement, tyre rotation, alignment, oil change, filter change, fluid top-up), the customer is in and out in 20-60 minutes, the ticket size is small (SAR 80-600 typical), and the volume is high (15-80 customers per bay per day). SalisAuto's Tire & Quick-Lube vertical playbook addresses this with a **lean configuration** of ~30-38 modules focused on bay throughput, tyre inventory turn analytics, seasonal demand forecasting for the KSA summer-tyre peak, **Total Tire Mile (TTM)** tracking for warranty management, and a streamlined 3-stage job card that gets cars through the workshop without ceremony. The vertical buyer is the **owner-operator or chain manager**; typical deal size SAR 18,000-48,000 ARR per location, with multi-location chains driving SAR 144,000-576,000 ARR for chains of 8-12 locations. This document is the canonical Tire & Quick-Lube playbook.

## Table of Contents

1. [Vertical Landscape — KSA Tyre & Quick-Lube Market](#1-vertical-landscape--ksa-tyre--quick-lube-market)
2. [The Owner-Operator Buyer Profile](#2-the-owner-operator-buyer-profile)
3. [High-Throughput Workflow Optimisation](#3-high-throughput-workflow-optimisation)
4. [Drive-Through Bay Design and POS](#4-drive-through-bay-design-and-pos)
5. [Tire Inventory Turn Analytics](#5-tire-inventory-turn-analytics)
6. [Seasonal Demand Patterns — The KSA Summer Peak](#6-seasonal-demand-patterns--the-ksa-summer-peak)
7. [Total Tire Mile (TTM) Tracking](#7-total-tire-mile-ttm-tracking)
8. [Configuration Profile](#8-configuration-profile)
9. [Sales Motion — Single-Call Close](#9-sales-motion--single-call-close)
10. [Competitive Positioning](#10-competitive-positioning)
11. [Practical Use Cases](#11-practical-use-cases)
12. [Related Topics & Cross-References](#12-related-topics--cross-references)
13. [Sources & Further Reading](#13-sources--further-reading)
14. [Audiences](#14-audiences)

## 1. Vertical Landscape — KSA Tyre & Quick-Lube Market

The KSA tyre and quick-lube market has three named structural features that shape the vertical playbook.

**Feature 1: A handful of dominant chains, a long tail of independents.** The chain market in KSA tyre is dominated by Bridgestone-affiliated shops (through Al-Awal Tyres), Michelin's distribution network (through Mohamed Yousuf Naghi Motors), Goodyear (through United Tyre Group), Yokohama, Hankook, Continental's distribution partners, and the Chinese tyre brands (Linglong, Westlake, Triangle) entering via distribution partnerships. The chain market in quick-lube is led by Petromin Express (Aramco-related), Q8 Express, Hanco, and Al-Jomaih Lube. Combined, the chains hold approximately 35% of the market by revenue. The remaining 65% is fragmented across thousands of independent operators.

**Feature 2: Tyres carry seasonality unique to the Gulf climate.** Tyre demand peaks sharply in May-August driven by summer-tyre replacement before the extreme heat and pre-Hajj road-travel preparation. A typical KSA tyre shop does 18-26% of annual revenue in those four months, vs 8-12% per month in the cooler period. Inventory planning is dominated by this seasonal pattern, and miscalculation produces either stockouts (lost revenue, customer disappointment) or carryover (working-capital tie-up and dead stock).

**Feature 3: Quick-lube is becoming sub-vertical-fragmented.** The traditional 15-minute oil change has fragmented into specialised quick services: dedicated transmission flush specialists, brake-specific quick shops, A/C recharge specialists, battery-replacement specialists. SalisAuto's playbook treats these as quick-lube-adjacent and configures the workflow similarly.

The vertical SAM is **SAR 45-72 million ARR** at 8-12% platform penetration of the 18,000 operators, with significantly higher uptake potential among the chains than among single-location independents.

## 2. The Owner-Operator Buyer Profile

The Tire/Quick-Lube owner-operator is the canonical KSA small-business owner: hands-on, time-poor, and decision-fast. They make software decisions in a single conversation if the value is clear, or they never make the decision at all. Their evaluation criteria:

**Will my throughput improve?** The owner runs a bay-throughput business — every minute a bay is idle is lost revenue. The platform must demonstrably accelerate intake, service execution, and checkout.

**Will I have fewer stockouts?** The most painful operational moment is turning a customer away because the tyre size they need is out of stock. The platform must forecast demand and order proactively.

**Will my customer come back?** Quick-lube customers visit every 3-6 months; tyre customers every 18-30 months. Retention is more important than acquisition. The platform must drive customer return through reminders, loyalty, and convenience.

**Will the tax man be happy?** ZATCA compliance is non-negotiable. The platform must produce e-invoices flawlessly without making the owner think about it.

The owner-operator's evaluation conversation is short (often a single 45-minute demo) and the decision is made within days, not months. The rep's job is to present the value clearly enough to close in that one conversation.

## 3. High-Throughput Workflow Optimisation

The Tire/Quick-Lube job card is the **simplest workflow** in SalisAuto's vertical library — three stages instead of the general 7-stage workflow:

```
┌─────────────────────────────────────────────────────────────────────────┐
│        TIRE/QUICK-LUBE 3-STAGE WORKFLOW                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   INTAKE ──────► SERVICE ──────► CHECKOUT                               │
│                                                                         │
│   ~3 minutes      15-45 minutes    ~2 minutes                           │
│                                                                         │
│   • Customer     • Tyre swap /     • POS                                │
│     identification  oil change /    • Payment                           │
│   • Vehicle        rotation /       • ZATCA invoice                     │
│     identification  alignment       • Loyalty points                    │
│   • Service       • Photo before    • Next-visit                        │
│     selection       and after         recommendation                    │
│   • Price quote   • Quality check                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

The intake stage is optimised for speed through three mechanisms:

**License-plate intake.** A camera at the entrance reads the customer's licence plate using the platform's ALPR (Automatic Licence Plate Recognition) integration. The plate auto-populates the customer record, the vehicle record, and the previous service history. The service advisor sees a returning customer's name and last visit before the customer even gets out of the car.

**VIN-driven service catalogue.** For new customers, VIN entry (or a quick photograph of the VIN sticker decoded by AI Vision) auto-populates the vehicle make/model/year and pulls the OEM-recommended service catalogue. The customer doesn't need to know what oil weight or what tyre size — the platform knows.

**Pre-priced service menu.** The chain's central pricing catalogue is enforced. Standard services have standard prices visible to the customer on a screen above the intake bay. No haggling, no price-lookup delay.

The service stage is optimised through:

**Pre-staging.** When the customer's vehicle enters the bay, the parts (oil, filter, tyres) are already staged at the bay because the intake auto-triggered the parts pull. The technician doesn't walk to the parts room.

**Standardised time tracking.** Each standard service has a benchmark time (oil change 18 minutes, single-tyre swap 14 minutes, four-tyre swap with balancing 32 minutes). The platform tracks actual vs benchmark; deviations surface in the manager dashboard for coaching.

**Quality-check enforcement.** Every job ends with a brief QC step — torque check, fluid level check, photo evidence. The platform requires the QC step before checkout.

The checkout stage is optimised through:

**One-click payment.** Tap-to-pay via MADA, Apple Pay, Google Pay, mada Atheer, or cash with no additional steps. ZATCA invoice generated and SMS'd or emailed automatically.

**Loyalty enrollment.** First-time customers are enrolled in the loyalty programme during checkout with a single phone-number entry; points and tier status are visible immediately.

**Next-visit prompt.** The customer is told (and SMS'd) when their next service is due based on the vehicle's mileage and the service performed.

## 4. Drive-Through Bay Design and POS

The drive-through bay is the operational ideal for quick-lube — the customer never leaves their car. SalisAuto's vertical configuration supports this through:

**Vehicle-position tracking.** Some chains install bay sensors (induction loops or vision-based) that detect the vehicle's bay position. SalisAuto integrates with these sensors to auto-update job card status (in bay → service started → service complete → exited bay) without manual technician input.

**Tablet POS.** The POS is on a ruggedised tablet that the service advisor uses bay-side rather than at a counter. The customer sees their invoice on the tablet, signs (or thumbprint-authenticates) on the tablet, pays through the tablet's NFC reader.

**Customer-facing display.** A weatherproof display at the bay shows the customer their service progress, parts being used, and pricing. This transparency is the differentiator from the "you must trust us" experience that customers traditionally distrust at quick-lube.

**Print-on-demand receipts.** ZATCA QR-code receipts print at the bay-side receipt printer; emailed/SMS'd as well.

## 5. Tire Inventory Turn Analytics

Tyre inventory is the most working-capital-intensive part of the tyre shop's business. A typical 3-bay shop carries 280-450 SKUs in inventory representing SAR 180,000-420,000 in working capital. **Inventory turn** — how many times the inventory cycles per year — is the headline metric. A well-run shop turns 6-10 times; a poorly-run shop 3-5 times. The difference is SAR 60,000-180,000 in working capital tied up unnecessarily.

SalisAuto's Tyre Inventory Turn Analytics module produces:

**SKU-level velocity.** For each tyre SKU (brand × model × size × load index × speed rating), the rolling 90-day sales velocity, current stock weeks-of-supply, and replenishment recommendation.

**ABC classification.** SKUs categorised as A (fast-movers, must always be in stock), B (regular movers), C (slow-movers, candidates for reduction). The classification feeds the reorder rules and the discontinuation candidates list.

**Dead stock identification.** SKUs with no sales in 180+ days flagged as dead stock candidates; the manager can dispose through clearance sale, supplier return (where contractually permitted), or write-off.

**Cross-shop transfer recommendation.** For chains, the platform identifies SKUs overstocked at one location and understocked at another, and recommends inter-location transfers. This reduces aggregate working capital across the chain.

**Stock-out tracking.** Every customer who arrives needing a SKU that's out of stock is logged. The stock-out report identifies SKUs where stock-outs are common — candidates for stock-level increase.

**Margin analysis.** Per-SKU gross margin tracking, identifying low-margin fast-movers (candidates for re-negotiation with the supplier) and high-margin slow-movers (candidates for promotion).

The inventory turn analytics dashboard is the single most-used dashboard in the Tire vertical — the owner checks it daily.

## 6. Seasonal Demand Patterns — The KSA Summer Peak

The KSA summer creates a tyre demand pattern unique among automotive markets globally. Average summer ground temperatures of 50-65°C destroy tyres rapidly: tread softening, sidewall fatigue, blow-out risk. Customers who haven't replaced tyres recently arrive in May-July with severely worn or already-blown tyres. The pre-Hajj travel surge (June-August in years when Hajj is in summer) compounds the demand.

SalisAuto's vertical configuration includes seasonal forecasting:

**Year-over-year baseline.** The forecast model uses the prior 2-3 years of the shop's sales history to establish per-week seasonal patterns. Different shop locations have different patterns (Riyadh's pattern differs from Jeddah's coastal-humidity pattern, which differs from the Asir highlands' moderate-climate pattern).

**Macro factors.** The forecast incorporates Hajj timing (which shifts annually in the Gregorian calendar, following the Hijri calendar), school holiday timing (which drives family-vehicle travel demand), and Eid timing.

**Pre-season ordering.** The forecast drives the seasonal pre-order to suppliers. Tyres are ordered in March-April for the May-August peak, with delivery in April-May. Getting the pre-order quantity right is the single highest-leverage decision the shop owner makes annually.

**In-season adjustment.** During the peak, daily sell-through is compared to forecast and replenishment is accelerated or moderated.

**Post-season clearance.** Slow-moving carryover stock is identified in September; promotion campaigns are launched through the Marketing Hub.

```
┌──────────────────────────────────────────────────────────────────────────┐
│        KSA TYRE DEMAND SEASONALITY — RIYADH SHOP EXAMPLE                 │
├──────────────────────────────────────────────────────────────────────────┤
│   % of                                                                   │
│ Annual ▲                                                                 │
│ Sales  │                          ████                                   │
│  15%   │                      ████████████                               │
│        │                  ████████████████                               │
│  10%   │              ████████████████████                               │
│        │          ████████████████████████████                           │
│   5%   │  ██████████████████████████████████████████████████████         │
│        │__________________________________________________________      │
│         J  F  M  A  M  J  J  A  S  O  N  D                               │
│                                                                          │
│        Peak: May-August (22-26% of annual sales)                         │
│        Hajj boost: +18-24% in the Hajj month                             │
│        Post-Hajj softening: Sept-Oct                                     │
└──────────────────────────────────────────────────────────────────────────┘
```

## 7. Total Tire Mile (TTM) Tracking

Total Tire Mile — the cumulative kilometres a specific tyre has driven on a specific vehicle — is a unique KPI in the tyre vertical. It serves three purposes:

**Warranty management.** Tyre warranties are mileage-bounded (typically 60,000-100,000 km depending on tyre tier). When a customer presents a warranty claim, the platform must know the current TTM for the specific tyre. SalisAuto's TTM tracking captures the install mileage at fitment, accumulates miles at each visit, and produces the warranty-eligibility status at any moment.

**Customer recommendation.** Tyres approaching end-of-warranty-mileage are flagged for proactive customer outreach: "Your tyres are at 78,000 km of the 80,000 km warranty — let's check the remaining tread and plan replacement."

**Margin analytics.** TTM data aggregated across many vehicles and many tyre brands produces tyre-life intelligence: which brand at which size on which vehicle class achieves what mileage. This intelligence informs the shop's purchasing decisions and the customer recommendations.

The TTM tracking workflow:

1. At tyre fitment, the platform records: vehicle, tyre brand/model/size/DOT code, position (LF/RF/LR/RR/spare), install mileage.
2. At every subsequent visit, the platform records the current mileage and computes per-tyre accumulated mileage.
3. The customer's vehicle record shows current TTM per tyre with warranty-status overlay.
4. The platform alerts the customer (and the shop) at configured TTM thresholds (e.g., 80% of warranty mileage).
5. Tyre removal events (rotation, replacement, transfer to spare) update the position tracking.

This is a feature that **no general workshop platform supports** and that gives the Tire vertical playbook a defensible differentiator.

## 8. Configuration Profile

The Tire/Quick-Lube vertical configuration activates ~30-38 modules — significantly leaner than the Fleet or Body Shop verticals.

**Mandatory modules (28):** Customer & Vehicle CRM, Vehicle Management, VIN Decoder, Job Cards (3-stage workflow), Workshop Calendar, Technician Management, Inventory (with tyre/lube categories), Parts Catalogue, Reorder Rules, ZATCA E-Invoicing, VAT Module, Zakat Module, Bilingual Accounting (10), HR with GOSI/Nitaqat, Roles & Permissions, Audit Log, Customer Portal, Customer Loyalty Program, Customer Reviews, Live Service Tracking (simplified), Marketing Hub, Multi-Location (for chains), Inventory Turn Analytics, Seasonal Forecasting, TTM Tracking, POS Module, MADA payment, ALPR integration.

**Recommended modules (10):** Mobile Technician App, Voice Commands, Customer Feedback (NPS), AI Service Advisor, Customer LTV Analysis, Customer Segmentation, A/B Testing, Marketing Automation, Predictive Maintenance AI (for service-due alerts), Document Management.

**Custom fields:**

- `tyre_brand`, `tyre_model`, `tyre_size`, `tyre_load_index`, `tyre_speed_rating`, `tyre_dot_code` (string)
- `tyre_position` (enum: LF / RF / LR / RR / Spare)
- `install_mileage` (integer)
- `current_ttm` (integer, computed)
- `warranty_mileage` (integer)
- `oil_grade`, `oil_brand` (string)
- `service_type` (enum: standard list of quick services)
- `bay_id` (foreign key)

**Workflow customisations:** 3-stage workflow as specified, license-plate-driven intake, pre-staging of parts, mandatory QC step.

**Dashboards exposed by default (8):** Today's Throughput (bay-by-bay), Inventory Turn (rolling 30 days), Stock-out Tracker, TTM Warranty Alerts, Customer Return Rate, Seasonal Forecast vs Actual, Top SKUs by Velocity, Margin by SKU Tier.

**Integrations activated:** ZATCA, MADA, Apple Pay / Google Pay, ALPR camera systems, supplier portals (Bridgestone Al-Awal, Michelin Naghi, Goodyear United), receipt printer integrations.

## 9. Sales Motion — Single-Call Close

The Tire/Quick-Lube sales cycle is **2-4 weeks for owner-operators** and 6-10 weeks for multi-location chains. The recommended motion:

**Owner-operator (single-location):**
- **Day 1:** 45-minute demo with the owner. Focus on the 3-stage workflow, inventory turn, ZATCA. Quote on the spot.
- **Day 2-7:** Owner reviews, asks follow-up questions, references one or two reference customers.
- **Day 7-14:** Signature, implementation kickoff.
- **Day 14-21:** Implementation (data import, training, go-live).

**Multi-location chain:**
- **Week 1-2:** Discovery with owner and operations manager.
- **Week 2-4:** Vertical demo, with focus on multi-location dashboards.
- **Week 4-8:** 1-location pilot (typically the chain's flagship location).
- **Week 8-10:** Pilot result, network-rollout proposal.
- **Week 10+:** Signature, phased rollout.

The single most important sales motion discipline is **don't over-engineer the demo**. The Tire/Quick-Lube buyer wants to see speed, simplicity, and clear ROI. A 90-minute demo loses this buyer; a 35-minute demo closes them.

## 10. Competitive Positioning

The Tire/Quick-Lube competitive set:

**vs Paper / Excel / WhatsApp.** Most independent shops still run on paper. The pitch is "you're losing 2-3 hours per day to admin and you don't even know what your inventory turn is." ROI is immediate and obvious.

**vs Generic POS systems (Foodics, Posrocket, etc.).** Some shops use restaurant-grade POS systems repurposed for tyre/lube. The pitch is "the restaurant POS doesn't know what a tyre warranty is. We do." Specifically the TTM and warranty management features are decisive.

**vs International specialised tyre platforms (TireGuru, ATD).** These have no KSA Arabic UX, no ZATCA, no MADA. SalisAuto wins on localisation alone.

**vs AutoLeap / Tekmetric.** These platforms are oriented to general repair shops; their workflow is too heavyweight for the 3-stage quick-service model. SalisAuto wins on workflow fit.

## 11. Practical Use Cases

### Use Case 1: 12-Location Quick-Lube Chain in Riyadh

A 12-location quick-lube chain in Riyadh, owner-managed, doing ~78,000 services per year. SalisAuto deployment configures the Tire/Quick-Lube vertical with multi-location inventory and the consolidated chain dashboard. **Results:** average service cycle time down 18% (12 min from 14.6 min), inventory turn up to 8.4 from 5.1, customer return rate up 22%. **ARR:** SAR 312,000 plus SAR 65,000 implementation.

### Use Case 2: Independent Tyre Shop in Jeddah Coastal Climate

A single-location tyre shop in Jeddah with strong corner-shop reputation but limited inventory analytics. Pain: 14-18% summer-peak stock-outs hurting customer relationships. SalisAuto deployment focuses on seasonal forecasting and supplier order automation. **Results:** stock-out rate to 3% during summer peak, customer-NPS up 28 points, revenue per customer up 11%. **ARR:** SAR 32,000 plus SAR 8,000 implementation.

### Use Case 3: Bridgestone-Affiliated Chain Network

A 24-location Bridgestone-affiliated chain in central KSA. SalisAuto deployment integrates with the Al-Awal Tyres supplier portal for direct ordering. **Results:** chain-wide inventory turn up 32%, dead stock down 51%, working capital freed SAR 4.2 million. **ARR:** SAR 480,000 plus SAR 145,000 implementation.

### Use Case 4: Q8 Express Quick-Lube Service Centre

A franchise location of Q8 Express. SalisAuto deployment configures the workflow to match Q8's brand standards and integrates with Q8's central reporting. **Results:** location performance dashboards visible to franchise and franchisor; service consistency improved measurably. **ARR:** SAR 24,000 per location.

### Use Case 5: Single Owner-Operator Migrating from Paper

An owner-operator running a 2-bay quick-lube shop in Dammam on paper job cards. SalisAuto deployment is the basic configuration; implementation in 7 days; training in 2 days. **Results:** ZATCA compliance achieved (previously a risk area), customer-portal-driven repeat-visit rate up 32%, daily admin time down from 2 hours to 25 minutes. **ARR:** SAR 18,000 plus SAR 4,500 implementation.

## 12. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md`
- `theme_02_vertical_plays/01_fleet_management_vertical.md` — fleets visit tyre/lube shops
- `theme_02_vertical_plays/07_mobile_service_roadside_vertical.md`
- `_TOPIC_FULL/06_modules_catalogue.md` — inventory, POS module references
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — ZATCA
- `_TOPIC_FULL/21_customer_experience_features.md` — Loyalty Program

## 13. Sources & Further Reading

- `_ORGANIZED/product_features/feature_catalog.md`
- `_ORGANIZED/business/market_audience_and_competition.md`
- Bridgestone KSA — Al-Awal Tyres distribution
- Michelin KSA — Mohamed Yousuf Naghi Motors
- Goodyear KSA — United Tyre Group
- KSA seasonal climate data — Saudi General Authority of Meteorology
- Hajj timing reference — Umm al-Qura calendar

## 14. Audiences

- **Tire/Quick-Lube vertical sales specialists** (highest-velocity segment)
- **Owner-operators** — primary buyer
- **Chain operations managers** — secondary buyer for chains
- **Tyre brand distribution partners** (Al-Awal, Naghi, United Tyre) — channel partners
- **Implementation consultants** — apply the lean vertical configuration
- **CSMs** — manage the inventory turn KPI motion
- **Marketing** — produces vertical assets
- **Partner team** — manages tyre supplier partnerships
