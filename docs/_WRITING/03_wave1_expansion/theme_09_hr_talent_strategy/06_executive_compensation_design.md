# Executive Compensation Design — CEO, CTO, COO, CRO

## Executive Summary

SalisAuto's executive compensation framework must accomplish four things simultaneously: attract scarce regional executive talent willing to relocate to Riyadh or Dubai, retain that talent through the multi-year build-out of SLIS-GMS across KSA, UAE, and Egypt, align personal wealth creation with long-term shareholder value, and pass scrutiny from our Series B and Series C boards. This document defines the compensation architecture for the four operating-committee roles — CEO, CTO, COO, CRO — covering base salary positioning at the 75th percentile of the Gulf tech-scaleup market, target annual cash bonus of 50–100% of base tied to a five-metric scorecard, long-term equity grants on a 4-year vest with a 1-year cliff and double-trigger acceleration, and a long-term performance share plan introduced at Series C that pays out on revenue, EBITDA, and TSR milestones over three years. We also cover deferred compensation, change-of-control protection, malus and clawback, and the governance rails between the Comp Committee, the Board, and the CEO.

## Table of Contents

1. Compensation Philosophy at the Executive Tier
2. Base Salary Architecture
3. Annual Cash Bonus and Scorecard Design
4. Equity Grants and Vesting Mechanics
5. Long-Term Performance Share Plan (LTIP)
6. Change-of-Control, Severance, Malus and Clawback
7. Governance, Disclosure, and Comp Committee Process
8. Use Cases
9. Related Topics, Sources, Audiences

---

## 1. Compensation Philosophy at the Executive Tier

SalisAuto's general compensation philosophy (see `05_compensation_philosophy.md` in `theme_09_hr_talent_strategy`) targets the 65th percentile on cash and the 75th percentile on total package for engineering and product roles. At the executive tier the posture shifts: we target the **75th percentile on cash** and the **90th percentile on total package**, with the gap between cash and total package widening through equity. This reflects three realities.

First, the addressable pool of executives who have actually scaled a regional mobility, logistics, or marketplace business from Series B to Series D is shallow — there are perhaps thirty plausible CROs in the MENA region who have lived through the kind of build-out we are attempting, and we are competing for them against Careem, Noon, Jahez, Tabby, Tamara, and the regional offices of Uber, Bolt, and Delivery Hero. Cash anchors them; equity makes them stay.

Second, our executive cohort is small (four roles, eventually six once we add a CFO and a CPO at Series C), which means each hire is a board-visible event and each compensation number must withstand benchmarking against peer scaleups during due diligence. Underpaying at this tier creates a flight risk during the inevitable acquisition or IPO process; overpaying creates dilution drag that the board will not tolerate.

Third, executive pay is the single most reputationally sensitive lever in the company. It must be explicable to the engineering team in Cairo, to the operations team in Riyadh, and to the Saudi sovereign LPs in our cap table. The Comp Committee discipline we describe in Section 7 exists primarily to make pay decisions defensible.

```
SalisAuto Compensation Positioning by Tier
─────────────────────────────────────────────────────
Tier              Cash percentile   Total package percentile
─────────────────────────────────────────────────────
IC (P1-P4)        50th              65th
Senior IC (P5-P6) 65th              75th
Manager (M1-M2)   65th              75th
Director (M3)     65th              80th
VP (M4)           75th              85th
C-Suite (M5)      75th              90th
─────────────────────────────────────────────────────
```

The 90th percentile total-package target is reached through equity, not cash. Cash sits at the 75th to keep recurring burn predictable; equity at the 90th to align long-horizon outcomes.

---

## 2. Base Salary Architecture

Base salary at the executive tier is benchmarked against three peer panels and triangulated annually by the Comp Committee with input from an external consultant (currently Mercer Riyadh, with secondary validation from Aon's UAE tech practice).

The three peer panels:

- **Regional tech scaleups** — Careem (pre-Uber acquisition compensation, reconstructed from departing executive interviews), Noon, Jahez, Tabby, Tamara, Trukker, Calo, Floward. This panel anchors the regional market reality.
- **Pre-IPO global mobility/logistics scaleups** — Gojek, Grab (pre-IPO), Yassir, Bolt at equivalent stage. This panel adjusts for the stage premium we should pay for executives with public-company-track skills.
- **Saudi corporates with regional remit** — STC, Aramco Digital, NEOM, PIF portfolio companies. This panel sets the floor, because these are the in-market alternatives our candidates evaluate, and they offer cash-rich, equity-light packages that we must beat on total value.

Base salary ranges for the FY26 cycle (in AED for the UAE-based roles, SAR for KSA-based):

```
Role        Location  Base salary range          Midpoint reference
────────────────────────────────────────────────────────────────────
CEO         Riyadh    SAR 1.6M  - SAR 2.4M       SAR 2.0M
CTO         Dubai     AED 1.6M  - AED 2.2M       AED 1.9M
COO         Riyadh    SAR 1.3M  - SAR 1.9M       SAR 1.6M
CRO         Dubai     AED 1.4M  - AED 2.0M       AED 1.7M
```

These ranges deliberately straddle the 75th percentile. Hiring at the midpoint is the default; hiring at the top of the range requires Comp Committee approval and is reserved for candidates with prior unicorn exit experience or rare-skill profiles (e.g., a CTO who has built a real-time logistics platform at meaningful scale in MENA).

Annual base salary adjustments at the executive tier are governed by the same merit cycle that applies to the rest of the company but with a different process: the CEO recommends adjustments for the other three executives to the Comp Committee, and the Comp Committee independently sets the CEO's adjustment based on a 360 review and the year's company performance.

---

## 3. Annual Cash Bonus and Scorecard Design

Each executive has an annual cash bonus target expressed as a percentage of base salary, paid in March of the following calendar year against the prior year's performance.

```
Role   Target bonus   Maximum payout   Threshold floor
────────────────────────────────────────────────────────
CEO    100% of base   200% of base     0% (gated)
CTO    60% of base    120% of base     0% (gated)
COO    70% of base    140% of base     0% (gated)
CRO    100% of base   200% of base     0% (gated)
```

The CEO and CRO carry the highest leverage because their roles most directly drive top-line revenue and capital outcomes. The CTO and COO have lower-leverage bonuses because their work is more operational and longer-arc; they get correspondingly higher equity grants (see Section 4).

The bonus is governed by a five-metric scorecard, weighted differently per role but always including a company-wide gate.

```
Bonus scorecard structure
─────────────────────────────────────────────────────
Component                  Weight   Notes
─────────────────────────────────────────────────────
Company financial gate     Gating   Must hit ≥80% of plan revenue
                                    AND ≥70% of plan EBITDA to
                                    unlock any payout above 0%
─────────────────────────────────────────────────────
Per-role metrics (4-5):
  Financial outcome        25-40%   Role-specific top-line
  Operational outcome      20-30%   Role-specific KPI
  Strategic milestone      15-25%   Board-set initiative
  People/culture           10-15%   Engagement, attrition
  Discretionary            10-15%   Comp Committee judgement
```

The gating mechanism is critical. If the company misses its revenue target by more than 20%, or misses EBITDA by more than 30%, the entire bonus pool for executives is zero, regardless of individual scorecard performance. This is a deliberate signal: executives do not get paid out when the company underperforms, full stop.

Below the gate, the four-to-five-metric scorecard is set at the start of each fiscal year in a joint session between the CEO and the Comp Committee. For the FY26 cycle, the CRO's scorecard reads roughly:

- **GMV growth** (35%): Hit annual GMV plan, with stretch at 115% of plan paying out 1.5x.
- **Net revenue retention** (20%): NRR ≥ 110% across the enterprise account book.
- **Pipeline build for KSA expansion** (20%): SAR 400M qualified pipeline by Q4.
- **Sales team scorecard health** (10%): 70% of AEs at or above quota.
- **Talent retention** (10%): Regretted attrition < 8% in the commercial org.
- **Discretionary** (5%): Comp Committee judgement on quality of execution.

Each scorecard is documented in a one-page memo countersigned by the executive, the CEO (or, for the CEO, the Board chair), and the Comp Committee chair. The scorecard cannot be amended mid-year except in cases of material business change approved by the full Board.

---

## 4. Equity Grants and Vesting Mechanics

Executive equity is granted as Incentive Stock Options (ISOs) or, where the jurisdiction makes ISOs impractical, as Restricted Stock Units (RSUs) with a Cayman-domiciled vesting trust. Strike prices are set at the most recent 409A-equivalent fair market value as of the grant date, with grants approved by the Board at scheduled quarterly grant windows to avoid timing controversies.

```
Role   New-hire grant    Annual refresher    Vesting schedule
─────────────────────────────────────────────────────────────
CEO    0.80% - 1.50%     0.15% - 0.30%       4 yrs, 1-yr cliff
CTO    0.50% - 0.90%     0.10% - 0.20%       4 yrs, 1-yr cliff
COO    0.40% - 0.70%     0.08% - 0.15%       4 yrs, 1-yr cliff
CRO    0.45% - 0.80%     0.10% - 0.18%       4 yrs, 1-yr cliff
```

The 1-year cliff means no shares vest until the executive completes 12 months of continuous service; thereafter shares vest monthly in equal installments over the remaining 36 months. This is the global SaaS norm and aligns SalisAuto with what executives have seen at peer companies.

**Double-trigger acceleration** applies in the event of a change of control: if the company is acquired AND the executive is terminated without cause or resigns for good reason within 12 months of the acquisition, 100% of unvested equity accelerates. This is the market standard for executives at scaleups and is essential to retention through M&A processes.

**Annual refresher grants** are issued each January after the executive has completed 24 months of tenure. The refresher size is calibrated to maintain an unvested overhang of approximately 18–24 months of equity at any given time — this prevents the "vesting cliff" problem where an executive at year 3 or 4 starts to feel under-equitized relative to a fresh hire.

**Promotion grants** are issued when an executive is promoted into a higher role (e.g., COO → CEO during a transition). The promotion grant is sized to bring total unvested equity to the level of a comparable new-hire grant in the new role.

**Equity valuation literacy.** Each executive receives a personalised quarterly equity statement showing grant date, strike price, vested vs unvested shares, current 409A-equivalent fair market value, and the gross and net-of-tax value at the current valuation. This is the executive-tier extension of the Total Rewards Communication discipline described in `01_total_rewards_communication.md`.

---

## 5. Long-Term Performance Share Plan (LTIP)

Beginning at Series C close, SalisAuto introduces a Long-Term Performance Share Plan (LTIP) for the four C-suite roles. The LTIP is a complement to, not a replacement for, time-vested equity. It exists to align executive wealth with the specific three-year milestones the board cares about.

Each executive receives a target LTIP grant denominated in restricted share units that vest only on achievement of performance milestones measured over a three-year performance period.

```
LTIP structure
─────────────────────────────────────────────────────
Target LTIP grant per role (% of fully-diluted shares):
  CEO    0.40%
  CTO    0.25%
  COO    0.25%
  CRO    0.30%

Performance metrics (measured over 3-year window):
  Cumulative revenue   40%   Threshold 80% of plan, target
                             100%, stretch 130%
  Cumulative EBITDA    30%   Threshold 70%, target 100%,
                             stretch 140%
  Total shareholder    30%   Measured against blended index
    return (TSR)             of regional tech peers; threshold
                             at index, target +5pp, stretch +15pp

Payout curve:
  Threshold     50% of target shares vest
  Target        100%
  Stretch       200% (capped)
  Below threshold  0% vests, shares forfeited
```

The LTIP performance period runs January Year 1 through December Year 3. Vesting is determined by the Comp Committee in Q1 of Year 4 based on audited results and an independent TSR calculation. Vested LTIP shares are subject to a further 12-month holding requirement before the executive can sell, to prevent perverse incentives around end-of-period results management.

LTIP grants are made every other year (Year 1 and Year 3) with overlapping performance periods, so that at any time the executive has two LTIP cycles in flight. This smooths the wealth-creation curve and reduces the temptation to optimise for a single payout window.

The Comp Committee retains discretion to reduce — but not increase — the LTIP payout in cases where the formulaic outcome does not reflect the underlying business reality (for example, a TSR target hit through a market re-rating unrelated to operating performance).

---

## 6. Change-of-Control, Severance, Malus and Clawback

**Change-of-control (CoC).** Defined as either (a) a sale of more than 50% of the voting equity to a third party, (b) a sale of substantially all assets, or (c) a merger in which existing shareholders hold less than 50% of the post-merger entity. On a CoC, the equity acceleration in Section 4 triggers. The LTIP, if active, vests at target (100%) on a CoC, with the Comp Committee discretion to vest at stretch if performance to date justifies it.

**Good reason resignation.** An executive can resign for "good reason" and trigger the same protections as termination without cause if any of the following occurs without their consent within 12 months of a CoC: material reduction in base salary or bonus target, material reduction in title or scope, relocation of primary work location by more than 100 km, or material breach of the employment agreement.

**Severance on termination without cause** (no CoC):
- CEO: 12 months base salary + target bonus, pro-rated.
- Other C-suite: 9 months base salary + target bonus, pro-rated.
- Continued benefits for the severance period.
- Standard release of claims required.

**Malus.** During the performance period, before payout, the Comp Committee can reduce or eliminate an unpaid bonus or unvested LTIP grant if it determines that (a) the executive engaged in material misconduct, (b) there was a material restatement of financial results, or (c) the executive's conduct caused reputational harm to the company.

**Clawback.** After payout, the company can reclaim bonus or LTIP proceeds paid in the preceding three years if (a) financial results are restated such that the prior payout would have been lower, (b) the executive is found to have engaged in fraud or material misconduct, or (c) the executive violates non-compete or non-solicitation obligations during the post-employment period. The clawback is enforced through the employment agreement and the equity plan documents, with jurisdiction in the Cayman Islands or DIFC depending on the executive's residence.

---

## 7. Governance, Disclosure, and Comp Committee Process

The Comp Committee comprises three directors: the lead investor director (currently the partner from our Series B lead), one independent director with public-company comp experience, and the Board chair. The CEO attends Comp Committee meetings except when the agenda concerns CEO compensation, in which case the CEO is excused.

**Annual rhythm:**

```
Comp Committee annual calendar
─────────────────────────────────────────────────────
Q1   Approve prior-year bonus outcomes
     Approve current-year scorecards
     Set current-year merit budget for the company
     Review and refresh equity grant ranges
Q2   Mid-year scorecard review (informational)
     Benchmark refresh from Mercer/Aon
Q3   Comp philosophy review (every 2 years)
     LTIP design review (if Series C+)
Q4   Preliminary current-year bonus modelling
     Plan next-year executive comp adjustments
     Refresher grant decisions
```

**Documentation.** Every Comp Committee decision is documented in a board memo signed by all three committee members, retained in the corporate records, and referenced in the next full Board minutes. The memos include the rationale, the peer benchmark data, and the discussion points raised by the committee.

**Disclosure.** Executive compensation is disclosed to investors in the quarterly board pack and to the wider company in aggregate form (the executive cohort earned X% of total cash compensation in FY25) once per year. Specific executive compensation is not disclosed by name to the broader company; this is a deliberate choice to preserve executive privacy while maintaining aggregate transparency.

---

## 8. Use Cases

**Use Case 1 — Hiring the founding CRO.** The CEO and Board agree that SalisAuto needs a CRO to take commercial leadership through the KSA expansion. The Comp Committee approves a hiring envelope: AED 1.7M base, 100% target bonus, 0.65% new-hire equity, and a Year 1 LTIP cycle activated on close. A candidate from a regional logistics scaleup negotiates for AED 1.9M base and 0.80% equity. The Comp Committee approves the increase to base but holds equity at 0.70%, with a commitment to a refresher in Year 2 if performance milestones are met. The candidate accepts; the offer is documented and the scorecard is set within 30 days of start.

**Use Case 2 — CEO bonus decision under mixed performance.** Company hits 92% of revenue plan and 65% of EBITDA plan in FY26. The 70% EBITDA gate is missed — formulaic bonus is zero. The Comp Committee reviews and determines that the EBITDA miss was driven by a deliberate, board-approved decision to accelerate hiring in the KSA expansion, and that the CEO's personal scorecard is at 110%. The Committee invokes discretion to pay 50% of target bonus, documents the rationale in a board memo, and communicates the outcome to the Board and the CEO. The full Board ratifies the decision.

**Use Case 3 — Departure of the CTO before cliff.** The CTO resigns after 10 months for personal reasons. Per the standard 1-year cliff, no equity has vested and all unvested options are forfeited. The CTO requests partial acceleration. The Comp Committee declines, citing the bright-line cliff policy that applies uniformly across the company, but approves a discretionary severance of 3 months base salary in recognition of the orderly handover. The decision is documented and communicated to the broader executive team to reinforce policy consistency.

---

## 9. Related Topics, Sources, Audiences

**Related topics:** `01_total_rewards_communication.md` (equity literacy program), `04_succession_planning.md` (executive succession), `05_compensation_philosophy.md` (general comp framework), `theme_03_governance/02_board_committee_charters.md` (Comp Committee charter), `theme_08_finance/equity_administration.md` (cap table mechanics).

**Sources:** Mercer MENA Executive Compensation Survey 2025; Aon UAE Tech Practice Benchmarks; ISS and Glass Lewis policy guidelines on pre-IPO executive pay; the Cayman Islands LTIP precedent docs from our outside counsel; internal Series A and Series B comp committee minutes.

**Audiences:** Board of Directors, Comp Committee members, CEO, Head of People, General Counsel, current and prospective C-suite executives, Series C investor diligence team.

