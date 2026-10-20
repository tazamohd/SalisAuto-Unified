# Customer Health Score Design — SalisAuto / SLIS-GMS

## Executive Summary
A customer health score is the single most important leading indicator for an account-based business like SalisAuto's fleet maintenance, parts supply, and managed-garage operations across KSA. This document specifies a tiered health score model (Strategic, Mid-Market, Transactional) blending behavioral telemetry (visit cadence, parts spend, ZATCA invoice timeliness), relationship signals (CSM touchpoints, executive engagement, NPS), product/operational data (workshop SLA compliance, warranty claims, defect rate), and commercial data (DSO, growth vs baseline). The score outputs a 0-100 number, color band (Green/Yellow/Orange/Red), and a recommended play. Designed to feed the CSM Mission Control dashboard, weekly Account Risk Review, and renewal forecasting model.

## Table of Contents
1. Scoring Philosophy and Anti-Patterns
2. Input Categories and Weights
3. Tier-Specific Score Variants
4. Score Calculation and Decay Mechanics
5. Action Playbook by Band
6. Governance, Calibration, and Anti-Gaming
7. Implementation Roadmap

## 1. Scoring Philosophy and Anti-Patterns
Most health scores fail because they conflate *lagging* indicators (NPS, renewal outcome) with *leading* ones (declining visit cadence). SalisAuto's score is explicitly leading: every input must predict an outcome that hasn't yet happened. Three principles:
- **Behavior beats sentiment.** A customer who says "I love you" but hasn't ordered parts in 45 days is unhealthy. A customer who complained last week but ordered yesterday is healthy.
- **Recency-weighted.** Last 30 days count 3x more than 60-90 days. Quarterly events (QBRs) decay differently than weekly transactional signals.
- **Tier-relative, not absolute.** A Strategic account with SAR 80K monthly spend dropping to SAR 50K is alarming; a Transactional fleet doing the same is normal seasonal variance.

Anti-patterns we explicitly avoid: scoring on volume alone (rewards big accounts unfairly), giving CSMs override power without audit trail (kills the model's predictive value), tying CSM comp directly to scores they control inputs for (creates inflation).

## 2. Input Categories and Weights

| Category | Weight | Example Signals | Data Source |
|----------|--------|-----------------|-------------|
| Commercial momentum | 30% | MoM parts spend, contract attach, DSO, expansion vehicles enrolled | ERP, billing |
| Operational delivery | 25% | SLA hit rate, MTTR, defect rate, warranty claims, FCR | Workshop DMS, ticketing |
| Engagement depth | 20% | Login frequency, app usage, mobile inspection completions | Product analytics |
| Relationship health | 15% | Exec touchpoints, CSM call cadence, escalation count, NPS, multi-threading depth | CRM, survey tool |
| Strategic fit | 10% | Roadmap alignment, reference willingness, expansion intent | CSM judgment (audited) |

Each category produces a 0-100 sub-score, weighted, and summed. Sub-scores are computed nightly by an automated pipeline reading from the data warehouse; the only human input is the strategic fit category, and it requires a written justification logged in the CRM that an automated audit reviews monthly.

## 3. Tier-Specific Score Variants
We maintain three variants because a one-size-fits-all model under-fits both extremes.

```
TIER MATRIX
+--------------+-----------------+-----------------+-------------------+
| Tier         | ARR Threshold   | Variant Name    | Refresh Cadence   |
+--------------+-----------------+-----------------+-------------------+
| Strategic    | > SAR 2M ARR    | Strategic-HS    | Daily + manual    |
| Mid-Market   | SAR 250K - 2M   | Standard-HS     | Daily automated   |
| Transact.    | < SAR 250K      | Lite-HS         | Weekly batch      |
+--------------+-----------------+-----------------+-------------------+
```

**Strategic-HS** adds three signals not used elsewhere: number of multi-threaded relationships (target: 5+ stakeholders), executive sponsor engagement score, and roadmap influence ("has this customer shaped a feature shipped in the last 6 months?"). Lite-HS strips engagement depth (we don't have product telemetry for cash-and-carry buyers) and over-weights commercial momentum.

## 4. Score Calculation and Decay Mechanics
Each signal has a freshness half-life. A workshop SLA breach 7 days ago weighs 50% of a breach yesterday; at 30 days it weighs ~12%. The math is straightforward exponential decay: `weight = 0.5^(days_old / half_life)`. Half-lives by signal type:
- Transactional (order placed, ticket closed): 14 days
- Operational (SLA, defect): 21 days
- Engagement (login, app use): 30 days
- Relationship (call, QBR): 60 days
- Strategic (roadmap, reference): 90 days

The output is a smoothed 30-day rolling score with hysteresis built in — a customer must stay above a threshold for 5 consecutive days to upgrade their band, preventing flapping. Downgrades happen faster (2 days) because the business cost of missing churn risk dwarfs the cost of a false alarm.

```
SCORE FLOW
Raw Signals -> Normalize (0-100) -> Decay-weight -> Category Sub-score
            -> Weighted sum -> 30-day smoothed -> Hysteresis filter -> Band
```

Bands: Green 80-100, Yellow 60-79, Orange 40-59, Red 0-39. Red triggers an automatic Slack alert to the CSM, RVP, and CCO within 15 minutes.

## 5. Action Playbook by Band
The score is useless if it doesn't drive action. Each band has a default play, with CSM discretion to escalate one level.

| Band | Default Play | Owner | SLA |
|------|--------------|-------|-----|
| Green | Maintain — quarterly QBR, expansion conversation | CSM | Standard |
| Yellow | Early warning — call within 5 days, root-cause discovery | CSM | 5 days |
| Orange | Save mode — exec sponsor activated, written remediation plan | CSM + RVP | 48 hr |
| Red | War room — CCO involved, executive escalation, daily standup until restored | CCO | 24 hr |

Save plays are documented in a structured template: what changed (delta from baseline), hypothesized cause (3 candidates), planned interventions (max 3, dated), success criteria (measurable, time-boxed), commit/abandon decision date. The CSM cannot leave a Red account in "monitoring" indefinitely — there is a 30-day forcing function to either restore to Yellow or escalate to a churn save with formal commercial concessions.

## 6. Governance, Calibration, and Anti-Gaming
A score that nobody trusts is worse than no score. We govern in three ways:

**Calibration.** Quarterly, we backtest: of accounts that scored Red 90 days ago, what percentage churned or downgraded? Of Green accounts, how many surprised us? Target: Red predicts adverse outcome 70%+ of the time; Green predicts smooth renewal 85%+. If precision drifts below target, weights are re-tuned.

**Anti-gaming.** CSMs cannot directly edit any signal except Strategic Fit, and those edits are logged. Random audits compare CSM-rated strategic fit against renewal outcome 6 months later — CSMs whose ratings show no predictive power lose the ability to adjust the field. Engagement signals are extracted directly from systems, not self-reported.

**Transparency.** The score and its components are visible to the customer in our QBR template (anonymized to "engagement signals" so they don't see internal weights). Sharing the score makes us honest about why we're worried.

**Privacy and Saudi context.** All score data lives in-Kingdom (PDPL-relevant); customer-identifying logs are retained 24 months then anonymized for model training.

## 7. Implementation Roadmap
**Phase 1 (weeks 1-6):** Build data pipeline from ERP, DMS, ticketing into warehouse. Define field-level data contracts. Stand up Lite-HS for Transactional only.
**Phase 2 (weeks 7-14):** Standard-HS launch for Mid-Market. CSM training. Playbook integration into CRM. First backtest at week 14.
**Phase 3 (weeks 15-24):** Strategic-HS launch with full multi-threading instrumentation. Embed in renewal forecast. Calibration cadence established. ML-assisted weight tuning piloted.

Success metric: by month 9, health score precision (Red predicts churn) exceeds 70%, and CSMs report the score is "useful or essential" in their workflow >80% in internal survey.

## Three Use Cases
1. **Mid-market fleet customer (75 vehicles, Riyadh).** Score dropped from 82 to 64 over 21 days. Driver: parts ordering down 35%, two SLA breaches at the Khurais workshop. CSM call within 5 days uncovered that the fleet manager had been replaced and the new manager defaulted to a competitor for routine work. Save play: executive sponsor meeting + 90-day pricing concession on top-20 SKUs. Score restored to 78 in 60 days.
2. **Strategic account (government fleet, 400 vehicles).** Score held Green at 84 but Strategic Fit sub-score quietly declined from 90 to 60 over two quarters — CSM noted the customer hadn't shaped any roadmap items. Triggered a roadmap co-design workshop, leading to an inspection-app feature shipped 6 months later that anchored a 3-year renewal.
3. **Transactional account (small workshop, Dammam).** Lite-HS flagged Red after 45 days of zero orders. Outbound call discovered the workshop owner was hospitalized; account was paused, not lost. Three-month grace period preserved relationship — customer returned at 110% of prior spend.

## Related Topics
- `04_predictive_churn_modeling.md` — the upstream ML model that feeds health signals
- `03_customer_success_automation.md` — how scores trigger automated plays
- `12_quarterly_business_review_template.md` — where scores surface to customers
- `theme_17/02_kpi_okr_design.md` — board-level KPI rollup

## Sources
- Internal CSM interviews, Riyadh and Jeddah hubs, Q1 2026
- Gainsight customer-health-score benchmark literature
- SalisAuto warehouse DDL for `fact_customer_health_v2`
- ZATCA invoicing timeliness data, FY25

## Audiences
Primary: CCO, CSM team leads, RevOps.
Secondary: Finance (renewal forecasting), Product (engagement signal interpretation), Board (quarterly portfolio risk view).
