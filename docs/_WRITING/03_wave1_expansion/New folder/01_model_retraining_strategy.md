# Model Retraining Strategy

## Executive Summary

SalisAuto operates eight production machine-learning models with very different characteristics: hosted LLMs (GPT-4o for chatbot, service advisor, vision; GPT-4o-mini for sentiment), Whisper for speech-to-text, and five fully custom in-house models (Fraud Detection ensemble at 96% accuracy, Smart Job Assignment scorer at 94%, Computer Vision QC CNN at 91%, Predictive Maintenance classifier at 89%, Smart Parts Recommendation engine at 96%). Each model class needs a different retraining strategy. For the hosted LLMs, the question is not "when do we retrain" but "when do we re-version the prompts, evaluate new model snapshots, and tune the few-shot examples." For the custom models, the question is "what cadence of full retraining, what cadence of incremental fine-tuning, what triggers an emergency retrain, and how do we validate before promotion." This document specifies a per-model retraining cadence (monthly for fraud, quarterly for vision, semi-annually for predictive maintenance, on-demand for job assignment), a training/validation/test split policy (70/15/15 with stratified sampling by garage and customer segment), an A/B testing framework (shadow-mode, canary rollout, full release), a model-registry architecture (semantic versioning + metadata + provenance), and a rollback procedure with explicit time-bound objectives (5 minutes to detect, 15 minutes to decide, 30 minutes to rollback). Together these mechanics turn model maintenance from an ad-hoc engineering activity into a predictable, auditable, automated discipline.

## Table of Contents

1. Why Retraining Strategy Matters
2. Model Inventory and Per-Model Cadence
3. Data Refresh Pipeline
4. Fine-Tuning vs Full Retraining: Decision Framework
5. Training / Validation / Test Splits
6. A/B Testing Model Versions in Production
7. Model Registry Architecture
8. Promotion Workflow (Dev → Staging → Canary → Production)
9. Rollback Procedure
10. Drift Detection and Retraining Triggers
11. Operational Roles and RACI
12. Practical Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Why Retraining Strategy Matters

Machine learning models decay. The world moves on; the training distribution does not. A predictive-maintenance model trained on 2024 OBD data sees 2026 vehicles with different telemetry profiles, different failure modes, and different driver behaviours; its accuracy drops. A fraud-detection model trained on a fraud pattern from twelve months ago misses the new pattern that emerged last month. A parts-recommendation model trained on a 2023 parts catalogue cannot recommend a 2026 EV component. A vision QC model trained in good light fails on photos taken under fluorescent shop lights.

This decay is **not optional and not avoidable**. The only question is whether the team retrains on a planned cadence with a controlled methodology, or retrains in panic mode after a customer complaint. SalisAuto's commitment is the former, and this document is the operating manual.

There is also a positive side. Each retraining cycle is an opportunity to:
- **Improve accuracy** by incorporating new labelled data.
- **Expand coverage** by adding new vehicle makes, new fraud patterns, new damage categories.
- **Reduce bias** by correcting demographic skews observed in audits (Document 04).
- **Reduce cost** by distilling larger models into smaller ones for high-frequency inference.
- **Adapt to localisation** by training on KSA-specific data (Arabic conversation, GCC vehicle models, Saudi-specific fraud patterns).

Retraining is therefore both a maintenance task and a value-creation task. The cadence is set by whichever is more pressing — decay or opportunity — for each model.

## 2. Model Inventory and Per-Model Cadence

The full retraining-cadence table:

| Model | Type | Accuracy | Retraining Cadence | Trigger | Owner |
|---|---|---|---|---|---|
| Customer Chatbot | GPT-4o (hosted) | 87% | Prompt iteration weekly; model-snapshot evaluation quarterly | OpenAI snapshot release, accuracy drop > 3pp | AI/ML Specialist |
| Service Advisor | GPT-4o (hosted) | n/a (qualitative) | Prompt iteration biweekly; model snapshot quarterly | Same as above | AI/ML Specialist |
| Staff Assistant | GPT-4o (hosted) | n/a | Prompt iteration biweekly | Same as above | AI/ML Specialist |
| Vision (Damage Assessment) | GPT-4o Vision + custom detector | 91% (custom layer) | Custom layer: quarterly | Vision-class drift, new vehicle types | ML Engineer |
| Sentiment Analysis | GPT-4o-mini (hosted) | 92% | Prompt + few-shot iteration monthly | Mis-classification rate > 10% | AI/ML Specialist |
| Voice (STT) | Whisper (hosted) | n/a | Custom dialect tuning quarterly | Word-error rate > 8% on Arabic | AI/ML Specialist |
| **Fraud Detection** | Custom ensemble (XGBoost + Isolation Forest + rules) | 96% | **Monthly** | New fraud pattern, FP-rate spike, FN slippage | ML Engineer |
| **Smart Job Assignment** | Custom gradient-boosted scorer | 94% | **On-demand + biannually** | Wait-time SLA violations, technician-utilisation drop | ML Engineer |
| **Computer Vision QC** | Custom CNN (EfficientNet-B3 backbone) | 91% | **Quarterly** | Class-coverage gap, new vehicle/component class | ML Engineer |
| **Predictive Maintenance** | Custom classifier (gradient-boosted + time-series) | 89% | **Semi-annually** | New vehicle model in fleet, accuracy drop > 2pp | ML Engineer |
| **Parts Recommendation** | Custom recommender (matrix factorisation + heuristics) | 96% | **Quarterly + catalogue-driven incremental** | New supplier catalogue, recommendation-acceptance rate drop | ML Engineer |
| Neural-Network Forecasting | Custom time-series (LSTM + ensemble) | n/a (MAPE-tracked) | Quarterly | Forecast MAPE > 15% | ML Engineer |

The cadences are not arbitrary. They are derived from three inputs: (1) how fast the underlying data distribution drifts, (2) the cost of retraining, and (3) the cost of being wrong. Fraud is monthly because fraud patterns evolve fast and the cost of missing a new pattern is high. Predictive maintenance is semi-annual because vehicle fleets turn over slowly and the cost of a slightly stale model is low. Vision QC is quarterly because the lighting and vehicle-class distribution shift on a quarterly rhythm.

## 3. Data Refresh Pipeline

Each retraining cycle starts with a data refresh. The pipeline is the same regardless of which model is being retrained, and consists of seven stages:

```
Stage 1: EXTRACT     → Pull from production tables (per-model scope)
Stage 2: ANONYMISE   → Strip PII per the privacy policy
Stage 3: VALIDATE    → Schema, completeness, freshness, label quality
Stage 4: SAMPLE      → Stratified sampling by garage, segment, time window
Stage 5: SPLIT       → 70/15/15 train/val/test with seed locking
Stage 6: REGISTER    → Dataset versioned in registry (DVC + S3)
Stage 7: HANDOFF     → Training job picks up the registered dataset
```

**Stage 1 — Extract.** Per-model SQL or API extracts:
- Chatbot conversation data: `ai_chat_conversations` table, last 90 days, anonymised user/garage IDs only.
- Service advisor data: `service_advisor_sessions`, last 180 days, vehicle data only, no customer PII.
- Fraud detection: `transactions` joined with `fraud_labels` (manual review outcomes), last 12 months.
- Job assignment: `job_assignments` with `actual_outcomes` (completion time, customer feedback), last 12 months.
- Vision QC: `qc_inspections` with annotated images, last 6 months.
- Predictive maintenance: `vehicle_telemetry` with `failure_events`, last 24 months.
- Parts recommendation: `parts_orders` with `acceptance_outcomes`, last 12 months.

**Stage 2 — Anonymise.** SalisAuto's commitment is "no PII in training data." Anonymisation is automated via a column-level policy:
- Customer name → hashed customer ID.
- Phone, email, national ID → removed entirely.
- Vehicle plate → hashed.
- Garage ID → kept (we need garage-level features) but customer→garage mapping is broken.
- Free-text fields → run through a Named-Entity-Recognition filter that replaces PERSON, PHONE, EMAIL, ADDRESS, GOV_ID entities with `[REDACTED]` tokens.

The anonymisation policy is documented in detail in `theme_01_saudi_regulatory/04_pdpl_implementation.md`. Every training dataset carries a tag certifying anonymisation pass; training jobs refuse to start on un-tagged datasets.

**Stage 3 — Validate.** Six checks per dataset:
1. Schema match against the model's expected schema.
2. Completeness: < 5% missing values in feature columns; < 0.1% missing labels.
3. Freshness: data window is within tolerance.
4. Label quality: spot-check 1% of labels manually; inter-annotator agreement > 0.85 (see Document 06).
5. Class balance: no class > 80% of samples (or apply rebalancing).
6. PII scan: zero hits on the NER+regex PII scanner.

A failed validation blocks the retraining cycle. Validation reports are saved with the dataset version.

**Stage 4 — Sample.** Stratified sampling preserves representativeness across:
- **Garage cohort** (small/medium/large by transaction volume).
- **Customer segment** (retail/fleet/insurance).
- **Geography** (Riyadh/Jeddah/Eastern Province/other).
- **Time window** (recent biased toward current behaviour, but with a long tail for stability).

Sample sizes per model: Chatbot 100K conversations, Fraud 500K transactions, Job Assignment 200K assignments, Vision QC 50K images, Predictive Maintenance 1M telemetry sequences, Parts 2M order rows.

**Stage 5 — Split.** Standardised 70/15/15:
- **70% training** — the model sees these.
- **15% validation** — used during training for hyperparameter tuning and early stopping; the model "sees" these in aggregate but never as labels.
- **15% test** — held out entirely; only touched once after training is complete; used to report final accuracy.

The split is seeded (`random_seed=42` documented, but rotated each major version to avoid overfitting to a fixed test set). Splits are stratified to preserve class balance across all three sets.

**Stage 6 — Register.** Datasets are versioned in a DVC (Data Version Control) repository backed by S3 with KSA-region storage. Each dataset version carries metadata: source query, anonymisation policy version, validation report, sample-size breakdown, split seed, intended-use model, intended-use version.

**Stage 7 — Handoff.** The training job's manifest references the dataset version. The training cluster pulls from DVC. Inference clusters never see training data. Auditability: any deployed model can be traced back to the exact dataset version it was trained on.

## 4. Fine-Tuning vs Full Retraining: Decision Framework

Not every retraining cycle is a from-scratch retrain. The decision tree:

```
Is the new data <10% of total?
   YES → INCREMENTAL FINE-TUNE (single epoch on new data, low learning rate)
   NO  → continue
Is the architecture unchanged?
   YES → FULL RETRAIN ON FULL DATASET
   NO  → continue
Is this a new model architecture?
   YES → FULL TRAINING FROM SCRATCH + CHAMPION/CHALLENGER A/B
```

Concrete examples:

- **Fraud detection monthly cycle** — new fraud labels accumulate (~5K labels/month vs 500K total dataset). Incremental fine-tune for 5 epochs at 1e-5 learning rate; takes 45 minutes; validated against the full test set; promoted if accuracy > previous version.
- **Vision QC quarterly cycle** — 10K new annotated images per quarter (~20% of dataset). Full retrain on the full updated dataset; takes 4 hours on a single GPU; promoted via the standard canary process.
- **Predictive maintenance semi-annual cycle** — a new vehicle model class (e.g., a new EV class) was added; architecture is unchanged but feature engineering for the new class requires re-running the feature pipeline. Full retrain.
- **Parts recommendation when a new supplier catalogue lands** — incremental: only the new items are added to the embedding index; the underlying recommender architecture is unchanged; takes 20 minutes.

A fourth option, **continued learning** (online updates with each new sample), is **not used** for any custom model. The risk of online learning poisoning is high, and the regulatory expectation in KSA is that production models are versioned, reproducible artefacts — not continuously mutating systems. Online learning is considered for a future generation (Document 09) only with full guardrails.

For hosted LLMs (GPT-4o family), "retraining" is not under SalisAuto's control. What SalisAuto controls is:
- **Prompt versioning** (Document 02).
- **Few-shot example library** updated monthly.
- **Model-snapshot evaluation** — when OpenAI releases a new snapshot (e.g., `gpt-4o-2026-03-15`), the team runs the eval suite against the new snapshot and promotes only if accuracy holds or improves.
- **Fallback model selection** — keeping the previous snapshot pinned for a 30-day overlap window before retiring.

## 5. Training / Validation / Test Splits

Already touched on above; this section formalises the policy.

**Standard split: 70/15/15.** This balances training capacity (need enough data to learn) against held-out signal (need enough for reliable evaluation). For very large datasets (> 1M samples), the validation and test sets cap at 50K samples each to keep evaluation fast.

**Stratification axes:**
1. Garage cohort (small/medium/large).
2. Customer segment (retail/fleet/insurance/walk-in).
3. Geography (Riyadh/Jeddah/Dammam/other).
4. Time of day (morning/afternoon/evening, since labour patterns differ).
5. Demographic where applicable (for fairness — see Document 04).

**Temporal hygiene.** For time-series models (predictive maintenance, forecasting), the split is **temporal not random**: train on the older 70%, validate on the next 15%, test on the most recent 15%. This prevents leakage where the model is rewarded for "knowing the future."

**Test-set discipline.** The test set is touched **exactly once per model version**. Any iteration that uses the test set for hyperparameter tuning is treated as a violation; the test set is regenerated and the iteration is restarted. This discipline is what makes the published accuracy numbers (96%, 94%, etc.) credible rather than overfitted.

**Held-out adversarial set.** In addition to the random test set, a curated adversarial set of ~500 examples is maintained per model. This contains known hard cases:
- Rare vehicle makes (Lotus, Bentley).
- Edge-case fraud patterns from previous incidents.
- Vision QC photos taken in poor light.
- Chatbot conversations with code-switching between Arabic and English.
- Service-advisor cases with conflicting OBD codes.

Every promotion candidate must pass the adversarial set at ≥ 80% accuracy or the promotion is blocked even if random-test accuracy is high. This is the team's hedge against the "looks good on average, fails where it matters" failure mode.

## 6. A/B Testing Model Versions in Production

A new model version does not go straight from training to 100% of traffic. The promotion process is **four-stage** and applies equally to LLM prompt changes and custom-model retrains:

```
SHADOW MODE  →  CANARY (5%)  →  RAMP (25/50/75%)  →  FULL (100%)
   1 week         1 week           ~3-7 days          steady-state
```

**Shadow mode (1 week).** The new model receives 100% of real production traffic but its predictions are **not shown to users**. Predictions are logged side-by-side with the production model's predictions. Engineers analyse the divergence:
- Did the new model agree with the old model 95%+ of the time?
- Where they diverged, is there a clear winner? (Spot-check 100 disagreements manually.)
- Latency comparison: is the new model within 20% of the old?
- Cost comparison: is the new model within 20% of the old?

If shadow-mode signals are negative, the new model returns to training. If positive, proceed.

**Canary (1 week, 5% of traffic).** The new model serves 5% of real users. Stratified canary selection: spread across garage cohorts to avoid concentrating impact. Real user feedback collected: thumbs up/down on chatbot, acceptance/rejection of recommendations, manager-flagged fraud false-positives. Comparison KPIs (vs production):
- Accuracy: must be within 1 percentage point or better.
- Latency p95: must be within 100ms.
- Cost: must be within 10%.
- User-reported issues: must be no higher than baseline.

If KPIs hold, proceed.

**Ramp (3-7 days).** Move to 25%, 50%, 75% on successive days, with a 24-hour observation between each ramp. Same KPIs as canary, monitored continuously.

**Full (100%).** Production traffic on the new version. The previous version stays warm and pinnable for 30 days in case rollback is needed.

This A/B framework applies to all custom-model retrains and to all major prompt changes (Document 02). It does **not** apply to:
- Few-shot example additions (those are deployed weekly with a 24-hour canary).
- Pure bug fixes (deployed with a 1-hour canary).
- Emergency rollbacks (instant).

## 7. Model Registry Architecture

The model registry is the single source of truth for "what model is running, on what version, trained on what data, by whom, when." The schema:

```
Model Registry Entry
├── model_id              (e.g., "fraud-detection")
├── version               (semver: MAJOR.MINOR.PATCH)
├── status                (dev | staging | canary | production | retired)
├── architecture          (e.g., "XGBoost+IsolationForest ensemble v2")
├── training_dataset_id   (link to DVC dataset version)
├── training_config       (hyperparameters, seed, environment)
├── training_run_id       (link to training-job logs)
├── trained_by            (engineer ID)
├── trained_at            (UTC timestamp)
├── validation_metrics    (accuracy, precision, recall, F1, latency, cost-per-inference)
├── test_metrics          (same metrics on held-out test)
├── adversarial_metrics   (accuracy on the adversarial set)
├── fairness_metrics      (demographic parity, equal opportunity — see Doc 04)
├── promotion_history     (timestamps for shadow/canary/ramp/full)
├── inference_artefact    (URL to model binary in S3)
├── feature_pipeline_id   (link to feature engineering version)
└── retirement_date       (null until retired)
```

Versioning follows semver:
- **MAJOR** — new architecture (XGBoost → Transformer).
- **MINOR** — new features added or significant data refresh.
- **PATCH** — incremental fine-tune or hyperparameter tweak.

So `fraud-detection-3.2.5` is the fifth patch on the second minor release of the third-generation architecture. The current production version is always queryable: `GET /api/ai/registry/fraud-detection?status=production`.

Implementation today: registry runs on Postgres with model binaries in S3 (KSA region for data residency). Roadmap: migrate to MLflow Model Registry for richer lineage tracking and team handoffs.

## 8. Promotion Workflow (Dev → Staging → Canary → Production)

The end-to-end workflow with gates:

```
DEV ───gate1──→ STAGING ───gate2──→ CANARY ───gate3──→ PRODUCTION
        │                  │                   │
        Auto eval          Manual review       Auto monitor
        passes             approves            holds KPIs
```

**Gate 1 (Dev → Staging) — automated.** Triggered when training completes. Checks:
- Validation accuracy ≥ baseline.
- Test accuracy ≥ baseline.
- Adversarial accuracy ≥ 80%.
- Fairness metrics within tolerance.
- Inference latency within budget.
- Cost-per-inference within budget.

Failure: training job marked failed; engineer notified; no advancement.

**Gate 2 (Staging → Canary) — manual review.** A second engineer (different person from the trainer) reviews:
- Spot-checks 50 random predictions.
- Reviews the validation/test/adversarial metric deltas vs production.
- Reviews the data-lineage trail.
- Signs off in the registry: `approved_for_canary_by: <engineer_id>`.

This is the team's formal **four-eye principle** for model changes. The reviewer can request rework or escalate to the AI Specialist lead.

**Gate 3 (Canary → Production) — automated monitor.** During canary, an automated monitor watches the KPIs (accuracy, latency, cost, error rate). If any KPI drifts below threshold for > 1 hour, canary is automatically reverted to 0% and the engineer is paged. If KPIs hold for the full canary period, the system automatically advances to the ramp schedule.

This gate structure deliberately mixes automated and human checks. Automation provides speed and consistency; human review provides judgement and accountability.

## 9. Rollback Procedure

The published Service Level Objective for AI model rollback: **5 minutes to detect, 15 minutes to decide, 30 minutes to roll back.**

**5 minutes to detect.** Monitoring dashboards (Datadog + custom AI Hub view) alert when:
- Accuracy on the live evaluation stream drops > 3 percentage points.
- Latency p95 exceeds budget by > 50%.
- Error rate exceeds 1% (where the model returns a structured error rather than a prediction).
- Cost-per-inference exceeds budget by > 20%.

The alert routes to the on-call ML Engineer via PagerDuty.

**15 minutes to decide.** The on-call engineer follows the rollback decision tree:
1. Is this a model-quality issue (predictions degraded)? → Rollback.
2. Is this an infrastructure issue (latency from downstream service)? → Investigate; do not rollback.
3. Is this a data-pipeline issue (bad features being computed)? → Pause inference; do not rollback.
4. Is this an expected behaviour (new model behaving as designed but customers reacting)? → Communicate; do not rollback.

Decision documented in the incident log within 15 minutes of alert.

**30 minutes to rollback.** Rollback mechanism: traffic-router config change moves 100% of traffic back to the previous version (still warm in the cluster). For LLMs, the prompt is reverted in the git repository and a fast deploy pushes to production. For custom models, the registry pointer is changed; the inference fleet picks up the new pointer within 60 seconds.

The previous version stays warm for **30 days** after a new version goes to 100%. This is the rollback window. After 30 days, the previous version is archived (still accessible but warm-up takes ~1 hour).

**Post-rollback.** Mandatory steps:
1. Incident report within 48 hours.
2. Root-cause analysis with the team.
3. Test-case added to the adversarial set so the failure mode is detected next time.
4. Update to the gate criteria if the failure escaped gates.

## 10. Drift Detection and Retraining Triggers

Scheduled retraining catches some decay. Drift detection catches the rest. Three classes of drift are monitored:

**Data drift** — the distribution of input features changes. Example: an influx of EVs into the fleet shifts the OBD-feature distribution. Measured with population-stability-index (PSI) per feature; alert when PSI > 0.2 on any high-importance feature.

**Concept drift** — the relationship between features and labels changes. Example: a new fraud pattern means the same features now correlate with a different outcome. Measured with rolling accuracy on a small labelled stream; alert when rolling 7-day accuracy drops > 3pp from baseline.

**Prediction drift** — the distribution of predictions changes even when input distribution looks stable. Example: the chatbot starts escalating 12% of conversations vs the usual 8%. Measured with the prediction-distribution test; alert when KL-divergence from baseline > 0.1.

Drift alerts feed an off-cycle retraining decision. The decision tree:
- Single feature drift, isolated cause known → no action.
- Multi-feature drift, accuracy holding → schedule retrain at next cycle.
- Concept drift, accuracy degraded → trigger immediate retrain cycle.
- Prediction drift, user impact observed → trigger immediate retrain cycle.

Today, drift detection is implemented for the fraud-detection model only. The roadmap (Document 09) extends drift detection to all five custom models by Q4 2026.

## 11. Operational Roles and RACI

| Activity | R | A | C | I |
|---|---|---|---|---|
| Schedule retrains | ML Eng | Head of AI | Product | Engineering |
| Data extract + anonymise | Data Eng | Head of AI | Legal (PDPL) | ML Eng |
| Train model | ML Eng | ML Eng | — | Head of AI |
| Validate metrics | ML Eng | Head of AI | QA | Engineering |
| Approve staging→canary | Reviewer Eng | Head of AI | Product | Engineering |
| Monitor canary | SRE on-call | Head of Eng | ML Eng | Engineering |
| Decide rollback | SRE on-call | Head of Eng | ML Eng, Product | Customers (via status page) |
| Post-incident review | ML Eng | Head of AI | Engineering, Product | Executive |
| Drift monitoring | ML Eng | Head of AI | — | Engineering |
| Quarterly retraining-cadence review | Head of AI | CTO | Product, Finance | Executive |

## 12. Practical Use Cases

### Use Case 1 — Monthly fraud model retrain
On the first business day of each month, an automated job pulls the previous month's labelled fraud cases, runs the data refresh pipeline, kicks off an incremental fine-tune, validates against the test set, runs the adversarial suite, and posts a summary to Slack. If accuracy holds and gates pass, the model auto-promotes to staging. An ML Engineer reviews same day; canary deploys within 48 hours; full production by day 7 of the month. Result: fraud-detection accuracy has held at 96-97% across 12 monthly cycles, vs the 87% it would have decayed to with no retraining.

### Use Case 2 — Emergency vision-QC retrain
A garage in Jeddah uploads photos taken under a new ceiling-light retrofit; the vision QC model misclassifies brake-pad wear in 14% of cases (vs 9% baseline). The drift monitor flags prediction drift. The ML Engineer pulls the recent images, the annotation team labels 500 of them at priority, the model is retrained on the expanded dataset over a weekend, and the new version ships through canary on Monday. Accuracy on the new-lighting cases improves to 8%; the original-lighting accuracy is unchanged. Customer is notified of the fix.

### Use Case 3 — OpenAI snapshot evaluation
OpenAI releases `gpt-4o-2026-03-15`. The AI/ML Specialist runs the chatbot eval suite (3,000 representative conversations, scored against the human-resolved ground truth) on the new snapshot. Results: intent-resolution accuracy improves 1.2pp, latency improves 80ms, cost is unchanged. The new snapshot is pinned in the chatbot config; the old snapshot stays available for 30 days as fallback. Customers see no disruption.

### Use Case 4 — Rollback after a parts-recommendation regression
A new parts-recommendation model ships. Acceptance rate (the proportion of recommendations technicians actually order) drops from 78% to 71% within 4 hours of canary. The monitor alerts; the SRE on-call reviews; the ML Engineer confirms the regression; the rollback is executed in 22 minutes. The previous version resumes; acceptance rate returns to 78% within the hour. Post-incident review identifies a feature-pipeline bug in how OEM-part filters were applied; the bug is fixed, a new adversarial test case is added, and the model re-promotes successfully a week later.

### Use Case 5 — Quarterly retraining cadence review
At the end of each quarter, the Head of AI runs a meeting reviewing each model's retraining cadence vs observed drift and customer impact. In Q3 2026 this meeting concludes that predictive maintenance should move from semi-annual to quarterly because Saudi summer heat creates seasonal drift, and that voice STT can drop from quarterly to semi-annual because Whisper accuracy has been stable. The cadence table is updated and the team plans capacity.

## 13. Related Topics

- Document 02 (Prompt Engineering Production) — prompt-versioning lifecycle that runs in parallel to model versioning for LLMs.
- Document 03 (LLM Cost Management) — cost is one of the gating criteria for promotion.
- Document 04 (AI Bias Detection & Fairness) — fairness metrics are a promotion gate.
- Document 06 (Data Labelling & Annotation) — the upstream system that feeds the retraining pipeline.
- Document 07 (AI Failure Modes & Fallbacks) — the operational layer for what happens when a model fails after promotion.

## 14. Sources

- `07_ai_and_automation.md` — model inventory and accuracy benchmarks.
- `product_features/ai_automation_and_workflows.md` — workflow detail per AI feature.
- Google Cloud "MLOps: Continuous delivery and automation pipelines in machine learning" (public reference).
- OpenAI Enterprise documentation on model snapshots.
- DVC and MLflow public documentation for registry architecture.

## 15. Audiences

- ML Engineers — for end-to-end operational reference.
- AI/ML Specialists — for prompt-and-LLM-specific cadences.
- Head of AI / CTO — for organisational and capacity planning.
- AI Ethics Reviewer — for the fairness-gate touchpoints.
- Product Managers — for understanding ship cycles and rollback windows.
- Regulators / Auditors — for evidence of disciplined model management.
