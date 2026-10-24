# Model Monitoring and Observability

## Executive Summary

A model that ships without observability is a model that fails silently. SalisAuto runs roughly forty production AI surfaces — embeddings, RAG, chatbot intents, voice transcription, parts recommendation, fraud detection, churn prediction, image triage, and the various agentic flows — and every one of them degrades over time. Vehicle fleets shift, customer language drifts, suppliers rename SKUs, OEMs release new bulletins, and Arabic dialect distributions move with new tenant onboarding. Without monitoring, these slow regressions become customer-visible failures before anyone notices. This document specifies the production monitoring stack: which signals are collected (data quality, drift, performance, latency, cost), which tools are used (a hybrid of WhyLabs for drift, Datadog for latency, and an internal eval harness for ground-truth performance), how alerts are routed, and how regressions are triaged. The objective is mean-time-to-detect of under thirty minutes for any production model regression worth a page.

## Table of Contents

1. The Observability Stack at a Glance
2. Data-Quality Monitoring
3. Drift Detection
4. Performance Regression Monitoring
5. Tooling Choices: Arize vs WhyLabs vs Fiddler vs Custom
6. Alerting, Routing, and On-Call
7. Dashboards and Operating Cadence
8. Roles and Workflow
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Observability Stack at a Glance

Observability at SalisAuto sits on three layers, each answering a distinct operational question. The bottom layer is **infrastructure telemetry** — CPU, memory, GPU, request rates, error rates, p50/p95/p99 latency. This is generic SRE work and runs on Datadog with the standard golden-signals approach. The middle layer is **ML-specific telemetry** — input feature distributions, prediction distributions, embedding drift, retrieval recall, citation correctness, hallucination rates. This is where most of the value is, and it is where most teams under-invest. The top layer is **business-outcome telemetry** — intent-resolution rate, parts-recommendation accuracy, technician satisfaction with assistant answers, churn-prediction precision against realised churn. Business outcomes lag by days or weeks, but they are the only reason the lower layers exist.

```
+----------------------------------------------------------+
|  Business Outcomes (weekly)                              |
|  intent resolution | parts acc | tech CSAT | churn AUC  |
+----------------------------------------------------------+
|  ML Telemetry (continuous)                               |
|  feature drift | embedding drift | retrieval recall      |
|  citation correctness | hallucination rate | toxicity    |
+----------------------------------------------------------+
|  Infra Telemetry (continuous, golden signals)            |
|  latency p95/p99 | error rate | throughput | cost/req    |
+----------------------------------------------------------+
```

The three layers share a single event bus (Kafka) and a single time-series store (Datadog + an internal Parquet lake for long-horizon model analyses). Cross-layer correlation is the whole point: a latency spike at 09:14 should be queryable against an embedding-drift event at 09:11 and a parts-accuracy dip at 09:30.

## 2. Data-Quality Monitoring

Most model failures are not model failures. They are data failures dressed up as model failures. The model still ran; the inputs were broken. SalisAuto monitors data quality at three points in the lifecycle: ingest, feature-store write, and inference-time input.

### 2.1 Ingest Validation

Every upstream source (DMS feed, OEM bulletin push, parts-catalogue sync, customer-event stream) is wrapped in a Great Expectations validation step. Expectations cover null rates, schema conformance, enumerated value sets, primary-key uniqueness, and numeric bounds. A validation failure does not silently drop rows; it routes the offending batch to a quarantine bucket and raises an alert tagged with the source and the expectation that failed.

### 2.2 Feature-Store Write Validation

When a feature is materialised (Feast offline store), the write is gated on a profile comparison against the trailing 14-day reference. If a numeric feature's mean drifts by more than three standard deviations or a categorical feature gains or loses a category, the write proceeds but emits a `feature_profile_drift` event tagged at INFO. Repeat drifts on the same feature within 24 hours upgrade to WARN, and trigger a Slack notification to the feature owner.

### 2.3 Inference-Time Input Validation

At inference time, every request body is sampled at a 5% rate and run through a lightweight schema validator. The validator catches new failure modes that ingest validation cannot — for example, a tenant's UI sending the customer's preferred language as `ar-EG` after a year of `ar-SA`, or a part-search query starting to arrive without a brand prefix because a frontend release stopped including it. These are the kinds of regressions that produce silent accuracy loss days before a human notices.

### 2.4 Data-Quality Metric Set

| Metric | Where measured | Alert threshold | Owner |
|---|---|---|---|
| Null rate per field | Ingest + inference | > 2× trailing 14-day | Data Eng |
| Schema-violation rate | Ingest | > 0.1% | Data Eng |
| Categorical category set delta | Feature store | new or missing category | MLE |
| Numeric range delta | Feature store | min/max outside trailing IQR × 3 | MLE |
| Duplicate-key rate | Ingest | > 0.01% | Data Eng |
| Inference payload size | Inference | p95 > 2× baseline | MLE |

## 3. Drift Detection

Drift is the slow, statistical movement of input or output distributions away from the distribution the model was trained or evaluated on. Four kinds of drift matter at SalisAuto.

**Covariate drift** is movement in the input feature distribution. A model trained on a customer base dominated by sedans will see covariate drift when a tenant brings a fleet of pickup trucks online. Detected with Population Stability Index (PSI) per feature; PSI > 0.25 raises a WARN, PSI > 0.5 raises a PAGE on tier-1 models.

**Label drift** is movement in the target distribution. The fraction of churned customers month-over-month, the mix of intent categories arriving at the chatbot, the proportion of P1 versus P4 service complaints. Label drift is monitored against a six-week trailing window using a Kolmogorov-Smirnov test.

**Concept drift** is the slow change in the relationship between inputs and outputs. A customer profile that predicted churn last year may not predict churn this year because the underlying buying behaviour has shifted. Concept drift cannot be measured from inputs alone; it requires labelled outcomes. SalisAuto uses a delayed-label evaluator that re-scores predictions against the realised outcome 30 / 60 / 90 days later and tracks AUC-ROC over time. A persistent 0.02 AUC drop triggers a retraining ticket.

**Embedding drift** is specific to vector representations. The embedding space for parts, jobs, and customer notes shifts when the model itself is updated or when language patterns shift. SalisAuto monitors centroid movement per cluster and the Wasserstein distance between the current week's sample and a frozen reference sample. A 10% centroid movement in any cluster triggers a re-evaluation of downstream RAG recall.

### 3.1 Drift Calculation Cadence

```
                Drift type          Cadence       Tool
                ----------          -------       ----
Covariate (PSI per feature)        hourly        WhyLabs
Label distribution (KS test)       daily         internal
Concept (delayed AUC)              weekly        internal
Embedding (Wasserstein, centroid)  daily         internal
```

WhyLabs handles the high-volume per-feature work because its profile-based approach scales without sending row-level data over the network. The internal eval harness handles the delayed-label work because it needs access to label-resolution events that WhyLabs does not see.

## 4. Performance Regression Monitoring

Performance regression is what the business actually cares about — is the model still doing its job? The challenge is that most production AI surfaces do not produce immediate ground truth. Four mitigations close that gap.

### 4.1 Shadow Evaluation

The production eval harness (Document 05) re-runs the canonical benchmark every two hours against the live model endpoints. If the eval set's pass rate drops below the release-gate threshold, an alert fires. This catches the kinds of regressions that come from upstream changes (a new system-prompt revision, an embedding-model swap, a Cohere rerank model update) that did not go through the normal release process.

### 4.2 Sampled Human Review

A 1% sample of Staff Assistant answers and a 0.5% sample of customer-facing chatbot replies are queued for human review. Reviewers grade each on a 5-point rubric covering accuracy, citation correctness, tone, and helpfulness. The aggregate score is a weekly time series; a sustained dip flags the model for investigation. The cost is roughly 12 reviewer-hours per week and pays for itself the first time it catches a regression that the automated harness missed.

### 4.3 Implicit-Signal Tracking

Even without explicit human review, production signals leak performance information. Repeated reformulations of the same query (the user asking the question three different ways) is a proxy for unhelpful first answers. Click-through to source citations is a proxy for citation usefulness. Customer-service escalations that name "the bot couldn't help" are tracked verbatim. These signals are noisy individually but trend reliably in aggregate.

### 4.4 Delayed-Label Loops

For models with eventually-observable outcomes (churn, fraud, parts-recommendation acceptance), the label arrives later and is joined back to the original prediction by prediction ID. A daily job computes precision, recall, and AUC over the latest closed cohort. The window for closing a cohort is model-specific: 30 days for parts recommendations (acceptance rate), 60 days for fraud (charge-back resolution), 90 days for churn (actual cancellation).

### 4.5 Performance Metric Set

| Surface | Primary metric | Frequency | Alert threshold |
|---|---|---|---|
| Staff Assistant RAG | citation correctness | hourly (eval harness) | < 92% |
| Staff Assistant RAG | Recall@10 | hourly | < 89% |
| Customer Chatbot | intent resolution | daily | < 85% |
| Parts Recommendation | top-1 acceptance | 30-day rolling | < 92% |
| Voice Service Advisor | WER (Arabic) | weekly | > 14% |
| Fraud Detection | precision @ flagged | weekly | < 0.78 |
| Churn Prediction | AUC | monthly | < 0.81 |
| Image Triage | F1 on damage classes | weekly | < 0.88 |

## 5. Tooling Choices: Arize vs WhyLabs vs Fiddler vs Custom

SalisAuto evaluated the three mainstream ML observability vendors plus a build-it-yourself option. The decision was hybrid; this section explains why.

**Arize AI** is strongest for tabular and embedding monitoring with rich exploratory UX. Its tracing for LLM applications is mature, and its embedding visualisations are best-in-class. The downside is cost at SalisAuto's volume — pricing is per-record above a threshold and would have crossed $9K/month at projected query volume. The exploratory UX is also more value to a small data-science team than to SalisAuto's tighter MLE crew.

**WhyLabs** uses a profile-based architecture (whylogs) where row-level data never leaves the producing service. Instead, statistical sketches are computed locally and shipped. This scales beautifully and keeps customer data on-prem, which matters for the Saudi tenants' data residency expectations. Cost is flat above the baseline and predictable. Weakness: the UI is functional rather than delightful, and LLM-specific tracing is less mature than Arize.

**Fiddler** has the strongest explainability story (SHAP at scale, model-card workflows) and the cleanest governance UX. It is overbuilt for a team that already runs its own eval harness, and pricing reflects the enterprise positioning.

**Custom build** would be the cheapest at face value but the costliest in headcount. The team would need to maintain a drift library, an alerting stack, and a UI — a continuous tax that diverts MLEs from model work.

### 5.1 SalisAuto's Hybrid Decision

| Concern | Tool | Rationale |
|---|---|---|
| Drift (covariate, embedding) | WhyLabs | scales, on-prem profiles, data residency |
| LLM tracing (RAG spans) | LangSmith + internal | already in the stack for eval |
| Performance vs ground truth | Internal harness | the eval set is proprietary |
| Latency, errors, golden signals | Datadog | already running |
| Cost per request | Internal + Datadog | cross-references with FinOps |
| Long-horizon model analyses | Internal Parquet lake | needed for delayed labels |

This hybrid runs at roughly $4.8K/month inclusive of WhyLabs, LangSmith, and Datadog ML add-ons, against a fully-internal alternative that would have cost an estimated 0.4 FTE per quarter to maintain.

## 6. Alerting, Routing, and On-Call

Monitoring without routing is decoration. SalisAuto's alert taxonomy maps every signal to a severity, an owner, and a response expectation.

### 6.1 Severity Matrix

```
Severity   Definition                                Response
--------   ----------                                --------
SEV-1      Customer-visible failure or safety risk   page primary on-call, 15 min ack
SEV-2      Material performance regression           page primary on-call, 1 hr ack
SEV-3      Drift or quality warning                  Slack to owner, 1 business day
SEV-4      Informational (profile movement etc.)     dashboard only, no notification
```

### 6.2 Routing Examples

A SEV-1 alert on Staff Assistant citation correctness pages the AI on-call. A SEV-2 alert on parts-recommendation acceptance routes to the parts-AI MLE owner on Slack. A SEV-3 alert on a per-tenant feature drift notifies the data engineering owner and the Customer Success rep for that tenant — because the drift may correspond to a tenant change worth a phone call.

### 6.3 Alert Fatigue Discipline

Every alert is reviewed monthly. An alert that fires more than five times in a month without leading to action is either re-tuned or deleted. An alert that has never fired in six months is reviewed against the underlying assumption — sometimes the metric is genuinely stable, sometimes the threshold is mis-calibrated, sometimes the signal source has broken silently. This review is the single most useful piece of ops hygiene the team practises.

## 7. Dashboards and Operating Cadence

Dashboards are organised by audience. The **AI/ML Health** dashboard shows the per-surface eval scores, drift heatmaps, and latency distributions; it is the on-call's home page. The **Tenant Quality** dashboard shows the per-tenant variance of intent resolution and Staff Assistant satisfaction, used by Customer Success. The **Executive** dashboard shows the seven KPIs the board cares about (Document 04 references the cost view; this is the quality counterpart).

Operating cadence:

- **Daily 09:30** — on-call walks the AI/ML Health dashboard, ack-ing or closing overnight alerts.
- **Weekly Wednesday** — MLE team reviews the previous week's drift events and decides whether any need retraining.
- **Monthly** — review of alert volume, false-positive rate, MTTR, and the eval-set growth queue.
- **Quarterly** — review of monitoring coverage against the model inventory; new models added since last quarter must have monitoring before they leave that quarterly meeting.

## 8. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Monitoring stack ownership | SRE + MLE | Head of AI | FinOps | Exec |
| Per-surface SLI/SLO definition | MLE owner | Head of AI | Product | Exec |
| Drift threshold setting | MLE owner | Head of AI | Data Eng | SRE |
| Alert routing rules | SRE | Head of Eng | MLE | All |
| Incident triage | On-call MLE | Head of AI | SRE | Exec |
| Retraining decision | MLE owner | Head of AI | FinOps | Eng |
| Monthly alert hygiene | SRE + MLE | Head of AI | All | — |
| Quarterly coverage review | Head of AI | CTO | All | Exec |

## 9. Practical Use Cases

### Use Case 1 — Parts Recommendation Accuracy Quietly Drops

The 30-day rolling top-1 acceptance metric drops from 96% to 93.4% over four weeks. The dashboard surfaces the trend on the Wednesday review. Drilling in, the team finds the dip is concentrated in one tenant. That tenant onboarded a new make (Mahindra) two months earlier; the parts model had no training signal on Mahindra equivalents. The fix is a targeted ingest of Mahindra supersession data, plus a Mahindra-specific eval slice added to the harness. Acceptance recovers to 95.8% within two weeks. Without monitoring, the regression would have been invisible until the tenant complained.

### Use Case 2 — Embedding Drift Triggered by Model Update

A weekly embedding-drift job flags a 14% centroid movement on the parts cluster. Investigation shows the embeddings provider pushed a minor model update; the new vectors are no longer comparable to the indexed ones. A re-embedding job is scheduled, the index is rebuilt over the weekend, and a feature flag is set so the live system uses the new model only after re-index completes. Recall@10 on the parts retrieval slice would have dropped from 91% to 78% had the index not been rebuilt; the drift alert prevented a customer-visible failure.

### Use Case 3 — Sampled Human Review Catches a Tone Regression

A new system-prompt revision tightens the Staff Assistant's brevity. The eval harness passes the citation-correctness gate. But the 1% human-review sample shows the helpfulness sub-score dropping from 4.3 to 3.8 over a week — the answers are technically right but terse to the point of being unfriendly. The prompt is revised to keep brevity for specs and verbose helpfulness for procedures. Helpfulness returns to 4.4.

## 10. Related Topics

- Document 02 (RAG for Staff Assistant) — defines the metrics this document monitors.
- Document 04 (AI Pricing Strategy) — cost telemetry feeds the FinOps view.
- Document 05 (Evaluation Harness) — the eval harness is one of the inputs to monitoring.
- Document 07 (Hallucination Detection) — hallucination is a monitored metric.
- Document 10 (AI-Human Handoff UX) — confidence telemetry triggers handoff decisions.

## 11. Sources

- WhyLabs whylogs documentation.
- Arize AI ML observability reference architecture.
- Fiddler model performance management documentation.
- Datadog ML observability beta documentation.
- Internal: `monitoring_runbook.md`, `drift_thresholds.yaml`, `alert_taxonomy.md`.

## 12. Audiences

- MLEs — primary day-to-day operators.
- SREs — alert routing, dashboard hosting.
- Data Engineers — ingest validation and feature-store profile owners.
- Heads of AI / CTO — governance and quarterly coverage reviews.
- FinOps — cost-vs-quality cross-references.
- Customer Success — per-tenant quality dashboards.
- Product — business-outcome telemetry consumption.
