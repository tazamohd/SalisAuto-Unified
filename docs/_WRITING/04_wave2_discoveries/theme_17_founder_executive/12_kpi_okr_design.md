# KPI / OKR Design — SalisAuto / SLIS-GMS

## Executive Summary
SalisAuto's measurement architecture must answer three different questions at once: "are we winning?" (KPIs), "are we changing what we need to change?" (OKRs), and "are we operating well today?" (operating metrics). This document defines the design principles, the company-level KPI pyramid, OKR methodology and discipline, the cadence by which they're set/tracked/scored, the data hygiene that makes them trustworthy, and the cultural commitments that prevent them from rotting into theater. Goal: every employee understands how their work connects to company-level outcomes, every leader has a small number of measures that matter, and the executive team agrees on reality without re-litigating definitions.

## Table of Contents
1. Measurement Philosophy and Design Principles
2. Company-Level KPI Pyramid
3. OKR Methodology
4. Cascade and Cadence
5. Data Hygiene and the KPI Dictionary
6. Anti-Patterns and Hygiene
7. Implementation Roadmap

## 1. Measurement Philosophy and Design Principles
Five principles:
- **Few, not many.** Company-level KPIs: 7 max. Function-level: 5 max. Team-level: 3 max. If everything is measured, nothing matters.
- **Outcome over output.** KPIs measure what happens for customers and business, not what we did.
- **Leading and lagging in balance.** Lagging tells if you won; leading tells if you'll win. Both matter.
- **Comparable across cuts.** Same definition across countries, functions, time. Otherwise comparison is fiction.
- **Live in dashboards, not slides.** A KPI not updated continuously is not a KPI.

```
MEASUREMENT STACK
KPIs (lag + lead, dashboarded continuous)
  |
  v
OKRs (quarterly aspiration; closes gap between current and goal)
  |
  v
Operating metrics (function-specific, daily/weekly cadence)
```

## 2. Company-Level KPI Pyramid
Top of pyramid: 3 north-star outcomes. Below: 4 supporting health metrics.

**North-Star (the three numbers the company turns around):**
1. **ARR** — Annual recurring revenue (contracted services + parts-subscription elements)
2. **Net Revenue Retention (NRR)** — proxy for customer value delivered and expansion
3. **Adjusted EBITDA margin** — proxy for sustainable economics

**Supporting health metrics (the four that signal sustainability):**
4. **Gross retention rate (GRR)** — leakage signal
5. **SLA hit rate (network-weighted)** — operational truth
6. **eNPS** — employee health (without which growth is mortgaged)
7. **Cash runway (months)** — financial resilience

These 7 are board-level. They have plain-language definitions, agreed-upon calculation methodology, and live in the dashboard refreshed weekly.

```
KPI PYRAMID
              ARR  | NRR | EBITDA%
            ----------------
            GRR | SLA% | eNPS | Cash
```

Function-level KPIs roll up to or trace from these 7. Marketing measures MQLs (leads to ARR); CS measures NRR; Operations measures SLA; HR measures eNPS; Finance owns EBITDA% and Cash.

## 3. OKR Methodology
OKRs answer "what should we change?" not "what should we measure?" They are quarterly, ambitious, and limited.

**Structure:**
- **Objective:** A qualitative aspiration (1-2 lines)
- **Key Results:** 3-5 measurable outcomes that demonstrate the objective achieved
- **Confidence:** Initial confidence rating (1-10)
- **Owner:** Single accountable person

**Levels:**
- Company OKRs: 3-4 per quarter (set by CEO + Executive team)
- Function OKRs: 3-4 per function per quarter
- Team OKRs: 2-3 per team per quarter

**Scoring (end of quarter):**
- 0.0-0.3 = miss; investigate
- 0.4-0.6 = partial; learn
- 0.7-0.9 = strong; healthy
- 1.0 = full delivery; consider if aspiration was high enough

We deliberately target average score in the 0.6-0.7 range — if every team hits 1.0, we're not setting ambitious enough goals. If too many are below 0.4, we're setting unrealistic goals.

**OKRs ≠ KPIs.** A KPI is something we always measure (e.g., SLA hit rate). An OKR is a specific change push (e.g., "increase Khurais SLA from 84% to 92% by end of Q2"). KPIs are continuous; OKRs are episodic.

## 4. Cascade and Cadence
**Cycle:**

```
T-15  Company OKRs drafted by exec team
T-10  Function OKRs drafted; alignment check
T-5   Team OKRs drafted
T+0   Quarter begins; OKRs published
T+30  First-month check-in
T+60  Mid-quarter score
T+85  Pre-close score and reflection
T+90  Final score; learnings; next-quarter draft
```

**Tracking cadence:**
- Weekly: function leaders update their OKR confidence + key result progress
- Monthly: executive review during MOR
- Quarterly: full scoring at QBR

**Documentation:** Single OKR platform (Notion-based or equivalent), visible to all employees. Transparency intentional.

## 5. Data Hygiene and the KPI Dictionary
The dictionary is the unsexy but load-bearing artifact. Without it, every metric review re-litigates definitions.

**For each KPI:**
- Name
- One-sentence definition
- Formula (explicit, with inclusions/exclusions)
- Data source (system of record)
- Update frequency
- Owner (responsible for definition; changes require change-control)
- Edge cases (e.g., "ARR for trial contracts: counted at signed term value; not pro-rated")
- History (any prior definitions and when they changed)

**Change control:** Definition changes require:
- Documented rationale
- Impact analysis on historical comparability
- CFO sign-off
- Communicated to org with prior-period restatement

This prevents the "the number changed because we changed how we calculate it" trap.

**Data quality:**
- Source-of-truth systems identified per metric
- Reconciliation: ETL outputs reconciled to source weekly
- Audit: data quality KPIs themselves tracked (e.g., % of records with complete data)

## 6. Anti-Patterns and Hygiene
**Anti-patterns we explicitly prevent:**

| Anti-pattern | Symptom | Prevention |
|--------------|---------|------------|
| Vanity metrics | Number goes up; nothing else changes | Each metric must tie to outcome |
| Definition drift | Same metric calculated differently across teams | KPI dictionary + change control |
| OKR overload | 12 OKRs per team | Hard cap 3 team / 4 function |
| Sandbagging | OKRs set low; always hit | Calibration vs prior performance |
| Sky-high stretch | Every OKR scored 0.3 | Confidence-calibration discipline |
| KPI theater | KPIs reported, not acted on | Decision register tied to KPI movements |
| Metric chasing | Optimizing the metric vs the outcome | Periodic "what behavior is this driving?" review |
| Disagreement on reality | Different teams cite different numbers | Single dashboard, single truth |

**Cultural commitments:**
- We celebrate hitting bold goals AND learning from failure on ambitious ones — both are healthy
- We do not punish OKR misses if they were ambitious and rigorously pursued
- We DO question KPI declines without explanation — that's a different conversation
- Leaders speak in terms of outcomes, not activities

## 7. Implementation Roadmap
**Phase 1 (months 1-2):**
- Finalize 7 company-level KPIs
- Publish KPI dictionary v1
- Build executive dashboard
- Train executive team on KPI definitions

**Phase 2 (months 3-4):**
- First company OKR cycle (Q2 OKRs)
- Function OKRs cascade
- Team-level OKR rollout in pilot functions

**Phase 3 (months 5-9):**
- All teams on OKRs by Q3
- First full cycle scored
- Lessons learned; methodology tuned

**Phase 4 (months 10-12):**
- KPI dictionary v2 with lessons
- Annual review of company KPI set (are we measuring the right things?)
- External benchmark refresh

## Three Use Cases
1. **NRR conversation in QBR.** NRR dropped from 112% to 104% one quarter. Discussion at QBR uncovered: expansion velocity unchanged, but churn at one mid-market segment up. Drilled into segment-level health scores; targeted save plays. Following quarter NRR recovered to 108%. KPI prompted the right conversation; the metric was the prompt, not the answer.
2. **Bad OKR example.** Marketing OKR: "Increase brand awareness." No measurement; no clear outcome; not a real OKR. Refactored to: "Lift unaided brand awareness in target market segment from 12% to 18% per Q2 survey" with KR breakdown of campaign milestones, media, content. Now actionable.
3. **KPI definition fight.** Sales and CS disagreed on whether expansion-from-existing-account counted as "new" ARR or NRR. KPI dictionary entry created with explicit rule: expansion of contracted services to existing accounts = NRR; net-new logo from same parent company = new ARR. Documented; dispute closed.

## Related Topics
- `11_strategic_planning_cycle.md` — context for KPIs/OKRs
- `09_board_management_discipline.md` — board KPI reporting
- `theme_05/11_customer_health_score_design.md` — health score as composite KPI
- `theme_09/13_manager_effectiveness_program.md` — manager scorecards as functional KPI

## Sources
- John Doerr "Measure What Matters"
- Internal QBR archives
- Board reporting evolution FY24-FY25
- KPI dictionary v1

## Audiences
Primary: CEO, executive team, function heads.
Secondary: Country Managers, finance, RevOps, board.
