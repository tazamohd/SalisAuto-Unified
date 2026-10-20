# Anti-Churn Pricing Dynamics — Pricing as a Retention Instrument

## Executive Summary

Pricing decisions made in isolation from retention dynamics destroy more value than they create. This document specifies the SalisAuto anti-churn pricing system in operating detail: the annual prepay discount, the multi-year commit ladder, the grandfathering doctrine, the engineered downgrade paths, the pricing-package consolidation programme that simplifies a sprawl of legacy SKUs, the discount discipline that protects margin without strangling deals, the contractual structures (uplift clauses, true-up clauses, evergreen renewals) that institutionalise retention, and the KPI scaffolding the CFO and VP Customer Success co-own against a 92% gross logo retention target. The motion is built on a single principle: pricing should be the floor under retention, not a hidden tax that produces churn at the renewal moment.

## Table of Contents

1. The Strategic Role of Pricing in Retention
2. Annual Prepay and Multi-Year Commit Architecture
3. The Grandfathering Doctrine
4. Engineered Downgrade Paths
5. Pricing-Package Consolidation
6. Discount Discipline and Approval Architecture
7. Renewal Contractual Mechanics
8. KPIs, Governance, and the Pricing Council
9. Practical Use Cases
10. Related Topics, Sources, and Audiences

## 1. The Strategic Role of Pricing in Retention

Pricing as a retention instrument is an underweighted lever in most SaaS companies. The default mode is to set prices, leave them mostly alone, and react to churn through CSM intervention. We do better than that.

### 1.1 The Three Strategic Mandates

**Mandate 1 — Reduce price-induced churn.** A meaningful fraction of churn is pricing-induced — at renewal the customer is shocked by an uplift, can't justify the spend, or finds a cheaper alternative. We aim to eliminate this category by structuring pricing to be predictable, fair, and accommodating to lifecycle changes.

**Mandate 2 — Lengthen contract duration.** Multi-year customers churn less than annual customers (4.1% vs 7.8%). Pricing must make multi-year materially attractive without giving away unjustified margin.

**Mandate 3 — Preserve grandfathered relationships.** Customers who joined us before a price rise should not feel punished for their tenure. Grandfathering is both ethical practice and competitive moat.

### 1.2 The 92% Gross Retention Target

The board target is 92% gross logo retention. The pricing system carries explicit responsibility for ~250bps of that target — the portion attributable to pricing-induced churn that would occur without these mechanisms.

| Retention Component | Contribution to Gross Retention |
|---|---|
| Product quality and adoption | +2.5% |
| CSM intervention | +1.8% |
| Pricing mechanisms (this doc) | +2.5% |
| Customer commercial health | +1.2% |
| Baseline non-pricing-induced churn | -8.0% |
| **Gross logo retention** | **~92%** |

### 1.3 The CFO-CS Joint Ownership

This is unusual: pricing dynamics are co-owned by the CFO and the VP Customer Success. The CFO owns margin and forecast; the VP CS owns retention. They run a Pricing Council with the CRO that adjudicates pricing decisions.

## 2. Annual Prepay and Multi-Year Commit Architecture

The contract duration ladder is the foundation of the retention pricing system.

### 2.1 The Ladder

| Term | Discount vs Monthly | Cash Timing |
|---|---|---|
| Monthly | 0% (list) | Monthly arrears |
| Annual (paid annually) | 12% | Annual upfront |
| Annual (paid quarterly) | 8% | Quarterly upfront |
| 2-year (paid annually) | 18% | Annual upfront x2 |
| 3-year (paid annually) | 24% | Annual upfront x3 |
| 3-year (full prepay) | 30% | Upfront x3 |

### 2.2 The Economics

The 12% annual discount reflects: cash-flow value of upfront payment (~3%), churn reduction value (~5%), and CAC efficiency (~4%). The math is documented and reviewed annually by the CFO.

Multi-year terms layer additional churn-reduction value. A 3-year commit has near-zero churn during the term and substantially higher renewal probability at term end (89% vs 78% for serial annuals).

### 2.3 The Multi-Year Sell Discipline

CSMs and AEs are trained to offer multi-year terms at renewal. The script is:

1. Lead with renewal at current term unless customer signals dissatisfaction
2. Once renewal intent is confirmed, surface the 2-year and 3-year alternatives
3. Quantify the discount in absolute SAR over the term
4. Quantify the price lock against future uplifts
5. Identify any deal-blockers (budget approval, internal politics)
6. Negotiate to close

### 2.4 The Cancellation Clause for Multi-Year

Multi-year contracts include a fair-out clause: in the event of customer acquisition, ownership change, or business closure, the customer may terminate with 60 days' notice and a pro-rata refund. The fair-out clause removes the principal objection to long-term commit.

### 2.5 The True-Up Clause

Multi-year contracts include an annual true-up: if the customer adds branches or seats during the term, those additions are priced at the original tier rate, not at then-current rates. Adds are billed annually.

## 3. The Grandfathering Doctrine

Grandfathering is the explicit recognition that tenured customers signed under conditions different from new customers, and that we honour those conditions.

### 3.1 The Doctrine

When SalisAuto raises prices, existing customers are honoured at their original rate for the duration of their current term plus one full renewal. So a customer on a 1-year contract at the old price gets the old price through their next full year. A customer on a 3-year contract gets the old price through three more years.

After the grandfather window, the customer transitions to current pricing at the next renewal — with 120 days' notice and a structured conversation about how to land softly.

### 3.2 The Grandfathering Register

Every grandfathered arrangement is tracked in the Grandfathering Register, owned by RevOps. The register includes:

- Customer ID and account name
- Grandfathered rate
- Original signing date
- Grandfather sunset date
- Trigger event (which price rise generated the grandfather)
- Renewal-conversation date (120 days before sunset)
- Owner (CSM and AE pair)
- Status

The register is reviewed monthly by the VP CS and quarterly by the CFO.

### 3.3 The Sunset Mechanic

When a grandfather is sunsetting, the standard playbook is:

```
Sunset minus 120 days: CSM-led conversation
Sunset minus 90 days: Written proposal to customer
Sunset minus 60 days: Negotiation and decision
Sunset minus 30 days: Contract execution
Sunset day: New pricing takes effect
```

The conversation is positioned not as a price increase but as a structured transition to current pricing, often paired with packaging consolidation (section 5) and module additions that increase total value.

### 3.4 The Outcome Pattern

Historically, 85% of grandfather-sunset customers retain at the new pricing. 9% retain after additional negotiation (typically a 1-year transitional rate). 6% churn. The pattern is steady across cohorts.

### 3.5 The Grandfathering Anti-Pattern

We explicitly avoid these anti-patterns:

- Hidden grandfathers (customer doesn't know they're grandfathered until they ask)
- Indefinite grandfathers with no defined sunset
- Selective grandfathering by squeaky wheel
- Resetting the grandfather window every time the customer expands

## 4. Engineered Downgrade Paths

A customer who needs to downgrade should have a path that keeps them as a customer rather than forcing them to churn.

### 4.1 The Downgrade Triggers

Customers downgrade because of:

- Business contraction (branch closure, fleet reduction)
- Seasonal slowdown
- Acquisition by larger group that already has a vendor
- Cash flow pressure
- Restructuring

Without engineered downgrade paths, these customers become churn.

### 4.2 The Downgrade Catalogue

| From | To | Savings | Notes |
|---|---|---|---|
| Pro tier | Growth tier | ~SAR 11,000/yr | Loses BI Suite, SSO, advanced API |
| Growth tier | Starter tier | ~SAR 7,200/yr | Loses Inventory Pro, capped seats |
| 3-branch package | 2-branch package | Pro-rated by branch | Branch decommissioned |
| Multi-Branch Console attached | Console unattached | -SAR 19,000/yr | Loses cross-branch reporting |
| Annual term | Quarterly term | (0% discount lost) | Pays 4% more |
| Standard support | Self-service support | -SAR 8,000/yr | Loses dedicated CSM |

### 4.3 The Downgrade Approval

Most downgrades self-serve in the billing portal. Downgrades that would normally require sales attention (tier downgrades, support tier changes) are accessible to CSMs in Gainsight. The CSM logs the reason; if the reason indicates churn risk, a retention motion is triggered.

### 4.4 The "Pause" Option

For seasonal customers, a pause option freezes the contract for up to 90 days. Data and configurations are preserved; billing pauses. The pause exists because some Saudi automotive segments have meaningful seasonality (e.g., fleet operators during Hajj season).

Pause utilisation is low (~22 customers in 2025) but the option's existence preserves the relationship in cases where it's used.

### 4.5 The Win-Back Programme

Customers who fully cancel are added to a win-back programme. After 60 days dormant, an outreach email offers reactivation at the current rate with a "welcome back" credit equal to one month of service. Win-back rate over 18 months: 8%.

## 5. Pricing-Package Consolidation

Over time, pricing accumulates entropy. Old SKUs, custom variants, one-off discounts, and special arrangements multiply. Periodic consolidation is essential.

### 5.1 The Sprawl Problem

As of Q4 2025, SalisAuto had 47 distinct active pricing SKUs across the customer base, ranging from current packages to legacy 2022 packages that we no longer sell. The sprawl created:

- CSM confusion ("what are they paying for?")
- Customer confusion ("am I on a good plan?")
- Revenue recognition complexity
- Difficulty in churn analysis
- Painful contract drafting

### 5.2 The Consolidation Programme

A 2026 consolidation programme reduces 47 SKUs to 11 packages aligned to current sales motion:

| Package | Tier | Target Segment |
|---|---|---|
| Starter | Entry | 1-2 branch independents |
| Starter Plus | Entry+ | Starter with 1 module |
| Growth Core | Mid | 3-5 branches |
| Growth Plus | Mid+ | Growth with 2 modules |
| Pro Core | Pro | 6-10 branches |
| Pro Plus | Pro+ | Pro with 3+ modules |
| Enterprise Core | Enterprise | 11+ branches, SSO, custom |
| Enterprise Plus | Enterprise+ | Enterprise with Fleet Portal |
| Fleet Specialist | Vertical | Fleet-dominant customers |
| Multi-Region | Vertical | Multi-region groups |
| Custom | Bespoke | Sub-1% of book; CFO-approved |

### 5.3 The Migration Approach

Migration is conducted via a structured renewal conversation. The CSM presents the customer's current state, the matched new package, and any net change in price (positive, negative, or neutral). Customers see clear benefits or are offered transition pricing.

### 5.4 The Communication Standard

Customers receive:

- A written explanation of the consolidation 90 days before their renewal
- A 1:1 walkthrough with their CSM
- A side-by-side comparison of current vs new
- A path to ask questions and negotiate

No customer is migrated without consent.

### 5.5 The Consolidation Metrics

Programme success is measured by:

| Metric | Target |
|---|---|
| Customers consolidated | 80% by end-2026 |
| Net revenue impact | -2% to +5% (neutral to mildly accretive) |
| Customer satisfaction post-migration | CSAT 4.5+ |
| Churn associated with consolidation | <1% of migrated cohort |

## 6. Discount Discipline and Approval Architecture

Discounts are necessary but pernicious. Discipline matters.

### 6.1 The Discount Ladder

| Discount % | Approver | Documentation Required |
|---|---|---|
| 0–10% | AE / CSM | Reason logged in deal record |
| 11–20% | Sales Director / RVP CS | Reason + competitive evidence |
| 21–30% | VP Sales / VP CS | Reason + customer business justification |
| 31–40% | CRO + CFO | Margin analysis + customer LTV |
| 41%+ | CEO | Strategic rationale memo |

### 6.2 The Audit

Quarterly, the CFO and RevOps audit discounts above 20%. Patterns of repeated discount escalation by specific reps are reviewed and addressed through coaching.

### 6.3 The Renewal Discount Reset

Discounts negotiated at initial sale do not automatically perpetuate at renewal. At renewal, the contract resets to current pricing minus any structural discount (multi-year, prepay) and minus a "loyalty premium adjustment" that smooths the transition.

### 6.4 The "List Price Anchor"

Sales is required to lead with list price in every customer-facing conversation. Discounts come later, as a negotiated outcome. Leading with list anchors the customer's expectation; leading with discount destroys margin and trains the customer to negotiate harder.

### 6.5 The Sunset of Promotional Discounts

Promotional discounts (limited-time offers) sunset on a defined date. We do not extend promos to specific customers after expiry except by explicit CFO approval. The discipline preserves the integrity of the next promo.

## 7. Renewal Contractual Mechanics

The renewal contract itself encodes retention through structural clauses.

### 7.1 The Standard Uplift Clause

Annual contracts include a 4% annual uplift clause that applies at the start of each year. The uplift is published in advance and not negotiable for the duration of the term.

The 4% uplift produces:

- Predictability for the customer
- Modest revenue compounding
- Avoidance of renewal-time pricing shocks

### 7.2 The Evergreen Renewal

Annual contracts auto-renew unless cancelled with 60 days' notice. The evergreen reduces administrative friction and lengthens average customer life. The notice window is respected — no surprise non-cancellation.

### 7.3 The Renewal Forecast

Each renewal is forecasted 180 days in advance with a probability score derived from the health score, persona, recent behaviour, and CSM input. Forecast confidence is reported to the CFO monthly.

### 7.4 The Renewal Pipeline Hygiene

| Stage | Days Before Renewal |
|---|---|
| Initial commercial proposal | 120 days |
| Negotiation conversations | 90–60 days |
| Final contract terms | 60–30 days |
| Signature | 30–0 days |
| Auto-renewal trigger | 0 day |

If a renewal slips past the signature window without explicit customer action, the auto-renewal mechanism activates. The customer is informed by automated communication.

### 7.5 The Renewal Save Motion

For at-risk renewals identified at the 120-day mark, a save motion is triggered: senior CSM engagement, exec sponsorship, custom commercial proposal, sometimes a packaged downgrade as an alternative to full churn. Save motion win rate: 64%.

## 8. KPIs, Governance, and the Pricing Council

The pricing system is governed in cadence.

### 8.1 The Pricing Council

Composed of the CFO, VP Customer Success, CRO, VP Product, and Head of RevOps. Meets monthly. Mandate: pricing decisions, packaging changes, discount audits, grandfather decisions, special arrangements.

### 8.2 The KPI Tree

| KPI | Owner | Cadence | Target |
|---|---|---|---|
| Gross logo retention | VP CS | Monthly | 92% |
| Net revenue retention | VP CS | Monthly | 128% |
| % of book on multi-year terms | RevOps | Quarterly | 38%+ |
| % of book on annual prepay | RevOps | Quarterly | 78%+ |
| Grandfather sunset retention | RevOps | Quarterly | 85%+ |
| Renewal save motion win rate | VP CS | Monthly | 60%+ |
| Avg discount % (new logos) | RevOps | Monthly | <14% |
| Avg discount % (renewals) | RevOps | Monthly | <8% |
| SKU count active in book | RevOps | Quarterly | <15 by end-2026 |
| Auto-renewal rate (annual contracts) | RevOps | Monthly | 88%+ |

### 8.3 The Quarterly Review

Once a quarter, the Pricing Council conducts a deep review: cohort retention by signing year, retention by package, retention by discount level, grandfather pipeline, package consolidation progress, and competitor pricing intelligence.

### 8.4 The Annual Pricing Refresh

Once a year, the Pricing Council reviews list prices, package compositions, multi-year terms, and discount discipline against revenue plan and competitive position. Changes are timed to a defined "pricing day" — typically Q1 — and announced to the customer base with the prescribed notice.

## 9. Practical Use Cases

### Use Case 1 — Multi-Year Lock During Renewal

A Pro-tier 5-branch customer approaches renewal at SAR 132,000/year ARR. The CSM positions a 3-year commit at 24% discount versus current rate, locking the price for three years against the 4% annual uplift. The customer signs a 3-year for SAR 100,320/year, prepaid annually. Outcome: SalisAuto sacrifices SAR 31,680/year x 3 = SAR 95,040 of potential price growth, but locks SAR 300,960 of contracted revenue and removes churn risk for 36 months. Net positive EV given churn probability.

### Use Case 2 — Grandfather Sunset Handled Well

A 2022-vintage customer signed at SAR 18,000/branch (old price list) and now operates 8 branches. The grandfather sunset triggers in Q3 2026. The CSM begins the conversation 120 days out, proposing transition to the new Pro Core package at SAR 24,000/branch list. The customer balks. The CSM offers a 2-year commit at SAR 21,500/branch — a phased transition. The customer accepts. SalisAuto recovers most of the price gap; the customer feels respected.

### Use Case 3 — Engineered Downgrade Saving a Churn

A customer's business contracts: they sold 3 of their 8 branches. They call the CSM saying they want to cancel because they can't afford the contract. The CSM walks them through the engineered downgrade: drop from 8 branches to 5, drop Multi-Branch Console (still useful at 5 but not essential), retain Pro tier. New ARR: SAR 84,000 vs former SAR 168,000. The customer remains; SalisAuto retains 50% of the revenue rather than losing 100% to churn. Net positive even with the downgrade.

## 10. Related Topics, Sources, and Audiences

### 10.1 Related Topics

- `theme_05_customer_lifecycle/04_predictive_churn_modeling.md`
- `theme_05_customer_lifecycle/06_expansion_revenue_motion.md`
- `theme_03_revenue_operations/02_pricing_packaging_strategy.md`
- `theme_03_revenue_operations/05_renewal_motion.md`

### 10.2 Sources

- OpenView SaaS Benchmarks Report 2025 — retention by term length
- ProfitWell pricing benchmarks — discount discipline
- Internal Pricing Council Charter, January 2026 revision
- Grandfathering Register specification v1.4

### 10.3 Audiences

- CFO and Finance Leadership
- VP Customer Success
- CRO and Sales Leadership
- VP Product (packaging implications)
- RevOps (operational owner)

### 10.4 SalisAuto Specifics Referenced

- CSAT 4.6 baseline / NPS +62 (renewal forecast inputs)
- Loyalty programme Bronze→Platinum (premium customer protection)
- 11-module catalogue feeding package consolidation
- Saudi seasonal calendar (Ramadan, Hajj) driving pause option
- Multi-Branch Console as standard package component at 3+ branches
- Saudi PDPL compliance (contract templates and notice language)
