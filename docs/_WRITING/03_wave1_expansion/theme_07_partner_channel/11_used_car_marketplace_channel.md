# Used-Car Marketplace Channel — Syarah, Dubizzle Motors, Hatla2ee Partnerships, Lead Exchange, Vehicle-History Integration

> **Theme 7 sub-topic.** The Saudi used-car market is a structurally large, fragmented, and rapidly-digitising customer-acquisition surface for an automotive after-sales platform. The principal digital marketplaces — Syarah (the dominant Saudi-origin used-car e-commerce platform with end-to-end inspection, purchase, financing, delivery), Dubizzle Motors (the regional classifieds platform spun out of the OLX/Dubizzle network, with a Saudi-localised used-vehicle catalogue), Hatla2ee (the pan-Arab vehicle classifieds platform with strong Egyptian and Saudi penetration), and adjacent players (Motory, Carswitch, Haraj's automotive section) — collectively process millions of vehicle-shopping sessions monthly and operate as a high-intent customer-acquisition channel for SalisAuto's pre-purchase-inspection, post-purchase-service, and vehicle-history-report products. The channel construct couples lead-exchange relationships (marketplace customer requests vehicle inspection; SalisAuto network fulfils; lead converted to recurring service customer), data-sharing on vehicle history (marketplace surfaces SalisAuto-sourced vehicle-history reports as listing-credibility signals), and joint go-to-market on warranty and roadside-assistance bundles.

---

## Executive Summary

The used-car marketplace channel is one of the highest-leverage customer-acquisition surfaces in the SalisAuto channel mix because the customer state at the moment of engagement — actively considering or having just completed a vehicle purchase — is perfectly aligned with the SalisAuto product set (pre-purchase inspection, vehicle-history report, post-purchase service plan, warranty, roadside, financing). The Saudi used-car market processes approximately 2.5-3 million transactions annually (vs ~750k new-vehicle transactions), and the digital share of the used-car transaction funnel has grown from ~8% in 2018 to ~35% in 2025. Syarah, the dominant local platform, has built end-to-end inspection-purchase-delivery operations that directly compete with and partially complement SalisAuto's offering. Dubizzle Motors operates a classifieds model where buyers and sellers transact directly, with inspection, history, financing, and warranty as third-party-supplied value-adds — a structurally favourable pattern for a SalisAuto partnership. Hatla2ee occupies an intermediate position. The channel architecture comprises five integration tracks: lead-exchange (marketplace surfaces SalisAuto inspection-request flow; SalisAuto fulfils and reciprocates with listing-credibility signals), vehicle-history-report distribution (SalisAuto-generated reports surface on marketplace listings as paid or sponsored content), pre-purchase-inspection fulfilment (SalisAuto operates as the in-platform inspection provider), post-purchase service-plan attach (marketplace offers SalisAuto-branded service plans at checkout), and data-sharing for vehicle valuation and condition-scoring (marketplace consumes SalisAuto's history-and-condition data feed for listing enrichment). This document maps the marketplace landscape, the partnership constructs, the commercial economics, the integration architecture, the conflict-and-coopetition dynamics with Syarah's vertically-integrated model, and the operational considerations for scaling the channel.

---

## Table of Contents

1. Saudi Used-Car Marketplace Landscape
2. Syarah Partnership Construct
3. Dubizzle Motors Partnership Construct
4. Hatla2ee and Long-Tail Marketplaces
5. Vehicle-History-Report Integration Architecture
6. Pre-Purchase Inspection Fulfilment Operations
7. Commercial Economics and Channel P&L
8. Use Cases — Marketplace Channel in Practice
9. Related Topics and Adjacent Documents
10. Sources
11. Audiences

---

## 1. Saudi Used-Car Marketplace Landscape

The Saudi used-car market is structurally larger than the new-vehicle market in transaction count (approximately 3-4x by units) and is undergoing a sustained digital-share migration. Vehicle ownership in Saudi Arabia (approximately 15 million registered vehicles) supports a continuous secondary-market flow, and the cultural pattern of mid-tenure vehicle replacement (typical Saudi household replaces personal vehicle on 3-5 year cycle rather than the 7-10 year cycle typical of mature markets) keeps the used-car transaction volume high.

**The marketplace landscape segments into four operational categories:**

| Category | Examples | Model | Volume share | Inspection / value-add posture |
|---|---|---|---|---|
| Vertically-integrated e-commerce | Syarah | Inspect-buy-deliver-warranty in one flow | ~15% of digital share | Owns inspection in-house; partnership opportunity is in components |
| Classifieds | Dubizzle Motors, Haraj | Buyer-seller direct; platform monetises listings | ~55% of digital share | Inspection is third-party; perfect partnership fit |
| Regional pan-Arab classifieds | Hatla2ee, Motory | Regional inventory, Saudi-localised | ~15% of digital share | Mixed — opportunity for inspection partnership |
| OEM and dealer-network sites | OEM certified-pre-owned programmes | OEM-curated CPO inventory | ~15% of digital share | OEM-owned inspection; limited third-party fit |

The strategic implication for SalisAuto is that the classifieds segment (Dubizzle Motors, Haraj, regional sites) is the highest-volume and most-structurally-favourable partnership target. The vertically-integrated Syarah model is harder to integrate with at the inspection layer (Syarah does this in-house) but admits partnership at adjacent layers (post-purchase service, warranty, financing intermediation).

**Market sizing — addressable inspection volume:** approximately 1 million used-vehicle transactions annually flow through digital marketplaces (35% digital share of 3M transactions). If 25% of those transactions involve a third-party pre-purchase inspection (current penetration is lower but growing), and the SalisAuto-network share of inspection capacity is 15-30% achievable over a 3-year ramp, then the addressable inspection-volume opportunity is approximately 35,000-75,000 inspections annually, with average revenue per inspection of SAR 250-400. Channel revenue potential is therefore SAR 9M-30M annually from inspection alone, plus the downstream service-plan, warranty, and recurring-service attach revenue (which is typically 5-10x the inspection revenue over a 3-year customer-lifetime window).

## 2. Syarah Partnership Construct

Syarah is the dominant Saudi-origin used-car e-commerce platform, founded in Riyadh and operating an end-to-end inspect-buy-deliver model where the platform takes title of the vehicle, conducts in-house inspection, lists for sale, processes the transaction, arranges financing (often through Sharia-compliant bank partnerships), and delivers the vehicle to the buyer. Syarah operates inspection centres across the major Saudi cities and has built a 200-point inspection report as a core listing-credibility asset.

**The Syarah partnership architecture for SalisAuto is layered:**

- **Adjacent layer 1 — Post-purchase service plan attach.** Syarah offers buyers an optional post-purchase service plan at checkout. SalisAuto operates as the service-plan fulfilment partner: customer subscribes to the plan, SalisAuto's workshop network fulfils the recurring service, Syarah receives a referral fee per subscription.
- **Adjacent layer 2 — Extended-warranty fulfilment.** Syarah offers an extended-warranty product on used-vehicle purchases. SalisAuto's workshop network is the claims-fulfilment infrastructure, with Syarah retaining the underwriting relationship.
- **Adjacent layer 3 — Roadside-assistance bundle.** Syarah offers roadside-assistance as part of the post-purchase bundle; SalisAuto's partnership with Najm/Tawuniya/Bupa Roadside (see document 14) supplies the fulfilment.
- **Adjacent layer 4 — Financing intermediation.** Where Syarah's bank-partner offer is uncompetitive or unavailable, SalisAuto's bank-financing-channel (see document 10) is offered as a fallback.
- **Constrained layer — Inspection.** Syarah's in-house inspection capacity is not directly displaceable; the only partnership angle is overflow capacity (when Syarah's inspection centres are at capacity, SalisAuto network handles overflow on a per-inspection basis).

```
SYARAH PARTNERSHIP STACK
+--------------------------------------------------+
|                  SYARAH BUYER                     |
+--------------------------------------------------+
| Checkout flow                                     |
|  - Vehicle purchase                               |
|  - Optional: post-purchase service plan (SalisAuto)
|  - Optional: extended warranty (SalisAuto fulfils)
|  - Optional: roadside assist (SalisAuto-routed)   |
|  - Optional: financing (Syarah primary, Salis backup)
+--------------------------------------------------+
| Post-purchase customer relationship               |
| (Syarah owns brand; SalisAuto fulfils service)    |
+--------------------------------------------------+
```

The Syarah partnership is structurally smaller in unit volume than the classifieds partnerships (Syarah's transaction volume is ~150k vehicles annually; Dubizzle's is ~700k listings annually) but is higher in revenue-per-customer and brand-credibility.

## 3. Dubizzle Motors Partnership Construct

Dubizzle Motors operates the leading classifieds-model used-vehicle platform in Saudi Arabia, with a deep buyer-seller marketplace and a growing ecosystem of value-added services around the core listing-and-search experience. Dubizzle's commercial model monetises listings (paid-listing upgrades, dealer-account subscriptions, lead-generation packages) and increasingly value-added services (inspection, history reports, warranty, financing).

**The Dubizzle Motors partnership construct is comprehensive and high-leverage:**

| Integration | Description | Customer journey |
|---|---|---|
| In-listing inspection request | Buyer requests pre-purchase inspection from listing; SalisAuto fulfils | Buyer clicks "Request inspection" → SalisAuto schedules → inspection completed → report delivered → buyer decides |
| Vehicle-history report attach | SalisAuto-generated history report is purchasable as listing add-on | Seller pays for history report → boosts listing credibility → improves sell-through |
| Sponsored "Inspected by SalisAuto" badge | Sellers can pay to highlight that vehicle has been independently inspected | Badge appears in search results → click-through rate uplift |
| Post-transaction service plan | Buyer offered service plan at transaction conclusion | Buyer accepts → SalisAuto network fulfils |
| Roadside-assistance bundle | Buyer offered roadside assistance | Standard fulfilment |
| Dealer-tier integration | Dubizzle's dealer-account customers offered bulk inspection and history report packages | Dealer subscribes → integrated workflow |

The Dubizzle Motors model is a true partnership rather than a vertically-integrated competitor — Dubizzle has no incentive to build inspection capacity in-house because their business model is listing-monetisation, not transaction-margin. This makes the partnership commercially well-aligned.

**Operational integration architecture (Dubizzle Motors):**

```
DUBIZZLE PARTNERSHIP DATA FLOW
+-------------+      +------------------+      +----------------+
| Dubizzle    |----->| SalisAuto        |----->| Workshop in    |
| listing     |      | Inspection API   |      | network        |
+-------------+      +------------------+      +----------------+
       ^                     |                         |
       |                     v                         v
       |             +------------------+      +----------------+
       |             | Inspection       |      | Inspection     |
       |             | scheduled        |      | completed      |
       |             +------------------+      +----------------+
       |                                              |
       |             +------------------+              |
       +-------------| Report delivered |<-------------+
                     | to buyer +       |
                     | listing badge    |
                     +------------------+
```

## 4. Hatla2ee and Long-Tail Marketplaces

Hatla2ee is a pan-Arab vehicle classifieds platform with strong penetration in Egypt and a growing Saudi presence. The Hatla2ee partnership construct mirrors the Dubizzle Motors model at smaller scale, with the additional complexity of regional-localisation (Hatla2ee's Saudi-specific inventory needs to be separated from the broader pan-Arab catalogue for inspection-fulfilment purposes).

**Other long-tail marketplaces in SalisAuto's partnership pipeline:**

- **Haraj** — Saudi-origin general-purpose classifieds platform with a large vehicle-listings section. High volume, low transaction-quality (significant share of informal seller-to-seller transactions where formal inspection is unusual). Partnership opportunity exists but is operationally noisy.
- **Motory** — Smaller Saudi used-car platform; partnership at scale of pilot.
- **Carswitch** — Originally UAE-focused; limited Saudi presence.
- **Open Sooq** — Pan-Arab classifieds; small Saudi automotive section.

The strategic approach for the long-tail is to standardise the partnership SDK (an inspection-request API, a history-report API, a service-plan attach API) and offer it as a self-serve integration to any marketplace meeting minimum-volume thresholds.

## 5. Vehicle-History-Report Integration Architecture

The vehicle-history report is the canonical data product that flows through every marketplace partnership. SalisAuto's vehicle-history-report content is sourced from:

| Data source | Information | Availability |
|---|---|---|
| SalisAuto workshop-network service history | Every service event on vehicles serviced in the SalisAuto network | Direct from internal database |
| Najm accident records | Reported accident events through Najm | Partnership integration (see document 14) |
| Mojaz periodic-inspection records | Mandatory annual technical inspection records | Public-data API; some access agreements required |
| MOI traffic-violation history (anonymised) | Aggregate driving-behaviour signals | Limited availability; partnership-specific |
| OEM service history (where partner OEMs share) | Manufacturer-side service events | Selected OEM partnerships |
| Telematics-derived driving data (where telematics-equipped) | Mileage, harsh-driving incidents | From telematics partners (see document 12) |

The composite history report contains a vehicle-identification section, an ownership-history summary (number of prior owners, transfer history), a service-event timeline (chronological list of service and repair events with workshop and date), an accident-event summary, an inspection-record summary, a derived condition-and-reliability score, and a buyer-recommended-actions section.

**Report distribution channels:** the report is monetised through three channels: (a) marketplace-listing attach (seller pays to include report in listing), (b) buyer-request (buyer pays to retrieve report on a specific vehicle), and (c) bundled-with-inspection (free with paid pre-purchase inspection).

**Pricing posture:** SAR 89-149 for a standalone history report; included free in any paid pre-purchase inspection (SAR 250-400).

## 6. Pre-Purchase Inspection Fulfilment Operations

The pre-purchase inspection is the operational backbone of the marketplace partnership. Operational specifications:

- **Inspection coverage:** 120-point inspection covering exterior, interior, mechanical, electrical, drivetrain, safety, and undercarriage categories.
- **Inspection duration:** approximately 60-90 minutes including diagnostic-scan.
- **Inspection-report delivery:** digital report delivered within 2-4 hours of inspection completion, with photographs, diagnostic-scan results, and a clear go/no-go recommendation.
- **Pricing:** SAR 250-400 depending on vehicle category and inspection depth.
- **Network capacity:** initially 80-120 inspections/day across the SalisAuto network; scaling to 400-600 inspections/day by year 3.
- **Geographic coverage:** prioritising Riyadh, Jeddah, Dammam metropolitan areas where 75% of marketplace transaction volume concentrates.

The inspection-fulfilment workflow integrates with the marketplace customer journey through API-mediated scheduling, with mobile-inspection capacity (technician travels to seller's location) available as a premium-tier option for SAR 100-150 surcharge.

## 7. Commercial Economics and Channel P&L

The marketplace channel economics combine direct-revenue (per-inspection, per-history-report, per-service-plan-attach) and downstream-revenue (recurring-service revenue from customers acquired through the channel).

| Revenue line | Per-transaction | Volume (Y3 target) | Annual revenue |
|---|---|---|---|
| Pre-purchase inspection | SAR 300 avg | 60,000 inspections | SAR 18M |
| Vehicle-history report standalone | SAR 120 avg | 80,000 reports | SAR 9.6M |
| Sponsored badge / listing add-on | SAR 50 avg | 40,000 listings | SAR 2M |
| Post-purchase service plan attach (Y1 revenue) | SAR 800 avg | 18,000 attaches | SAR 14.4M |
| Extended-warranty referral | SAR 200 referral | 15,000 attaches | SAR 3M |
| **Direct channel revenue (Y3)** | | | **SAR 47M** |
| Downstream service revenue (Y3, cohort effect) | | | SAR 35-65M |

**Channel margin profile:** inspection gross margin 45-55% (technician labour is the dominant cost), history-report gross margin 75-85% (predominantly data-cost, low marginal), service-plan attach gross margin 25-35% (workshop service-delivery is the cost base).

**Marketplace-partner economics:** revenue share to marketplace partners typically 15-25% of direct revenue depending on partner-specific deal terms.

## 8. Use Cases — Marketplace Channel in Practice

**Use Case A: Dubizzle buyer requests pre-purchase inspection on a 2020 Toyota Land Cruiser listed in Jeddah by a private seller.** Buyer clicks the in-listing "Request SalisAuto inspection" button, selects a preferred inspection date, and pays SAR 350. SalisAuto's scheduling engine routes the inspection to a partner workshop in Jeddah; the seller is notified and confirms availability. Inspection is performed; the 120-point report identifies three issues (worn brake pads, suspension bushing wear, minor coolant seepage) with cost-to-repair estimates. Buyer receives report, uses findings to negotiate SAR 4,500 off the listing price, completes purchase, and accepts a 12-month service plan at SAR 1,800.

**Use Case B: Syarah customer purchases an inspected vehicle and accepts the SalisAuto-fulfilled post-purchase service plan.** Buyer purchases a 2021 Hyundai Sonata from Syarah for SAR 65,000 with Syarah-provided inspection and 6-month warranty. At checkout, buyer is offered a 24-month SalisAuto service-and-maintenance plan at SAR 4,200; buyer accepts. Customer is enrolled in SalisAuto's service-plan customer base; service events are fulfilled through SalisAuto workshop network; Syarah receives a referral fee of SAR 320.

**Use Case C: Hatla2ee dealer-account customer subscribes to bulk inspection package for their used-car inventory.** A mid-sized Riyadh used-car dealer with 40-vehicle inventory subscribes to a SalisAuto bulk-inspection package: every vehicle in their inventory is inspected at SAR 200/vehicle (volume discount), inspection badge appears on all their Hatla2ee listings, and history reports are auto-attached. Dealer reports 22% sell-through improvement on inspected listings vs uninspected; the inspection-cost-per-vehicle is recovered within the first sale cycle.

## 9. Related Topics and Adjacent Documents

- Document 12 (Telematics Partner Integrations) — telematics data feeds enrich the vehicle-history product.
- Document 13 (Fuel-Card Partnerships) — adjacent fleet-channel sourcing.
- Document 14 (Roadside-Assistance Partnerships) — bundling roadside in marketplace post-purchase offers.
- Theme 04 (Vehicle Data Strategy) — the data-layer that powers history reports.
- Theme 06 (Workshop Network Scaling) — inspection fulfilment capacity.

## 10. Sources

- Syarah corporate profile and product documentation (public).
- Dubizzle Motors Saudi Arabia platform observations.
- Hatla2ee marketplace platform analysis.
- Saudi General Authority for Statistics (GASTAT) — vehicle registration and transfer statistics.
- Saudi Central Bank (SAMA) — used-vehicle financing market data.
- Mojaz periodic-inspection authority documentation.
- Najm Insurance Services — accident-data partnership models.
- Industry research on KSA used-vehicle digital market migration.

## 11. Audiences

| Audience | Use of this document |
|---|---|
| Partnership / BD leadership | Channel architecture, partner-by-partner construct |
| Product leadership | Inspection and history-report integration architecture |
| Commercial / Finance | Channel P&L, revenue-share economics |
| Operations | Inspection-fulfilment network capacity planning |
| Marketing | Co-marketing and channel-attribution models |
| Data / Engineering | API integration and data-feed architecture |
