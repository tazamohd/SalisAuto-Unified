# Pricing and Packaging Redesign at SalisAuto and SLIS-GMS

## Executive Summary

Pricing and packaging are not set once. They drift, accumulate inconsistencies, get out of step with the value the product actually delivers, and quietly leave money or growth on the table. SalisAuto and SLIS-GMS operate a periodic pricing and packaging review — annually at the strategic level, quarterly at the tactical level — with explicit customer-feedback integration, competitor scans, willingness-to-pay testing, and a discipline of staged rollouts that does not surprise existing customers. This document specifies the review cadence, the inputs that feed each review, the templating of packaging changes, the migration mechanics, the metrics we use to evaluate a change six months in, and the customer-experience guardrails that prevent pricing changes from feeling like a tax.

## Table of Contents

1. Why a Periodic Review, Not a Permanent Pricing Team
2. The Review Cadence and Inputs
3. The Packaging Framework
4. Customer Feedback Integration
5. Migration Mechanics
6. Post-Change Measurement
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why a Periodic Review, Not a Permanent Pricing Team

Companies that pursue continuous, opportunistic price optimisation tend to teach their customers that pricing is a negotiation rather than a value statement. They erode trust, inflate sales-discount cycles, and inhibit predictable revenue planning. Companies that never review pricing accumulate the opposite problem: legacy plans that no longer correspond to current product, customer cohorts paying inconsistent prices for similar value, and an inability to capture value as the product expands.

The middle path is a disciplined periodic review: a strategic annual cycle that touches the packaging architecture, a tactical quarterly cycle that adjusts within the existing architecture, and a strict change-control on any out-of-cycle change. A small cross-functional pricing committee (Finance, Product, Sales, CS) executes the cycles; there is no standing pricing team that needs to justify itself every quarter.

## 2. The Review Cadence and Inputs

### 2.1 Annual Strategic Review

Held in Q4 for the following fiscal year. Inputs:

- Twelve months of price-realisation data by segment and SKU
- Twelve months of discounting data, with reasons coded
- Win/loss analysis from sales, with pricing-cited losses tagged
- Churn analysis from customer success, with pricing-cited churns tagged
- Customer interviews — minimum 40 across segments
- Competitor pricing intelligence (refreshed within the quarter)
- Willingness-to-pay studies for top three product lines
- Product roadmap for next 12 months (what value enters the product?)
- Cost-to-serve analysis by segment
- Macroeconomic context (inflation, FX, regulatory)

Output: the next year's pricing and packaging architecture, with named owners, timelines, and migration plans.

### 2.2 Quarterly Tactical Review

Held in the first month of each quarter. Inputs are a subset of the annual inputs, focused on what has changed. Output: small adjustments — promotion changes, discounting policy tweaks, one-off SKU additions, currency-specific changes — within the architecture. No architecture changes happen tactically.

### 2.3 Out-of-Cycle Changes

Allowed only with executive approval, only for one of three reasons: regulatory requirement, material competitor move, or material cost shock (e.g., FX). The change is logged with a written rationale.

## 3. The Packaging Framework

### 3.1 The Anchor Question

Before any packaging decision, the committee answers: what is the unit of value the customer is paying for? Across our product lines the answers differ:

| Product | Unit of value |
|---|---|
| Mass consumer service plan | Per service event, with a maintenance subscription option |
| SME fleet | Per vehicle per month, with usage-tied add-ons |
| Insurer claims integration | Per claim processed, banded |
| Enterprise fleet | Annual contract with vehicle-band tiering |
| OEM data feed | Per dealer location |
| Parts marketplace | Per transaction (take rate) |

A change to the unit of value is a major architectural change and is treated with extraordinary care.

### 3.2 The Tiering Framework

For each product line, packaging tiers serve a specific role:

| Tier | Role |
|---|---|
| Free / Starter | On-ramp; designed to reduce friction to first value |
| Standard | Default; bulk of revenue; price-anchors the line |
| Premium | Captures willingness-to-pay; bundles high-value features |
| Enterprise | Negotiated; meets procurement and compliance needs |

The Free tier is intentionally limited but real — it has to deliver value, or it is a marketing leak rather than an on-ramp. Standard is where pricing psychology happens — anchoring, optionality, perceived fairness. Premium is where genuinely high-value features live, with a clear delta over Standard. Enterprise is custom.

### 3.3 The Add-On Layer

Add-ons (storage, additional users, advanced analytics, premium support) ride on top of tiers. The discipline: an add-on must be cleanly attributable to a usage signal that varies across customers; otherwise it belongs in the tier and not as an add-on.

### 3.4 Migration Compatibility

Every packaging change is designed for migration. The committee answers: how does an existing customer move to the new packaging? If the answer is "by paying more for less," the change is reconsidered; if "by paying the same for similar," it can ship with grandfathering; if "by paying more for clearly more value," it can ship with explicit upsell.

## 4. Customer Feedback Integration

### 4.1 Sources

- Win/loss interviews — sales surface pricing objections; we re-interview a sample
- Churn interviews — customer success codes "pricing" as a churn reason; the pricing committee reviews
- NPS and CSAT free-text — searched for pricing-language tokens
- Direct customer councils — file 14 (Strategic Account Management) describes the council; pricing is a standing topic
- Vendor/competitor intel from our own procurement counterparts (we listen for what they hear from their customers)

### 4.2 The Triangulation Test

Before any pricing change, we triangulate: at least three independent signals should align. A single sales rep saying "we're too expensive" is data, not signal. The pricing committee specifically resists the urge to act on the loudest customer's preference; the loudest customers are often the highest-discounted and the least representative.

### 4.3 Willingness-to-Pay Testing

For each annual cycle, the pricing committee runs at least one structured WTP study (van Westendorp price-sensitivity meter, conjoint analysis where the structure is more complex). Inputs feed the architecture decisions; outputs are not taken as gospel — survey-stated WTP overstates real WTP and the committee discounts accordingly.

## 5. Migration Mechanics

The migration mechanics are the part of a pricing change most prone to going wrong. Three principles:

### 5.1 No-Surprise

Existing customers are not surprised by their bill. Material changes are communicated 60 days in advance for SME and 90 days for Enterprise, with a named contact for questions. The first version of the change communication is from a human (CSM or AM), not from a billing engine.

### 5.2 Grandfather When You Can, Migrate When You Should

Where the change is small, existing customers are grandfathered on their existing plan until natural renewal. Where the change is large, existing customers are migrated with care: a personalised analysis of their usage on the new plan vs the old plan, an offer of bridging discounting if they materially lose, and an explicit acknowledgement of any change in value received.

### 5.3 No Stealth Re-Tier

Moving a customer from Premium-features-in-Standard to Premium-features-in-Premium (i.e., taking value away from Standard) without an explicit conversation is a trust-eroding pattern even when the contract permits it. The committee imposes a hard rule: any de-tier triggers a conversation, every time.

## 6. Post-Change Measurement

### 6.1 The Six-Month Review

Every pricing or packaging change is reviewed at six months on the following metrics:

| Metric | What we look for |
|---|---|
| Average revenue per account | Direction and magnitude vs forecast |
| Win rate | Has the change improved or hurt new acquisition? |
| Sales-cycle length | Has the change shortened or lengthened? |
| Churn rate | Has the change driven incremental churn? |
| Expansion rate | Has the new packaging enabled cross/upsell? |
| Discount depth | Has the change changed discounting behaviour? |
| NPS / CSAT trend | Has trust changed? |
| Mix shift | What share are customers on each tier? |

A pricing change that improves ARPA but degrades NPS or expansion is a Pyrrhic win and is re-evaluated.

### 6.2 The Reversal Discipline

The pricing committee preserves the option to reverse a change. A reversal communicated with honesty ("we tried X, the data shows it hurt more than it helped, we are reverting") is a trust-building event, not a credibility-losing one. The committee will reverse where the six-month data warrants it.

## 7. Practical Use Cases

**Use Case 1: Restructuring the SME Fleet Plan**

The annual review finds that the SME fleet "per vehicle per month" plan is winning new business but driving low expansion because every new feature has been added with a per-vehicle increment, creating sticker shock. The committee restructures into a two-tier model with a generous Standard inclusion and a thinner Premium add-on stack. Existing customers are migrated with usage-based comparisons; 91% land on a same-or-better outcome. ARPA rises 14% over six months on new customers; expansion rises 22%.

**Use Case 2: Insurer Claims Volume Tier Adjustment**

A strategic insurer's claims volume has grown 60% in a year, pushing them past the band they bought into. The natural contract action would be to push them to a higher band on renewal; the committee instead structures a graduated step-up that recognises the volume growth without spiking the per-claim price. The insurer renews and expands a second product line in the same negotiation.

**Use Case 3: A Mass Consumer Promotion That Backfired**

A Q2 promotion offered a 30% first-service discount to new Mass consumer customers. The promotion drove acquisition above target. The six-month review found that promo-acquired customers churned at 2.3x the rate of organic customers, and ARPA was 26% lower. The committee discontinues the promotion structure, replaces it with a value-added first-service offer (an extra service item rather than a price discount) that protects the price anchor while still driving acquisition.

## 8. Related Topics

- File 06: Expansion revenue motion (packaging supports expansion)
- File 10: Anti-churn pricing dynamics (pricing's role in retention)
- File 13: Renewal negotiation playbook (renewal pricing)
- File 14: Strategic account management (strategic pricing)
- File 16: Customer segmentation strategy (segment-aware pricing)
- File 15: Voice of customer program (feedback inputs)

## 9. Sources

- Van Westendorp, "Price Sensitivity Meter," 1976
- Conjoint analysis academic literature
- HBR, "The Strategy and Tactics of Pricing"
- Internal pricing committee minutes, FY24, FY25
- Customer interviews, FY26 annual cycle

## 10. Audiences

- **Primary**: Finance, Product, Sales leadership, CS leadership
- **Secondary**: Strategy, Marketing
- **Tertiary**: Executive, Board (annual review)
