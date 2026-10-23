# Sales Pipeline Risk Deep Dive

**Document type:** Risk category deep dive — Sales Pipeline Risk (Slippage, Loss Patterns, Discounting, Sales-Team Turnover, Forecast Integrity)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, CRO / Head of Sales, RevOps, Sales-Enablement, Series A/B investor counsel
**Status:** v1.0 — May 2026
**Owner:** Founder → CRO upon appointment, in coordination with CFO and RevOps
**Review cadence:** Weekly pipeline scrub, monthly forecast committee, quarterly pipeline-risk review at Audit Committee

---

## Executive Summary

The sales pipeline is the leading indicator of every other financial outcome — runway, hiring pace, valuation, Series A timing. For SalisAuto, pipeline risk is therefore enterprise risk, and the discipline applied to it should match the discipline applied to financial reporting. The pipeline at May 2026 has SAR 18.7M weighted value across 73 opportunities at an average weighted-conversion rate of 28%, supporting a forward-12-month new ARR plan of SAR 5.2M. This document maps five categories of pipeline risk: (1) quarter-end deal slippage — opportunities forecast to close in-quarter that systematically slip; (2) deal-loss patterns — concentrated loss reasons (price, fit, status-quo, competitor) that signal a structural issue rather than random variance; (3) pricing and discounting discipline — risk that discounting erodes ACV without proportional close-rate lift; (4) sales-team turnover and bench risk — risk of single-individual ramp loss and territory orphaning; (5) forecast integrity — risk that the forecast itself misleads cash and hiring planning. The risk register includes 14 sales-pipeline risks with FAIR top-3 ALE of SAR 1.18M/year, dominated by forecast-miss scenarios that cascade into hiring/runway decisions. Two pipeline risks rated Critical: (1) systematic over-forecast (>20% miss) for two consecutive quarters triggering hiring-pause and Series A delay; (2) concentrated AE departure (1-2 senior AEs at once) with territory orphaning during quarter. This document codifies pipeline-management, forecast discipline (Commit / Best Case / Pipeline), discounting governance, AE-ramp / bench plan, and turnover-risk mitigations consistent with COSO ERM, NIST CSF (operational resilience), and FAIR loss quantification.

---

## Table of Contents

1. Pipeline Anatomy and Risk Surface
2. Quarter-End Deal Slippage Risk
3. Deal-Loss Patterns and Win-Rate Risk
4. Pricing and Discounting Risk
5. Sales-Team Turnover and Bench Risk
6. Forecast Integrity Risk
7. Pipeline Risk Register and Quantification
8. KPIs, Governance, and Mitigations
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. Pipeline Anatomy and Risk Surface

### 1.1 Current pipeline composition (May 2026)

| Stage | Definition | Open count | Open ACV (SAR) | Weighted % | Weighted ACV (SAR) |
|---|---|---:|---:|---:|---:|
| Stage 1 — Qualified Lead | BANT validated | 24 | 4,800,000 | 10% | 480,000 |
| Stage 2 — Discovery | Pain + use case confirmed | 19 | 5,200,000 | 25% | 1,300,000 |
| Stage 3 — Solution Fit | Demo + technical validation | 14 | 4,600,000 | 45% | 2,070,000 |
| Stage 4 — Proposal | Pricing on table | 9 | 2,900,000 | 65% | 1,885,000 |
| Stage 5 — Negotiation | Redlines + procurement | 5 | 1,200,000 | 80% | 960,000 |
| Stage 6 — Verbal/Final | Commit / verbal yes | 2 | 480,000 | 90% | 432,000 |
| **Total open** | | **73** | **19,180,000** | | **7,127,000** |

(Note weighted total ≠ table sum due to inclusion of legacy / re-engaged ops; reconciled in RevOps system. Headline weighted figure quoted as SAR 18.7M elsewhere reflects a 60-day pipeline forecast window, not pure open-stage weighting.)

### 1.2 Pipeline risk surface decomposition

| Risk dimension | Concentration metric | Present value | Risk significance |
|---|---|---|---|
| AE concentration | Top-1 AE % of pipeline | 31% | Single-AE exposure |
| Stage concentration | % weighted ACV in Stage 4+ | 47% | Late-stage thin → slippage exposure |
| Industry concentration | Top-1 segment % | 38% | Sector cycle correlated risk |
| Geo concentration | Riyadh % | 64% | Local market exposure |
| Quarter clustering | Q3 close-date % | 41% | Quarter-end stress |
| Customer-size mix | Mid-market % | 71% | Single-segment dependency |
| Source mix | Inbound % | 28% | Outbound dependency |
| ICP coverage | % within ICP profile | 84% | Margin / win-rate predictability |

### 1.3 Pipeline-to-quota coverage ratio

| Metric | Value | Target | Status |
|---|---:|---|---|
| Pipeline coverage (open weighted ÷ forward 1Q quota) | 3.2× | 3.5× | Caution |
| Pipeline coverage (open ACV ÷ forward 1Q quota) | 8.6× | 5-7× | Acceptable |
| Late-stage coverage (Stage 4-6 weighted ÷ forward 1Q quota) | 1.5× | 1.4× | Acceptable |
| Stage 3 → Stage 4 conversion (T12M) | 42% | 50% | Below target |

---

## 2. Quarter-End Deal Slippage Risk

### 2.1 Slippage taxonomy

| Slippage type | Definition | Lead time visibility |
|---|---|---|
| Procurement delay | Awaiting buyer's procurement / legal | 30-60 days |
| Budget timing | Buyer fiscal-year alignment shift | 60-120 days |
| Executive review | New sponsor or escalated review | 30-90 days |
| Technical validation | Security / IT review extension | 14-45 days |
| Competitive re-evaluation | Buyer reopens vendor selection | 30-90 days |
| Internal champion change | Champion moved roles or left | 14-60 days |
| Fee re-negotiation | Pricing reopened late | 14-30 days |
| Force majeure | External event delaying buyer | Variable |

### 2.2 Historical slippage rate (trailing 4 quarters)

| Quarter | Slipped ACV (SAR) | Total Commit ACV (SAR) | Slippage rate |
|---|---:|---:|---:|
| Q2 2025 | 380,000 | 1,640,000 | 23% |
| Q3 2025 | 720,000 | 1,820,000 | 40% |
| Q4 2025 | 590,000 | 2,100,000 | 28% |
| Q1 2026 | 410,000 | 1,950,000 | 21% |
| Trailing 4Q avg | | | 28% |

Industry SaaS benchmark for mid-market quarter-end slippage: 15-25%. SalisAuto's 28% TTM is above benchmark; Q3 2025 was anomalous (single-deal SAR 480K slipped to Q4).

### 2.3 Slippage prediction model

Deal-level slippage risk score combines: stage age (days in current stage vs benchmark), champion strength (1-5), executive sponsor confirmed (boolean), procurement engaged (boolean), MAP completion (Mutual Action Plan checklist %), redlines status (received / clean / pending), payment terms agreed (boolean), implementation team aware (boolean). Score 0-100. Deals scoring < 60 are flagged in Commit risk review.

### 2.4 Slippage mitigation playbook

| Mechanism | Implementation |
|---|---|
| Mutual Action Plan (MAP) | Every Stage 3+ deal has a written MAP signed by AE + economic buyer |
| Procurement early engagement | Stage 3 trigger — procurement liaison reach-out |
| Champion-coaching cadence | Weekly with champion in Stage 4+ |
| Executive sponsor pairing | Founder-level sponsor on every deal > SAR 200K |
| Inverse-funnel pull | Stage-skipping prohibited; demote rather than overstate |
| Deal-pipeline rule-of-3 | 3 commitments per quarter forecast must clear 3 acid tests |
| Commit lock | Commit deals reviewed 1×/week; demotion permitted not promotion |
| Forecast roll-back review | Slipped deal post-mortem at next month's forecast meeting |

### 2.5 Mutual Action Plan (MAP) template

```
[ ] Discovery complete — pain documented
[ ] Solution fit — demo + validation
[ ] Stakeholder map — economic buyer + champion + IT + procurement
[ ] Business case — ROI quantified by buyer
[ ] Pricing presented
[ ] Security review — completed / in progress / not required
[ ] Legal review — MSA / DPA forwarded
[ ] Implementation plan — agreed start date
[ ] Decision committee scheduled — date
[ ] Signature path — DocuSign / wet ink / counterparty system
[ ] Payment terms — net X, billing cycle
[ ] Go-live date — committed
```

---

## 3. Deal-Loss Patterns and Win-Rate Risk

### 3.1 Loss-reason taxonomy

| Loss reason | Definition | Implication |
|---|---|---|
| Price | Buyer chose lower-priced alt | Pricing / packaging review |
| Status quo / no decision | Buyer stayed with current state | ROI message strength |
| Competitor win | Buyer chose differentiated alt | Competitive positioning |
| Fit gap | Capability gap material | Product / roadmap |
| Timing | Right product, wrong time | Re-engagement nurture |
| Champion lost | Internal champion departed | Multi-threading discipline |
| Procurement | Procurement-driven exclusion | Process / approved-vendor list |
| Compliance | Security / regulatory blocker | SOC2 / PDPL / ISO certifications |
| Implementation concern | Buyer doubted execution | References / case studies |
| Decision-maker change | New buyer with different priorities | Stakeholder mapping |

### 3.2 Trailing 12-month loss distribution

| Loss reason | # of losses | % of lost ACV |
|---|---:|---:|
| Price | 14 | 22% |
| Status quo | 11 | 18% |
| Competitor | 9 | 17% |
| Fit gap | 7 | 12% |
| Champion lost | 6 | 10% |
| Timing | 5 | 8% |
| Procurement | 3 | 5% |
| Compliance | 2 | 4% |
| Implementation concern | 2 | 2% |
| DM change | 1 | 2% |
| **Total** | **60** | **100%** |

### 3.3 Win-rate by stage and segment

| Segment | Stage 3 win-rate | Stage 4 win-rate | Stage 5 win-rate |
|---|---:|---:|---:|
| Rental fleets | 32% | 58% | 78% |
| Logistics | 28% | 52% | 72% |
| Ride-hail | 24% | 48% | 65% |
| Corporate fleets | 38% | 64% | 82% |
| Insurance partners | 18% | 38% | 58% |

### 3.4 Win-rate risk signals

| Signal | Threshold | Action |
|---|---|---|
| 3M win-rate drop > 6pp | Material | Loss-reason deep dive |
| Loss-reason concentration > 30% single cause | Material | Counter-program (pricing, sales enablement) |
| Competitor name cited in > 25% of losses | Material | Competitive intel program |
| Stage 3 → 4 conversion drop > 8pp | Material | Discovery / demo quality review |
| Single-AE win-rate drop > 10pp | Material | Coaching + ride-along |

### 3.5 Closed-loss disciplined review

Every loss > SAR 50K triggers a 30-minute Closed-Loss Review within 2 weeks: AE narrative, buyer interview (if accessible), competitor signals, loss-reason recoded against taxonomy, lessons-learned filed to RevOps knowledge base. Quarterly aggregate review at forecast committee.

---

## 4. Pricing and Discounting Risk

### 4.1 Discount-distribution analysis (trailing 12 months)

| Discount band | # deals | % of deals | Avg deal ACV (SAR) | Win-rate |
|---|---:|---:|---:|---:|
| List price (no discount) | 14 | 21% | 142,000 | 52% |
| 1-10% | 22 | 33% | 168,000 | 58% |
| 11-20% | 18 | 27% | 195,000 | 62% |
| 21-30% | 9 | 13% | 224,000 | 64% |
| 31-40% | 3 | 4% | 252,000 | 67% |
| 41%+ | 1 | 2% | 310,000 | 100% (n=1) |

Insight: marginal win-rate gain from 21%+ discount is small (~2-5pp per band) while margin impact compounds. Suggests discount discipline tightening could improve LTV without proportional volume loss.

### 4.2 Discount-approval matrix

| Discount level | Approver | Required justification |
|---|---|---|
| 0-10% | AE self-approve | None |
| 11-20% | Head of Sales | Competitive context |
| 21-30% | CFO | ROI memo + competitive context |
| 31-40% | Founder | ROI memo + strategic rationale |
| 41%+ | Founder + Board notice | Strategic deal classification |

### 4.3 Discount-erosion risk model

```
Discount % avg shift +5pp
     |
     v
ACV per deal -SAR X
     |
     v
LTV impact (over 3yr) -SAR Y
     |
     v
Required volume +Z% to maintain plan
     |
     v
Coverage ratio requirement +0.3-0.6×
```

A 5pp shift in average discount on the current ACV mix would require ~13% more deals to hit the same revenue plan. With current pipeline coverage at 3.2× (vs target 3.5×), that increment is unavailable — discount erosion directly threatens plan.

### 4.4 Strategic-deal exception process

Strategic deals (heavily discounted for logo, learning, or anchor-customer reasons) follow a 1-page memo: rationale, expected non-revenue benefit (logo, expansion potential, reference value), revenue-margin scenarios, exit criteria for restoring normal pricing on renewal. Quarterly review of all live strategic deals — typically capped at 2 active.

### 4.5 Price-list governance

| Practice | Frequency |
|---|---|
| Price-list review | Annual |
| Packaging review (modules, tiers) | Annual + ad-hoc |
| ROI calculator update | Quarterly |
| Competitor pricing scan | Quarterly |
| Renewal-pricing standard (uplift) | Annual |
| ACV per FTE benchmark | Quarterly |

---

## 5. Sales-Team Turnover and Bench Risk

### 5.1 Current sales-team composition (May 2026)

| Role | Headcount | Tenure (avg months) | Quota holders |
|---|---:|---:|---:|
| Head of Sales (interim — Founder) | 1 | n/a | n/a |
| Senior AE | 3 | 18 | 3 |
| AE | 4 | 11 | 4 |
| SDR | 5 | 7 | 0 (pipeline-gen quota) |
| Sales Engineer | 2 | 14 | 0 (shared) |
| RevOps | 1 | 9 | n/a |
| **Total** | **16** | | **7** |

### 5.2 Turnover-risk signals

| Signal | Source | Lead time |
|---|---|---|
| Compensation feedback | Pulse, 1:1s | 90-180 days |
| Quota-attainment dip > 2 quarters | RevOps | 60-90 days |
| Pipeline-build dip | RevOps | 30-60 days |
| Manager-relationship signal | Skip-level, pulse | 60-180 days |
| Career-progression dialogue | 1:1 | 90-180 days |
| Market activity (LinkedIn) | Compliant signal | 30-90 days |
| Vacation-pattern shift | HRIS | 14-60 days |

### 5.3 Departure-impact model

| Scenario | Avg revenue impact | Avg ramp-replace months |
|---|---|---|
| SDR departure | Low — pipeline dip 1-2 mo | 2-3 |
| AE departure (year-1) | Mid — pipeline + relationships | 6-9 |
| Senior AE departure | High — quota gap + territory orphan | 9-12 |
| Sales Engineer departure | Mid — late-stage technical drag | 6-9 |
| Head of Sales departure | Critical — leadership + forecasting | 12-18 |
| RevOps departure | Mid-high — data integrity drag | 4-6 |

### 5.4 Bench and continuity plan

| Mechanism | Implementation |
|---|---|
| Account ownership documentation | Every account has CRM-documented context + champion mapping |
| Co-coverage pairing | Senior AE paired with junior AE on every top-10 opp |
| Customer success continuity | CS owns relationship continuity post-close |
| Compensation review cycle | Twice-yearly market benchmarking |
| Career-path framework | AE → Senior AE → Strategic AE; SDR → AE pipeline |
| Manager-development | Manager coaching cadence |
| Talent-pipeline | 3 named external candidates per role at all times |
| Counter-offer policy | Disciplined; not used as departure-prevention |

### 5.5 Territory-orphan response

Trigger: AE departure with > SAR 500K in open pipeline.

- Within 24 hours: territory triage call — manager + RevOps
- Within 72 hours: opportunity-level reassignment with continuity narrative for buyer
- Within 1 week: buyer outreach for each Stage 3+ deal
- Within 2 weeks: revised forecast for affected territory

---

## 6. Forecast Integrity Risk

### 6.1 Forecast methodology

| Forecast category | Definition | Confidence | Owner sign-off |
|---|---|---|---|
| Commit | Will close, MAP complete, paper in flight | > 90% | AE + Manager |
| Best Case | Could close, material upside scenarios resolved positively | 60-80% | AE + Manager |
| Pipeline | In open pipeline, weighted by stage | Stage-weighted | AE |

Weekly forecast cadence: AE → Manager → Forecast Committee. Quarterly Board-package forecast uses Commit + a discount factor on Best Case.

### 6.2 Forecast accuracy history

| Quarter | Commit submitted | Closed-won | Variance | Forecast accuracy |
|---|---:|---:|---:|---:|
| Q2 2025 | 1,640,000 | 1,510,000 | -130,000 | 92% |
| Q3 2025 | 1,820,000 | 1,420,000 | -400,000 | 78% |
| Q4 2025 | 2,100,000 | 1,890,000 | -210,000 | 90% |
| Q1 2026 | 1,950,000 | 1,820,000 | -130,000 | 93% |

Target accuracy: 92-105% (slight under-commit cultural bias preferred). Q3 2025 78% is the cautionary tale anchoring the discipline upgrade.

### 6.3 Forecast-risk failure modes

| Failure | Trigger | Mitigation |
|---|---|---|
| Sandbagging | AE under-commits to hit | Manager calibration; back-test |
| Happy ears | AE over-commits | Acid-test checklist; founder review |
| Late demotion | Commit demoted in final week | Mid-quarter pencils-down review |
| Late promotion | Pipeline jumps to Commit | Promotion-justification memo |
| Single-deal forecast | One deal anchors quarter | Diversification — no single deal > 25% commit |
| Late slip | Commit slips week-of-close | Slippage prediction model |

### 6.4 Founder-CFO joint forecast review

Monthly meeting: Commit + Best Case + Pipeline review by deal. Pipeline coverage ratio reviewed. Cash-flow implication overlaid. Hiring-decision dependency identified — if forecast misses by > 15% for any quarter, hiring-pause is auto-triggered.

### 6.5 Investor-communicated forecast discipline

Board package forecast is conservative version (Commit + 50% × (Best Case − Commit)). Series A diligence will scrutinise forecast accuracy history — 90%+ accuracy preserves narrative credibility; one bad quarter does not break it, but two consecutive does.

---

## 7. Pipeline Risk Register and Quantification

### 7.1 Pipeline-risk register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | PIPE-001 | Systematic forecast miss > 20% 2Q | 2×5=10 | Mitigating |
| 2 | PIPE-002 | Quarter-end slippage > 35% | 3×4=12 | Mitigating |
| 3 | PIPE-003 | Top AE departure mid-quarter | 2×4=8 | Mitigating |
| 4 | PIPE-004 | Discount drift +5pp avg | 3×4=12 | Mitigating |
| 5 | PIPE-005 | Loss-rate concentration on price | 3×3=9 | Monitoring |
| 6 | PIPE-006 | Coverage ratio drops < 2.5× | 3×4=12 | Mitigating |
| 7 | PIPE-007 | Top-1 AE concentration | 3×3=9 | Mitigating |
| 8 | PIPE-008 | Stage 3 → 4 conversion drop | 3×3=9 | Mitigating |
| 9 | PIPE-009 | Champion-loss cluster | 2×3=6 | Monitoring |
| 10 | PIPE-010 | Competitor win-rate accelerates | 2×4=8 | Monitoring |
| 11 | PIPE-011 | Compliance / security blocker pattern | 2×3=6 | Mitigating |
| 12 | PIPE-012 | Pipeline-source mix outbound-dependent | 3×3=9 | Mitigating |
| 13 | PIPE-013 | Head of Sales departure (no permanent hire yet) | 2×5=10 | Mitigating |
| 14 | PIPE-014 | RevOps single-point-of-failure | 2×3=6 | Mitigating |

### 7.2 FAIR quantification (top 4)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| PIPE-001 | 0.20 | 1,800,000 | 900,000 | 540,000 |
| PIPE-002 | 0.40 | 600,000 | 200,000 | 320,000 |
| PIPE-003 | 0.30 | 480,000 | 120,000 | 180,000 |
| PIPE-004 | 0.30 | 320,000 | 120,000 | 132,000 |
| **Top 4 total ALE** | | | | **1,172,000** |

Top-14 estimated ALE SAR 1.42M/year. Annual pipeline-risk program spend ceiling SAR 360K including RevOps tooling (CRM hygiene, forecast accuracy, MAP discipline), competitive-intel function, sales-enablement, comp-benchmarking research.

### 7.3 Pipeline-risk heat map

```
                Low Impact     Medium Impact   High Impact      Very High Impact
High Likely    |               |               | Slippage(002)   |              |
               |               |               | Discount(004)   |              |
               |               |               | Coverage(006)   |              |
               |               |               | Loss-px(005)    |              |
               |               |               | Conversion(008) |              |
Medium Likely  |               | RevOps SPOF   | AE depart (003) | Forecast miss|
               |               | (014)         | Top-1 AE(007)   | (001) HoS(013)|
               |               | Champion (009)| Competitor(010) |              |
               |               | Compliance    | Source mix(012) |              |
               |               | (011)         |                 |              |
Low Likely     |               |               |                 |              |
```

---

## 8. KPIs, Governance, and Mitigations

### 8.1 Pipeline KPIs (14 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Pipeline coverage (weighted) | Ratio | 3.5× | 3.2× |
| Late-stage coverage | Ratio | 1.4× | 1.5× |
| Stage 3 → 4 conversion | % | 50% | 42% |
| Forecast accuracy (Commit) | % | 92-105% | 93% (Q1) |
| Slippage rate | % of Commit ACV | < 20% | 28% (TTM) |
| Average discount | % off list | < 15% | 17% |
| Top-1 AE concentration | % open pipeline | < 25% | 31% |
| Stage 4+ win-rate | % | > 55% | 56% |
| Loss-reason concentration | Max single reason % | < 25% | 22% (price) |
| MAP completion at Stage 3 | % | 100% | 84% |
| AE quota attainment median | % | > 90% | 84% (TTM) |
| Sales-team turnover (annualized) | % | < 15% | 11% |
| Pipeline-source diversity (inbound %) | % | 35-50% | 28% |
| Days in stage (Stage 3 median) | Days | < 35 | 41 |

### 8.2 Pipeline governance

- **Weekly** — pipeline scrub by manager (every AE, every Commit + Best Case deal)
- **Bi-weekly** — forecast review (Manager → Founder/CRO)
- **Monthly** — forecast committee (Founder + CFO + Head of Sales + RevOps); cash-flow overlay
- **Quarterly** — Audit Committee pipeline-risk review (coverage, slippage, accuracy, discounting)
- **Quarterly** — competitive review; loss-reason aggregate; sales-enablement priorities
- **Annual** — comp plan + territory design + quota allocation

### 8.3 Mitigation summary

| Risk | Primary mitigation |
|---|---|
| Forecast miss | Acid-test checklist; founder review; back-test |
| Slippage | MAP discipline; procurement early engagement |
| AE turnover | Comp benchmarking; bench plan; co-coverage |
| Discount drift | Discount approval matrix; CFO review |
| Coverage drop | SDR ramp; demand-gen acceleration |
| Loss-rate concentration | Loss-cause specific countermeasure |

---

## 9. Use Cases

### 9.1 Use Case 1 — Late-stage deal slippage prediction
Stage 4 deal valued SAR 280K. MAP shows: procurement engaged Y, decision-committee date confirmed N, redlines outstanding 9 days, executive-sponsor confirmed N. Slippage score 48 (high risk). Forecast Committee downgrades from Commit to Best Case; founder makes executive-sponsor call; sponsor confirms; deal moves back to Commit. Closes in-quarter SAR 268K.

### 9.2 Use Case 2 — Loss-reason intervention
Trailing 90-day data: 38% of losses cite "price." Loss-cause review finds 6 of 14 losses were against same competitor offering a 30-40% lower entry tier. Counter-program: re-package an entry tier (essentials SKU) at SAR 65K/yr with upgrade-path mechanics; competitive battlecard updated. Subsequent quarter: price-loss share drops to 24%.

### 9.3 Use Case 3 — Senior AE departure mid-Q3
Senior AE resigns end-of-July with SAR 720K open pipeline including 1 Stage 5 deal worth SAR 240K. Territory-orphan response activates within 24 hours: another senior AE takes Stage 4+ deals, founder pairs in on Stage 5 deal; buyer outreach within 72 hours preserves relationship; Stage 5 deal closes 14 days later for SAR 232K; SAR 280K open pipeline preserved across reassignments; SAR 200K is demoted. Forecast revised; Q3 lands 92% of original commit.

### 9.4 Use Case 4 — Discount discipline tightening
Forecast Committee observes average discount creep from 14% → 18% over two quarters. Founder + CFO tighten the discount-approval matrix: 21%+ requires CFO sign-off pre-quote (was post-quote justification). Within one quarter average discount drops to 16% with no measurable win-rate impact; ACV uplift SAR 88K incremental on closed deals.

### 9.5 Use Case 5 — Forecast accuracy back-test surfaces sandbagging
Back-test reveals one manager's Commit forecast has been 88% on average over 4 quarters — chronic over-conservatism. RevOps + Founder calibrate by giving manager Best Case credit for deals previously hidden in Pipeline. Subsequent quarter: Commit accuracy 96%, Best Case 78%, healthier signal for cash planning.

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_insurance_program_design.md` — D&O exposure on guidance misstatement
- `theme_10_risk_management/02_fraud_risk_deep_dive.md` — sales-side fraud rare but considered
- `theme_10_risk_management/07_customer_side_risk.md` — concentration + cash linkage
- `theme_10_risk_management/10_talent_equity_risk.md` — sales-team comp + equity
- `theme_03_revenue_growth/*` — go-to-market motion
- `theme_05_finance/*` — forecast → cash → runway
- `theme_06_people_organization/*` — sales hiring, comp plan

---

## 11. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- NIST Cybersecurity Framework 2.0 — operational resilience
- FAIR Institute — Risk quantification
- KeyBanc SaaS Survey (2024-2025) — pipeline coverage / slippage benchmarks
- OpenView Partners — SaaS benchmarks (forecast accuracy, win-rate)
- Pavilion / SaaStr — quota / ramp benchmarks
- Gartner — sales forecasting methodology
- Salesforce / HubSpot CRM — forecasting and pipeline definitions
- Force Management — MEDDPICC / Command of the Message
- The Challenger Sale / SPIN Selling — qualification frameworks
- ISO 31000 — Risk management
- IFRS 15 — Revenue recognition (deferred revenue + ratable)

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 6, 7 | Forecast credibility, oversight |
| Founder / CEO (interim CRO) | All | Sponsor, decision-maker |
| CFO | 4, 6, 8 | Cash + discount discipline |
| CRO / Head of Sales (post-hire) | All | Operate program |
| Sales managers | 2, 3, 5 | Operate forecast + coaching |
| RevOps | 1, 6, 8 | Forecasting infrastructure |
| Sales-enablement | 3, 4 | Loss-cause countermeasures |
| Investors | 1, 6 | Diligence response |

---

*End of Sales Pipeline Risk Deep Dive.*
