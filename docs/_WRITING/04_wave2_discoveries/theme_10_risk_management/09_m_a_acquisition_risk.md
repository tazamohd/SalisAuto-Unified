# M&A and Acquisition Risk Deep Dive

**Document type:** Risk category deep dive — M&A Risk (Target Due-Diligence, Post-Merger Integration, Key-Person Retention, Regulatory Approval, Earn-Outs)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, General Counsel (when appointed), CTO, Head of People, External M&A counsel, External accounting / tax advisors, Series A/B investor counsel, GAC / SAMA / SDAIA (transaction-dependent)
**Status:** v1.0 — May 2026
**Owner:** Founder → CFO + General Counsel upon appointment; external M&A counsel engaged per transaction
**Review cadence:** Per-transaction (one-off); annual M&A-readiness review; quarterly Audit-Committee briefing if any live target / target-of approach

---

## Executive Summary

SalisAuto is unlikely to be a serial acquirer in the next 24 months given Series A-stage scale, but M&A risk applies to two distinct postures: (1) buy-side — acquiring a small team, technology, or customer base to accelerate roadmap or market entry (probability material at Series B / SAR 100M+ ARR); (2) sell-side — being acquired by a strategic, a private-equity buyer, or a roll-up player (probability rising through Series A and B). Both postures share the same fundamental risk taxonomy: due-diligence failure missing material liabilities; valuation misalignment leaving capital allocation inefficient; key-person flight after close removing the talent the deal was paying for; integration failure dissipating the value thesis; regulatory or sanctions friction blocking close; earn-out or escrow structures creating multi-year alignment risk. This document inventories M&A risk across both postures, codifies the due-diligence checklist and red-flag taxonomy, defines the integration playbook (100-day plan), specifies key-person retention vehicles (cash + equity + restricted-share-units mix), maps KSA-specific regulatory paths (GAC competition approval, MoCI registration, SAMA when financial-services nexus, SDAIA for data-significant transactions, CMA if any listed securities involved), and quantifies M&A risk using COSO ERM and FAIR. Top-3 M&A-risk ALE (over a notional 3-year planning horizon, prorated annual): SAR 1.42M including weighted retention failure, integration failure, and regulatory delay cost. Two M&A risks rated Critical: (1) key-engineer flight in first 12 months post-close (sell-side) or post-acquisition (buy-side) removing the talent thesis of the deal; (2) inherited liability discovered after close (tax, employment, sanctions, IP infringement) materially impacting valuation. This document is intentionally posture-agnostic — readers should apply the relevant lens.

---

## Table of Contents

1. M&A Posture and Risk Surface
2. Target / Counterparty Due Diligence
3. Valuation and Deal-Structure Risk
4. Post-Merger Integration Risk
5. Key-Person Retention Risk
6. Regulatory Approval Risk (KSA + Cross-Border)
7. M&A Risk Register and Quantification
8. KPIs, Governance, and Playbook
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. M&A Posture and Risk Surface

### 1.1 Posture matrix

| Posture | Probability (24m) | Typical transaction shape | Primary risk dimension |
|---|---|---|---|
| Buy-side — talent acqui-hire | Med | 3-12 person team, IP-light | Retention, culture |
| Buy-side — product/IP | Low-Med | Tech tuck-in, deferred revenue acquired | Integration, IP DD |
| Buy-side — customer book | Low | Customer-list / contract acquisition | Customer retention, novation |
| Sell-side — strategic acquirer | Med (rising) | Whole-company, cash + earn-out | Valuation, integration |
| Sell-side — PE platform | Low-Med (rising at Series B+) | Whole-company, leveraged | Capital structure, governance |
| Sell-side — roll-up | Low | Whole-company, share-for-share | Acquirer-quality, sell-stock risk |
| Defensive — combination | Very Low | Merger of equals | Governance, value-split |

### 1.2 Risk surface decomposition

| Risk dimension | Buy-side relevance | Sell-side relevance | Severity (typical) |
|---|---|---|---|
| Target / counterparty due diligence | High | Medium (counterparty DD on acquirer) | High |
| Valuation and deal structure | High | High | High |
| Cultural integration | High | Medium | High |
| Operational integration (systems) | High | Medium | Med |
| Key-person retention | Very High | Very High | Critical |
| Regulatory approval | Med-High | Med-High | Med |
| Antitrust / competition | Low (small targets) | Med | Med |
| Employment / labor | Med | Med | Med |
| Tax structuring | High | High | High |
| Customer consent / change-of-control | Med | High | High |
| IP transfer / OSS compliance | Med | High | High |
| Data-protection / cross-border | Med | High | High |
| Sanctions / UBO | Med | High | High |
| Earn-out / escrow | High | High | Med-High |
| Disclosure schedules | Med | Very High | High |
| Reps & warranties / R&W insurance | High | High | Med |
| Post-close litigation | Med | Med | Med |
| Communication / leak risk | Med | High | Med |

### 1.3 Risk-surface visualisation

```
                            BUY-SIDE     SELL-SIDE     SHARED
                              SalisAuto    SalisAuto      both
                              acquires     acquired
DD                            High         Med            Counter-DD
Valuation/Structure           High         High            -
Cultural integration          High         Med            -
Operational integration       High         Med            -
Key-person retention          Critical     Critical       -
Regulatory approval           Med-High     Med-High        -
Customer change-of-control    Med          High            -
IP / OSS                      Med          High            -
Sanctions / UBO               Med          High            -
Earn-out / escrow             High         High            -
Disclosure schedules          Med          Very High       -
```

---

## 2. Target / Counterparty Due Diligence

### 2.1 Due-diligence workstreams (canonical)

| Workstream | Buy-side scope | Sell-side scope (counter-DD) |
|---|---|---|
| Corporate | Cap table, articles, board minutes, share register | Verify acquirer authority, cap table |
| Commercial | Customer concentration, contracts, retention, pipeline | Validate acquirer thesis, strategic fit |
| Financial | Audited financials, MRR/ARR build, AR, AP, deferred revenue | Acquirer financial capability |
| Tax | ZATCA filings, transfer pricing, withholding tax | Acquirer tax structuring intent |
| Legal | Litigation, regulatory, IP register, contracts | Acquirer litigation, sanctions |
| HR | Employment contracts, GOSI, Saudization, equity, severance | Acquirer culture, retention intent |
| Technical | Architecture, security, cloud cost, technical debt, OSS | Acquirer technical roadmap fit |
| Data / Privacy | Data inventory, PDPL compliance, DPAs, sub-processors | Acquirer data protection regime |
| Sanctions / AML | Customer UBO, vendor screening, sanctions program | Acquirer sanctions screening capacity |
| ESG | Environmental, governance | Acquirer ESG profile |
| Insurance | Active policies, claims history | Continuity of coverage post-close |
| Real estate | Lease obligations, exit terms | Office continuity plan |

### 2.2 Buy-side red-flag taxonomy

| Red flag | Severity | Typical disposition |
|---|---|---|
| Customer churn concentrated in last 6 months | High | Deep dive; valuation adjustment |
| Major contract terminating within 12 months | High | Renegotiation pre-close; carve-out |
| Pending regulatory action / litigation | Very High | Indemnification + holdback; potential walk |
| Sanctions / UBO concerns | Very High | Likely walk; if cured, indemnify + hold |
| IP-assignment gaps (founder pre-incorporation work) | High | Cure pre-close |
| OSS / GPL contamination | High | Cure pre-close; specific indemnity |
| Tax exposure (transfer pricing, withholding) | High | Reserve / holdback |
| GOSI / Nitaqat compliance gaps | Med | Cure pre-close |
| Unfunded employee equity promises | Med-High | Quantify, restructure |
| Customer-concentration above 30% on one customer | Med | Diligence customer retention, indemnify |
| Key-engineer departure intent | Critical | Retention vehicle structured pre-close |
| Founder personal liabilities affecting company | High | Cure / indemnify |
| Off-balance-sheet commitments | High | Quantify, disclose, reserve |
| Disclosure-schedule incompleteness | High | Re-do; warrant against |

### 2.3 Sell-side counter-DD priorities

When SalisAuto is the target, its counter-DD on the prospective acquirer should focus on:

- Acquirer's funding certainty (financing condition is a deal-killer)
- Acquirer's retention plan for key SalisAuto talent
- Acquirer's product-roadmap intent for SLIS-GMS
- Acquirer's KSA market commitment vs. integrating into another region
- Acquirer's reputation in prior M&A on retention, integration, brand
- Acquirer's regulatory standing (GAC, SDAIA, sanctions)
- Reference calls with prior acquired-founder counterparts

### 2.4 Data-room discipline (sell-side preparedness)

A continuously-maintained data room shortens any M&A path. Categories:

1. Corporate (charter, board, cap table)
2. Financial (audited statements, monthly management accounts)
3. Commercial (top-20 contracts, customer-list ARR, pipeline)
4. Product (architecture, roadmap, security)
5. People (org chart, equity plan, key contracts)
6. Legal (litigation register, IP register, contracts)
7. Tax (filings, residency, transfer-pricing)
8. Data / privacy (RoPA, DPAs)
9. Regulatory (licenses, communications)
10. Risk (ERM, insurance, audits)

Maintained quarterly; "investor-grade" within 7 business days of any LOI.

### 2.5 Reps & warranties — typical SalisAuto positions

| Rep | Position | Survival |
|---|---|---|
| Corporate authority | Full | Indefinite |
| Financial-statement accuracy | Full, materiality qualified | 18-24 months |
| Tax | Full | Statutory + 30 days |
| IP ownership | Full | 24-36 months |
| Litigation | Full, knowledge qualified | 18-24 months |
| Compliance with law | Materiality + knowledge | 18-24 months |
| No undisclosed liabilities | Full | 18-24 months |
| Data protection compliance | Knowledge + materiality | 24 months |

R&W insurance evaluated for transactions > SAR 50M.

---

## 3. Valuation and Deal-Structure Risk

### 3.1 Valuation methodology spectrum

| Method | Use case | Risk |
|---|---|---|
| ARR / Revenue multiple | SaaS standard | Cyclical comp-set distortion |
| DCF | Mature buyer model | Discount-rate sensitivity |
| Precedent transactions | Strategic acquirers | Survivorship bias |
| Customer LTV / CAC | Growth-stage | Assumption sensitivity |
| Earn-out / contingent | Bridging gap | Performance-risk transfer |
| Synergy-adjusted | Strategic deals | Synergy-realisation risk |

### 3.2 Deal-structure risk matrix

| Structure | SalisAuto risk (sell-side) | Buyer risk (buy-side) |
|---|---|---|
| All-cash | Lowest seller risk | Buyer financing risk |
| Cash + earn-out (30-50% earn-out) | Performance risk on seller | Buyer talent-leak risk; integration risk |
| Cash + acquirer stock | Acquirer-share-price risk | Dilution; control |
| Stock-for-stock | Acquirer-share-price risk; tax | Dilution; tax |
| Asset purchase | Lower acquired liability risk | Transfer complexity, novation |
| Share purchase | Inherits liabilities | Single-step transfer |
| Holdback / escrow | Cash withheld 12-24 months | Buyer indemnity comfort |
| R&W insurance | Lower buyer comfort | Premium 2-4% of policy limit |

### 3.3 Earn-out risk catalog

| Earn-out risk | Description | Mitigation |
|---|---|---|
| Metric ambiguity | Definitions interpreted favorably to buyer | Precise definitions + audit rights |
| Integration drag | Buyer integration impedes target metric performance | "Run-as-separate" carve-out for earn-out period |
| Resource reallocation | Buyer pulls resources reducing target growth | Resource commitments contractual |
| Goalpost shift | Buyer renegotiates targets mid-period | Lockstep on conditions |
| Accounting manipulation | Buyer accounting practices reduce target measure | Specific carve-outs on accounting changes |
| Personnel changes | Buyer terminates earn-out personnel | Good leaver / bad leaver framework |
| M&A within M&A | Buyer acquires competitor disrupting earn-out target | Acceleration clause |
| Currency / FX | Earn-out in different currency | Currency-of-measurement specification |

### 3.4 Capital-structure considerations (sell-side)

| Consideration | Risk |
|---|---|
| Preferred-share liquidation preference | Common shareholders subordinated |
| Participating preference | Dilution of common in mid-range outcomes |
| Acceleration of vesting | Defined; full-on-CoC vs. double-trigger |
| Bonus pool ("MIP") | Pre or post liquidation preferences |
| Investor consents | Required; mid-deal blockage risk |
| Drag-along | Voting threshold |
| ROFR / tag-along | Pre-deal cleanup |

### 3.5 Tax-structuring risk (KSA-specific)

| Tax topic | Risk | Mitigation |
|---|---|---|
| Capital gains tax | KSA generally exempt for nationals on shares of resident company; GCC alignment evolving | Counsel + KSA tax advisor |
| Zakat vs income tax | Resident shareholder split | Tax structuring per shareholder |
| Withholding tax | Cross-border payment, royalties | Treaty optimization |
| Transfer pricing | If group with cross-border ops | TP documentation pre-close |
| Stamp duty | Asset transfers | Structure selection |
| GCC VAT | Asset transactions | Going-concern relief evaluation |
| Acquirer's tax residence | Substance + treaty | Counsel review |

---

## 4. Post-Merger Integration Risk

### 4.1 100-day integration plan template

| Day window | Buy-side activities | Sell-side reciprocal |
|---|---|---|
| Day 0 (close) | Joint communication to staff, customers, vendors; payroll continuity confirmed; access for IMO | Synchronized comm; data room frozen |
| Days 1-14 | IMO operating; 1:1 with every key employee; customer top-20 outreach | Counterpart engagement |
| Days 15-30 | Functional integration plans (Eng, Sales, CS, Finance, People); systems audit; quick-win identifications | Counterpart on each function |
| Days 31-60 | Systems mapping (CRM, HRIS, finance, source code); cultural-integration sessions; customer-listening | Talent retention check-ins |
| Days 61-90 | First synergy / KPI checkpoint; communication-cadence stabilised; talent decisions finalized | Counterpart KPI review |
| Days 91-100 | Integration scorecard report to acquirer board; year-1 plan published | Independent retention pulse |

### 4.2 Integration value-leakage categories

| Leakage | Typical magnitude | Mitigation |
|---|---|---|
| Customer churn from change-of-control | 5-15% of acquired ARR | Pre-announcement playbook; retention plan |
| Key-engineer departure | Variable; up to 30% of acquired key talent within 12 months | Retention vehicles |
| Productivity drag (uncertainty) | 10-20% productivity loss for 90-180 days | Communication discipline; quick decisions |
| Systems-integration cost overrun | 20-50% over budget | Phased integration; clear scope |
| Brand-equity dilution | Hard to quantify; material if mishandled | Brand-architecture decision pre-close |
| Process / control regression | SOX / SOC2 / ISO control gaps | Joint compliance plan |

### 4.3 Cultural-integration risk

Cultural-integration failure is the most cited cause of value-leakage in M&A literature. SalisAuto's culture (Riyadh-based, mixed Saudi/expat, founder-led, performance-led, customer-intimacy) must be assessable against any counterparty culture. Cultural-integration discipline:

- Cultural-assessment pre-close (interviews + survey)
- Cultural-integration leads named on both sides
- "Shared rituals" preserved (e.g., weekly all-hands, customer-spotlight)
- Decision-rights matrix (RACI) defined pre-close
- Honor-and-respect language modeled by leadership
- Saudization / national-identity considerations explicit

### 4.4 Customer-side change-of-control

Most enterprise customer contracts include change-of-control consent or notification clauses. Pre-close:

- Customer-contract scrub identifying CoC-affected agreements
- Top-20 customer pre-announcement communication plan
- Retention scripts for AE/CS
- Acquirer reps prepared for customer Q&A
- Decision-tree for renewing vs. extending vs. status quo

---

## 5. Key-Person Retention Risk

### 5.1 Key-person identification

| Tier | Definition | Retention vehicle |
|---|---|---|
| Tier 1 — Mission-critical | Founder, CTO, key tech leads | Cash + equity + RSU; 24-36 month vest |
| Tier 2 — Critical | Senior engineers, key AEs, key CS | Cash + equity; 18-24 month vest |
| Tier 3 — Important | Mid-level engineering, sales | Cash retention; 12-18 month vest |
| Tier 4 — Backfillable | Junior + ops | Severance + relocation if applicable |

### 5.2 Retention-package economics

| Vehicle | Typical structure | Risk |
|---|---|---|
| Cash retention bonus | 25-50% base; vest 12-24 months | Triggers retention but not engagement |
| Restricted stock units (acquirer stock) | 1-3× annual comp; vest 24-36 months | Acquirer share-price risk |
| Acquirer equity (options) | Variable; vest 24-48 months | Strike-price + market |
| Performance milestones | KPIs tied to integration plan | Metric integrity |
| Earn-out participation | Founder + senior team | Concentration of upside |
| Promotion / scope expansion | Non-cash | Relies on acquirer commitment |

### 5.3 Retention-package design principles

1. **Cliff and graded** — first cliff at 6-12 months, graded thereafter
2. **Multi-instrument** — cash + equity + scope (resilient to share-price + market)
3. **Good leaver / bad leaver** — explicit definitions
4. **Acceleration on adverse events** — CoC-within-CoC, demotion, geographic re-assignment
5. **Confidentiality + non-solicit** — paired with retention
6. **Disclosure to board** — total retention pool sized + approved

### 5.4 Flight-risk monitoring

| Signal | Source |
|---|---|
| Comp-feedback shift | Pulse surveys |
| External-recruiter contact | Disclosure-based |
| Skip-level feedback | HR cadence |
| Decision-authority shifts | Manager-level intel |
| Behavior change | Attendance, engagement |
| Personal-life events | Sensitivity required |

### 5.5 Founder-retention (sell-side)

Founder retention is structurally challenging — the founder's wealth event is typically realized at close, eliminating financial retention lever. Mitigations:

- Earn-out tied to founder-led milestones
- Structured exit timeline (12-36 months gradual handover)
- Acquirer-mandate clarity (autonomy, decision rights)
- Brand-preservation commitments (SLIS-GMS continuation)
- Successor-development plan starting pre-close

---

## 6. Regulatory Approval Risk (KSA + Cross-Border)

### 6.1 KSA regulatory map

| Regulator | When triggered | Typical timeline | Risk |
|---|---|---|---|
| General Authority for Competition (GAC) | Above turnover / share thresholds | 60-90 days | Conditions / blocked |
| Ministry of Commerce (MoCI) | All transactions affecting CR | 14-30 days | Documentation |
| Capital Market Authority (CMA) | If listed securities involved | 30-60 days | Disclosure obligations |
| SAMA | Financial-services nexus | 60-120 days | License preservation |
| SDAIA / CST | Data-significant transaction | Variable | PDPL compliance |
| ZATCA | Tax structuring + filings | Continuous | Tax certainty |
| GOSI | Workforce transfer | Continuous | Continuity |

### 6.2 Cross-border regulatory map (selected)

| Regulator | Trigger | Risk for SalisAuto |
|---|---|---|
| UAE Competition Office | UAE operations / market share | Med if UAE expansion live |
| EU Commission DG COMP | EU turnover thresholds | Low (no EU revenue yet) |
| CFIUS (US) | US-buyer + sensitive data | Med if US-buyer scenario |
| US OFAC | Sanctions-nexus | High screening importance |
| UK CMA | UK turnover | Low (no UK revenue) |
| GCC competition coordination | Multi-GCC effect | Low-Med |

### 6.3 Competition / antitrust assessment

For SalisAuto's current scale (SAR 9.4M ARR, KSA-only), GAC notification thresholds are unlikely to be triggered in most acquisition scenarios. At Series B / SAR 100M+ scale, threshold considerations become material — both as acquirer and target.

### 6.4 Data-protection in transaction

PDPL implications:

- Customer-data and employee-data transferred under transaction is a "personal data transfer"
- Lawful basis required for the transfer (typically legitimate interests + contract continuation)
- Data Protection Impact Assessment (DPIA) recommended
- Customer-DPA novation or consent
- Acquirer's data-protection regime evaluated for adequacy
- Cross-border transfer mechanism if acquirer non-KSA

### 6.5 Foreign-investment regime

KSA permits 100% foreign ownership in IT services. MoCI documentation supports such structures. Acquirer's foreign-investment-license must be valid; if not held, pre-close cure required.

---

## 7. M&A Risk Register and Quantification

### 7.1 M&A risk register (notional 3-year horizon, both postures)

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | MA-001 | Key-engineer flight within 12M post-close | 4×5=20 | Mitigating (retention plan template) |
| 2 | MA-002 | Inherited liability discovered post-close | 3×5=15 | Mitigating (DD playbook) |
| 3 | MA-003 | Integration value-leakage > 25% | 3×5=15 | Mitigating (100-day plan) |
| 4 | MA-004 | Customer churn from CoC > 15% | 3×4=12 | Mitigating |
| 5 | MA-005 | Regulatory delay > 90 days | 2×4=8 | Monitoring |
| 6 | MA-006 | Earn-out dispute | 3×3=9 | Mitigating (drafting discipline) |
| 7 | MA-007 | Valuation miss on subjective synergy assumption | 3×4=12 | Mitigating |
| 8 | MA-008 | Cultural integration failure | 3×4=12 | Mitigating |
| 9 | MA-009 | Acquirer financing condition not met | 2×5=10 | Mitigating (counter-DD) |
| 10 | MA-010 | Disclosure-schedule omission triggering R&W claim | 3×4=12 | Mitigating (data-room discipline) |
| 11 | MA-011 | OSS / IP transfer defect | 2×4=8 | Mitigated |
| 12 | MA-012 | Sanctions / UBO issue blocking close | 2×5=10 | Mitigating |
| 13 | MA-013 | Tax structuring inefficiency | 3×3=9 | Mitigating (counsel) |
| 14 | MA-014 | Information leak pre-announcement | 3×3=9 | Mitigating (NDA discipline) |
| 15 | MA-015 | Post-close founder-acquirer conflict | 3×3=9 | Mitigating (terms) |

### 7.2 FAIR quantification (top 3, prorated annual)

| Risk ID | LEF (events/yr*) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| MA-001 | 0.25 (per active transaction) | 2,400,000 | 1,200,000 | 900,000 |
| MA-002 | 0.20 | 1,800,000 | 800,000 | 520,000 |
| MA-003 | 0.30 | 1,200,000 | 600,000 | 540,000 |
| **Top 3 total ALE (transaction-year)** | | | | **1,960,000** |

*LEF interpretation: probability per active transaction over the year; sized conservatively given transaction frequency expectation.

Note that M&A risk is event-driven, so ALE prorating reflects expected-value over transaction frequency, not steady-state.

### 7.3 M&A-risk heat map

```
                Low Impact     Medium Impact   High Impact      Very High Impact
Very High Like  |               |               |                | Key-person   |
                |               |               |                | flight (001) |
High Likely     |               | Tax struct    | Integration    |              |
                |               | (013)         | leakage (003)  |              |
                |               | Earn-out (006)| Customer churn |              |
                |               | Info leak(014)| (004)          |              |
                |               | Founder-buyer | Disclosure(010)|              |
                |               | (015)         | Culture (008)  |              |
                |               |               | Valuation (007)|              |
Medium Likely   |               |               | OSS / IP (011) | Inherit liab |
                |               |               | Reg delay(005) | (002)        |
                |               |               |                | Sanctions    |
                |               |               |                | (012) Finan  |
                |               |               |                | cond (009)   |
```

---

## 8. KPIs, Governance, and Playbook

### 8.1 M&A KPIs (15 metrics)

| KPI | Definition | Target | Notes |
|---|---|---|---|
| Data-room readiness | Days from request to investor-grade | < 7 | Quarterly self-test |
| Key-person retention 12m post-close | % retained | > 90% | Tier 1; Tier 2 > 85% |
| Integration value leakage | % vs. baseline thesis | < 15% | Measured at month 18 |
| Customer churn post-close (12m) | % | < 8% | CoC effect |
| Regulatory timeline (GAC etc.) | Days from filing to clearance | Within plan | Per transaction |
| Disclosure-schedule defects post-close | Count | 0 | Indemnity claims |
| R&W claim rate | % of transactions | < 10% | Industry benchmark |
| Earn-out dispute rate | % of earn-outs | 0 | Drafting discipline |
| 100-day plan completion | % milestones on time | > 90% | IMO scorecard |
| Cultural-integration pulse | Score | > 75 | Survey |
| Talent flight-risk pulse | Score | < 25 | Survey |
| OSS / IP transfer defects | Count | 0 | DD + cure |
| Sanctions / UBO defects | Count | 0 | DD + cure |
| Communication-leak events | Count | 0 | Pre-announcement |
| Tax-residency / structuring efficiency | Effective rate | Within plan | Counsel |

### 8.2 M&A governance

- **Annual** — M&A-readiness review (data room, target list, target-acquirer list)
- **Per-transaction** — Board approval at LOI, exclusivity, definitive, close
- **Per-transaction** — Audit Committee review of DD scope, R&W, indemnification
- **Per-transaction** — Integration Management Office (IMO) chartered with board sponsor
- **Quarterly during integration** — IMO scorecard to Board
- **At month 12** — value-realization assessment vs. thesis

### 8.3 M&A playbook artifacts

| Artifact | Owner | Maintenance |
|---|---|---|
| Data-room contents catalog | CFO | Quarterly |
| DD checklist (buy-side) | M&A Counsel | Per transaction |
| DD checklist (sell-side counter) | CFO | Per transaction |
| Retention-plan template | Head of People | Per transaction |
| 100-day plan template | IMO Lead | Per transaction |
| Customer change-of-control playbook | CRO + CS | Per transaction |
| Reps & warranties baseline | Counsel | Annual |
| Indemnification baseline | Counsel | Annual |
| Communications plan template | Marketing + IR | Per transaction |
| Talent assessment template | Head of People | Per transaction |
| Synergy-tracking template | CFO + IMO | Per transaction |

---

## 9. Use Cases

### 9.1 Use Case 1 — Buy-side small acqui-hire of an AI lab (5 engineers)
SalisAuto pursues a 5-person AI lab strengthening computer-vision capability. DD focuses on IP-assignment chain (founders' pre-incorporation work), OSS hygiene, GOSI/Nitaqat positioning. Structure: 60% cash + 40% restricted stock vesting 36 months with double-trigger acceleration. 100-day plan emphasizes co-location, shared rituals, integration into product roadmap. 12-month retention: 5/5 engineers; integration leakage 6%; thesis met.

### 9.2 Use Case 2 — Sell-side strategic approach from regional fleet-tech consolidator
Strategic approaches SalisAuto with non-binding LOI at SAR 110M (12× ARR). Counter-DD reveals acquirer's prior acquisition had 40% engineering departure in year 1; acquirer's product autonomy commitments soft; cultural-fit caution. Negotiation responses: structured 24-month founder earn-out tied to ARR + retention metrics; brand-preservation commitments; retention pool 8% of consideration. Board declines to proceed pending Series A — process surfaces useful market signal and data-room polishing.

### 9.3 Use Case 3 — Pre-close customer-list scrub
Hypothetical buy-side acquisition of a competing point-product vendor. Customer-list scrub identifies 3 customer contracts with strict CoC consent rights — pre-close consent process initiated under NDA. 2 of 3 consent; 1 customer (8% of target ARR) declines. Valuation adjusted accordingly; carve-out negotiated.

### 9.4 Use Case 4 — Regulatory delay scenario
A cross-border acquisition scenario triggers GAC review (acquirer + target combined turnover above threshold). GAC review takes 84 days, beyond original 60-day plan. IMO maintains "pre-close" cadence; key talent monitored with retention-bonus advance; customer communications carefully sequenced. Close achieved on day 91 with no material impact; lesson: include longer regulatory tail in future planning.

### 9.5 Use Case 5 — Sell-side data-room readiness test
Annual self-test: M&A counsel + CFO simulate a 5-business-day data room request. Findings: 9 contract-management gaps, 3 vendor DPAs missing, 1 IP-assignment incomplete (contractor 2 years ago). 30-day remediation plan; subsequent test passes within 4 business days.

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_insurance_program_design.md` — R&W insurance, tax indemnity
- `theme_10_risk_management/05_ip_intellectual_property_risk.md` — IP transfer
- `theme_10_risk_management/06_geopolitical_risk_ksa.md` — sanctions, regulatory
- `theme_10_risk_management/07_customer_side_risk.md` — CoC consent
- `theme_10_risk_management/10_talent_equity_risk.md` — retention vehicles
- `theme_05_finance/*` — valuation, structuring
- `theme_06_people_organization/*` — retention, culture

---

## 11. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- NIST Cybersecurity Framework 2.0 (CSF) — integration security
- FAIR Institute — Risk quantification
- KSA Companies Law (2022) — share transfer, mergers
- General Authority for Competition (GAC) — Merger Notification Rules
- Capital Market Authority (CMA) — M&A and Acquisition Regulations
- KSA Personal Data Protection Law (PDPL) — implications for transactions
- SAMA M&A Approval requirements (financial-services nexus)
- KPMG / PwC / EY / Deloitte M&A guides — KSA-specific
- ABA — Model Stock Purchase Agreement (general reference)
- IBA — Cross-Border M&A practice note
- Bain / McKinsey / BCG — M&A integration value-leakage benchmarks
- Harvard Business Review — Cultural integration in M&A
- AIRMIC / IUA — R&W insurance market practice
- ISO 31000 — Risk management
- ISO 22301 — Business continuity

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 7, 8 | Approve transactions, oversight |
| Founder / CEO | All | Sponsor, principal counterparty |
| CFO | 2, 3, 6 | DD coordination, financial structuring |
| General Counsel (post-hire) | 2, 6 | DD, contracts, regulatory |
| CTO | 2.1, 4 | Technical DD, integration |
| Head of People | 5, 4.3 | Retention, cultural integration |
| External M&A counsel | All | Transaction execution |
| Tax / accounting advisors | 3.5 | Tax structuring |
| Investors | 7, 8 | Diligence support |
| Acquired-team leadership | 4, 5 | Integration, retention |

---

*End of M&A and Acquisition Risk Deep Dive.*
