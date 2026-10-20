# Customer-Side Risk Deep Dive

**Document type:** Risk category deep dive — Customer-Side Risk (Concentration, Bankruptcy, Fraud Against SalisAuto, Churn-Linked Cash Risk)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, CRO / Head of Sales, Head of Customer Success, General Counsel (when appointed), AR/Collections function, External auditor, Series A/B investor counsel
**Status:** v1.0 — May 2026
**Owner:** Founder → CFO + CRO upon appointment
**Review cadence:** Monthly customer-credit and concentration review, quarterly Audit-Committee review, ad-hoc on customer-distress signals

---

## Executive Summary

Customer concentration is the most immediately tractable risk on SalisAuto's risk register because it is measurable, reportable monthly, and responsive to commercial action — yet it is also the risk most likely to materialise in the next 12-24 months. The current customer book of 47 paying accounts (May 2026) generates SAR 9.4M ARR with a top-1 concentration of 14%, top-3 of 32%, and top-5 of 47%. While none of these breach the conventional 10% / 30% / 50% caution thresholds materially, the underlying segment concentration (78% fleet operators in three sub-segments — rental, logistics, ride-hail) creates correlated default risk that single-customer percentages mask. This document maps four customer-side risk categories: (1) concentration risk — single-customer and segment-cluster exposure; (2) customer bankruptcy / insolvency — credit risk on AR balances and forward ARR; (3) customer fraud against SalisAuto — chargeback fraud, account-takeover-for-fraud, application fraud at onboarding; (4) churn-correlated cash shock — concentrated renewal timing creating cash-flow lumpiness. The risk register identifies 12 customer-side risks with top-3 FAIR ALE of SAR 487K/year, anchored on credit-loss scenarios for top-5 customers. Two customer-side risks rated Critical: (1) simultaneous distress in 2+ fleet-rental customers driven by sector down-cycle; (2) onboarding fraud where a fake fleet operator obtains AI-recommendation outputs for use in a downstream fraud scheme against insurers. This document codifies the customer credit policy, concentration limits, fraud-prevention controls, and early-warning customer-distress monitoring framework consistent with COSO ERM and FAIR.

---

## Table of Contents

1. Customer Concentration Profile
2. Customer Credit Risk and Bankruptcy
3. Customer Fraud Against SalisAuto
4. Churn-Correlated Cash Risk
5. Customer-Distress Early Warning System
6. Customer Risk Register and Quantification
7. KPIs, Governance, and Mitigations
8. Use Cases
9. Related Topics
10. Sources & References
11. Audiences

---

## 1. Customer Concentration Profile

### 1.1 Concentration metrics (May 2026)

| Metric | Value | Threshold (caution / action) | Status |
|---|---:|---|---|
| # paying accounts | 47 | n/a | n/a |
| Top-1 customer % ARR | 14% | 10% / 20% | Caution |
| Top-3 customer % ARR | 32% | 25% / 40% | Caution |
| Top-5 customer % ARR | 47% | 40% / 60% | Caution |
| Top-10 customer % ARR | 71% | 60% / 80% | Caution |
| HHI (Herfindahl-Hirschman, ARR-weighted) | 0.064 | 0.10 = moderate; 0.18 = high | Moderate |
| Segment top-1 (rental fleets) | 41% | 30% / 50% | Caution |
| Segment top-3 (rental + logistics + ride-hail) | 78% | n/a | Material |
| Geographic concentration (Riyadh) | 62% | n/a | Material |

### 1.2 Customer book composition

```
Segment              # cust    ARR (SAR)       % ARR
Rental fleets        16        3,860,000       41%
Logistics fleets     11        2,180,000       23%
Ride-hail fleets     7         1,310,000       14%
Corporate fleets     8         1,140,000       12%
Insurance partners   3         620,000         7%
Dealership SaaS      2         290,000         3%
                     ---       ---------       ---
Total                47        9,400,000       100%
```

### 1.3 Concentration risk taxonomy

| Concentration type | Definition | Why it matters for SalisAuto |
|---|---|---|
| Single-customer | One customer > N% ARR | Loss of customer = revenue shock |
| Segment-cluster | One segment dominates | Sector cycle correlated default |
| Geographic | One city/region dominates | Local shock affects multiple at once |
| Tenure | Many customers same renewal date | Renewal-timing cash lump risk |
| Decision-maker | Multiple customers share board members/owners | Correlated decision risk |
| Use-case | Many customers using same feature | Feature-led churn risk |

### 1.4 Concentration heat map

```
                Low % ARR (< 5%)     Medium (5-10%)     High (>10%)
Stable / Long   |  35 customers   |  9 customers     |  2 customers  |
tenure (>2yr)   |  SAR 3.1M ARR   |  SAR 2.8M ARR    |  SAR 2.1M ARR |
                |                 |                  |               |
Med tenure      |  8 customers    |  3 customers     |  1 customer   |
(1-2 yr)        |  SAR 0.5M ARR   |  SAR 0.7M ARR    |  SAR 0.2M ARR |
                |                 |                  |               |
New (< 1yr)     |  16 customers   |  4 customers     |  0            |
                |  SAR 0.7M ARR   |  SAR 0.3M ARR    |               |
```

### 1.5 Diversification roadmap

| Lever | 12-month target | Mechanism |
|---|---|---|
| Segment diversification | Add 2 new sub-segments (corporate fleets, insurance partners) | Targeted sales motion |
| Geographic diversification | Eastern + Western Province quota | Regional AE hire |
| Logo count | 47 → 80 paying accounts | Inbound marketing, ABM |
| Top-1 % ARR | 14% → 10% | Growth in book denominator |
| Segment HHI | Reduce dominant segment % below 35% | Mix tilt in new sales |

---

## 2. Customer Credit Risk and Bankruptcy

### 2.1 Customer credit-risk framework

| Tier | Definition | Credit terms | AR exposure cap |
|---|---|---|---|
| A | Investment-grade-equivalent / publicly listed parent | Net 30 standard | No cap |
| B | Established private, audited financials | Net 30 standard | SAR 300K |
| C | Mid-size, partial financial disclosure | Net 30 with periodic review | SAR 150K |
| D | New or thin-disclosure | Quarterly prepayment / Net 15 | SAR 75K |
| E | Watch (any distress signal) | Prepayment only | SAR 0 (no new AR) |

### 2.2 Credit assessment at onboarding

| Input | Source | Usage |
|---|---|---|
| Commercial registration (Wathiq) | MoCI | Existence, age, status |
| Financial statements | Customer-provided / audited | Tier classification |
| ZATCA tax certificate | Customer / direct | Tax compliance |
| GOSI good-standing | Customer / direct | Workforce compliance |
| Bank reference letter | Customer | Banking history |
| Trade-credit references | Customer | Payment behavior |
| Court judgment / litigation | Public records | Material litigation |
| Media / press scan | OSINT | Reputational signals |
| Beneficial ownership | Customer / Wathiq | UBO transparency |

### 2.3 AR ageing risk profile (May 2026)

| Bucket | SAR | % of AR | Aging risk |
|---|---:|---:|---|
| 0-30 days | 940,000 | 64% | Low |
| 31-60 days | 320,000 | 22% | Med |
| 61-90 days | 110,000 | 7% | High |
| 90+ days | 100,000 | 7% | Critical |
| **Total AR** | **1,470,000** | **100%** | — |

DSO 47 days (vs target 38). 90+ bucket dominated by 2 customers — both being managed through CS-led recovery.

### 2.4 Customer bankruptcy in KSA — practical realities

KSA's Bankruptcy Law (2018) introduced modern insolvency procedures including preventive settlement, financial restructuring, and liquidation. For a SaaS creditor:

- **Preventive settlement** — debtor-initiated, may impose stay; SaaS service continuity question
- **Financial restructuring** — moratorium typically; AR pre-petition typically unsecured
- **Liquidation** — proportional distribution; SaaS subscription typically rejected
- **Cross-border** — recognition of foreign proceedings limited
- **Average recovery for unsecured** — historically low (5-25%), highly dependent on case

### 2.5 Bankruptcy response protocol

| Stage | Action |
|---|---|
| Distress signal | Move to Tier-E; halt new AR; counsel briefing |
| Pre-filing | Negotiate prepayment / accelerated terms; preserve evidence; protect IP exposure |
| Filing | File proof of claim within statutory deadline; assess service-continuity question; coordinate with other vendors |
| In-procedure | Track moratorium; participate in creditor committee if material; assess sale or assignment of contract |
| Distribution | Receive proportional payment; close engagement; lessons-learned review |

### 2.6 Credit-loss provisioning

IFRS 9 expected-credit-loss model: stage 1 (12-month ECL), stage 2 (lifetime ECL on significant credit deterioration), stage 3 (credit-impaired). SalisAuto applies simplified approach for trade receivables using ageing matrix. Current provision SAR 78K (5.3% of AR), informed by historical loss experience plus forward-looking adjustment.

---

## 3. Customer Fraud Against SalisAuto

### 3.1 Customer-fraud taxonomy

| Fraud type | Description | Risk to SalisAuto |
|---|---|---|
| Application fraud (onboarding) | False registration to obtain product | Service abuse, AML/sanctions risk |
| Identity fraud at admin signup | Impersonation of legitimate-customer admin | Account takeover, data theft |
| Chargeback fraud (friendly fraud) | Disputing legitimate charges | Revenue leakage, processor risk |
| Payment fraud (stolen card / IBAN) | Initial payment with stolen instrument | Reversal, AML signals |
| Service abuse for downstream fraud | Using product output (AI recs, fraud-detection signals) to deceive a third party | Indirect liability + reputational |
| Subscription fraud (test-and-cancel) | Repeated trial abuse | Marginal cost burn |
| Insider-at-customer fraud | Customer employee misusing access | Liability for customer's losses |

### 3.2 Application-fraud signals at onboarding

```
Signal: shell CR with thin metadata
Signal: rapid-fire signup pattern
Signal: phone/email domain inconsistency
Signal: device fingerprint repeating across declined apps
Signal: IP geolocation mismatch with claimed location
Signal: payment instrument BIN-country mismatch
Signal: bank account just-opened
Signal: UBO obfuscation (nominee directors)
```

### 3.3 Service abuse for downstream fraud — case study scenario

A fake fleet operator subscribes to obtain AI-recommendation outputs (fraud-score, anomaly flag) which they then use to evade detection in a separate insurance fraud scheme — e.g., by structuring claims to score below SalisAuto's detection threshold. Mitigations:

- Customer-onboarding KYB plus UBO disclosure
- Behavioural model that flags abnormal query patterns (high-volume score probing, edge-case stress)
- Rate limiting + IP anomaly detection
- Service-output watermarking and audit-log retention
- Contractual prohibition on third-party use

### 3.4 Chargeback fraud and payment risk

Stripe Connect processes ~SAR 2.8M annual payment volume. Chargeback rate maintained below 0.4% — below 1% Stripe risk threshold. Controls:

- 3DS-secure for all card payments
- IBAN payment preferred for invoiced customers
- Refund-policy clarity, evidence retention
- Friendly-fraud response packet template

### 3.5 Insider-at-customer fraud

Risk: customer's employee uses SalisAuto access to commit fraud against customer's customers (e.g., a service technician using the operator's account to access SalisAuto fraud-detection output, then leaking it to claim brokers). Mitigation: customer-side admin role separation, audit-log access for customer admins, per-user activity reports for customer's internal audit, no inferred trust extension.

### 3.6 Customer-fraud control set

| Control | Implementation | Owner |
|---|---|---|
| KYB at onboarding | Wathiq + manual review | CS Ops |
| UBO disclosure | Contract requirement | Sales Ops |
| Behavioural monitoring (downstream fraud signals) | ML scoring on usage patterns | Engineering |
| Service rate limiting | Per-tenant tier limits | Platform |
| Watermarked outputs | Tenant-scoped output signatures | Engineering |
| Audit log retention | 24 months online + 5 years archive | Platform |
| 3DS payment | Stripe configuration | Finance |
| Friendly-fraud kit | Documented evidence template | Finance |
| Customer admin separation | Tenant configurable | Product |
| Chargeback monitoring | Stripe + finance dashboard | Finance |

---

## 4. Churn-Correlated Cash Risk

### 4.1 Renewal timing concentration

| Quarter | Renewals by ARR | % of ARR | Cash risk |
|---|---:|---:|---|
| Q1 2027 | 1,820,000 | 19% | Med |
| Q2 2027 | 3,420,000 | 36% | High |
| Q3 2027 | 1,940,000 | 21% | Med |
| Q4 2027 | 2,220,000 | 24% | Med-High |

Q2 2027 renewal concentration creates a single-quarter cash-shock scenario: a 10-point net-retention miss in Q2 would translate to SAR 342K cash shortfall in a single quarter.

### 4.2 Net Revenue Retention (NRR) sensitivity

| Scenario | NRR | Cash impact (1-quarter rolling, vs base 110%) |
|---|---:|---:|
| Base | 110% | 0 |
| Mild churn (1 mid-size loss) | 102% | -76,000 |
| Moderate (2 mid-size + 1 top-10) | 92% | -185,000 |
| Severe (sector cluster event) | 78% | -380,000 |
| Catastrophic (top-1 + sector) | 64% | -610,000 |

### 4.3 Cash-runway implications

```
Base case runway          18 months
Mild churn shock          17.4 months
Moderate churn shock      16.5 months
Severe churn shock        14.8 months
Catastrophic churn shock  12.9 months
```

Catastrophic-scenario runway still above 12 months because of fixed-cost discipline, but capital-availability for Series A may also be affected in correlated downturn.

### 4.4 Cash-defence levers (escalation)

| Trigger | Lever |
|---|---|
| Mild | Sales acceleration, hiring slowdown signal |
| Moderate | Hiring pause; renegotiate top-5 vendor terms; tighten AR DSO |
| Severe | Reduce non-critical spend 15-20%; consider bridge funding |
| Catastrophic | Comprehensive cost action; emergency Series A or bridge |

---

## 5. Customer-Distress Early Warning System

### 5.1 Signal taxonomy

| Signal category | Examples | Lead time |
|---|---|---|
| Financial | Late payment, partial payment, payment-instrument changes | 30-90 days |
| Engagement | Drop in login frequency, drop in API usage, support-ticket pattern shift | 30-60 days |
| Communication | CS/AE escalation, executive sponsor change, communication-tone shift | 60-180 days |
| Public | Press on layoffs, hiring freeze, regulatory action, lawsuit filing | 0-90 days |
| Industry | Sector-wide downturn, regulator action affecting sector | 90-180 days |
| Counterparty | Customer's customer-base (downstream) stress | 90-180 days |

### 5.2 Signal aggregation

The Customer Health Score combines financial-payment punctuality (35%), product-usage trend (30%), communication health (15%), public-signal monitor (10%), industry context (10%). Score 1-100; tiered (Healthy / Watch / At-Risk / Critical). Automated daily refresh from data sources, surfaced to CS in shared dashboard.

### 5.3 Action playbook by tier

| Tier | Score range | Action |
|---|---|---|
| Healthy | 75-100 | Standard cadence |
| Watch | 60-74 | CS proactive check-in within 2 weeks |
| At-Risk | 40-59 | QBR scheduled; CFO awareness; renewal-risk note to forecast |
| Critical | < 40 | Founder-level engagement; credit-tier reassessment; contingency plan |

### 5.4 Early-warning calibration

Backtest distress signals against historical churn (n=8 churns YTD 2024-2025). Lead-time achieved: 47 days median. Goal: 75 days. Improvement levers: deeper usage-pattern features, executive-change detection via LinkedIn signals (compliant), enhanced public-records monitoring.

---

## 6. Customer Risk Register and Quantification

### 6.1 Customer-side risk register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | CUST-001 | Sector cluster default (rental fleets) | 3×5=15 | Mitigating |
| 2 | CUST-002 | Top-1 customer churn / loss | 2×4=8 | Mitigating |
| 3 | CUST-003 | Customer bankruptcy with material AR | 3×4=12 | Mitigating |
| 4 | CUST-004 | Onboarding fraud (fake-fleet operator) | 3×4=12 | Mitigating |
| 5 | CUST-005 | Service abuse for downstream fraud | 2×4=8 | Mitigating |
| 6 | CUST-006 | Chargeback fraud surge | 2×3=6 | Mitigated |
| 7 | CUST-007 | Q2 renewal cluster cash shock | 3×4=12 | Mitigating |
| 8 | CUST-008 | Customer admin account-takeover | 2×4=8 | Mitigated |
| 9 | CUST-009 | Customer-counterparty distress cascade | 3×3=9 | Monitoring |
| 10 | CUST-010 | Application fraud at onboarding | 3×3=9 | Mitigating |
| 11 | CUST-011 | Friendly-fraud chargeback | 2×3=6 | Mitigated |
| 12 | CUST-012 | Saudization mandate affecting customer hiring | 2×2=4 | Monitoring |

### 6.2 FAIR quantification (top 4)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| CUST-001 | 0.10 | 1,200,000 | 800,000 | 200,000 |
| CUST-003 | 0.30 | 320,000 | 80,000 | 120,000 |
| CUST-007 | 0.25 | 380,000 | 120,000 | 125,000 |
| CUST-004 | 0.20 | 120,000 | 240,000 | 72,000 |
| **Top 4 total ALE** | | | | **517,000** |

Top-12 estimated ALE SAR 690K/year. Annual customer-risk program spend ceiling SAR 320K including credit-bureau access, behavioural-monitoring tooling, AR-collections function, fraud-detection compute.

### 6.3 Customer-risk heat map

```
                Low Impact     Medium Impact   High Impact      Very High Impact
High Likely    |               |               | Bankruptcy(003)| Cluster def  |
               |               |               | App fraud(010) | (001)        |
               |               |               | Renewal Q2(007)|              |
               |               |               | Onboard fraud  |              |
               |               |               | (004)          |              |
Medium Likely  |               | Chargeback    | Top-1 churn    |              |
               |               | (006)         | (002)          |              |
               |               | Friendly      | Service abuse  |              |
               |               | (011)         | (005)          |              |
               |               |               | ATO admin (008)|              |
Low Likely     | Saudization   | Counterparty  |                |              |
               | customer(012) | cascade (009) |                |              |
```

---

## 7. KPIs, Governance, and Mitigations

### 7.1 Customer-risk KPIs (12 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Top-1 % ARR | % | < 12% | 14% |
| Top-5 % ARR | % | < 40% | 47% |
| Segment HHI | Index | < 0.25 | 0.28 |
| DSO | Days | 38 | 47 |
| AR > 90 days | % of AR | < 3% | 7% |
| Provision for credit loss | % of AR | 3-6% | 5.3% |
| Customer Health Score median | Score | > 80 | 78 |
| Churns detected pre-event | % | > 70% | 62% |
| Onboarding fraud detected at app | % of attempts | > 95% | 96% |
| Chargeback rate | % of payments | < 0.5% | 0.32% |
| UBO disclosure complete | % customers | 100% | 71% |
| Renewal-cluster Q2 stress runway | Months | > 14 | 14.8 |

### 7.2 Customer-risk governance

Monthly Customer Risk Forum: Founder + CFO + CRO + CS lead + AR lead. Agenda: concentration, AR ageing, watch-list, fraud signals, renewal pipeline. Quarterly Audit Committee package includes concentration trends, credit-loss provision movement, fraud-loss summary, top-5 customer-risk narrative.

### 7.3 Mitigation summary

| Risk | Primary mitigation | Secondary |
|---|---|---|
| Concentration | Diversification roadmap, segment + geo | Pricing discipline on top-5 |
| Bankruptcy | Tier-based AR caps, credit monitoring | Prepayment terms for at-risk |
| Onboarding fraud | KYB, UBO, behavioural monitoring | Rate limiting, output watermarking |
| Chargeback fraud | 3DS, friendly-fraud kit | Processor risk dashboard |
| Renewal cluster | Staggered renewals on new logos | Cash runway buffer |
| Service abuse | Behavioural ML, audit logs | Contract terms |

---

## 8. Use Cases

### 8.1 Use Case 1 — Top-3 customer late payment
Top-3 customer (8% ARR) misses two invoices. CHS drops to Watch. CS check-in: customer experiencing temporary AR squeeze from its own customer base. Solution: short payment plan with explicit milestone dates; credit-tier moved temporarily to D with cap monitoring. Within 60 days both invoices paid, plan complete; tier restored to B.

### 8.2 Use Case 2 — Sector cluster signal
ZATCA publishes fleet-utilization data showing rental-fleet utilization down 18% YoY in a single quarter. Trigger: segment cluster-risk review. Action: stress-test top-5 rental customers; tighten credit-tier reviews; prepare CS reach-outs; flag to forecast committee. Within following quarter, 2 rental customers move to At-Risk; 0 actual default but prepayment terms applied to 1 customer.

### 8.3 Use Case 3 — Onboarding fraud detected
Application from "Al-Faris Logistics LLC" — CR exists but UBO is nominee; phone number matches previously declined applicant; IP geolocation Eastern Province but claimed Riyadh; payment IBAN just-opened. Onboarding scoring engine triggers manual review; KYB cannot verify operational existence; application declined. 30 days later, the same UBO surfaces on a regional fraud-watch list — control validated.

### 8.4 Use Case 4 — Q2 renewal stress test
Forecast cycle models Q2 2027 worst-case renewal outcome (NRR 92%). Treasury models cash runway impact (16.5 months) — within tolerance. Sales-led action: extension offers on 4 top-10 customers to spread renewal dates outside Q2 cluster; agreed by 2 customers. Risk reduces.

### 8.5 Use Case 5 — Service-abuse detection
Behavioural model flags one customer's API consumption pattern: high-volume score probing across many synthetic vehicle profiles, edge-case stress patterns. CS reaches out; customer claims "internal QA." Engineering tightens rate limit per tenant; output watermarking confirms outputs being copied. Counsel review; contract enforcement engagement; customer adjusts behaviour; relationship continues under tighter terms.

---

## 9. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_insurance_program_design.md` — credit insurance optionality
- `theme_10_risk_management/02_fraud_risk_deep_dive.md` — overlap with internal/external fraud
- `theme_10_risk_management/08_sales_pipeline_risk.md` — top-funnel coverage
- `theme_05_finance/*` — AR, ECL, cash forecast
- `theme_03_revenue_growth/*` — concentration, NRR
- `theme_04_customer_success/*` — health score, QBR

---

## 10. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- FAIR Institute — Risk quantification
- IFRS 9 — Financial Instruments (Expected Credit Loss)
- KSA Bankruptcy Law (2018) and Implementing Regulations
- SAMA AML/CFT Rules
- ZATCA — Sector and tax data publications
- Wathiq / MoCI — Commercial registration verification service
- GOSI — Workforce verification
- ISO 31000 — Risk management
- NIST SP 800-53 — AC controls (multi-tenant isolation)
- Stripe — Chargeback documentation, 3DS guidance
- US PCI DSS v4 — payment-card data handling
- Open Banking Framework KSA — payment-rail context
- Saudi Customer Protection Authority — consumer rights

---

## 11. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 4, 6 | Approve concentration limits, oversight |
| Founder / CEO | All | Sponsor, escalation owner |
| CFO | 2, 4, 6 | Operate credit + cash policies |
| CRO / Head of Sales | 1, 4 | Diversification execution |
| Head of Customer Success | 5 | Operate health-score program |
| General Counsel (post-hire) | 2.4, 3 | Bankruptcy, fraud response |
| External auditor | 2.6, 6 | ECL provisioning review |
| Investors | 1, 4, 6 | Diligence response |
| Customers | (transparent) | n/a directly |

---

*End of Customer-Side Risk Deep Dive.*
