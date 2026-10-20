# Expansion Revenue Motion — Cross-Sell, Upsell, and Branch Expansion

## Executive Summary

Expansion revenue is the single largest lever SalisAuto has for compounding ARR growth without commensurate CAC. Today, 41% of net-new ARR in the SLIS-GMS book of business comes from existing customers expanding seats, branches, modules, or service tiers. This document specifies the SalisAuto expansion motion in operating detail: the signal-detection model that surfaces expansion-ready accounts, the CSM-owned expansion targets and their quota construction, the cross-sell catalogue mapped to customer maturity, the multi-branch expansion playbook tuned to Saudi automotive chains, the pricing architecture for expansion (including grandfathering, ramp deals, and pooled commitments), the partnership with sales on co-owned opportunities, and the KPI scaffolding the VP Customer Success uses to manage the motion against a 128% net revenue retention target.

## Table of Contents

1. The Strategic Role of Expansion Revenue
2. Expansion Signal Detection
3. The Expansion Catalogue
4. CSM Expansion Targets and Quota Mechanics
5. Branch Expansion Playbook
6. Pricing Architecture for Expansion
7. CS and Sales Co-Ownership Model
8. KPIs, Dashboards, and the Expansion Operating Cadence
9. Practical Use Cases
10. Related Topics, Sources, and Audiences

## 1. The Strategic Role of Expansion Revenue

Expansion is to a vertical SaaS business what compounding interest is to a savings account: the engine that turns a flat-line ARR base into an exponential curve. For SalisAuto, expansion has three mandates.

### 1.1 The Three Mandates

**Mandate 1 — Outpace gross churn.** With a 7.8% gross logo churn baseline, the business needs ~9% expansion just to stand still on ARR. Anything above that is real growth. Our 24% gross expansion rate yields ~16% net growth from the installed base alone.

**Mandate 2 — Deepen customer dependence.** Each additional module, branch, or seat raises switching costs. Customers with 4+ modules churn at 2.1% annually; single-module customers churn at 11.4%.

**Mandate 3 — Improve unit economics.** Expansion revenue carries no CAC and a 92% gross margin (versus 76% for net-new logos when sales commission and onboarding cost are loaded in). Every SAR of expansion is structurally more valuable than every SAR of net-new.

### 1.2 The 128% NRR Target

The board target for FY26 is 128% net revenue retention. Decomposed:

| Component | Annual Rate | Notes |
|---|---|---|
| Gross logo churn | -7.8% | Stable baseline, modest improvement targeted |
| Downsell / contraction | -4.5% | Tracked separately, mostly seat reduction |
| Gross expansion | +40.3% | Cross-sell, upsell, branch additions |
| **Net revenue retention** | **+128.0%** | |

128% NRR places SalisAuto in the top quartile of vertical SaaS benchmarks (Bessemer cloud index median = 110%).

### 1.3 Expansion Versus New-Logo Cost of Acquisition

| Metric | New Logo | Expansion |
|---|---|---|
| Avg deal size (ARR) | SAR 62,000 | SAR 38,000 |
| CAC | SAR 28,500 | SAR 4,200 |
| Sales cycle | 94 days | 28 days |
| Win rate | 22% | 64% |
| Year-1 gross margin | 76% | 92% |

A SAR spent on expansion enablement generates 4.3x more ARR than a SAR spent on new-logo acquisition.

## 2. Expansion Signal Detection

Expansion does not happen by accident. It happens because we noticed an account had crossed a threshold — and we acted within days, not months.

### 2.1 The Signal Inventory

We track 31 expansion signals organised in five families.

**Usage-based signals.** Seat utilisation at 88%+, branch capacity at 92%+, API call volume crossing a tier threshold, sustained spike in concurrent users, near-quota events on rate limits.

**Behavioural signals.** A user clicks repeatedly on a feature gated behind a higher plan, the Owner opens the billing page three times in a week, a Branch Manager downloads the "multi-branch comparison" report repeatedly, search terms in in-product help suggest discovery of an unavailable capability.

**Lifecycle signals.** The customer crosses 12, 24, or 36 months tenure (renewal moments are expansion moments), a new branch opens (visible from their LinkedIn, their commercial registry filings, or a tip from the CSM), a leadership change (new GM, new Operations Director).

**Commercial signals.** Revenue growth exceeds 30% YoY (tracked from public data, Mubasher, or the CSM's notes), a fundraise event, an acquisition (theirs of someone else, or of them by a group), publishing of an expansion plan in the press.

**Support and engagement signals.** A spike in support ticket volume on a particular module suggests heavy use; community participation increases meaningfully; Academy completion across multiple champions.

### 2.2 The Signal-to-Score Model

Each signal carries a weight (0.5–3.0). Signal scores are summed at the account level and refreshed nightly in Snowflake. Accounts crossing a threshold (24+) appear on the CSM expansion queue the following morning. Accounts crossing 36+ trigger an immediate Slack notification to the CSM and the AE.

```
Signal Inputs (31)             Weight Matrix         Account Score
+-------------------+         +-----------------+   +--------------+
| Usage metrics     |  ----> | Signal weights  | ->| Sum per acct |
| Behavioural       |        | (0.5 - 3.0)     |   | Rolling 30d  |
| Lifecycle         |        | Recency decay   |   | Trended      |
| Commercial intel  |        | Multi-signal    |   |              |
| Support + Engage  |        |   compounding   |   |              |
+-------------------+         +-----------------+   +--------------+
                                                          |
                                                          v
                                                  +-----------------+
                                                  | Expansion Queue |
                                                  | (>= 24)         |
                                                  +-----------------+
                                                          |
                                                          v
                                                  +-----------------+
                                                  | Urgent Trigger  |
                                                  | (>= 36) -> Slack|
                                                  +-----------------+
```

### 2.3 False Positives and CSM Override

The model is a starting point, not a verdict. The CSM marks signals as "real" or "noise" in Gainsight; the model trains on their feedback. After 18 months of training, precision is at 0.71 — meaning 71% of accounts that score above 24 do produce an expansion conversation. The remaining 29% are either premature, mistargeted, or simply not ready.

### 2.4 Negative Signals — When NOT to Expand

We also track signals that say "do not push expansion now." A drop in NPS below 7, a major support escalation in the past 14 days, a renewal in <60 days where the renewal is at risk, or any active churn-prevention case suppresses the expansion CTA. We do not double-down on stressed accounts.

## 3. The Expansion Catalogue

Expansion takes 11 forms in the SalisAuto book.

### 3.1 The Catalogue

| Expansion Type | Avg ARR Lift | Typical Trigger | CSM-led or Sales-led |
|---|---|---|---|
| Additional seats (champion-side) | +SAR 4,800/yr | Hiring, role split | CSM |
| Additional seats (technician-side) | +SAR 2,400/yr | Capacity utilisation 88%+ | CSM |
| New branch | +SAR 26,000/yr | Branch opening | Co-owned |
| New module — Inventory Pro | +SAR 18,000/yr | Heavy parts catalogue | CSM |
| New module — BI Suite | +SAR 22,000/yr | Repeated export-to-Excel | CSM |
| New module — Warranty Manager | +SAR 14,000/yr | Warranty volume threshold | CSM |
| New module — Fleet Portal | +SAR 32,000/yr | Fleet customer wins | Sales-led |
| New module — Multi-Branch Console | +SAR 19,000/yr | Crossing 3 branches | CSM |
| Tier upgrade (Growth → Pro) | +SAR 11,000/yr | API/report quota hit | CSM |
| Tier upgrade (Pro → Enterprise) | +SAR 45,000/yr | Compliance / SSO need | Sales-led |
| Professional services attach | +SAR 28,000 (one-off) | Custom integration ask | Co-owned |

### 3.2 The Maturity Map

Different expansions become relevant at different customer maturities.

| Customer Stage | Most Likely Expansion |
|---|---|
| 0–6 months | Additional technician seats |
| 6–12 months | Inventory Pro, additional champion seats |
| 12–18 months | BI Suite, Warranty Manager |
| 18–24 months | Tier upgrade to Pro, Multi-Branch Console |
| 24+ months | Fleet Portal, Enterprise tier, PS attach |
| Mature multi-branch | Branch additions ongoing |

The CSM's expansion plan for each account is built off this map plus the signal data.

### 3.3 Module Anatomy

Each module has a defined trial path. The customer can flip on a 14-day trial of any module (except Fleet Portal and Enterprise tier) from within product without a sales touch. Conversion from trial to paid: 38% across all modules; 61% for trials initiated after a CSM-led demo.

### 3.4 The "Bring Your Own Module" Anti-Pattern

We explicitly reject the practice of customers cobbling together third-party tools to replicate module functionality. The CSM is trained to identify this — "we use a Google Sheet for warranty tracking" is an unmistakable expansion signal — and to position the SalisAuto module as the consolidated alternative.

## 4. CSM Expansion Targets and Quota Mechanics

The CSM organisation carries an explicit expansion target, not a vague aspiration.

### 4.1 The Quota Construction

Each CSM owns a book of 28 accounts. The book is segmented by ARR and complexity. Each CSM's quota is constructed bottoms-up:

| Component | Avg per Book | Calculation |
|---|---|---|
| Renewal base | SAR 2.4M ARR | Sum of in-year renewals |
| Expansion target | SAR 720,000 (30% of base) | Set by RevOps |
| Retention floor | 92% gross logo retention | Hard floor; misses are escalated |

A CSM at 100% renewal and 100% expansion attainment earns 18% of their on-target earnings as variable. Above-quota expansion is accelerated (1.3x multiplier above 100%, 1.6x above 120%).

### 4.2 The Expansion Pipeline Standard

CSMs maintain expansion pipeline coverage of 3.0x. So a CSM with a SAR 720,000 expansion target carries SAR 2.16M of qualified expansion opportunities at any given time. The pipeline is reviewed weekly with the RVP CS.

### 4.3 The Disqualification Discipline

Pipeline hygiene matters. An expansion opportunity that has not progressed in 60 days is automatically reviewed; if there is no concrete next step, it is disqualified out. We would rather have a smaller, real pipeline than a bloated, fictional one.

### 4.4 The CSM-AE Pairing

For accounts above SAR 250,000 ARR, the CSM is paired with a named AE. The AE owns commercial structuring for any expansion above SAR 50,000; the CSM owns the relationship, signal detection, and the sub-SAR-50,000 deals. The pairing is documented in a written charter — who owns what, who notifies whom, how variable compensation is split.

### 4.5 Compensation Symmetry

Both CSM and AE are paid on the expansion when both contribute. Splits range from 100/0 (pure CSM-led) to 50/50 (true co-sell) to 30/70 (sales-led with CSM support). Pre-agreed in the deal record.

## 5. Branch Expansion Playbook

A new branch opening at an existing customer is the single most valuable expansion event in the catalogue. Each new branch represents SAR 26,000 ARR average and triggers further downstream expansions.

### 5.1 The Saudi Automotive Branch Dynamic

Saudi automotive chains expand aggressively. A successful 3-branch chain in Riyadh's eastern suburbs typically expands to Dammam within 18 months. The CSM's job is to know about the new branch before the customer announces it publicly.

### 5.2 The Signal Sources

We track new-branch signals from five sources: customer LinkedIn announcements, Saudi Commercial Registry filings (via a third-party data feed), CSM relationship intelligence ("the GM mentioned at coffee that they're scouting Jeddah"), site visits, and a customer's repeated downloads of the "multi-branch comparison" template.

### 5.3 The Pre-Branch Engagement

When a signal fires, the CSM books a "branch readiness" call with the Owner. The agenda: capacity, inventory transfer process, branch-level reporting, staffing implications. The outcome is either a verbal commit to add the branch to the SalisAuto contract before launch, or a clear no-go.

### 5.4 The Provisioning Playbook

Once the branch is committed, an Onboarding PM is assigned for the branch onboarding — even though the customer is not new. The playbook compresses to 30 days because the customer already knows the product. Key steps:

```
Day 0   Branch added in master config; ID assigned
Day 3   Inventory sync from HQ; opening balances loaded
Day 5   Staff users provisioned; permissions inherited from existing branches
Day 7   Branch sandbox available; staff training begins
Day 14  Live for soft launch; CSM on-site if Tier 1 customer
Day 21  Branch operational metrics reviewed
Day 30  Branch promoted to "normalised" in dashboard; CSM cadence resumes
```

### 5.5 Cross-Branch Standardisation

The CSM uses the branch addition as a moment to push for standardisation — standardised SKU coding, standardised price lists, standardised hand-off workflows. Standardised customers expand faster and renew at higher rates.

### 5.6 Multi-Branch Console Attach

The Multi-Branch Console module becomes economically rational at 3+ branches. The CSM positions it during branch-3 conversations. Attach rate at branch-3: 71%.

## 6. Pricing Architecture for Expansion

The pricing of expansion is as important as the discovery of expansion. Poorly priced expansion frustrates customers and erodes margin.

### 6.1 The Pricing Philosophy

Three principles govern expansion pricing.

**Principle 1 — Predictability over optimisation.** Customers should be able to predict what an additional branch or module will cost without calling sales. The website price list shows expansion module prices openly.

**Principle 2 — Volume discounts at meaningful thresholds.** Discount tiers kick in at branch counts of 3, 5, and 10. The thresholds are stable and published.

**Principle 3 — Grandfathering for tenured customers.** Customers who signed before a price increase are honoured at their original rate for the duration of their then-current term plus one renewal. Above-board, predictable, fair.

### 6.2 The Per-Branch Pricing

| Branch Count | Per-Branch List Price | Discount vs Branch 1 |
|---|---|---|
| 1 | SAR 26,000 | 0% |
| 2 | SAR 24,500 | 6% |
| 3 | SAR 22,800 | 12% |
| 4–5 | SAR 21,000 | 19% |
| 6–10 | SAR 18,500 | 29% |
| 11+ | Negotiated | — |

### 6.3 Ramp Deals

For customers expanding aggressively, a ramp deal lets them commit to a 3-branch contract today, with branches 2 and 3 activating at agreed dates with no further negotiation. The ramp deal locks pricing at the 3-branch tier from day 1, even while only 1 branch is live.

### 6.4 Pooled Commitments

For enterprise customers with predictable but ambiguous branch growth, a pooled commitment ("we will deploy 6 branches by month 18 against a SAR 130,000 minimum") replaces per-branch contracting. The customer prepays a pool and draws against it; SalisAuto books the revenue as branches activate.

### 6.5 Module Pricing Layering

Module pricing layers on top of branch pricing rather than multiplying. So a 3-branch customer adding Inventory Pro pays SAR 18,000/year for the module regardless of branch count. The simplicity is deliberate — customers can compute their own price.

### 6.6 The Grandfathering Register

Every grandfathered pricing arrangement is tracked in the Grandfathering Register, owned by RevOps, with a sunset date and a renewal-conversation trigger. When the grandfather expires, the customer is given 90 days' notice and a transition plan.

### 6.7 Expansion Discount Discipline

Discounts above 15% on expansion require Director CS sign-off; above 25% require VP CS sign-off; above 35% require CFO sign-off. The escalation produces deliberate friction and protects margin.

## 7. CS and Sales Co-Ownership Model

Expansion lives at the intersection of Customer Success and Sales. Without an explicit ownership model, the intersection becomes a battleground.

### 7.1 The Charter

The CS-Sales charter, refreshed annually, defines:

- Account size thresholds for CSM-led, co-led, and sales-led expansion
- Deal size thresholds for variable compensation splits
- Notification protocols (who pings whom, when)
- Escalation paths for disputes
- The shared "one team" objective

### 7.2 The Deal Lifecycle

```
Signal detected (CSM)
        |
        v
Qualified opportunity logged in HubSpot
        |
        v
+------ Triage by deal size ------+
|                                  |
v                                  v
< SAR 50,000                  >= SAR 50,000
CSM-led                       AE engaged
|                                  |
v                                  v
CSM closes                    Co-sell motion
|                                  |
+--------+--------+----+
                 |
                 v
        Deal closed; revenue booked
        Variable comp split per charter
```

### 7.3 The Weekly Pipeline Review

CSM, AE, and RVP CS meet weekly to review expansion pipeline. Each opportunity has a stage, a next step, a date, and a confidence score. Stale opportunities are surfaced and either advanced or killed.

### 7.4 The Quarterly Joint Plan

Each quarter, CSM and AE write a joint plan for top-10 accounts. The plan covers: expansion targets, key milestones, executive engagements, risks, and explicit who-does-what. The plan is reviewed by the RVP CS and the Regional Sales Director.

## 8. KPIs, Dashboards, and the Expansion Operating Cadence

The expansion motion is measured in obsessive detail.

### 8.1 The KPI Tree

| KPI | Owner | Cadence | Target |
|---|---|---|---|
| Net Revenue Retention | VP CS | Monthly | 128% |
| Gross Expansion Rate | VP CS | Monthly | 40%+ |
| CSM Expansion Attainment | RVP CS | Monthly | 100% |
| Expansion Pipeline Coverage | RVP CS | Weekly | 3.0x |
| Signal-to-Opportunity Conversion | RevOps | Monthly | 18%+ |
| Time from Signal to First Action | RevOps | Weekly | <72 hours |
| Multi-Branch Console Attach (branch-3) | CSM | Quarterly | 70%+ |
| Module Trial Conversion | CSM | Monthly | 38%+ |
| NRR by Cohort (signing year) | RevOps | Quarterly | Trend up |
| Grandfather Expiry Conversion | RevOps | Quarterly | 85% retention at new price |

### 8.2 The Dashboard

A single VP-CS dashboard in Tableau renders all 10 KPIs with trended history. Drill-downs reach the account level, the CSM level, and the signal level.

### 8.3 The QBR Mechanism

Each quarter, the VP CS conducts a structured review with each RVP. The review goes account-by-account for the top-25 expansion targets, week-by-week on the recent signal queue, and decision-by-decision on disqualifications. The discipline produces compounding improvement.

### 8.4 The Win-Loss Review

For every expansion >= SAR 100,000 ARR, a win-loss interview is conducted by RevOps with the customer (anonymised). Patterns are reported quarterly and inform changes to packaging, pricing, and motion.

## 9. Practical Use Cases

### Use Case 1 — Detecting and Converting a Branch Expansion at Al-Mansour Auto

Al-Mansour Auto operates 4 branches in Riyadh. In March 2026, the signal model fires: their seat utilisation has hit 91%, a new LinkedIn post from the GM mentions Jeddah, and the Branch Manager downloaded the multi-branch comparison report three times in a week. Score: 38, well above the urgent threshold.

The CSM books a branch-readiness call within 48 hours. The conversation surfaces a planned Jeddah branch opening in June and a possible second Jeddah location later. The CSM proposes a 2-branch ramp deal at the 5-branch pricing tier. The AE structures the commercial; the deal closes within 21 days. Total ARR lift: SAR 49,000 plus SAR 19,000 Multi-Branch Console attach plus SAR 18,000 Inventory Pro upgrade. Total: SAR 86,000 of net-new expansion ARR from a single signal.

### Use Case 2 — Tier Upgrade Triggered by API Quota

A growth-tier customer, FastFix Garage Group, is hitting their API quota every month. The signal model shows repeated 429 (rate-limit) errors from their fleet integration. The CSM proactively reaches out with a tier-upgrade proposal: Pro tier with 5x API headroom, BI Suite included, and SSO. The upgrade is a SAR 11,000 ARR lift, but the conversation surfaces a deeper need — they're building a custom fleet customer portal — and triggers a SAR 28,000 PS engagement. The CSM partners with sales; the deal closes 18 days later.

### Use Case 3 — Grandfather Expiry Handled Well

A 2022-vintage customer is on the old price list, paying SAR 18,000/branch. The grandfather sunset triggers in May 2026. The CSM notifies the customer 120 days ahead, walks them through the new structure, identifies that they qualify for the 6-branch tier given their current 7 branches, and proposes a 2-year commit at SAR 18,500/branch — a 3% lift that recovers most of the price gap without shock. The customer signs; gross retention preserved.

## 10. Related Topics, Sources, and Audiences

### 10.1 Related Topics

- `theme_05_customer_lifecycle/03_customer_success_automation.md`
- `theme_05_customer_lifecycle/04_predictive_churn_modeling.md`
- `theme_05_customer_lifecycle/07_partner_driven_growth.md`
- `theme_05_customer_lifecycle/10_anti_churn_pricing_dynamics.md`
- `theme_03_revenue_operations/02_pricing_packaging_strategy.md`

### 10.2 Sources

- Bessemer State of the Cloud 2025 — NRR benchmarks
- Gainsight Pulse 2025 — CSM-led expansion best practices
- Internal RevOps "Expansion Signal Model" specification v2.4
- SalisAuto CSM Charter, March 2026 revision

### 10.3 Audiences

- VP Customer Success
- Director Customer Success Managers
- RevOps and Pricing
- CFO and Finance Partner
- Sales Leadership (AE management)

### 10.4 SalisAuto Specifics Referenced

- CSAT baseline 4.6 / NPS +62 (signal-detection negative-trigger threshold)
- Bronze/Silver/Gold/Platinum loyalty tier mechanics (expansion qualifies tier movement)
- 24-role permission model (seat-add expansion mechanics)
- 11-module catalogue (Inventory Pro, BI Suite, Warranty Manager, Fleet Portal, Multi-Branch Console)
- Saudi Commercial Registry data feed (branch-expansion signal source)
