# Risk Metrics Governance — SalisAuto / SLIS-GMS

## Executive Summary

Risk metrics must be defined consistently, owned clearly, reported reliably, and acted upon meaningfully. This document establishes the governance framework for risk metrics at SalisAuto/SLIS-GMS: definitions of KRI (Key Risk Indicator), KPI (Key Performance Indicator), and KCI (Key Control Indicator); the metric lifecycle from proposal through retirement; reporting cadences for operational, executive, and board audiences; dashboard standards; and quality controls that prevent metric drift, gaming, and false confidence. The portfolio currently includes 87 active risk metrics across 12 risk domains, with quarterly review of metric portfolio health. The objective is metric quality over quantity: every metric must drive a decision.

## Table of Contents

1. Metric Taxonomy and Definitions
2. Metric Lifecycle
3. Reporting Cadence
4. Dashboard Standards
5. Quality and Anti-Gaming Controls
6. Roles and Responsibilities
7. Use Cases

## 1. Metric Taxonomy and Definitions

Three metric types are defined, each with distinct purpose:

**Key Risk Indicators (KRIs).** Forward-looking signals that risk exposure is changing. KRIs answer "is the level of risk going up or down?" Examples: failed login attempts per hour, supplier financial distress signals, vehicle inspection backlog age.

**Key Performance Indicators (KPIs).** Backward-looking measures of outcome. KPIs answer "did we deliver?" Examples: monthly revenue, customer churn, inspection turnaround time.

**Key Control Indicators (KCIs).** Status measures of control operation. KCIs answer "are our controls working?" Examples: MFA coverage rate, patching SLA compliance, vendor BC attestation coverage.

```
+---------+-----------+-----------+----------------+
| Type    | Looks     | Question  | Action trigger |
+---------+-----------+-----------+----------------+
| KRI     | Forward   | Trending? | Investigate    |
| KPI     | Backward  | Achieved? | Adjust         |
| KCI     | Present   | Working?  | Remediate      |
+---------+-----------+-----------+----------------+
```

Every metric has six mandatory attributes:

1. **Name and definition** — single sentence, technical specification linked.
2. **Owner** — named individual accountable for the metric.
3. **Data source** — system of record and extraction logic.
4. **Calculation** — formula or query reference, including time window.
5. **Thresholds** — green/amber/red thresholds with rationale.
6. **Action** — what happens when thresholds are crossed.

Without all six, a metric cannot enter the official portfolio.

## 2. Metric Lifecycle

```
   Proposal -> Definition -> Pilot -> Production
        |          |          |          |
        v          v          v          v
   Hypothesis  Spec doc   3-month   Quarterly
   + use case  reviewed   shadow    review
                          test
                                       |
                                       v
                             Retain | Refine | Retire
```

**Proposal.** Anyone may propose a metric. Proposals include the decision the metric will inform, the audience, and a hypothesis about what signal it should provide.

**Definition.** A draft specification is created, peer-reviewed, and signed by proposed owner.

**Pilot.** Metric runs in shadow mode for 90 days. Pilot validates data quality, threshold appropriateness, and whether the metric drives the intended decision.

**Production.** Metric enters official portfolio with documented owner, dashboard placement, and reporting cadence.

**Quarterly review.** Each metric is reviewed quarterly against four questions: (a) is the data quality acceptable? (b) are thresholds calibrated? (c) has any decision been informed by this metric? (d) is the metric being used as intended?

**Retire.** Metrics that fail review for two consecutive quarters are retired. Metric portfolio is intentionally pruned to avoid noise.

## 3. Reporting Cadence

Cadence scales with audience and metric type:

| Audience | Cadence | Format | Content |
|---|---|---|---|
| Operational teams | Daily | Live dashboard | KCIs + relevant KRIs |
| Functional leadership | Weekly | Email + dashboard | Function-specific KPIs + KRIs |
| Risk Committee | Monthly | Standing pack | Cross-functional KRIs + KCIs |
| EXCO | Monthly | Risk section in EXCO pack | Top KRIs + material changes |
| Board Audit & Risk | Quarterly | Board pack | Portfolio summary + heatmap |
| Annual report | Annual | Public summary | Disclosed metrics only |

Standing report packs follow a consistent structure:

```
+------------------------------------------+
| Risk Metrics Pack - Month YYYY            |
+------------------------------------------+
| 1. Executive summary (1 page)             |
| 2. Heatmap (1 page)                       |
| 3. KRIs trending towards threshold        |
| 4. Material KCI degradations              |
| 5. Newly accepted residual risks          |
| 6. Closed risks (with evidence)           |
| 7. Notable changes since last pack        |
| 8. Appendix: full metric portfolio status |
+------------------------------------------+
```

## 4. Dashboard Standards

Dashboards follow design standards to ensure consistency, usability, and signal quality:

**Visual standards.** Green/Amber/Red status only when thresholds are defined and meaningful; no traffic lights without thresholds. Trend arrows (up/down/flat) always paired with quantitative change.

**Time windows.** Default views show 13-week rolling for KRIs, current vs prior period for KPIs, current vs target for KCIs.

**Drill-down.** Every dashboard metric drills down to: (a) the underlying definition, (b) the data source, (c) recent value history, (d) the owner contact.

**Refresh rates.** Operational dashboards refresh near-real-time (<15 min lag). Executive dashboards refresh daily. Board dashboards prepared monthly with point-in-time data.

**Accessibility.** Dashboards meet WCAG 2.1 AA where viewed by users with accessibility needs; color is not the sole signal channel.

```
   Risk Metrics Dashboard - Top-level structure
   
   +-------------+-------------+-------------+
   | Portfolio   | Top 5 KRIs  | KCI Health  |
   | Heatmap     | (trending)  | (coverage)  |
   +-------------+-------------+-------------+
   | Open        | Accepted    | Incidents   |
   | Risks by    | Residual    | last 30d    |
   | severity    | Risks       |             |
   +-------------+-------------+-------------+
   | Exercise    | Vendor      | Regulatory  |
   | Calendar    | Risk Posture| Tracker     |
   +-------------+-------------+-------------+
```

## 5. Quality and Anti-Gaming Controls

Metrics can drift, decay, or be gamed. The governance program applies several controls:

**Definition stability.** Changes to metric definitions require change-control. Versioned definitions are kept so historical values can be interpreted correctly.

**Data lineage.** Each metric has documented lineage from source system to dashboard. Lineage breaks trigger investigation before metric is republished.

**Independence.** No metric should be owned by the same person who is incentivized solely on its outcome without independent verification. Self-reported metrics from a single owner are flagged for periodic audit.

**Threshold integrity.** Thresholds are set by sponsor, not the metric owner. Changes to thresholds require sponsor + Risk Committee review.

**Sampling.** Internal Audit samples 10% of active metrics annually for definition fidelity, data integrity, and use evidence.

**Outlier review.** Sudden improvements in a KRI or KCI trigger review of definition stability, data source, and any underlying control change. Improvements are not assumed to be real.

**Anti-Goodhart.** Where a metric becomes a target, it tends to be optimized at the expense of the underlying outcome. The metric portfolio is reviewed for Goodhart's-law symptoms: rapid improvement without corresponding outcome improvement, narrow focus on the metric at the expense of related areas, or evidence of selective measurement.

## 6. Roles and Responsibilities

| Role | Responsibility |
|---|---|
| Metric Owner | Definition fidelity, data quality, threshold appropriateness, monthly attestation |
| Sponsor (executive) | Threshold setting, response to amber/red, escalation |
| Risk team | Portfolio management, lifecycle administration, reporting production |
| Risk Committee | Portfolio approval, material change review |
| Internal Audit | Independent verification, sampling, audit findings |
| Data Engineering | Data lineage maintenance, pipeline reliability |
| GRC platform admin | System administration, access control, audit trail |

The Metric Owner is the single accountable individual. Where data engineering or platform admin provides supporting capability, the owner remains accountable for the metric's fitness for purpose.

## 7. Use Cases

**Use Case A — KRI Threshold Calibration.** A KRI tracking failed login attempts per hour was triggering amber 18 times per month with no real incidents. Quarterly review concluded the threshold was set without empirical baseline. Threshold recalibrated using 90-day distribution data; new amber threshold triggers 2-3 times per month with credible reasons each time. Investigative effort reduced by 80% with no missed real incidents.

**Use Case B — KCI Coverage Gap Identified.** A KCI tracking vendor BC attestation coverage showed 87% green for 4 consecutive months. Outlier review found the metric was calculated only for active suppliers in the GRC system; 6 critical suppliers had been onboarded directly to procurement without GRC entry. Definition refined to include all suppliers above procurement materiality threshold. New baseline showed 71% coverage, triggering a coverage improvement program.

**Use Case C — KPI vs KRI Confusion.** Customer support response time was being reported as a risk indicator. Quarterly portfolio review concluded this was a KPI (operational outcome), not a KRI (forward risk signal). The actual leading risk indicator — support ticket aging beyond first-response SLA — was added as a KRI. Both metrics retained, properly classified, with distinct audiences and actions.

## Related Topics

- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 22: Supply Chain Risk Assessment
- Theme 10 / Doc 23: Strategic Risk Horizon Scanning
- Theme 10 / Doc 24: Residual Risk Acceptance

## Sources

- SalisAuto Enterprise Risk Management Policy
- ISO 31000:2018 Risk Management Principles
- COSO ERM Framework
- Internal Risk Metrics Portfolio Register
- GRC platform documentation

## Audiences

- Metric Owners
- Risk Team
- Functional Executives
- EXCO
- Risk Committee
- Internal Audit
- Board Audit & Risk Committee
- Data Engineering
