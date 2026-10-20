# Equipment Vendor Partnerships — Snap-on, Mac Tools, Bosch, Hella Gutmann, Launch, and the Diagnostic Equipment Ecosystem

> **Theme 7 sub-topic.** Equipment vendor partnerships are the integration channel that converts SalisAuto from a software platform into the operating environment of the modern workshop. Snap-on, Mac Tools, Robert Bosch, Hella Gutmann, Launch and the broader diagnostic-and-tooling vendor ecosystem each control deeply embedded customer relationships, branded service-bay equipment, and proprietary data formats that a workshop platform must integrate against to deliver on its operational promise. This document codifies the partnership constructs, the integration architectures, the co-selling models, the equipment-leasing-finance arrangements, and the sample agreement structures that govern the equipment vendor channel.

---

## Executive Summary

The diagnostic-equipment, tooling, and workshop-equipment vendor universe represents both a critical integration surface and an underdeveloped GTM channel for SalisAuto. The major vendors fall into four categories: diagnostic equipment specialists (Bosch ESI[tronic], Hella Gutmann mega macs, Launch X-431, Autel MaxiSys, Snap-on Solus/Verus diagnostic platforms), hand-tool and shop-equipment brands (Snap-on tools, Mac Tools, Matco, Cornwell), heavy workshop equipment (Hofmann wheel alignment, John Bean tyre equipment, Hunter Engineering alignment, Bendpak lifts), and consumables and chemical vendors (3M, Sika, Henkel, Würth). Each category demands distinct partnership constructs: deep technical integration for diagnostic vendors, co-selling agreements for hand-tool and shop-equipment vendors, channel-finance integration for heavy equipment, and category-marketplace inclusion for consumables. The economic logic for SalisAuto is that workshops do not buy a platform in isolation — they buy a workshop transformation, and equipment vendors are typically already on-site, financially aligned, and in conversation with the workshop owner. A SalisAuto-and-Bosch joint sales motion converts faster than a SalisAuto-only sale; a Snap-on-financed equipment package that includes a SalisAuto subscription enters the workshop on Snap-on's terms; a Launch diagnostic integration surfaces real-time diagnostic data into the SalisAuto job-card workflow with measurable workflow-efficiency gain. The economic models span integration partnerships (free, mutual technical commitment), co-selling agreements (revenue-share, typically 10-20% to channel), equipment-leasing-bundled sales (SalisAuto subscription rolled into equipment-leasing facility, paid monthly across 36-60 months), and category-marketplace inclusion (Bosch parts catalogue, Hella parts catalogue surfaced inside SalisAuto's B2B parts marketplace). This document codifies all four constructs and the partnership structures that govern them.

---

## Table of Contents

1. The Equipment Vendor Ecosystem — Mapping the Landscape
2. Diagnostic Equipment Specialists — Bosch, Hella, Launch, Autel, Snap-on Diagnostics
3. Hand-Tool and Shop-Equipment Brands — Snap-on, Mac Tools, Matco
4. Heavy Workshop Equipment — Lifts, Alignment, Tyre Equipment
5. Integration Partnership Architecture
6. Co-Selling Models and Equipment-Leasing Finance
7. Sample Equipment Vendor Partnership Term Sheet
8. Use Cases — How Equipment Partnerships Compound
9. Related Topics and Adjacent Documents
10. Sources
11. Audiences

---

## 1. The Equipment Vendor Ecosystem — Mapping the Landscape

The workshop equipment universe is a layered ecosystem in which different vendors operate with different commercial models, different customer relationships, and different data postures. Understanding the layers is the prerequisite to designing partnership constructs that fit each.

```
┌─────────────────────────────────────────────────────────────────┐
│   WORKSHOP EQUIPMENT VENDOR ECOSYSTEM — Categories & Layers     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  LAYER 1: DIAGNOSTIC PLATFORMS                                  │
│  ─────────────────────────                                      │
│  Bosch ESI[tronic] / KTS                                        │
│  Hella Gutmann mega macs                                        │
│  Launch X-431 PRO                                               │
│  Autel MaxiSys Ultra                                            │
│  Snap-on Solus / Verus / Zeus                                   │
│  Texa IDC5 / Axone                                              │
│                                                                 │
│  Integration target: structured diagnostic data into job card  │
│                                                                 │
│  LAYER 2: HAND TOOLS & SHOP EQUIPMENT                           │
│  ──────────────────────────                                     │
│  Snap-on (mobile tool truck model)                              │
│  Mac Tools (Stanley Black & Decker)                             │
│  Matco Tools                                                    │
│  Cornwell                                                       │
│  Würth (chemicals and consumables)                              │
│                                                                 │
│  Integration target: tool inventory, calibration tracking      │
│                                                                 │
│  LAYER 3: HEAVY WORKSHOP EQUIPMENT                              │
│  ──────────────────────────                                     │
│  Hofmann wheel alignment / balancing                            │
│  Hunter Engineering alignment                                   │
│  John Bean (Snap-on group) tyre equipment                       │
│  Bendpak / Mohawk lifts                                         │
│  Stertil-Koni heavy lifts                                       │
│  CEMB balancing                                                 │
│                                                                 │
│  Integration target: equipment status, calibration, output data│
│                                                                 │
│  LAYER 4: CONSUMABLES & CHEMICALS                               │
│  ──────────────────────────                                     │
│  3M (automotive aftermarket)                                    │
│  Sika (auto adhesives)                                          │
│  Henkel (Loctite, Teroson)                                      │
│  Würth (broad consumables)                                      │
│  Wynn's, Liqui Moly (fluids)                                    │
│                                                                 │
│  Integration target: parts marketplace catalogue inclusion     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

The KSA-and-GCC distribution layer adds another dimension: most of these vendors operate through regional distributors (Bosch Saudi Arabia through Bosch Middle East and via Juffali/Al-Naghi for parts; Hella through Modern Equipment Trading; Launch through Saudi diagnostic equipment distributors; Snap-on through the Snap-on Industrial Brands distribution arrangement). SalisAuto's partnership engagement must address both the global product principal and the regional distribution principal for each vendor.

## 2. Diagnostic Equipment Specialists — Bosch, Hella, Launch, Autel, Snap-on Diagnostics

Diagnostic platforms are the most strategically important integration surface. The workshop's diagnostic tester is the primary source of fault codes, diagnostic data, vehicle identification, and parameter readings — and this data feeds directly into the job-card workflow that SalisAuto orchestrates. A SalisAuto-and-diagnostic-vendor integration converts diagnostic outputs into structured job-card line items, eliminates manual transcription, and provides defensible documentation for both customer billing and warranty claims.

### 2.1 Robert Bosch — ESI[tronic] and KTS Series

Bosch is the global gravitational centre of automotive diagnostics with a long-standing OEM relationship across the German manufacturers (BMW, Mercedes, VW group, Audi, Porsche) and broad coverage of European and Asian vehicles. The ESI[tronic] software platform paired with KTS hardware testers is the workshop-standard for European-vehicle service across the Kingdom.

Partnership constructs:

**Integration partnership** — SalisAuto integrates with Bosch ESI[tronic] via Bosch's Workshop Integration Platform (the documented Bosch partnership programme for software developers). Integration delivers: VIN-decoded vehicle identification piped into SalisAuto job cards; fault code lists with Bosch-curated descriptions and service procedures; recommended parts surfaced into the SalisAuto B2B marketplace with Bosch-OE parts featured.

**Bosch Diagnostics Reseller / Endorsed Software** — once integration is in place, SalisAuto can pursue Bosch's Endorsed Software programme, which grants SalisAuto visibility in Bosch's authorised dealer materials, the Bosch Workshop Equipment catalogue, and inclusion in Bosch-organised workshop training events.

**Co-selling agreement** — Bosch sells diagnostic equipment to workshops constantly; bundling a SalisAuto subscription into Bosch's equipment offering at a referral-fee or revenue-share basis is a natural construct. Typical referral economics: 10-15% of first-year SalisAuto subscription revenue paid to Bosch on referrals that convert.

### 2.2 Hella Gutmann — mega macs

Hella Gutmann is a strong second to Bosch in European vehicle coverage with particular strength in independent workshops. The mega macs line is widely deployed across the GCC. Hella is part of Hella KGaA Hueck & Co (now subsidiary of Faurecia/Forvia), and its workshop solutions division has invested heavily in integration architecture (the Asanetwork standard, which is the underlying connectivity layer for German-market workshop systems).

Partnership constructs largely mirror Bosch: integration via Asanetwork or Hella's native API, endorsed-software programme, co-selling. The strategic differentiation is Asanetwork — supporting Asanetwork as an integration standard gives SalisAuto a single integration surface across multiple Asanetwork-supporting vendors (Hella, Bosch, certain Texa products).

### 2.3 Launch X-431

Launch is the leading Chinese-origin diagnostic equipment brand with strong global coverage and a price-point materially below Bosch and Hella. Launch is dominant in the independent workshop and smaller-shop segment in the GCC. Launch's Asian-vehicle coverage (particularly Korean, Chinese, Japanese) is industry-leading.

Partnership constructs are operationally similar to Bosch and Hella but with somewhat different economics — Launch's regional distribution is more fragmented and the partner economics tend toward distributor-level deals rather than principal-level deals. SalisAuto's Launch partnership will likely run through the Saudi distributor with principal-level engagement only at strategic-tier scale.

### 2.4 Autel — MaxiSys Series

Autel is positioned similarly to Launch (Chinese-origin, strong global penetration, competitive pricing) with strong adoption in the GCC and a comprehensive vehicle coverage portfolio. Autel's integration story is at an earlier stage than Bosch or Hella — the partnership opportunity is correspondingly larger because the integration playbook is being defined.

### 2.5 Snap-on Diagnostics

Snap-on's diagnostic line (Solus, Verus, Zeus) operates more vertically integrated into Snap-on's broader workshop relationship (mobile tool trucks, equipment, financing). The partnership construct is consequently distinct: rather than a software-integration first model, the Snap-on construct is co-selling and equipment-financing bundling first, with integration as a secondary outcome.

### 2.6 Diagnostic Integration Economics

| Vendor | Integration approach | Co-sell construct | Year-1 priority |
|---|---|---|---|
| Bosch | Workshop Integration Platform | Endorsed software + referral 10-15% | High |
| Hella Gutmann | Asanetwork + native API | Endorsed software + referral 10-15% | High |
| Launch | Native API via distributor | Distributor co-marketing | Medium |
| Autel | Native API via principal | Principal co-marketing | Medium |
| Snap-on Diagnostics | Snap-on Cloud integration | Equipment-leasing bundle | Medium-High |
| Texa | Asanetwork + native API | Distributor co-marketing | Low |

## 3. Hand-Tool and Shop-Equipment Brands — Snap-on, Mac Tools, Matco

Hand-tool brands operate distinctively from diagnostic vendors. Snap-on's iconic mobile tool truck model — where Snap-on franchisees visit workshops weekly with a mobile inventory — is a unique GTM construct that puts a Snap-on representative inside the workshop every week with a financing relationship in place. Mac Tools (owned by Stanley Black & Decker) operates a similar model. Matco (owned by Fortive) likewise.

The strategic relevance to SalisAuto:

**Embedded weekly presence.** A Snap-on franchisee at a customer workshop has a level of routine access SalisAuto's sales reps cannot afford to replicate. A Snap-on franchisee mentioning SalisAuto's platform during a routine tool-truck visit converts a meaningful share of conversations into pipeline.

**Financing relationship.** Snap-on, Mac Tools, and Matco all extend revolving credit to workshop owners for tool purchases. The credit relationship is operationally easier to extend to include SalisAuto subscription costs (e.g., a 36-month payment plan that bundles a tool purchase, a diagnostic device, and 36 months of SalisAuto subscription) than for SalisAuto to extend credit independently. The combined package is more attractive to a small-workshop owner than either individually.

**Tool calibration and inventory.** SalisAuto's platform can track tool inventory, calibration schedules, and tool-related cost-recovery on customer jobs. This is a real differentiated feature for workshops that take pride in their tooling discipline (Snap-on customers in particular). A native Snap-on or Mac Tools integration that pulls tool-purchase data into SalisAuto's tool-inventory module is a high-value, low-friction integration.

Partnership constructs:

**Co-selling agreement** — formal channel agreement where Snap-on franchisees can introduce SalisAuto to workshops and earn a finder's fee on conversions. Typical economics: 8-12% of first-year SalisAuto ARR paid as a one-time finder's fee.

**Equipment-leasing bundle** — Snap-on extends a 36-60 month payment plan that bundles equipment + financing + SalisAuto subscription. SalisAuto receives the subscription value upfront (or net-30) from a Snap-on financing entity; Snap-on collects monthly from the workshop. SalisAuto and Snap-on split the financing margin per a negotiated rate.

**Tool-data integration** — SalisAuto receives tool-purchase and calibration data from Snap-on/Mac Tools systems via a documented API, surfaces it in SalisAuto's tool inventory module.

## 4. Heavy Workshop Equipment — Lifts, Alignment, Tyre Equipment

Heavy workshop equipment (lifts, wheel-alignment systems, tyre-changers, balancers, brake testers, dynamometers) is high-capex equipment typically procured by workshop owners through equipment dealers and often financed across 5-7 years. The major brands — Hunter Engineering, Hofmann, John Bean (Snap-on group), Bendpak, Stertil-Koni, CEMB, Beissbarth — all have GCC distribution partners and regional service operations.

The SalisAuto integration logic for heavy equipment is:

**Equipment status integration** — Modern lifts and alignment systems generate telemetry (cycle counts, calibration intervals, fault codes). SalisAuto can ingest this telemetry to surface equipment-maintenance schedules in the workshop's daily ops view, prevent equipment-related downtime, and forecast equipment replacement cycles.

**Alignment-result integration** — Wheel alignment systems generate detailed before-and-after data per service. Integrating this into SalisAuto's job card delivers structured documentation of work performed (defensible against customer disputes), supports warranty claims, and feeds quality analytics.

**Equipment-financing channel** — Heavy equipment is almost always financed. SalisAuto's subscription can be bundled into the equipment financing facility — an arrangement that meaningfully changes the small-workshop purchase decision (the marginal cost of adding SalisAuto's subscription to a SAR 250,000 equipment financing is small and is amortised across 60 months).

**Equipment-leasing-as-a-service** — A more ambitious construct: SalisAuto partners with equipment dealers and a financing entity (a regional bank or a fleet-leasing company) to offer "Workshop-in-a-Box" — equipment + platform + financing as a single monthly subscription. This is a structural Year-2+ construct, not Year-1.

| Equipment category | Major brands (KSA presence) | Primary integration | Channel construct |
|---|---|---|---|
| Wheel alignment | Hunter, Hofmann, John Bean | Alignment-result data into job card | Endorsed software + dealer co-sell |
| Tyre equipment | Hofmann, John Bean, Corghi, CEMB | Wheel-balance and tyre-change records | Endorsed software + dealer co-sell |
| Vehicle lifts | Bendpak, Stertil-Koni, Mohawk | Equipment status, calibration | Light integration |
| Brake testers | MAHA, Bosch | Test results into job card | Endorsed software |
| Body-shop equipment | Car-O-Liner, Celette | Body-pull data, measurement | Light integration |

## 5. Integration Partnership Architecture

A common integration architecture across equipment-vendor partnerships standardises the technical work and shortens the integration cycle per new vendor. SalisAuto operates a documented Equipment Integration Architecture:

```
┌───────────────────────────────────────────────────────────────┐
│   SALISAUTO EQUIPMENT INTEGRATION ARCHITECTURE                │
├───────────────────────────────────────────────────────────────┤
│                                                               │
│  WORKSHOP-EQUIPMENT LAYER                                     │
│  ─────────────────────────                                    │
│  Bosch KTS  Hella mega   Launch    Hunter     Bendpak         │
│  ESI[tronic] macs        X-431     alignment  lift            │
│       │         │          │          │          │            │
│       ▼         ▼          ▼          ▼          ▼            │
│  ┌────────────────────────────────────────────────────┐       │
│  │   INTEGRATION CONNECTORS LAYER                     │       │
│  │   - Vendor-native APIs                             │       │
│  │   - Asanetwork standard (Bosch, Hella, Texa)       │       │
│  │   - OEM-specific protocols (SAE J2534, etc.)       │       │
│  │   - Snap-on Cloud, Hella DAT, Bosch Connected     │       │
│  └────────────────────────────────────────────────────┘       │
│                          │                                    │
│                          ▼                                    │
│  ┌────────────────────────────────────────────────────┐       │
│  │   NORMALISATION ENGINE                             │       │
│  │   - Maps vendor data formats to canonical schema   │       │
│  │   - Resolves vendor-specific fault-code to OBD/SAE │       │
│  │   - Converts measurement units, timestamps         │       │
│  │   - Validates data quality before persistence      │       │
│  └────────────────────────────────────────────────────┘       │
│                          │                                    │
│                          ▼                                    │
│  ┌────────────────────────────────────────────────────┐       │
│  │   SALISAUTO JOB-CARD ENGINE                        │       │
│  │   - Diagnostic data populates job card             │       │
│  │   - Recommended parts route to parts marketplace   │       │
│  │   - Service procedures surface in technician view  │       │
│  │   - Equipment-output data persists for compliance  │       │
│  └────────────────────────────────────────────────────┘       │
│                          │                                    │
│                          ▼                                    │
│  ┌────────────────────────────────────────────────────┐       │
│  │   ANALYTICS & DASHBOARDS                           │       │
│  │   - Equipment utilisation, calibration status      │       │
│  │   - Diagnostic patterns by vehicle/make            │       │
│  │   - Quality outcomes by technician + equipment     │       │
│  └────────────────────────────────────────────────────┘       │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

The normalisation engine is the architectural investment that makes the equipment-vendor partnership programme scalable. Without normalisation, each new vendor integration requires bespoke per-customer-deployment configuration; with normalisation, a new vendor integration is a connector implementation against a stable canonical schema.

Integration partner tiers:

| Integration tier | Technical scope | Time to integrate | SalisAuto commitment |
|---|---|---|---|
| Light | One-way data ingest, no UX integration | 4-8 weeks | dev + QA effort |
| Standard | Bi-directional data, integrated UX | 12-20 weeks | named integration engineer |
| Deep | Real-time data, embedded UI, OAuth | 20-30 weeks | named integration team + co-development |
| Strategic | Joint product roadmap, joint go-to-market | ongoing | named partner engineering team |

## 6. Co-Selling Models and Equipment-Leasing Finance

The co-selling models with equipment vendors operate at four distinct economic constructs.

**Referral-fee co-sell.** A vendor sales representative introduces SalisAuto into a workshop conversation; if the workshop subsequently subscribes, the vendor receives a referral fee (one-time, 10-15% of first-year ARR). Light operational integration, suitable for breadth-of-vendor coverage. Estimated annual referral-pool: 200-400 referrals across all participating vendors at maturity, 80-160 conversions.

**Bundled-deal co-sell.** A vendor packages SalisAuto into a multi-product equipment-and-software bundle pitched to a workshop. Bundle pricing is set jointly; revenue is split per a documented split (typically 70% to lead vendor, 25% to SalisAuto, 5% to bundle administration). Suitable for premium-tier customer pursuits.

**Equipment-leasing-bundle financing.** Workshop equipment is financed over 36-60 months; SalisAuto subscription is added to the financing facility as a monthly line. SalisAuto receives subscription value via a discounted upfront payment or a net-30 payment from a financing entity. The economics:

```
EQUIPMENT-LEASING BUNDLE — Example Construct

Workshop purchases:
  Bosch KTS diagnostic tester:          SAR 95,000
  Hunter alignment system:              SAR 280,000
  Bendpak 2-post lift x2:               SAR 110,000
  SalisAuto Pro subscription, 60 mo:    SAR 108,000 (1,800/mo × 60)
                                       ──────────────
  Total bundled financing:              SAR 593,000

60-month financing terms:
  Down payment 10%:                     SAR 59,300
  Financed amount:                      SAR 533,700
  Interest rate:                        ~7.5% APR
  Monthly payment:                      SAR 10,700/month

SalisAuto receives at funding:
  Upfront discounted value (8% NPV):    SAR 86,400 (vs SAR 108K list)
  Effective discount to SalisAuto:      20%
  But: customer is locked in for 60 months

Financing entity captures:
  Origination + servicing fee:          SAR 12,000
  Interest spread:                      ~SAR 75,000

Equipment vendor captures:
  Standard equipment margin:            on equipment sales
  Bundle origination override:          2% of total bundle = SAR 12K
```

The 20% upfront discount versus list is acceptable because: (i) the customer is structurally locked in for 60 months with no churn-risk, (ii) the customer-acquisition cost is borne by the equipment vendor not by SalisAuto, (iii) the structural ARPU floor over 60 months is higher than typical (the SAR 1,800/month equates to SAR 21,600/year, higher than SalisAuto's blended SME ARPU).

**Channel marketplace inclusion.** Equipment vendors that operate marketplaces or service-bay catalogues (Snap-on Insight, Hella DAT, Bosch Connected Equipment) can include SalisAuto as a featured software product. Revenue share is typically 20% of first-year ARR to the marketplace.

## 7. Sample Equipment Vendor Partnership Term Sheet

```
EQUIPMENT VENDOR PARTNERSHIP — BOSCH-SCALE — Term Sheet
───────────────────────────────────────────────────────

PARTIES
  Vendor:   Robert Bosch [regional entity]
  Partner:  SalisAuto [legal entity TBD]

TERM
  Initial:     36 months from Effective Date
  Renewal:     Auto-renew 24 months unless 180-day notice
  Termination: 180 days for convenience; immediate for cause

PARTNERSHIP SCOPE

  A. TECHNICAL INTEGRATION
     - SalisAuto develops connector against Bosch ESI[tronic]
       and KTS series via Bosch Workshop Integration Platform
     - Bosch provides API documentation, sandbox access,
       certification testing programme
     - SalisAuto achieves Bosch-Endorsed Software certification
       within 9 months of Effective Date
     - Both parties provide named technical-integration leads

  B. CO-SELLING / CHANNEL
     - Bosch sales and distributor network may introduce
       SalisAuto to workshop customers
     - SalisAuto pays Bosch a 12% referral fee on first-year
       ARR for converted referrals
     - Referrals tracked through joint CRM-pipeline integration
     - Quarterly reconciliation and payment

  C. BUNDLED-OFFER DEVELOPMENT
     - Bosch and SalisAuto jointly develop a "Diagnostic +
       Workshop Platform" bundle for SME workshops
     - Bundle includes Bosch KTS-560 + ESI[tronic] subscription +
       SalisAuto Pro subscription
     - Bundle pricing set jointly, refreshed annually
     - Revenue split: 70% Bosch / 25% SalisAuto / 5% bundle ops
     - Customer is contracted with Bosch (Bosch is bundle prime)
     - SalisAuto invoiced by Bosch on net-30 terms for SalisAuto
       share

  D. CO-MARKETING
     - Joint marketing fund: SAR 250,000/year, 50/50 contribution
     - Joint trade-show presence at Automechanika Riyadh and
       SCE Auto Engineering Forum
     - Joint case studies, joint webinars, joint white papers
     - "Bosch Endorsed Software Partner" badge for SalisAuto
       use after certification

  E. EQUIPMENT-LEASING BUNDLE (separate addendum)
     - SalisAuto subscription may be included in Bosch-arranged
       equipment financing through preferred financing partners
     - Financing terms documented in separate addendum

INTEGRATION DELIVERABLES
  - VIN decode and vehicle identification piped to SalisAuto
  - Fault codes with Bosch service descriptions in job card
  - Recommended Bosch OE parts surfaced to SalisAuto B2B market
  - Service procedures linked from SalisAuto job card to ESI
  - Diagnostic-session history persisted in SalisAuto

INTELLECTUAL PROPERTY
  - Bosch retains all ESI[tronic] and KTS IP
  - SalisAuto retains all SalisAuto platform IP
  - Joint marketing materials are jointly owned with mutual
    usage rights
  - Customer data: workshop is data owner; both parties have
    contractual data-processing rights per documented DPA

DATA PROCESSING ADDENDUM
  - Bosch and SalisAuto execute mutual DPA covering customer
    data flows
  - KSA data-residency commitments documented
  - GDPR-equivalent terms for cross-border data flows

NON-EXCLUSIVITY
  - SalisAuto may integrate with competing diagnostic vendors
  - Bosch may endorse competing workshop platforms
  - Mutual best-efforts to not actively position against each
    other in joint accounts during partnership

DISPUTE RESOLUTION
  - Good-faith escalation to executive sponsors, 30 days
  - Binding arbitration under DIFC rules, seat Dubai
  - Governing law: applicable Bosch entity jurisdiction
```

The Snap-on / Mac Tools agreement is structurally different — focused on co-selling and equipment-leasing-bundle terms rather than technical integration as the lead element. The Launch / Autel agreement runs through the regional distributor and has more localised terms. The Hunter / Hofmann / heavy-equipment agreements are typically standard endorsed-software arrangements with equipment-data-integration scopes documented at the equipment-model level.

## 8. Use Cases — How Equipment Partnerships Compound

### Use Case 1 — Bosch Endorsed Software Drives Independent-Workshop Pipeline

SalisAuto achieves Bosch Endorsed Software status in Q3 Year 1. Within 6 months, Bosch's regional sales team and the Saudi Bosch distributor have introduced SalisAuto into 87 workshop conversations. Of these, 38 convert to SalisAuto trials and 22 convert to paid subscriptions within 12 months. The 12% referral fee on these conversions totals ~SAR 95K paid to Bosch, against ~SAR 800K in first-year ARR. The bundled-offer programme launches in Q1 Year 2 and adds incremental volume — by end of Year 2, the Bosch-channel total contributes ~SAR 2.4M ARR. The integration also delivers measurable workshop-productivity gain: workshops report 22-30% reduction in diagnostic-to-job-card transcription time, which is captured in SalisAuto case studies and feeds the broader SME marketing motion.

### Use Case 2 — Snap-on Equipment-Leasing Bundle Locks In SME Workshops

SalisAuto and Snap-on regional distributor structure a 60-month equipment-leasing bundle: Snap-on tool storage + Snap-on Verus diagnostic + Snap-on lift + SalisAuto Pro subscription + Snap-on Credit financing across 60 months at SAR 8,500/month. The bundle is pitched to SME workshops through the Snap-on franchisee mobile tool truck channel. Over 18 months, 140 workshops adopt the bundle. SalisAuto receives upfront-discounted subscription value at 18% off list (effective SAR 88K per workshop across the 60 months), totalling SAR 12.3M upfront across the cohort. Customer churn is structurally near-zero across the 60-month financing lock (financing covenants discourage subscription termination). The bundle becomes a high-velocity SME acquisition channel that materially exceeds SalisAuto's direct-sales SME pipeline.

### Use Case 3 — Hunter Alignment Integration Drives Premium-Tier Upsells

SalisAuto integrates Hunter alignment systems through the Hunter Engineering integration partnership. Alignment-result data — before-and-after measurements, technician identity, tool calibration status — flows directly into SalisAuto's job-card module and persists in compliance records. Workshops that perform alignment work see 35-40% reduction in alignment-related customer disputes (the structured before-and-after data is dispositive) and report material improvement in alignment-job profitability through reduced re-work. This becomes a documented case study, and 60+ SalisAuto SME customers upgrade to Pro tier specifically to access the Hunter integration. Incremental ARR attributable: ~SAR 1.1M across 12 months. The investment was a ~SAR 480K integration build + ~SAR 80K annual Hunter partnership maintenance.

## 9. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy, ecosystem strategy, governance.
- `01_b2b_parts_network_economics.md` — parts marketplace into which equipment-vendor parts catalogues are surfaced.
- `02_industry_associations.md` — industry trade shows where joint equipment-vendor presence amplifies.
- `_TOPIC_FULL/09_product_roadmap.md` — integration roadmap that equipment partnerships feed.
- `_TOPIC_FULL/10_integrations.md` — broader integration architecture context.

## 10. Sources

- Bosch Workshop Integration Platform public documentation.
- Hella Gutmann mega macs integration documentation and Asanetwork standard.
- Launch X-431, Autel MaxiSys, Snap-on Cloud public materials.
- Hunter Engineering, Hofmann, John Bean equipment integration documentation.
- `_ORGANIZED/product_features/` — diagnostic and equipment integration module documentation.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 sub-topic enumeration.

## 11. Audiences

- **Head of Integrations / Equipment Partnerships** — primary owner of the equipment vendor partnership portfolio.
- **Head of Engineering** — owner of the Integration Architecture and connector roadmap.
- **Head of Channel Sales** — owner of co-selling motion with equipment vendors.
- **Head of Finance** — owner of equipment-leasing-bundle financial structuring.
- **Marketing and Events team** — operator of joint co-marketing programmes.
- **Executive Leadership** — strategic visibility into Tier-1 equipment vendor relationships.

---

*Theme 7 / Sub-topic — Equipment Vendor Partnerships and the Diagnostic Tooling Ecosystem*
