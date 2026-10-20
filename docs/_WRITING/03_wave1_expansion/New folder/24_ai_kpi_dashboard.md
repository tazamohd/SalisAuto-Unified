# AI KPI Dashboard

## Executive Summary

The seven AI features at SalisAuto generate dozens of measurable signals — accuracy, latency, cost, refusal rate, escalation rate, drift, NPS contribution, savings booked. Without a curated executive view, the leadership team either ignores AI as too complex to govern or chases vanity metrics that mislead. The AI KPI dashboard is the single canonical board-level instrument that translates AI performance into business language. It runs on a 4 + 7 + 12 design: 4 top-line KPIs the CEO sees monthly, 7 feature-specific scorecards the AI steering committee sees biweekly, 12 operational metrics the AI engineering team watches daily. This document specifies each layer, the data plumbing, the refresh cadence, the alert thresholds, and the rules that prevent the dashboard from becoming theatre.

## Table of Contents

1. The Three-Layer KPI Model
2. CEO-Layer Top-Line KPIs
3. Steering-Committee-Layer Feature Scorecards
4. Engineering-Layer Operational Metrics
5. Data Pipeline and Refresh Cadence
6. Anti-Patterns and Governance
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. The Three-Layer KPI Model

A dashboard tries to serve everyone and ends up serving no one. The fix is three explicit layers with distinct audiences, cadences, and grain.

| Layer | Audience | Metrics | Cadence | Surface |
|---|---|---|---|---|
| Top-line | CEO, board, investors | 4 | Monthly | One-page PDF + dashboard tile |
| Feature scorecard | AI steering committee, product leadership | 7 (one per feature) | Biweekly | Looker / Metabase dashboard |
| Operational | AI engineering, on-call | 12 (cross-feature) | Daily and real-time | Grafana + alerting |

The same underlying measurements feed all three layers, but the framing, aggregation, and decision they support are different. A CEO does not need p95 latency; an on-call does not need NPS contribution.

## 2. CEO-Layer Top-Line KPIs

Four KPIs. Each ties AI investment to a business outcome that the CEO already cares about. Each has a one-line target and an updated reading every month.

| KPI | Definition | May 2026 reading | Target |
|---|---|---|---|
| AI-attributable savings | Cost avoidance + revenue uplift attributed to AI features, conservatively calculated | SAR 4.2m YTD | SAR 9m FY |
| AI-handled volume share | % of customer interactions, transactions, or decisions handled end-to-end by AI without human intervention | 34% | 45% by FY end |
| AI quality index | Weighted blended score across the 7 features, scaled to 100 | 89 | >= 90 sustained |
| AI cost ratio | AI spend (inference + compute + talent) as % of AI-attributable savings | 21% | <= 25% |

Each KPI has a one-paragraph "what changed" note attached to the month's reading. The note avoids jargon — "fraud model declined fewer false positives, freeing CS bandwidth" is the language, not "precision improved 1.4 pp."

### 2.1 Conservative attribution

The savings KPI uses conservative attribution. Where multiple causes could explain an outcome, AI gets the smaller share. The methodology is documented and reviewed by Finance quarterly so the number survives audit and board scrutiny. Inflated AI savings claims destroy credibility faster than they generate enthusiasm.

## 3. Steering-Committee-Layer Feature Scorecards

Each of the seven features has a scorecard. Cadence is biweekly. The scorecard is the artefact the AI steering committee uses to make ship/hold/iterate calls.

### 3.1 Chatbot scorecard (example, May H1 2026)

| Metric | Reading | Trend (vs prior 2w) | Threshold | Status |
|---|---|---|---|---|
| Blended eval score | 87.2 | +0.4 | >= 85 | Green |
| Daily active conversations | 18,400 | +6% | n/a | Tracked |
| Intent accuracy (Ar) | 92.1% | +0.8 pp | >= 90 | Green |
| Intent accuracy (En) | 94.4% | +0.2 pp | >= 92 | Green |
| Escalation rate to human | 14% | -1 pp | <= 18% | Green |
| First-contact resolution | 78% | +2 pp | >= 75 | Green |
| p95 latency | 2.1 s | -0.2 s | <= 3 s | Green |
| Cost per resolved conversation | SAR 0.62 | -SAR 0.03 | <= SAR 0.80 | Green |
| Customer CSAT (chatbot-touched) | 4.3 / 5 | +0.1 | >= 4.0 | Green |
| Hallucination report rate | 0.06% | -0.02 pp | <= 0.10% | Green |
| Safety-eval pass rate | 98.4% | flat | >= 98 | Green |

A scorecard is "all green" only when every threshold is met. A single amber/red item warrants a steering-committee discussion. The trend column is more important than the absolute reading because it catches drift.

### 3.2 Common fields across all seven scorecards

Every feature scorecard, regardless of feature, includes:

| Field | Why it's universal |
|---|---|
| Blended eval score | Comparable across features |
| Volume / usage | Without volume, accuracy is theatre |
| Cost per unit of value | Margin discipline |
| Latency p95 | Operational experience |
| Customer signal (CSAT or proxy) | External validation |
| Safety-eval pass rate | Risk discipline |
| Trend vs prior 2 weeks | Drift detection |

Feature-specific fields are added on top. For fraud detection, false-positive rate per region. For predictive maintenance, lead time of correct calls. For damage assessor, agreement rate with workshop technician confirmation.

## 4. Engineering-Layer Operational Metrics

Twelve cross-feature metrics that the AI engineering team watches daily. These are the leading indicators that prevent steering-committee surprises.

| Metric | Why it matters | Alerting threshold |
|---|---|---|
| Synthetic probe pass rate (per feature) | First signal of regression | < baseline - 2 pp pages on-call |
| Per-feature p95 latency | Performance regression | > 1.5x baseline 10 min |
| Per-feature error rate | Vendor or pipeline failure | > 1% over 15 min |
| Per-feature refusal rate | Guardrail or quality drift | > 1.5x baseline 1 h |
| Per-vendor spend (rolling 24 h) | Cost spike protection | > 2x baseline 1 h |
| Per-vendor latency | Vendor degradation | > 1.5x baseline 10 min |
| Per-vendor error rate | Vendor outage | > 5% 10 min |
| Slice monitor (per language, per region) | Distributional regression | > 3 pp drift 1 h |
| Cache hit rate | Cost and latency proxy | < 60% 1 h |
| Eval-set staleness | Test set health | > 14 days without new cases |
| Postmortem follow-through rate | Discipline measure | < 80% weekly |
| Red-team finding age | Open exposure | any open finding > 30 days |

The engineering layer is the most actionable. Every metric has an on-call runbook (file 21) that describes what to do when it fires.

## 5. Data Pipeline and Refresh Cadence

```
+----------------------------------------------------------+
|                  AI KPI DATA PLUMBING                    |
+----------------------------------------------------------+
| Source 1: Eval harness -> golden-set scores, drift       |
| Source 2: Production logs -> latency, error, refusal     |
| Source 3: Vendor billing -> cost per feature             |
| Source 4: CRM/CS -> CSAT, escalation, NPS                |
| Source 5: Finance -> attributed savings, ROI inputs      |
|        |                                                 |
|        v                                                 |
| Stream: Kafka topic ai.kpi.events                        |
|        |                                                 |
|        v                                                 |
| Sink: ClickHouse ai_metrics warehouse (real-time)        |
|        |                                                 |
|        v                                                 |
| Materialised views per layer (top-line, scorecard, ops)  |
|        |                                                 |
|        v                                                 |
| Surfaces:                                                |
|   - Grafana (ops, real-time)                             |
|   - Looker (scorecards, biweekly refresh)                |
|   - Notion + PDF (top-line, monthly)                     |
+----------------------------------------------------------+
```

Refresh cadence:
- Operational metrics: real-time (streaming) with 1-minute display refresh.
- Feature scorecards: hourly refresh; biweekly snapshot for steering committee.
- Top-line KPIs: monthly snapshot at month-end close + 5 working days.

The monthly top-line snapshot is reviewed by Finance for the savings KPI and by the AI engineering lead for the quality and cost ratio KPIs before publication. The four-eye check protects credibility.

## 6. Anti-Patterns and Governance

The dashboard fails when it drifts toward any of four anti-patterns. Each has an explicit guardrail.

| Anti-pattern | Failure mode | Guardrail |
|---|---|---|
| Vanity metrics | "Number of AI queries" rises but customer outcomes don't | Every dashboard metric ties to a business outcome stated in writing |
| Cherry-picked windows | Charts that always look up because the start date is chosen | Trend lines are 13-week rolling; window not editable in board view |
| Aggregate hides slice | Average accuracy hides regional or language regression | Slice metrics are first-class in feature scorecards |
| Theatre, not decision | Dashboards reviewed for show, never trigger action | Each amber/red has a named owner and 14-day action SLA |

The AI steering committee reviews the dashboard's design annually. Metrics that haven't influenced a decision in the past 12 months are removed. New metrics are added when a recurring decision needs better signal.

## 7. Practical Use Cases

### Use Case 1: Board meeting AI section
The CEO opens the monthly board pack to the AI page. Four KPIs, each with a one-paragraph commentary. Savings are tracking ahead, volume share is at plan, quality index is above target, cost ratio is at 21% (target <= 25%). The CEO answers two board questions confidently with reference to the dashboard. The board moves on. The dashboard takes 6 minutes of the meeting because the framing already aligned to business language.

### Use Case 2: Steering committee escalation
The biweekly scorecard review shows the staff assistant blended eval score has slipped from 91 to 89 over two cycles, with refusal rate climbing 3 pp. The steering committee asks the AI engineering lead to investigate. Engineering identifies a manual chunking regression after a recent ingestion update. Two weeks later the scorecard shows 91 restored. The decision-to-action loop took 4 weeks; without the scorecard it would have been invisible.

### Use Case 3: Cost spike caught by operational layer
The per-vendor spend metric pages on-call at 03:00 — Anthropic spend is 3x baseline in the last hour. Investigation finds a buggy retry loop in the staff assistant introduced in the most recent release. The bug is patched within 90 minutes. The incident postmortem feeds back into the operational layer: the spike threshold is tightened from 2x to 1.6x, and a circuit breaker is added in the application code.

## 8. Related Topics

- **theme_04 / 05_evaluation_harness_design.md** — Source of the quality data feeding every layer.
- **theme_04 / 21_ai_incident_response_playbook.md** — Runbook downstream of operational alerts.
- **theme_04 / 25_ai_steering_committee.md** — Body that consumes the feature scorecard layer.
- **theme_14 / 02_hoshin_kanri_strategy_deployment.md** — Strategy frame that the top-line KPIs ladder up to.
- **theme_17 / 05_executive_team_design.md** — Leadership structures that consume the top-line view.

## 9. Sources

- Google "Site Reliability Engineering" — alerting philosophy adapted for AI.
- "Measure What Matters" (Doerr) — OKR discipline applied to AI investment.
- NIST AI RMF Measure function — metric design for AI risk and performance.
- Internal Hoshin alignment doc — strategic KPIs to which AI ladders.
- ISO/IEC 5338:2023 — AI system lifecycle measurement guidance.

## 10. Audiences

- CEO, CFO, board members.
- AI steering committee.
- AI engineering team and on-call.
- Product owners of AI-enabled features.
- Finance partner reviewing savings attribution.
- Internal audit reviewing AI governance.
