# Talent and Equity Risk Deep Dive

**Document type:** Risk category deep dive — Talent/Equity Risk (Vesting Concentration, Dilution Sensitivity, Key-Engineer Departure, Compensation Risk)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, Head of People, General Counsel (when appointed), CTO, External equity counsel, Cap-table provider, Series A/B investor counsel
**Status:** v1.0 — May 2026
**Owner:** Founder → Head of People + CFO upon appointment; external equity counsel engaged for plan amendments and exit events
**Review cadence:** Quarterly cap-table + vesting review, semi-annual comp + equity benchmarking, ad-hoc upon departure / hire / round / option-pool expansion

---

## Executive Summary

Talent and equity risk for SalisAuto is the risk that the company loses the people on whom its product, growth, and IP depend — or that the financial alignment vehicles (equity, vesting, comp) intended to keep them either fail to retain (under-allocated) or destabilize the cap table (over-allocated, mis-structured). At May 2026 SalisAuto has 56 FTE, a Saudi-headquartered employee stock option plan (ESOP) approved at 12% of fully-diluted equity, of which 7.4% is granted and 4.6% remains in the pool. The vesting profile is concentrated — the Founder + CTO + 4 senior engineers collectively hold 78% of granted options, and three of those individuals hit material vesting cliffs within the next 14 months. This document inventories the cap table and vesting profile, models equity-concentration and dilution-sensitivity scenarios, identifies key-person departure exposure, and codifies the comp + equity retention program. The risk register includes 14 talent/equity risks with top-3 FAIR ALE of SAR 1.05M/year, dominated by key-engineer departure scenarios and equity-cap-table mismanagement at Series A. Two talent/equity risks rated Critical: (1) departure of any of the 3 most-load-bearing engineers within 12 months (ML lead, platform lead, fraud-detection lead), each carrying single-points-of-failure on roadmap and IP; (2) Series A option-pool true-up mistimed, creating involuntary founder/employee dilution larger than necessary. This document grounds the program in COSO ERM, FAIR loss quantification, KSA Labor Law constraints, and Saudization (Nitaqat) obligations.

---

## Table of Contents

1. Talent Footprint and Equity Estate
2. Vesting Concentration and Cliff Risk
3. Dilution Sensitivity and Cap-Table Risk
4. Key-Engineer Departure Impact
5. Compensation, Retention, and Saudization
6. Equity-Plan Governance and Tax Treatment
7. Talent/Equity Risk Register and Quantification
8. KPIs, Governance, and Playbook
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. Talent Footprint and Equity Estate

### 1.1 Workforce composition (May 2026)

| Function | Headcount | Saudi nationals | Senior (Sr/Lead/VP) | Equity-granted |
|---|---:|---:|---:|---:|
| Engineering | 23 | 8 | 6 | 18 |
| Product | 4 | 2 | 2 | 4 |
| Data / ML | 6 | 2 | 2 | 6 |
| Sales | 9 | 5 | 3 | 6 |
| Customer Success | 6 | 3 | 1 | 4 |
| Marketing | 3 | 2 | 1 | 2 |
| Finance / Ops | 3 | 1 | 1 | 2 |
| People / GA | 2 | 1 | 0 | 1 |
| **Total** | **56** | **26 (46%)** | **16** | **43 (77%)** |

### 1.2 Cap-table composition (May 2026, pre-Series-A)

| Holder class | % FD | Notes |
|---|---:|---|
| Founder (common) | 64.0% | Single founder; common shares |
| Co-founder / CTO (common) | 16.0% | Vested fully; 4-year + 1-year cliff completed |
| Seed investor preferred | 8.0% | 1× non-participating preference |
| Strategic/advisor (common, vested) | 0.6% | Spread across 3 advisors |
| ESOP — granted, vested | 4.2% | Across 31 employees |
| ESOP — granted, unvested | 3.2% | Across 31 employees + 12 newer |
| ESOP — reserved (ungranted) | 4.0% | Pool available |
| **Total FD** | **100.0%** | |

### 1.3 ESOP structure summary

| Attribute | Value |
|---|---|
| Plan type | Restricted-share equivalent (KSA-compatible) |
| Plan size | 12% FD at adoption (2024) |
| Strike-price basis | 409A-equivalent (KSA: appraiser-based fair value) |
| Standard vesting | 4 years, 1-year cliff, monthly thereafter |
| Acceleration | Double-trigger on change-of-control (CoC + termination without cause within 12 months) |
| Good-leaver / bad-leaver | Standard definitions in plan |
| Repurchase right | At fair value within 90 days of departure (vested); zero for unvested |
| Tax treatment | Income at exercise / vesting per KSA tax position; counsel-led |
| Refresh program | Top-up grants at promotion + 3-year tenure milestone |

### 1.4 Granted-equity distribution (May 2026)

```
Founder + CTO              80.0% of common (post-investor)
Top-3 engineering recipients 41% of granted ESOP
Top-10 ESOP recipients      78% of granted ESOP
Next-20 ESOP recipients     19% of granted ESOP
Remaining 13 recipients     3% of granted ESOP
Concentration measure      HHI = 0.21 (high concentration in top recipients)
```

---

## 2. Vesting Concentration and Cliff Risk

### 2.1 Vesting schedule (top recipients)

| Holder | Initial grant | Vesting start | Cliff | Vest cycle | % vested (May 2026) |
|---|---|---|---|---|---:|
| CTO | 16% common (founder-tier) | Jul 2022 | Jul 2023 | Monthly | 100% |
| ML Lead | 0.95% ESOP | Mar 2023 | Mar 2024 | Monthly | 65% |
| Platform Lead | 0.85% ESOP | May 2023 | May 2024 | Monthly | 60% |
| Fraud-Detect Lead | 0.75% ESOP | Aug 2023 | Aug 2024 | Monthly | 50% |
| Senior Eng (×3 mid-2024) | 0.40% ea ESOP | Q2-Q3 2024 | 2025 | Monthly | 38-44% |
| Head of Sales (hired 2025) | 0.50% ESOP | Mar 2025 | Mar 2026 | Monthly | 27% (cliff just passed) |
| 12 newer hires (2025-2026) | 0.05-0.30% ESOP each | Various | Various | Monthly | 0-25% |

### 2.2 Cliff-event calendar (next 14 months)

| Month | Cliff event | Notes |
|---|---|---|
| Jul 2026 | 3 mid-2024 senior engineer cliffs at 2-year vested mark (50%) | Material reflection point |
| Sep 2026 | Senior CS Lead 1-year cliff | Standard |
| Oct 2026 | ML Lead 75% vested | Material — next 25% over 12 months |
| Jan 2027 | 5 mid-2025 hire 1-year cliffs | Material wave |
| Mar 2027 | Head of Sales 50% vested mark | Material |
| May 2027 | Platform Lead 100% vested | Critical — refresh decision |
| Aug 2027 | Fraud-Detect Lead 100% vested | Critical — refresh decision |

### 2.3 Cliff-risk taxonomy

| Cliff event class | Risk | Mitigation |
|---|---|---|
| 1-year cliff (newer hire) | Decision to commit/stay | Manager conversation, refresh signal |
| 50% vested (2-year mark) | "Halfway done" reflection | Career-development dialogue |
| 75% vested | Wealth-event proximity | Refresh grant + comp-benchmark |
| 100% vested (4-year) | "Done with founding" risk | Pre-emptive refresh; scope expansion |
| Cliff-after-promotion | Increment expected | Promotion-grant in plan |
| Series A vest acceleration discussion | Often raised by employee | Policy clarity |

### 2.4 Concentration-risk visualization

```
                                  % of unvested ESOP  Vest within 12 months
Top-3 engineers (ML, Platform, Fraud)  41%                 32%
Next 7 senior staff                    37%                 28%
Remaining 33 staff                     22%                 15%

If any one of top-3 engineers departs:
  Net unvested ESOP returned to pool   8.0-13.5%
  Pool rebalancing capacity            Material (5+ replacement grants)
  Knowledge loss                       Very High (see Section 4)
```

### 2.5 Refresh-grant strategy

Refresh grants are the primary mechanism to maintain forward-vesting incentive for tenured employees. Policy:

- Refresh grant ≈ 30-60% of original grant at 3-year tenure
- Promotion grant: incremental, sized to new level
- Performance-led grant: discretionary; sized 10-30% of original
- Refresh vesting: 4-year, 1-year cliff (independent of original)
- Total dilution from refresh program planned in Series A pool sizing

---

## 3. Dilution Sensitivity and Cap-Table Risk

### 3.1 Series A scenario modelling

| Scenario | Pre-money (SAR) | Round size | Post-money | New investor % | Founder dilution | Pool top-up |
|---|---:|---:|---:|---:|---:|---:|
| Light | 220M | 38M | 258M | 14.7% | -9.4% | +2% |
| Base | 280M | 48M | 328M | 14.6% | -9.4% | +3% |
| Strong | 360M | 60M | 420M | 14.3% | -9.2% | +3% |
| Top-of-market | 480M | 75M | 555M | 13.5% | -8.7% | +4% |

### 3.2 Option-pool true-up sensitivity

Series A investor typically requires option pool sized to support next 18-24 months of hiring, included on pre-money basis (founder/employee dilution).

| Pool target (post-money) | Pre-money pool top-up | Founder dilution from top-up |
|---|---:|---:|
| 10% (already exists) | 0% | 0% |
| 12% (status quo) | 2% (back to 12% from post-investor reduction) | -1.7% |
| 14% (modest expansion) | 4% | -3.4% |
| 16% (aggressive) | 6% | -5.1% |

Investor / founder negotiation friction point: pool sized to forward hiring plan rather than negotiated symbolically. SalisAuto plan: pool at 12% post, requiring ~2-3% pre-money top-up.

### 3.3 Multi-round dilution path

```
Today          Founder 64.0  ESOP 12.0  Investor 8.0  Other 16.0
Series A       Founder 53.7  ESOP 12.0  Investor 22.0 Other 12.3
Series B       Founder 44.6  ESOP 12.0  Investor 32.7 Other 10.7
Series C       Founder 36.0  ESOP 12.0  Investor 42.3 Other 9.7
                                                              
Cumulative founder dilution: -28pp over 3 rounds at standard SaaS dilution
Cumulative ESOP pool maintained 12%; gross issuance ~28%; rebalanced through pool top-ups
```

### 3.4 Anti-dilution and protective provisions

| Provision | Risk | Mitigation |
|---|---|---|
| Broad-based weighted-average anti-dilution | Standard, low risk | Standard term |
| Full-ratchet | Founder-dilution risk | Reject in negotiation |
| Pay-to-play | Loss of preference if non-pro-rata | Watch in down-round |
| Liquidation preference > 1× | Common-shareholder subordination | Limit 1× non-participating |
| Participating preference | Disproportionate exit outcome | Reject or cap |
| Drag-along | Forced sale | Voting threshold ≥ 60% |
| Pro-rata | Maintained for major investors | Standard |
| Veto rights | Operational friction | Negotiated narrowly |

### 3.5 Founder share-control architecture

| Mechanism | Use |
|---|---|
| Common share class | Default |
| Voting agreement | Founder + key common holders, aligned voting |
| Board composition | Founder seats balance investor seats |
| Founder shares (separate class) | Not used at this stage |
| Long-vesting refresh | Founder vesting reset on Series A — typical |

### 3.6 Saudization implications on equity

KSA does not currently restrict ESOP participation by expat employees, but immigration / visa status interacts with continued participation post-departure. Saudi nationals receive grants on identical terms; equity is not used to satisfy Saudization (it cannot, by design). However, equity is a tool for retaining Saudi-national senior engineers in a tight market — material to long-term Saudization positioning.

---

## 4. Key-Engineer Departure Impact

### 4.1 Key-engineer identification

| Role | Holder | Single-point-of-failure assessment |
|---|---|---|
| ML Lead | Senior eng | Designed + owns fraud detection ML model; trade-secret holder |
| Platform Lead | Senior eng | Owns multi-tenant architecture; CI/CD; observability |
| Fraud-Detect Lead | Senior eng | Owns rules + signal engineering; ZATCA-anomaly model |
| Backend Lead | Senior eng | Owns API layer; SLO ownership |
| Data Lead | Senior eng | Owns data pipeline + warehouse |
| CTO | Co-founder | Owns architecture + tech vision; people manager |
| Head of Sales | Senior leader | Owns commercial motion; quota holders |
| RevOps | Senior IC | Owns forecast infrastructure |

### 4.2 Departure-impact model

| Role | Replacement time (months) | Knowledge-loss period (months) | Productivity drag % (team) | Roadmap delay months |
|---|---:|---:|---:|---:|
| ML Lead | 4-6 | 6-9 | 25% | 3-5 |
| Platform Lead | 3-5 | 4-7 | 20% | 2-4 |
| Fraud-Detect Lead | 4-6 | 6-9 | 25% | 3-5 |
| Backend Lead | 3-4 | 3-5 | 15% | 2-3 |
| Data Lead | 4-6 | 4-7 | 20% | 2-4 |
| CTO | 6-9 | 9-12 | 35% | 5-8 |
| Head of Sales | 4-6 | 6-9 | 20% | 1-2 |
| RevOps | 2-4 | 3-5 | 10% | 0-1 |

### 4.3 Knowledge-concentration mitigations

| Mitigation | Status (May 2026) |
|---|---|
| Architecture decision records (ADRs) | 84% coverage; gap on early decisions |
| Runbook coverage for production | 71% coverage; gap on ML inference |
| Pair-programming policy on critical features | Enforced |
| Documentation as part of definition-of-done | Enforced; quality variable |
| Cross-team rotation | Light; 1 rotation in last 12 months |
| Tech-talk knowledge-sharing | Bi-weekly |
| Vacation-relief plan | Documented |
| Bus-factor target | Min 2 for every critical system | Met for 6 of 9 systems |

### 4.4 Flight-risk indicators per key engineer (anonymized)

| Indicator | Signal classes |
|---|---|
| Recent comp-benchmark satisfaction | Pulse + 1:1 |
| Tenure within typical departure window | HRIS |
| Stock-option vesting milestone proximity | Cap-table |
| Recent scope / promotion conversation | Manager |
| Spousal / family relocation signals | Sensitive; disclosure-based |
| Side-project disclosure pattern | Disclosure mechanism |
| External-event attendance pattern | OSINT |
| LinkedIn profile updates | Compliant signal |
| Calendar gaps / off-cycle PTO | Manager noticing |

### 4.5 Cross-training and "bus-factor" program

For each critical system, two engineers must achieve "build-fix-deploy" competence. Quarterly bus-factor review identifies systems below threshold; targeted cross-training program planned. Cross-training is also a development opportunity that itself improves retention.

### 4.6 Engineer-departure protocol

| Day window | Activity |
|---|---|
| Day of notice | Manager + Head of People meeting; counter-offer policy applied (rarely counter-offered) |
| Day +1 to +5 | Knowledge-transfer plan; access scoping |
| Week 1-2 | Public-facing succession; team comms |
| Notice period | KT execution, code-walkthrough, runbook updates, customer/partner communications as needed |
| Last day | Final access removal; departing-employee IP reaffirmation; exit interview |
| Week +2 to +4 | UEBA retrospective review; final clearance |

---

## 5. Compensation, Retention, and Saudization

### 5.1 Compensation philosophy

| Element | Position vs. market |
|---|---|
| Base salary (senior) | 50th-65th percentile |
| Base salary (junior) | 50th percentile |
| Variable / bonus | Limited at non-sales roles; sales = OTE-based |
| Equity | 60th-75th percentile for tech, 50th-60th for non-tech |
| Benefits | Above-market on health, learning, family |
| Total comp | Mid-to-upper market; equity-tilted |

### 5.2 Comp-benchmark cadence

Twice-yearly benchmarking using Mercer / Korn Ferry / Saudi tech salary surveys, role-mapping discipline, salary-range bands per level. Material drift > 8 percentage points triggers band review.

### 5.3 Retention-payment risk

| Mechanism | Use | Risk |
|---|---|---|
| Sign-on bonus (claw-back 12 months) | Recruiting | Claw-back disputes |
| Retention bonus (M&A) | Transaction | Acquirer integration risk |
| Retention bonus (Series A close) | Stretch incentive at scaling | Resource allocation |
| Stock refresh | Maintain forward incentive | Pool burn |
| Promotion | Retention via scope | Risk if title without scope |
| Compensation adjustment off-cycle | Critical retention case | Equity / consistency risk |

### 5.4 Saudization (Nitaqat) interaction

| Topic | Linkage to talent risk |
|---|---|
| Saudi-national hiring pace | Determines Nitaqat tier — directly affects business operations |
| Saudi-national retention | Higher cost of departure given replacement scarcity |
| Visa risk for expat workforce | Visa-tied departure risk |
| Saudization in senior roles | Strategic Saudization vs. expat technical depth |
| Compensation equity (Saudi vs. expat) | Fairness + market dynamics |

Current Saudization: 46% overall. Senior engineering Saudization 35% (8 of 23 engineers); growth target 45% by end-2027.

### 5.5 Female workforce participation

Vision-2030-aligned policy: active female hiring, particularly in product, data, marketing, ops. Current female participation 24% (target 35% by 2027). Equity participation by gender mirrors workforce composition.

### 5.6 Compensation transparency policy

| Aspect | Policy |
|---|---|
| Salary bands published | Yes (level-banded; range disclosure) |
| Individual comp privacy | Default private |
| Equity grants — visibility | Per-employee dashboard |
| Compa-ratio reporting | To leadership; not employees |
| Promotion criteria | Documented; leveling guide |

---

## 6. Equity-Plan Governance and Tax Treatment

### 6.1 Plan-administration

| Function | Owner |
|---|---|
| Plan compliance | General Counsel (post-hire) + Head of People |
| Cap-table system of record | Carta-equivalent (current: spreadsheet + counsel; planned migration) |
| Grant approvals | Compensation Committee (forming); currently Founder + Board |
| Vesting tracking | Cap-table system |
| Exercise mechanics | Counsel-led |
| 409A-equivalent valuation | External appraiser; annual + per round |
| Disclosure (financial) | CFO + auditor |
| Employee education | Head of People |
| Tax-treatment guidance | External tax advisor + employee guidance pack |

### 6.2 KSA tax treatment summary

KSA's tax treatment of employee equity is evolving — the program operates on counsel-issued positions documented per round:

- Grant: typically no income event
- Vesting: counsel position case-by-case; documentation important
- Exercise (if option mechanism): income event
- Sale / liquidity: capital gain treatment
- Saudi national vs. expat: differential treatment per residency

Employee tax-guidance pack updates twice yearly and on plan amendments.

### 6.3 Equity-plan amendments

Material amendments (pool top-up, repricing, acceleration changes) require Board + investor consents per shareholders' agreement. Documented amendment register maintained.

### 6.4 Repricing risk

In down-round scenarios, repricing options to new lower valuation is sometimes considered. Risks: investor consent, signaling, accounting / tax consequences. SalisAuto policy: repricing reserved for last-resort retention, requires Compensation Committee + Board + investor consent.

### 6.5 Plan audit

Annual plan audit by external counsel + external auditor: completeness of cap table, vesting accuracy, plan-document compliance, individual-grant documentation, disclosure schedules.

### 6.6 Secondary-sale policy

| Topic | Policy |
|---|---|
| Pre-IPO secondary | Generally not facilitated; limited windows possible |
| Tender offer (company-facilitated) | Future possibility at Series B+ |
| Direct secondary sale | Subject to ROFR + transfer restrictions |
| Founder secondary | Permitted on company terms only |
| Tax / disclosure | Counsel + investor coordination |

---

## 7. Talent/Equity Risk Register and Quantification

### 7.1 Talent/equity risk register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | TAL-001 | Departure of ML Lead | 3×5=15 | Mitigating (cross-training + refresh) |
| 2 | TAL-002 | Departure of Platform Lead | 3×5=15 | Mitigating |
| 3 | TAL-003 | Departure of Fraud-Detect Lead | 3×5=15 | Mitigating |
| 4 | TAL-004 | CTO departure | 1×5=5 | Mitigating |
| 5 | TAL-005 | Cluster departure (2+ key engineers in 6 months) | 2×5=10 | Mitigating |
| 6 | TAL-006 | Series A pool top-up mistimed | 2×4=8 | Mitigating |
| 7 | TAL-007 | Vesting cliff cluster (July 2026 + Jan 2027) | 3×3=9 | Mitigating |
| 8 | TAL-008 | Comp-band drift triggers wave departures | 2×4=8 | Mitigating (benchmarks) |
| 9 | TAL-009 | Saudization band drop | 2×4=8 | Mitigating |
| 10 | TAL-010 | Equity-grant equity (perceived unfairness) | 3×3=9 | Mitigating |
| 11 | TAL-011 | Tax treatment misalignment on exercise | 2×3=6 | Mitigating |
| 12 | TAL-012 | Founder-vesting reset on Series A | 1×4=4 | Mitigating |
| 13 | TAL-013 | Cap-table data integrity (spreadsheet errors) | 3×3=9 | Mitigating (migration) |
| 14 | TAL-014 | Refresh-grant program under-funded | 3×3=9 | Mitigating |

### 7.2 FAIR quantification (top 4)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| TAL-001 | 0.25 | 1,400,000 | 600,000 | 500,000 |
| TAL-002 | 0.20 | 1,200,000 | 500,000 | 340,000 |
| TAL-003 | 0.20 | 1,000,000 | 400,000 | 280,000 |
| TAL-005 | 0.10 | 2,400,000 | 1,200,000 | 360,000 |
| TAL-006 | 0.20 | 1,800,000 (founder + employee dilution) | 200,000 | 400,000 |
| **Top 5 total ALE** | | | | **1,880,000** |

Top-14 estimated ALE SAR 2.30M/year. Annual talent/equity-risk program spend ceiling SAR 580K including cap-table system + counsel, comp-benchmarking, refresh-grant pool burn allocation, cross-training program, retention-bonus reserve.

### 7.3 Talent/equity-risk heat map

```
                Low Impact     Medium Impact   High Impact      Very High Impact
High Likely    |               | Cap-table data | Cliff cluster  |              |
               |               | (013) Refresh  | (007) Grant    |              |
               |               | (014)          | equity (010)   |              |
Medium Likely  |               | Tax align (011)| Pool top-up    | ML Lead (001)|
               |               |                | (006) Comp     | Platform (002)|
               |               |                | drift (008)    | Fraud (003)  |
               |               |                | Saudization    | Cluster (005)|
               |               |                | (009)          |              |
Low Likely     |               | Founder vest   |                | CTO (004)    |
               |               | reset (012)    |                |              |
```

---

## 8. KPIs, Governance, and Playbook

### 8.1 Talent/equity KPIs (15 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Engineering attrition (annualized) | % | < 12% | 9% |
| Sales attrition (annualized) | % | < 18% | 11% |
| Top-tier engineer retention 24M | % | > 85% | 92% |
| Saudization % overall | % | > 45% | 46% |
| Saudization % senior eng | % | > 40% | 35% |
| Female participation | % | > 30% | 24% |
| Bus-factor compliant systems | % of critical systems | 100% | 67% |
| ADR coverage | % | > 90% | 84% |
| Comp-band drift | % | < 8% | 5% |
| ESOP pool % FD | % | 12% post-Series-A | 12% (current) |
| Refresh-grant program funded | Pool % | 3% over 36 months | Planned |
| Cap-table data integrity | Reconciliation defects per quarter | 0 | 2 (most recent) |
| Time-to-fill senior eng | Weeks | < 12 | 14 |
| Time-to-productive senior eng | Weeks | < 16 | 18 |
| Founder + CTO retention | Boolean | Yes | Yes |

### 8.2 Talent/equity governance

- **Monthly** — Head of People + Founder review of headcount, attrition, hiring pipeline, refresh signals
- **Quarterly** — Cap-table reconciliation + cliff-event preview; refresh-grant decisions; retention-pulse review
- **Semi-annually** — Comp-band review; equity benchmarking
- **Annual** — Plan audit (counsel + auditor); compensation strategy; Saudization plan; female-participation plan
- **Per round** — Pool top-up planning; founder vesting reset discussion; investor SHA review
- **Per departure** — Departure protocol; UEBA retrospective; knowledge-transfer audit

### 8.3 Talent/equity playbook artifacts

| Artifact | Owner | Maintenance |
|---|---|---|
| Cap-table system of record | CFO | Daily |
| Vesting tracker + cliff calendar | Head of People | Weekly |
| Equity-grant decision log | Compensation Committee (forming) | Per grant |
| Comp-benchmark dataset | Head of People | Semi-annual |
| Departure-protocol playbook | Head of People | Annual review |
| Bus-factor matrix | CTO | Quarterly |
| Knowledge-transfer template | CTO + Eng Mgrs | Per departure |
| Refresh-grant policy | Compensation Committee | Annual |
| Saudization plan | Head of People + Founder | Annual |
| Retention-bonus framework | Compensation Committee | Per event |
| Employee equity-tax guidance | Head of People + Tax advisor | Semi-annual |

---

## 9. Use Cases

### 9.1 Use Case 1 — ML Lead refresh-grant decision (October 2026)
ML Lead reaches 75% vested at next cliff event. Senior 1:1 surfaces career-progression interest and market signal. Compensation Committee approves refresh grant at 0.45% ESOP (47% of original 0.95%), 4-year vest with 1-year cliff, plus scope expansion to Principal Engineer with team-lead component. Outcome: ML Lead commits to next chapter; refresh dilution within annual budget; bus-factor program intensified on ML inference.

### 9.2 Use Case 2 — July 2026 cliff cluster proactive
Three senior engineers reach 50% vested mark in same month. Head of People + Founder pre-empt: career-development dialogue with each; market-comp benchmark refresh; refresh-grant decisions for 2 of 3 (third had recent promotion grant). Retention pulse strong; no departure within following 6 months.

### 9.3 Use Case 3 — Series A pool top-up planning
Investor proposes 16% post-money pool. SalisAuto counter-proposes 12% post-money based on documented 18-month hiring plan (including refresh program estimates). Negotiation lands at 13.5% — founder dilution from pool top-up reduced by ~2pp. Hiring plan + refresh model becomes documented commitment.

### 9.4 Use Case 4 — Backend Lead departure
Backend Lead departs voluntarily for senior role at GCC peer company. Departure protocol activates: KT plan executes over 6-week notice; runbooks updated; backend ownership transitions to mid-tier engineer with senior mentorship; backend SLO holds through transition; productivity drag 18% for 90 days then normalizes; replacement hired within 4 months. Total cost (loss + replacement) ~SAR 320K, within ALE budget.

### 9.5 Use Case 5 — Saudization band response
GOSI publishes updated Nitaqat parameters slightly raising thresholds. Internal calc shows SalisAuto would drop sub-band within 4 months at current hiring mix. Action: hire-mix tilted to Saudi nationals in next 5 hires (3 of 5); scholarship partnership accelerated for Saudi senior engineer pipeline; tier maintained.

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_insurance_program_design.md` — KMI insurance optionality
- `theme_10_risk_management/03_insider_threat.md` — departing-employee overlap
- `theme_10_risk_management/05_ip_intellectual_property_risk.md` — IP-assignment overlap
- `theme_10_risk_management/06_geopolitical_risk_ksa.md` — Saudization, mobility
- `theme_10_risk_management/08_sales_pipeline_risk.md` — sales attrition cross-link
- `theme_10_risk_management/09_m_a_acquisition_risk.md` — retention vehicles
- `theme_06_people_organization/*` — operational HR
- `theme_05_finance/*` — equity accounting, comp expense

---

## 11. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- NIST Cybersecurity Framework 2.0 — workforce continuity
- FAIR Institute — Risk quantification
- KSA Labor Law and Implementing Regulations
- KSA Companies Law (2022) — share class and ESOP framework
- KSA Tax Authority — guidance on equity compensation (where issued)
- Nitaqat / Saudization framework — Ministry of Human Resources and Social Development
- Vision 2030 — Workforce localization and female participation targets
- IFRS 2 — Share-based payment accounting
- Mercer / Korn Ferry / Saudi tech salary surveys
- Carta / Pulley / EquityZen — cap-table industry practice
- NVCA Model Documents — financing terms baseline
- ABA — Model Stock Option Plan documents
- Holloway Guide to Equity Compensation
- ISO 31000 — Risk management
- ISO 22301 — Business continuity (talent dimension)

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 3, 7, 8 | Approve plan, pool, oversight |
| Compensation Committee (forming) | 5, 6, 8 | Operate compensation governance |
| Founder / CEO | All | Sponsor, decision-maker |
| CFO | 3, 6, 8 | Cap-table integrity, accounting |
| CTO | 4, 8 | Bus-factor, cross-training |
| Head of People | All | Program operator |
| General Counsel (post-hire) | 2, 6 | Plan + employment law |
| External equity counsel | 6 | Plan amendments, exits |
| External tax advisor | 6 | Tax positions |
| Investors | 3, 7 | Cap-table + dilution model |
| Employees (selectively) | 1, 5, 6 | Plan documentation, tax pack |

---

*End of Talent and Equity Risk Deep Dive.*
