# B2B Parts Network — Economics, Tiers, and Marketplace Dynamics

> **Theme 7 sub-topic.** The B2B Parts Network is the most mature and most strategically critical of the SalisAuto partner surfaces. It is the marketplace that underwrites the transaction-revenue stream (20% of Year-1 revenue rising to 30% of Year-3 revenue, $220K → $1.35M), the principal mitigation against the transaction-volume-dependency financial risk, and the network-effects moat that compounds SalisAuto's competitive defensibility over time. This document codifies the network's economic model — listing fees, transaction take-rates, supplier-tier economics, reputation scoring, dispute resolution mechanics, cross-border parts flows, and the take-rate evolution curve that the financial plan implicitly assumes.

---

## Executive Summary

The B2B Parts Network is a two-sided marketplace connecting Saudi-and-GCC workshops (the demand side) to parts suppliers spanning OEM-aligned distributors, aftermarket importers and regional wholesalers (the supply side). The economic model is asymmetric — workshops pay zero fees to use the marketplace, and all revenue is captured from the supply side through a tiered take-rate structure (5% Verified, 4% Certified, 3% Preferred) supplemented by tier-gated listing fees and optional promoted-placement advertising. The asymmetry is deliberate: workshops are the scarce side in a parts marketplace because they generate the transaction demand, and any friction on the demand side suppresses liquidity. Suppliers, in contrast, compete to access the demand, and their willingness to pay take-rates of 3-5% is a function of channel economics that are favourable compared to building their own digital ordering capabilities, running call-centre sales teams, or relying on physical distribution agents. The network's reputation system — a five-dimension scoring model covering On-Time Delivery, Order Accuracy, Quality, Returns Handling, and Communication — gates supplier-tier movement and surfaces supplier rankings in workshop search. The dispute-resolution mechanism follows a five-stage workflow (Self-Service → Mediation → Arbitration → Adjudication → Appeal) with documented SLA at each stage. Cross-border parts handling addresses customs (FASAH), VAT-at-import, duty calculation, and the operational realities of GCC-to-GCC vs. extra-GCC sourcing. The take-rate evolution curve declines from a 5% blended Year-1 average to a 3.8% blended Year-3 average as the supplier mix shifts toward higher-volume Certified and Preferred suppliers, even as absolute transaction-revenue grows by 6x.

---

## Table of Contents

1. The Two-Sided Marketplace Architecture
2. Supplier Tiers — Verified, Certified, Preferred
3. Listing Fees and Subscription Components
4. Transaction Take-Rate Structure
5. Reputation Scoring — The Five-Dimension Model
6. Dispute Resolution Workflow
7. Cross-Border Parts Handling
8. Marketplace Liquidity Dynamics
9. Take-Rate Evolution Curve
10. Sample Supplier Agreement Term Sheet
11. Use Cases — How the Network Operates in Practice
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. The Two-Sided Marketplace Architecture

The B2B Parts Network sits at the intersection of three workflows in the SalisAuto platform: the **workshop parts-requisition workflow** (a technician identifies needed parts during job-card execution and routes the requisition for procurement); the **inventory-management workflow** (the workshop's parts coordinator manages stock levels, reorder points, and supplier relationships); and the **supplier order-fulfilment workflow** (the parts distributor receives orders, picks and packs, dispatches, and invoices). The marketplace is the connective tissue: it presents a unified catalogue of available parts across all participating suppliers, routes orders to the appropriate supplier, manages payment and settlement, and exposes the workshop and supplier dashboards that govern the relationship.

```
┌──────────────────────────────────────────────────────────────┐
│           B2B PARTS NETWORK — Architecture                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  DEMAND SIDE (Workshops)            SUPPLY SIDE (Suppliers)  │
│  ──────────────────────             ───────────────────────  │
│                                                              │
│  Technician / Service Advisor       Supplier Catalogue       │
│  identifies parts during job        upload & maintenance     │
│           │                                  │               │
│           ▼                                  ▼               │
│  Parts Requisition Module     ────►  Supplier Inventory      │
│  (smart-recommendation,              real-time stock & price │
│   compatibility check)               feed                    │
│           │                                  │               │
│           ▼                                  ▼               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │      UNIFIED PARTS MARKETPLACE CATALOGUE            │    │
│  │  - Cross-supplier SKU normalisation                 │    │
│  │  - Compatibility matrix (VIN/year/make/model)       │    │
│  │  - Supplier ranking by reputation + price + speed   │    │
│  │  - Promoted placements (advertising stream)         │    │
│  └─────────────────────────────────────────────────────┘    │
│           │                                  │               │
│           ▼                                  ▼               │
│  Order Placement                     Order Acceptance        │
│  (auto-route to best supplier        (SLA acknowledgement,   │
│   per ranking algorithm)             picking, packing)       │
│           │                                  │               │
│           ▼                                  ▼               │
│  Payment Capture            ◄────►   Settlement Engine       │
│  (workshop pays SalisAuto,           (SalisAuto pays         │
│   net 7 / net 14 / on-account)       supplier, minus         │
│                                      take-rate, on T+1)      │
│           │                                  │               │
│           ▼                                  ▼               │
│  Receipt & Reconciliation            Supplier Dashboard      │
│  (parts arrive at workshop,          (sales analytics,       │
│   QA against order)                  reputation score,       │
│                                      payout ledger)          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

The marketplace is a **listed-and-matched** model (suppliers list their catalogue and the engine matches workshop demand to suppliers), not a **dropship** model (where the marketplace holds no relationship with the end customer). The distinction matters: dropship would require suppliers to manage workshop-facing fulfilment, returns and disputes; the listed-and-matched model interposes SalisAuto as the relationship party, which lets the marketplace enforce SLAs, quality standards, and dispute resolution without putting that burden on individual workshops or suppliers to negotiate bilaterally.

The catalogue is **normalised at the SKU level** through a master-parts-database backed by VIN-decoder data, manufacturer-part-number cross-references, and an aftermarket-equivalence taxonomy. A workshop searching for a Toyota Camry 2018 brake pad sees results from every participating supplier with a compatible offering — OEM, OEM-equivalent, aftermarket — ranked by the marketplace algorithm. The normalisation engine is what makes the marketplace useful; without it, the catalogue would be a fragmented mess of supplier-specific part numbers that the workshop would have to manually translate.

## 2. Supplier Tiers — Verified, Certified, Preferred

Suppliers participate at one of three tiers, each with different qualification requirements, economic terms, and platform exposure.

### 2.1 Verified Tier — The Entry Tier

**Verified** is the on-ramp tier. Qualification requires: a valid Saudi Commercial Registration (CR) or GCC equivalent, valid VAT registration with ZATCA, supplier identity verification (KYC), bank account verification for settlement, at least one product category, and a signed Standard Supplier Agreement. The application process is online and typically approves in three to five business days.

**Take-rate:** 5% on every transaction. **Listing fees:** SAR 500/month flat (waived for the first three months as a new-supplier promotion). **Catalogue limits:** up to 5,000 SKUs. **Reputation requirement:** none for entry; a 3.0/5.0 average rating must be maintained after the first ninety days or the supplier is placed on probation. **Platform exposure:** standard ranking position; no promoted placements; no co-marketing budget.

Verified suppliers are typically smaller regional distributors, single-product-category specialists, or new-to-platform entrants in the qualification window. The tier is designed to be accessible — the friction to entry is low, the take-rate compensates for the lack of qualification depth, and the supplier can graduate to Certified within six months by hitting the qualification criteria.

### 2.2 Certified Tier — The Mainstream Tier

**Certified** is the workhorse tier. Qualification requires (in addition to Verified requirements): minimum twelve months of operating history on the platform, minimum fifty completed transactions, weighted-average reputation score of 4.0/5.0 or above, completion of the Supplier Operations Certification course (covering platform policies, dispute handling, SLA compliance), an SLA commitment (95% on-time delivery, 98% order accuracy, response to disputes within 24 hours), and a Supplier Liability Bond of SAR 25,000 held by SalisAuto.

**Take-rate:** 4% on every transaction. **Listing fees:** SAR 1,500/month flat. **Catalogue limits:** up to 25,000 SKUs. **Platform exposure:** boosted ranking position (a 1.2x ranking multiplier applied to the algorithm); access to promoted placements (separate paid advertising); 50/50 co-marketing fund up to SAR 30,000/year; Certified badge displayed in catalogue results.

Certified suppliers are the mainstream participant. The tier targets established regional distributors, mid-size aftermarket importers, and OEM-aligned secondary distributors. The 1.2x ranking multiplier is a material commercial benefit — appearing higher in workshop search results converts to materially higher order volume — and is the principal reason Verified suppliers pursue Certified status.

### 2.3 Preferred Tier — The Top Tier

**Preferred** is the strategic-supplier tier reserved for high-volume, high-reputation, strategically important suppliers. Qualification requires (in addition to Certified requirements): minimum twenty-four months of operating history, minimum 500 completed transactions, weighted-average reputation score of 4.5/5.0 or above, volume commitment (minimum SAR 2M of transacted GMV per year), enhanced SLA commitment (97% on-time delivery, 99% order accuracy, response to disputes within 4 hours), Supplier Liability Bond of SAR 100,000, integration with the supplier's ERP / inventory system through the Marketplace Connector API (real-time stock and price feed), and Partner Council approval (the only tier requiring an explicit governance approval rather than mechanical criteria).

**Take-rate:** 3% on every transaction. **Listing fees:** SAR 5,000/month flat, partially offset by transaction-volume rebates that can drive net listing cost to zero for high-volume suppliers. **Catalogue limits:** unlimited. **Platform exposure:** premium ranking position (1.5x ranking multiplier); first-look access to promoted placements; 50/50 co-marketing fund up to SAR 150,000/year; Preferred badge displayed prominently; named position in the supplier-spotlight rotation on the workshop dashboard; quarterly Strategic Business Review with the SalisAuto Marketplace Product Lead.

Preferred suppliers are the named strategic relationships — the regional OEM-aligned distributors (e.g., Abdul Latif Jameel for Toyota parts, Universal Motors for Hyundai), the largest aftermarket importers, and the parts subsidiaries of the GCC's major industrial groups. The tier is designed to be exclusive (the Partner Council gates entry), aligned (the volume commitment ensures the supplier is materially investing in the marketplace), and accretive (the 1.5x ranking multiplier and the premium placements give Preferred suppliers a structural commercial advantage that justifies the qualification investment).

### 2.4 Tier Summary Table

| Tier | Take-rate | Listing fee | SKU cap | Rep min | Volume req | Bond | Ranking boost |
|---|---|---|---|---|---|---|---|
| Verified | 5% | SAR 500/mo | 5,000 | 3.0/5.0 | none | none | 1.0x |
| Certified | 4% | SAR 1,500/mo | 25,000 | 4.0/5.0 | none | SAR 25K | 1.2x |
| Preferred | 3% | SAR 5,000/mo | unlimited | 4.5/5.0 | SAR 2M/yr GMV | SAR 100K | 1.5x |

Movement between tiers is governed by the Marketplace Operations team. Promotion from Verified to Certified is mechanical — the system tracks the qualification criteria and surfaces eligible suppliers for promotion every quarter. Promotion to Preferred requires Partner Council review and approval. Demotion can be triggered by reputation falling below the tier minimum, repeated SLA failures, or volume commitment shortfall (for Preferred suppliers). Demotion follows a sixty-day cure period during which the supplier can address the deficiency.

## 3. Listing Fees and Subscription Components

The listing-fee structure is intentionally simple — flat-rate monthly, no per-SKU complexity, no tiered-volume discounting on listings — because complexity in fee structure correlates with supplier dissatisfaction and dispute volume. The flat-rate listing fee is positioned as the cost of catalogue presence; the take-rate captures the cost of transaction facilitation; the two are independent and additive.

Listing fees can be **waived** in three circumstances: the three-month new-supplier promotion (any tier, automatically applied at signup), the volume-rebate offset for Preferred suppliers (transaction-volume above SAR 5M/year triggers a 100% listing-fee rebate paid back to the supplier), and category-specific promotions (the Marketplace Operations team can run time-bound waivers to recruit suppliers in under-served categories — for example, an electrical-components category waiver to incentivise suppliers in that category to list).

Listing fees do **not** scale with SKU count below the tier cap. A Certified supplier with 5,000 SKUs pays the same SAR 1,500/month as a Certified supplier with 25,000 SKUs. This is intentional — the marginal cost of an additional SKU in the catalogue is near-zero on the platform side, and per-SKU pricing creates a disincentive for suppliers to upload their full catalogue, which suppresses marketplace breadth (a strategic asset).

Optional subscription components include: **Promoted Placements** (paid advertising, separately billed; a supplier pays per-impression or per-click to surface higher in search results or on the workshop dashboard); **Premium Analytics** (SAR 500/month addon for Certified and above, providing demand-pattern analytics, competitive-pricing benchmarks, and search-query intent data); **Express Integration** (SAR 5,000 one-time fee for premium technical onboarding to the Marketplace Connector API); **Co-Marketing Campaign Production** (SAR variable, the marketing team can produce supplier-specific co-branded campaigns funded from the co-marketing budget).

## 4. Transaction Take-Rate Structure

The take-rate is captured at settlement. When a workshop pays SalisAuto for a parts order (either immediately by credit card, by mada, or on net-7 / net-14 / net-30 terms depending on the workshop's credit standing), SalisAuto holds the funds and settles to the supplier on T+1 of payment-receipt minus the take-rate. The take-rate is calculated on the **net transaction value** (gross order value minus VAT minus any agreed discounts or rebates), which is the convention the supplier sees in their payout ledger.

```
TRANSACTION FLOW — Take-Rate Calculation Example

Workshop orders 4x brake pads from Certified supplier
Gross unit price:    SAR 250
Discount (10% promo): -SAR 25
Net unit price:      SAR 225
Quantity:            4
Subtotal:            SAR 900
VAT 15%:             SAR 135
Gross total:         SAR 1,035

Workshop pays SalisAuto: SAR 1,035

Settlement to supplier (T+1 after workshop payment):
   Net transaction value (ex-VAT, post-discount):  SAR 900
   Take-rate (Certified 4%):                       SAR 36
   VAT pass-through to supplier:                   SAR 135
   Supplier receives:                              SAR 999

SalisAuto retains:                                 SAR 36
```

VAT is passed through to the supplier (the supplier remains the VAT taxable party in the sale to the workshop); SalisAuto's take-rate is itself VAT-able and is invoiced separately to the supplier monthly. This structure keeps the supplier's VAT position clean and means the marketplace does not need to register as the VAT taxable party in each transaction — a simplification that materially reduces tax complexity for cross-border transactions.

Special take-rate scenarios:

- **Returns:** if a workshop returns a part under the marketplace return policy (defective, mis-shipped, mis-described), the take-rate is fully refunded along with the workshop's payment. The supplier is debited for the original transaction including the originally-deducted take-rate.
- **Partial returns:** the take-rate is refunded pro-rata to the returned value.
- **Direct supplier-workshop relationships:** if a workshop and supplier maintain a pre-existing direct relationship and want to use the marketplace as the order-routing infrastructure without the marketplace as commercial counterparty, a "Pass-Through" mode is available at a fixed SAR 50 per transaction (covers the infrastructure cost without the marketplace take-rate). Pass-Through is rare and requires Marketplace Operations approval.
- **Promoted-placement impressions:** are billed independently and not netted against take-rate. A supplier can spend more on promoted placements than they earn on transactions; the marketplace does not net these two flows.

## 5. Reputation Scoring — The Five-Dimension Model

The supplier reputation score is the lifeblood of the marketplace. It governs ranking, gates tier movement, and signals to workshops which suppliers are reliable. The score is the weighted average of five dimensions, each ranging from 1.0 to 5.0.

| Dimension | Weight | Measurement |
|---|---|---|
| On-Time Delivery | 30% | Was the order delivered within the supplier's promised window? |
| Order Accuracy | 25% | Did the workshop receive exactly what was ordered (right SKU, right qty, right condition)? |
| Quality | 20% | Workshop's quality rating of the part(s) after install (1–5) |
| Returns Handling | 15% | If a return was needed, did the supplier handle it within the documented return-handling SLA? |
| Communication | 10% | Workshop's rating of the supplier's responsiveness, clarity and professionalism on the order |

Each transaction generates a rating event that the workshop completes either within seven days of receipt (proactive) or on the next time the workshop opens the marketplace dashboard (passive prompt). Ratings older than 365 days are excluded from the weighted average. The minimum sample size for a published rating is twenty completed transactions; below that, the supplier is shown as "New Supplier — Building Reputation" rather than with a numeric score.

Workshops can write a free-text review alongside the structured score. Reviews are moderated for abusive content but not censored for negative tone. Suppliers can respond to reviews publicly (the response surfaces alongside the review) and can request review removal in narrow circumstances (review references confidential information, review is provably false, review is from a non-customer). Removal requests are reviewed by the Marketplace Operations team within five business days.

Reputation **penalties** apply for certain events without requiring a workshop-initiated rating: failure to acknowledge a confirmed order within the SLA window auto-applies a -0.5 deduction to the next On-Time Delivery score; an unresolved dispute that escalates to Adjudication and is found in the workshop's favour auto-applies -0.5 across all five dimensions on the relevant transaction; SLA failures across more than 5% of transactions in a rolling 90-day window auto-trigger Tier Probation regardless of the headline score.

Reputation **boosts** apply rarely and only with explicit governance: a Marketplace-Operations-issued boost for an out-of-cycle event (a supplier going above-and-beyond on a complex cross-border order, for example) can add +0.3 across all dimensions on the relevant transaction. These boosts are logged and limited to one per supplier per quarter to prevent gaming.

## 6. Dispute Resolution Workflow

Disputes are an inevitable feature of any marketplace, and the marketplace's credibility depends on how disputes are resolved. The B2B Parts Network operates a five-stage dispute workflow with documented SLAs at each stage.

```
┌────────────────────────────────────────────────────────────┐
│        B2B PARTS NETWORK — Dispute Resolution Flow         │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  Stage 1: SELF-SERVICE (0–72 hours)                        │
│  ─────────────────────────────────                         │
│  Workshop and supplier exchange messages through the       │
│  in-marketplace dispute interface. Standard resolutions:   │
│  partial refund, replacement, return-for-credit.           │
│  ~70% of disputes resolve here.                            │
│                       │                                    │
│                       ▼ (if no resolution at 72h)          │
│  Stage 2: MEDIATION (3–7 days)                             │
│  ──────────────────────────                                │
│  Marketplace Mediator (a SalisAuto-employed operational    │
│  role) reviews the dispute thread, the order data, the     │
│  marketplace policies, and proposes a binding resolution.  │
│  Both parties may accept or escalate.                      │
│  ~20% of disputes resolve here.                            │
│                       │                                    │
│                       ▼ (if either party escalates)        │
│  Stage 3: ARBITRATION (7–21 days)                          │
│  ────────────────────────────                              │
│  Three-person Arbitration Panel: 1 marketplace operations  │
│  lead, 1 supplier-side advocate (rotating role from        │
│  Preferred supplier pool), 1 workshop-side advocate        │
│  (rotating from named-customer pool). Panel reviews        │
│  evidence and issues binding decision by majority vote.    │
│  ~8% of disputes resolve here.                             │
│                       │                                    │
│                       ▼ (if amount > SAR 50K or material   │
│                           policy interpretation)            │
│  Stage 4: ADJUDICATION (21–60 days)                        │
│  ──────────────────────────────                            │
│  External arbitrator (KSA-licensed, retained by SalisAuto) │
│  reviews case file and issues final ruling. Used only for  │
│  large-value disputes or precedent-setting policy cases.   │
│  ~1.5% of disputes reach this stage.                       │
│                       │                                    │
│                       ▼ (narrow grounds only)              │
│  Stage 5: APPEAL                                           │
│  ────────────                                              │
│  Appeal to KSA commercial courts. Available only on        │
│  narrow grounds (procedural fairness, jurisdictional       │
│  challenge, fraud). <0.5% of disputes reach appeal.        │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

The dispute SLA targets — 72 hours for Stage 1, 7 days for Stage 2, 21 days for Stage 3, 60 days for Stage 4 — are tracked publicly in the marketplace transparency report (published quarterly) and are themselves a marketplace differentiator. Workshops choose marketplaces partly on the perceived fairness of dispute resolution; suppliers choose partly on the perceived speed and predictability. The transparency report publishes aggregate statistics on disputes per 1,000 transactions, average resolution time per stage, and the workshop-vs-supplier win rate at each stage — without identifying individual disputes, parties, or amounts.

Supplier Liability Bonds are held to cover the supplier's obligations in adverse Arbitration / Adjudication rulings. A ruling that the supplier owes the workshop a refund larger than the supplier's account balance can be paid from the Bond. Bond drawdowns trigger immediate Tier Probation and a Bond top-up requirement within thirty days; failure to top up results in Tier demotion or marketplace removal.

## 7. Cross-Border Parts Handling

Cross-border parts handling — parts moving between GCC countries, or parts entering the GCC from outside — is operationally and regulatory complex. The marketplace handles it through a dedicated workflow that addresses customs (FASAH, the Saudi customs platform), VAT-at-import, duty calculation, and SLA expectations.

**GCC-to-GCC sourcing** benefits from the GCC Customs Union, which has been progressively reducing intra-GCC tariff and customs friction. A part sourced from a UAE supplier to a Saudi workshop is treated as intra-GCC: zero customs duty, single VAT registration (the supplier's UAE VAT is reclaimed and Saudi VAT is applied at the point of import). The marketplace surfaces an estimated total landed cost in the catalogue listing that includes the supplier's net price, the take-rate, and a customs-and-VAT estimate. Suppliers selling cross-GCC must have a Customs Broker relationship (either in-house or contracted) registered with the marketplace.

**Extra-GCC sourcing** (parts from Turkey, China, Europe, North America) carries higher complexity: customs duty (variable by HS code, typically 5-15% for automotive parts), VAT-at-import (15% on landed value including duty), product-conformity certification requirements (SASO — Saudi Standards, Metrology and Quality Organization — for many automotive parts), and SLA expectations measured in weeks rather than days. The marketplace categorises extra-GCC suppliers separately ("International" tier qualification) with explicit SLA expectations communicated to workshops at the point of search.

**FASAH integration** is in development. The integration will allow the marketplace to file customs declarations on behalf of supplier-workshop transactions, surface real-time customs clearance status, and notify workshops of expected arrival dates with the customs-cleared timing factored in. Full FASAH integration is targeted for end of Year 2.

**Duty and VAT settlement** for cross-border transactions is handled through a dedicated settlement variant. The supplier receives net of take-rate as in domestic; the customs duty and VAT are paid by SalisAuto on behalf of the workshop at the point of import and itemised on the workshop's marketplace invoice. The workshop reclaims the VAT through standard input-tax procedures with ZATCA.

**Return logistics** for cross-border transactions are governed differently: returns are at the workshop's cost (not the supplier's) unless the dispute resolves in the workshop's favour at Stage 2 or higher. This is a documented departure from domestic-return policy and is necessary to make cross-border supplier participation viable.

## 8. Marketplace Liquidity Dynamics

Marketplace liquidity — the depth of supply on each demand-side query — is the strategic asset that the marketplace builds over time. Liquidity has three measurable dimensions: **catalogue breadth** (how many distinct SKUs are listed), **catalogue depth** (how many suppliers list each SKU, providing price competition and supply redundancy), and **transaction velocity** (how quickly orders move from placement to fulfilment, indicating that the operational mechanics are working at scale).

The liquidity build is a deliberate two-sided programme. On the supply side, the marketplace targets suppliers in under-served categories first (electrical components, specialty fluids, OEM-conformity body parts) before saturating well-served categories (general mechanical, tyres, lubricants). On the demand side, the marketplace surfaces high-liquidity categories prominently on the workshop dashboard to drive transaction volume into the categories where suppliers will see strong demand and stay engaged.

Liquidity targets by maturity stage:

| Phase | Catalogue breadth | Catalogue depth | Transaction velocity |
|---|---|---|---|
| Year 1 launch | 50K SKUs | 1.5 suppliers/SKU avg | 5,000 transactions/month |
| Year 1 end | 200K SKUs | 2.5 suppliers/SKU avg | 25,000 transactions/month |
| Year 2 end | 750K SKUs | 4.0 suppliers/SKU avg | 100,000 transactions/month |
| Year 3 end | 2M SKUs | 6.0 suppliers/SKU avg | 350,000 transactions/month |

The Year-3 target of 350K transactions/month implies an average transaction value of approximately SAR 1,070 to deliver the $1.35M transaction-revenue stream (350K × 12 × 1,070 × 3% blended take-rate ≈ $1.35M at 3.75 SAR/USD), which is consistent with a typical workshop parts-order profile (small orders of consumables interspersed with periodic large component orders).

Network-effects defensibility compounds as liquidity grows. A workshop's switching cost to leave the marketplace grows with the catalogue breadth they have available — the more SKUs the marketplace covers, the more friction they face going elsewhere. A supplier's switching cost grows with the demand-side base — leaving the marketplace means losing access to the workshop network. The two-sided lock-in is the structural reason marketplaces command durable revenue once they reach critical mass.

## 9. Take-Rate Evolution Curve

The blended take-rate (weighted average across all transactions and tiers) declines over the three-year window as the supplier mix shifts toward higher-volume Certified and Preferred suppliers. This is a deliberate strategy: capturing high-volume suppliers at lower take-rate maximises total marketplace transaction volume, and total revenue is maximised even as the per-transaction take declines.

| Year | Blended take-rate | Total transactions | Total GMV | Take revenue |
|---|---|---|---|---|
| Year 1 | 4.6% | 300K | $4.78M | $220K |
| Year 2 | 4.1% | 750K | $13.72M | $562K |
| Year 3 | 3.8% | 1.4M | $35.5M | $1.35M |

The mix evolution that drives the blended-rate decline:

- **Year 1:** 70% Verified, 25% Certified, 5% Preferred → blended 4.6%
- **Year 2:** 50% Verified, 35% Certified, 15% Preferred → blended 4.1%
- **Year 3:** 35% Verified, 40% Certified, 25% Preferred → blended 3.8%

The Year-3 mix is the target, not a passive projection. The Marketplace Operations team actively promotes Verified suppliers to Certified, recruits new Preferred-tier candidates, and incentivises Preferred suppliers to commit to higher volume bands. The mix shift compounds because Preferred suppliers carry more transaction volume per supplier — the Year-3 25% Preferred tier share is approximately 50% of total GMV.

## 10. Sample Supplier Agreement Term Sheet

The standard Supplier Agreement is a documented template that is presented to all new suppliers; Certified and Preferred suppliers may negotiate variations from the template within documented latitude. The following term sheet summarises the standard Certified-tier agreement.

```
SUPPLIER AGREEMENT — CERTIFIED TIER (Term Sheet)
─────────────────────────────────────────────────

PARTIES
  Supplier:    [Supplier legal name, CR, VAT]
  Marketplace: SalisAuto Marketplace [legal entity TBD]

TERM
  Initial:     24 months from Effective Date
  Renewal:     Auto-renew 12 months unless 60-day notice
  Termination: 60-day notice for convenience (either party)
               Immediate for cause (material breach, fraud)

ECONOMIC TERMS
  Take-rate:        4% of net transaction value (ex-VAT)
  Listing fee:      SAR 1,500/month
  Settlement:       T+1 from workshop payment receipt
  Currency:         SAR (USD/AED/etc. supported, FX at spot)
  Liability bond:   SAR 25,000 held for tier-duration

OBLIGATIONS — SUPPLIER
  - Maintain valid CR, VAT, KYC status
  - Upload accurate SKU data, refresh weekly minimum
  - Honour listed prices for orders placed during listing
  - 95% on-time delivery against quoted SLA
  - 98% order-accuracy against marketplace KPIs
  - 24-hour dispute acknowledgement
  - Conform to product-conformity standards (SASO etc.)
  - Indemnify marketplace and workshops for product
    defects, IP infringement, and counterfeit goods

OBLIGATIONS — MARKETPLACE
  - Provide catalogue infrastructure and search
  - Provide payment capture and T+1 settlement
  - Operate reputation system fairly per published policy
  - Operate dispute-resolution process per documented SLA
  - Maintain Supplier Dashboard, analytics, payout ledger
  - Provide annual transparency report

PROHIBITED CONDUCT
  - Counterfeit, stolen, or non-conforming parts
  - Pricing manipulation, bait-and-switch tactics
  - Fake reviews, reputation manipulation
  - Off-platform solicitation of workshops introduced
    through the marketplace (anti-circumvention)
  - Confidential-information misuse

CHANGE CONTROL
  Marketplace may amend policies with 30-day notice;
  material economic changes (take-rate increase) require
  60-day notice and supplier right of termination
  during notice period without penalty.

DISPUTE RESOLUTION (PARTY vs MARKETPLACE)
  - First: good-faith negotiation, 30 days
  - Then:  binding arbitration under DIFC or KSA rules
  - Court of last resort: KSA commercial courts (Riyadh)

GOVERNING LAW
  Kingdom of Saudi Arabia. Place of performance: Riyadh.

NON-CIRCUMVENTION
  For 12 months post-termination, supplier may not
  directly solicit workshops first contacted through
  the marketplace, except for renewals of pre-existing
  off-platform relationships disclosed at signup.
```

The Verified-tier agreement strips the volume commitment, reduces the bond to zero, and shortens the term to twelve months with thirty-day termination. The Preferred-tier agreement adds the volume commitment, the SAR 100K bond, the integration-API requirement, and the SBR cadence — and is typically negotiated bilaterally with the supplier's commercial team, with the standard template serving as the starting position.

## 11. Use Cases — How the Network Operates in Practice

### Use Case 1 — Workshop Procurement of Routine Brake Pads

A workshop in Riyadh runs a brake job on a 2018 Toyota Camry. The technician identifies the brake pad SKU in the job card; the parts requisition is auto-routed to the B2B Parts Network. The marketplace returns nine listings ranked by the algorithm: three OEM (Toyota Genuine, Aisin OEM-spec, Akebono OEM-spec) and six aftermarket equivalents. The top listing is a Preferred-tier supplier with 4.7/5.0 reputation, same-day delivery SLA, and a price 12% below the next listing. The workshop's parts coordinator places the order; payment is captured on the workshop's net-7 terms; the supplier receives an order notification and dispatches within two hours; the brake pads arrive at 5:30 PM the same day; the workshop QA's the parts and rates the supplier 5/5 across all dimensions on receipt. SalisAuto settles the supplier T+1 on workshop payment minus the 3% Preferred take-rate.

### Use Case 2 — Cross-Border Sourcing of a Specialty ECU

A workshop in Jeddah needs an engine control unit for a 2019 BMW M5 that has failed diagnostic. The OEM part is special-order from Germany at SAR 8,500 and a six-week lead time. The marketplace returns three options: one OEM (the BMW-genuine, six-week lead time), one OEM-aligned remanufactured (a UK supplier participating as International tier, two-week lead time, SAR 6,200), and one aftermarket re-flashed unit (a Turkish supplier, four-week lead time, SAR 3,800). The workshop chooses the OEM-aligned remanufactured at SAR 6,200; SalisAuto handles the customs declaration through (pre-FASAH integration) a contracted customs broker; the workshop receives a landed-cost invoice including duty (5% on automotive ECUs) and VAT (15% on landed value); the supplier ships through DHL with a tracked dispatch; the part arrives in fourteen days clearing customs in two days. Workshop rates 4.5/5.0.

### Use Case 3 — Disputed Order Resolution at Stage 2

A workshop in Dammam orders 20 oil filters from a Certified supplier for SAR 1,400. The order arrives in five days but the workshop discovers eight of the twenty are the wrong filter SKU. The workshop opens a Stage 1 dispute through the marketplace interface, requesting return of the eight wrong units and replacement with the correct SKU. The supplier responds within twelve hours acknowledging the picking error, offers replacement plus a 10% discount on the corrected order as goodwill, and arranges return-pickup. The workshop accepts. Stage 1 resolves in 48 hours. The supplier's On-Time Delivery score is unaffected (the part arrived on time, the error was Order Accuracy), but the Order Accuracy score takes a -0.5 deduction on this transaction. The supplier's blended reputation drops by 0.02 across their rolling 90-day average — within tier tolerance.

### Use Case 4 — Verified-to-Certified Supplier Promotion

A small Riyadh-based brake-parts importer signed up as a Verified supplier nine months ago. Over the period they have completed 187 transactions with a weighted reputation score of 4.3/5.0. They complete the Supplier Operations Certification course online (six hours of content + a knowledge-check exam, 92% score). They post the SAR 25,000 Liability Bond. The Marketplace Operations team approves promotion to Certified. The take-rate on their next transaction drops from 5% to 4%; their ranking multiplier rises from 1.0x to 1.2x. The promotion is communicated to their direct-message channel and the Certified badge appears in their catalogue listings within 24 hours. Their transaction volume in the following 90 days rises 38% — the ranking multiplier produces the expected commercial uplift.

### Use Case 5 — Preferred Supplier Strategic Business Review

Abdul Latif Jameel (regional Toyota-aligned distributor, hypothetical participation as Preferred tier) holds the Q3 SBR with the SalisAuto Marketplace Product Lead. Agenda: Q3 volume review (SAR 14.2M GMV, on plan), Q4 forecast (SAR 16-18M target, driven by year-end fleet-renewal cycle), competitive pricing analytics (ALJ pricing vs. aftermarket equivalents on the top-100 SKUs), co-marketing campaign retrospective (a Q3 Toyota-Genuine-vs-Aftermarket whitepaper drove 1,200 catalogue downloads and 280 qualified workshop leads), product roadmap preview (marketplace plans to roll out a "Genuine Verification" badge in Q4 specifically targeting OEM-aligned distributors), and bond-and-tier review (ALJ remains comfortably above all Preferred thresholds). The SBR runs 90 minutes; action items are logged; next SBR is scheduled for Q4.

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — channel-mode taxonomy, ecosystem strategy, governance.
- `02_technology_partner_program.md` — the Foundation/Build/Drive technology-partner ladder for ISVs integrating into the marketplace.
- `06_oem_partnerships.md` — the OEM-partnership programme that intersects the parts network (OEM-aligned suppliers as Preferred-tier candidates).
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — transaction-revenue stream evolution that this marketplace underpins.
- `_TOPIC_FULL/10_integrations.md` — the integration layer that connects the marketplace to supplier ERPs and workshop systems.

## 13. Sources

- `_ORGANIZED/business/financials_and_gtm.md` — parts marketplace as transactional revenue stream, three-year mix evolution.
- `_TOPIC_FULL/03_financials_pricing_and_gtm.md` — three revenue streams, parts-supplier partnership references, transaction-volume risk mitigation framing.
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — Theme 7 sub-topic enumeration including listing fees, supplier tiers, reputation, dispute resolution, cross-border.
- `_ORGANIZED/product_features/` — parts marketplace module documentation.
- Saudi Customs (FASAH) public documentation — cross-border procedures.
- ZATCA VAT-on-import guidance — VAT settlement structure.

## 14. Audiences

- **Marketplace Product Manager** — primary owner of the B2B Parts Network roadmap and policies.
- **Marketplace Operations team** — daily operators of supplier qualification, dispute resolution, tier movement.
- **Supplier-facing Account Managers** — relationship owners with Certified and Preferred suppliers.
- **Workshop-facing Customer Success** — the team that supports workshops using the marketplace.
- **Finance and Settlement Operations** — the team that operates payment capture, T+1 settlement, and reconciliation.
- **Legal and Compliance** — owners of the supplier agreement, dispute-resolution framework, cross-border legal posture.
- **Executive Leadership** — strategic view of the transaction-revenue stream that this marketplace drives.

---

*Theme 7 / Sub-topic 1 — B2B Parts Network — Economics, Tiers, and Marketplace Dynamics*
