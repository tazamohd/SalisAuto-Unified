# Business Continuity Metrics Dashboard — SalisAuto / SLIS-GMS

## Executive Summary
Business continuity easily becomes invisible work — exercises happen, plans get updated, gaps get remediated, but the executive view is opaque. A business continuity metrics dashboard makes the program measurable and reportable, giving the CRO, ExCo, and the board a consistent view of program health, exercise coverage, gap remediation velocity, and residual risk. This document defines our BC metrics dashboard: which metrics matter, how they are calculated, how they are visualized, and the governance cadence that turns dashboard insight into action. The goal is honest, useful measurement — a green dashboard that reflects real resilience, not a vanity scorecard.

## Table of Contents
1. Dashboard Purpose and Audiences
2. Metric Categories and Definitions
3. Visualization and Layout
4. Data Sources and Automation
5. Governance Cadence and Action Loop
6. Pitfalls and Anti-Vanity Discipline
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. Dashboard Purpose and Audiences
A single dashboard cannot serve every audience. We design for three views with shared underlying data.

**Audience 1: BCM operations.** Daily/weekly. Granular. Drives operational work.

**Audience 2: ExCo.** Monthly. Aggregated. Drives portfolio decisions and investment.

**Audience 3: Board / Audit Committee.** Quarterly. Headline. Confirms program health and risk posture.

**Purpose.**
- Visibility of program activity (exercises completed, plans updated)
- Health of recovery capabilities (RTO/RPO attainment vs target)
- Gap remediation velocity (how fast we close findings)
- Residual risk view (what we can't yet recover within target)
- Investment justification (where additional resilience spend is needed)

**Anti-purpose.** Not a way to make BCM look good. Vanity metrics — count of exercises run with no view of coverage or quality — actively mislead.

```
DASHBOARD AUDIENCE-VIEW MATRIX

Audience       View depth     Cadence    Anchor question
Ops BCM        Granular        Weekly    What needs work this week
ExCo           Aggregated      Monthly   Where to invest / focus
Board          Headline        Quarterly Is the program healthy
```

## 2. Metric Categories and Definitions
**Category A: Program Activity.**
- Exercises completed in period (by type)
- Exercise coverage: % of critical services exercised in past 12 months
- Plans updated in period; % of plans within review window
- Training completion rates (BCM awareness, role-specific)

**Category B: Recovery Capability.**
- RTO attainment by service (measured during exercise / real incident vs target)
- RPO attainment by service
- DR test success rate (failover tests passing first attempt)
- Time to declare incident (from detection to declaration)
- Time to recovery (from declaration to service restored)

**Category C: Gap Remediation.**
- Open findings count (by severity)
- Median age of open findings
- Findings closed in period
- Overdue findings (past committed close date)
- Recurring findings (same root cause within 12 months)

**Category D: Residual Risk.**
- Critical services without tested DR
- Critical dependencies without redundancy
- BIA-identified gaps not yet remediated
- Single points of failure inventory

**Category E: Investment.**
- BC program budget vs spend
- Incremental investment proposals in pipeline
- Cost of past incidents (proxy for resilience-deficit cost)

```
METRIC EXAMPLE: RTO Attainment

Definition: Actual recovery time vs RTO target, measured per DR test or incident
Calculation: Per service, mean and 90th percentile of (Actual / Target)
Target: 100% of critical services achieving Actual ≤ Target
Red threshold: < 80% achieving target
Source: DR test logs, incident records
Refresh: Per event + monthly rollup
```

## 3. Visualization and Layout
Good dashboards do not flatter; they inform.

**Executive view (one screen).**
- Top strip: 5 headline metrics (program health, exercise coverage, RTO attainment, open critical findings, residual risk score)
- Mid: trend lines (6-12 month) for each headline
- Bottom: top 5 active items needing exec attention

**Operations view (multi-tab).**
- Per category with drill-down
- Service-level granularity
- Exercise calendar
- Gap register

**Board view (PDF or static).**
- Headlines plus narrative
- Year-over-year comparison
- Forward look (planned exercises, investments pending)

**Visual standards.**
- Color: green/amber/red with clear thresholds (not just rolled-up scores)
- Charts: trend > snapshot; sparklines > pie charts
- Comparators: target line, prior year, benchmark
- Text: brief commentary per metric explaining the why

```
EXECUTIVE VIEW SKETCH

┌────────────────────────────────────────────────────────┐
│  Program  Coverage  RTO Att  Findings  Residual Risk  │
│   85%       73%      92%      14 open    Medium       │
├────────────────────────────────────────────────────────┤
│  [6-mo trend] [6-mo trend] [6-mo trend]               │
├────────────────────────────────────────────────────────┤
│  Top items for ExCo attention                          │
│  1. ERP DR test deferred 2 quarters — risk acceptance? │
│  2. Workshop B has no documented BCP — closure plan    │
│  3. Crisis comms tooling vendor end-of-life — replace  │
└────────────────────────────────────────────────────────┘
```

## 4. Data Sources and Automation
Manual dashboard preparation gives stale, expensive, error-prone reports.

**Sources.**
- BCM platform (exercise log, plan repository, findings register)
- DR test automation (RTO/RPO captured in test)
- ITSM (incident records)
- HR system (training completion)
- Finance (budget vs spend)
- CCM platform (control evidence — Theme 11 doc 20)

**Automation targets.**
- Phase 1: Manual aggregation in spreadsheet (start here; don't wait for perfection)
- Phase 2: ETL into BI tool (PowerBI / Tableau) with auto-refresh
- Phase 3: Continuous integration with operational systems; near-real-time view

**Data quality discipline.**
- Source of truth per metric defined
- Refresh cadence documented
- Anomalies investigated, not silently smoothed
- Manual entries audited quarterly

**Definitions registry.** Every metric has a one-page definition (formula, source, threshold, owner). Prevents definition drift across reports.

```
DATA FLOW

[BCM platform] ──┐
[DR test logs] ──┤
[ITSM]         ──┼──> [ETL] ──> [Data warehouse] ──> [BI tool] ──> [Dashboards]
[HR]           ──┤
[CCM]          ──┤
[Finance]      ──┘

Definitions registry governs all transformations
```

## 5. Governance Cadence and Action Loop
A dashboard without action is decoration.

**Cadences.**
- Weekly: BCM Lead reviews ops view; routes actions
- Monthly: BCM Lead presents to CRO; ExCo brief if material
- Quarterly: Full dashboard to ExCo and Audit Committee; investment decisions
- Annually: Trend review, target re-baselining, dashboard redesign

**Action loop.**
1. Metric falls into red or amber threshold
2. BCM Lead investigates root cause within 7 days
3. Owner identified; remediation plan drafted
4. Plan reviewed and tracked
5. Closure verified; metric re-checked
6. Pattern review quarterly for systemic issues

**Decisions the dashboard supports.**
- Where to focus next-quarter exercise calendar
- Whether to accept risk on a deferred remediation
- Whether to invest in additional resilience tooling
- Whether a service should be re-tiered (criticality up or down)
- Whether to escalate to board

**Anti-decoration discipline.** If the dashboard shows green, but the team senses fragility, the dashboard is wrong — investigate metric quality, not the team's instinct.

## 6. Pitfalls and Anti-Vanity Discipline
Common dashboard failure modes:

**Vanity counting.** "We ran 24 exercises this year" — meaningless without coverage and quality. Cure: pair activity with coverage and outcome.

**Rolled-up scores hiding red.** A "78% green" obscures the 22% red. Cure: always show distribution, not just averages.

**Stale data presented as current.** Cure: timestamp every metric; flag if older than threshold.

**Gaming.** Targets that drive perverse behavior (e.g., exercise count target leads to trivial exercises). Cure: pair quantity with quality measure; rotate metrics; spot audits.

**Definition drift.** Same metric calculated differently in two reports. Cure: single definitions registry.

**Action absence.** Red metric persists for months. Cure: aging threshold triggers escalation; ExCo asks the why.

**Aesthetic over substance.** Beautiful dashboard, weak underlying data. Cure: prioritize data quality before visual polish.

## 7. Three Use Cases

**Use Case 1: ExCo Quarterly Review.**
Dashboard shows ERP DR test deferred 2 quarters; exec discussion surfaces vendor migration as cause; decision: complete migration by Q2 and conduct DR test in Q3. Risk accepted in interim with mitigating control (additional backup verification). Decision logged.

**Use Case 2: Audit Committee Annual Review.**
Trend across 4 quarters shows BC program health stable at 85%, exercise coverage rising from 60% to 73%, residual risk improving. Committee accepts program status; commissions external benchmark study to compare maturity vs industry.

**Use Case 3: BCM Operations Weekly Review.**
Dashboard flags two findings overdue. Investigation: one owner on extended leave (re-assign); one blocked by procurement (escalate). Both closed within 2 weeks. Aging-finding metric returns to green.

## Related Topics
- Theme 12 — All DR / BCP playbooks
- Theme 12 — Post-incident learning program
- Theme 10 — Business resilience capability, internal audit
- Theme 11 — Continuous compliance monitoring

## Sources
- ISO 22301 monitoring and measurement clauses
- DRI International Professional Practices
- Gartner BCM maturity models
- Internal: BCM platform reports, DR test logs

## Audiences
- Primary: CRO, BCM Lead, ExCo
- Secondary: Service owners, IT operations, internal audit
- Tertiary: Audit Committee, board
