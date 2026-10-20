# Predictive Churn Modeling — The ML System Behind Renewal

## Executive Summary

The SalisAuto churn model predicts the probability that a customer will fail to renew at term end, computed daily and refreshed weekly with new training data. The model is a gradient-boosted classifier built on 184 engineered features spanning product usage, payment behaviour, support patterns, community engagement, relationship signals, and commercial metadata. Against a held-out 2025 test set, the model achieves AUC 0.89, recall 0.78 at the operational threshold, and precision 0.71 — meaning roughly 7 of every 10 customers flagged as high-risk genuinely do churn without intervention. The model is not used as an oracle; it is a prioritisation engine. Its scores route customers to differentiated playbooks: low risk gets light-touch automation, medium risk gets CSM attention, high risk triggers a senior CSM and a structured intervention plan. This document documents the model: the feature catalogue, the training pipeline, the operational scoring loop, the intervention playbook, the governance against bias and over-action, and the realised retention impact.

## Table of Contents

1. The Business Case for a Churn Model
2. The Target Definition
3. The Feature Catalogue
4. The Model Architecture
5. The Operational Scoring Loop
6. The Intervention Playbook
7. Model Governance and Drift Monitoring
8. The Tooling and Production Stack
9. KPIs, Calibration, and Realised Impact
10. Practical Use Cases
11. Related Topics, Sources, and Audiences

## 1. The Business Case for a Churn Model

Before the model, CS interventions were driven by health-score thresholds and CSM intuition. Both signals are valuable, neither is sufficient. The health score captures present-tense state; intuition captures relational context; neither systematically predicts the future. The model fills that gap.

### 1.1 What the Pre-Model Baseline Looked Like

In 2023 — before the production model — renewal-risk identification relied on:

- Health score < 65 in the 90 days preceding renewal
- CSM "concern" flag on the account
- Pre-renewal-90 playbook standard outreach

Outcomes: 67% of churners had been identified in the 60 days before churn; 33% were surprises. Of the identified, 41% were correctly recovered; 26% were correctly identified but not recoverable; 33% recovered without intervention (false alarms).

### 1.2 What the Model Added

The model identifies risk earlier (median 130 days before renewal date vs 67 days previously), with higher precision (71% vs 49% pre-model), at scale (every customer scored daily vs human review every 30–60 days). Most importantly, the model surfaces risks the human reviewer could not have seen — quiet behavioural patterns invisible across thousands of customers.

### 1.3 The Numbers

Across 2025, the model identified and routed to active intervention 218 customers. Of those, 142 (65%) renewed — an estimated 81 of which would not have renewed without the targeted intervention. Attributed retained ARR: ~SAR 11.4M. Fully loaded annual cost of the model (compute, data scientist time, CS Operations Lead time, ML platform): ~SAR 1.2M. ROI roughly 9.5×.

## 2. The Target Definition

The target a model predicts shapes everything downstream. SalisAuto's target was deliberated and is documented.

### 2.1 The Definition

**Target: probability that a customer fails to renew within 14 days of their term end date.**

Failure to renew means: contract not renewed at term end, or contract downgraded by >40% ARR. Downgrade-as-churn captures the relevant economic event even when the relationship technically continues.

### 2.2 What Is Excluded

- Customers whose contracts have less than 60 days remaining (already inside the intervention window)
- Customers in their first 90 days (covered by Onboarding model, distinct)
- Customers in active legal disputes (the relationship is not the predictive question)
- Customers in `lifecycle_stage = Departing` (already decided)

### 2.3 The Prediction Horizon

The model produces a probability for the upcoming renewal event. For customers with longer terms (annual contracts dominate), this is effectively a 12-month-horizon prediction at term start. As the customer approaches renewal, the horizon shortens and the model becomes more accurate.

### 2.4 Why Not Predict Churn at Any Time

Many SaaS churn models predict "will the customer churn in the next 90 days." SalisAuto's contracts make this less useful — most customers cannot meaningfully churn outside the renewal window. Predicting renewal-failure aligns the model output with the operational moment that matters.

## 3. The Feature Catalogue

184 engineered features grouped into six families. The feature catalogue is versioned; v3 went live in Q1 2026.

### 3.1 Feature Families

| Family | Features | Examples |
|---|---|---|
| Product usage | 62 | Logins per week, distinct nav groups per week, job cards per week, invoices per week, module-specific activity, time-of-day patterns |
| Payment behaviour | 18 | Days-to-pay vs invoice term, partial payments, payment method changes, recent dunning events, credit-note frequency |
| Support patterns | 24 | Ticket count last 90 days, severity mix, time-to-resolution, escalation count, CSAT post-ticket, repeat-topic flag |
| Community engagement | 11 | Forum posts, accepted answers, event attendance, Master Owner status, last login date |
| Relationship signals | 21 | CSM call count, champion stability (changes), executive contact count, recency of last touch, sentiment of last call (NLP-scored) |
| Commercial metadata | 16 | Tier, MRR, contract term remaining, total contract value, expansion history, discount percentage, segment, region, tenure |
| Derived composites | 32 | Health score, sub-component scores, velocity features (Δ-7-day, Δ-30-day) |

### 3.2 The Most Predictive Features

After ablation, the top-10 by SHAP importance:

| Rank | Feature | Direction |
|---|---|---|
| 1 | Login frequency (champion, last 14 days) | High frequency → low churn |
| 2 | Module breadth (last 30 days) | Broad → low churn |
| 3 | Days since last CSM touch | Recent → low churn |
| 4 | Open critical support tickets | Few → low churn |
| 5 | Job card volume vs baseline | Stable/growing → low churn |
| 6 | Champion stability (0/1, has champion changed in 90 days) | Stable → low churn |
| 7 | NPS pulse (most recent) | Positive → low churn |
| 8 | Days-to-pay (last 3 invoices) | Prompt → low churn |
| 9 | Forum/community participation (any in 90d) | Any → low churn |
| 10 | Time on platform (tenure) | Longer → lower churn (until plateau) |

### 3.3 Features We Deliberately Do Not Use

To avoid feedback loops and bias risks, certain features are excluded:

- Anything about the customer's owner ethnicity, religion, or national origin
- The CSM's identity (avoiding optimisation against specific CSMs' style)
- Marketing channel of acquisition (avoiding penalising specific marketing programs)
- Anything inferred from non-product sources we cannot defend

### 3.4 Feature Engineering Pipeline

```
+--------------+    +-------------+    +---------------+    +--------+
| Source data  |--->| Daily ETL   |--->| Feature store |--->| Model  |
| (product DB, |    | (dbt jobs)  |    | (Feast)       |    | scorer |
| Gainsight,   |    |             |    |               |    |        |
| HubSpot,     |    |             |    |               |    |        |
| Intercom,    |    |             |    |               |    |        |
| Snowflake)   |    |             |    |               |    |        |
+--------------+    +-------------+    +---------------+    +--------+
                                              |
                                              v
                                       +---------------+
                                       | Training      |
                                       | pipeline      |
                                       | (weekly)      |
                                       +---------------+
```

## 4. The Model Architecture

The choice of model balances accuracy, interpretability, and operational simplicity.

### 4.1 Algorithm

Gradient-boosted trees (LightGBM). Chosen over deep learning because tabular features dominate, training is fast, SHAP-based explanations are well-understood, and CS leadership needs to defend any individual prediction.

### 4.2 Training Regime

- Training data: 36 months of historical customer records, ~21,000 customer-period observations
- Cross-validation: time-based (no future leakage)
- Hyperparameter tuning: Optuna, weekly
- Class imbalance: handled with class weights (churn is ~11% of base rate)

### 4.3 Performance

| Metric | Test Set | Validation |
|---|---|---|
| AUC | 0.89 | 0.88 |
| Recall @ operating threshold | 0.78 | 0.76 |
| Precision @ operating threshold | 0.71 | 0.69 |
| Brier score | 0.072 | 0.078 |
| Calibration error (ECE) | 0.024 | 0.029 |

The threshold is set so that the top ~12% of customers by score capture ~78% of true churners — operationally manageable for the CSM org.

### 4.4 Interpretability

Every prediction is paired with the top-5 SHAP contributors for that specific customer. The CSM sees:

```
Customer: Al-Riyadh Auto Care
Churn probability: 0.74 (HIGH)
Top contributors:
  + Champion change detected 38 days ago (+0.18)
  + Login frequency dropped 62% over 45 days (+0.14)
  + Module breadth narrowed from 9 to 4 (+0.09)
  + Days-to-pay 38 (vs 7 baseline) (+0.07)
  + NPS pulse -10 (last) (+0.06)
```

This transforms an opaque number into a structured diagnostic — the CSM knows where to probe.

## 5. The Operational Scoring Loop

The model runs as a production service, not a notebook experiment.

### 5.1 The Daily Score

Every customer is scored at 03:00 AST daily. Scores flow to Gainsight, write back to Snowflake for analytics, and trigger playbooks where score changes cross thresholds.

### 5.2 Score Bands

| Band | Score Range | Action |
|---|---|---|
| Low | 0.00 – 0.20 | No additional action; standard lifecycle automation |
| Watch | 0.20 – 0.40 | Increased monitoring; CSM aware |
| Elevated | 0.40 – 0.60 | CSM diagnostic conversation scheduled |
| High | 0.60 – 0.80 | Senior CSM, intervention plan, weekly cadence |
| Critical | 0.80 – 1.00 | VP CS notified; executive sponsor identified |

### 5.3 The Score-Change Playbook

A score moving from Low to Elevated is more actionable than a score that has been Elevated for months. The score-change events trigger their own playbooks:

- Low → Watch: Gainsight CTA opens; CSM reviews within 5 business days
- Watch → Elevated: 48-hour CSM diagnostic
- Elevated → High: 24-hour senior CSM call
- → Critical: VP CS paged; same-day intervention scheduled

### 5.4 The Score Drift Alerts

If aggregate score distribution shifts >10% week-over-week, the CS Operations Lead is alerted to investigate. A shift may indicate:

- Real macro change (e.g., ZATCA cutover causing usage dips)
- Data pipeline issue
- Model drift requiring retraining

## 6. The Intervention Playbook

A score alone is worthless. The intervention is the value.

### 6.1 The High-Risk Intervention Sequence

```
Day 0   | CSM reviews the SHAP explanation and customer history
Day 1-2 | CSM books a 60-minute diagnostic call with the champion
Day 3   | CSM authors the Customer Recovery Plan in Gainsight
Day 4-5 | Customer agrees to plan; weekly cadence locked in
Day 7   | First weekly check-in
Day 14  | Re-score; if probability dropped >0.15, the plan is working
Day 30  | Senior review; plan adjusted or escalated
Day 60  | Plan ideally retired (probability moved to Watch/Low)
```

### 6.2 The Diagnostic Conversation Template

The diagnostic conversation is structured. The CSM uses a documented template:

```
0:00 Open with appreciation (not concern)
0:05 Share what we are noticing (use the SHAP factors as conversation)
0:15 Ask the customer's perspective on the same factors
0:30 Identify the 1-2 root causes
0:40 Propose specific interventions
0:50 Agree on the plan and the cadence
0:55 Close and book the next call
```

The conversation does not begin with "we predicted you might churn" — that would be alienating. It begins with concrete observations the customer recognises.

### 6.3 Intervention Types

| Intervention | When Applied |
|---|---|
| Training reinforcement | Underuse driven by skill gap |
| Configuration audit | Underuse driven by setup |
| Champion re-engagement | Champion drift |
| New-champion enrolment | Champion departure |
| Module reset (return to fewer modules) | Overstretch |
| Pricing accommodation | Commercial pressure |
| Executive sponsor escalation | Relationship/political issue |
| Product feature request expediting | Specific missing capability |
| Departure conversation | When intervention is no longer realistic |

### 6.4 When to Stop Intervening

Not every flagged customer can be saved. The model is a triage tool, not a guarantee. After 60 days of active intervention with no improvement, the CSM and senior CSM jointly decide between continuation, escalation, or graceful departure preparation. Documented in Gainsight.

## 7. Model Governance and Drift Monitoring

Operating an ML model in production requires governance distinct from operating a SaaS feature.

### 7.1 The Governance Council

A quarterly Model Governance Council reviews the model. Members: VP CS, Head of Data, CS Operations Lead, an external data scientist as independent reviewer. Standing agenda: performance review, drift monitoring, ethical review, refresh cadence.

### 7.2 Drift Monitoring

Three classes of drift are monitored:

- **Feature drift.** Distribution shift in any individual feature. Tracked via Population Stability Index (PSI); >0.2 triggers review.
- **Concept drift.** The relationship between features and outcome changes. Tracked by performance on rolling holdout; drop in AUC >0.03 triggers retraining.
- **Label drift.** The base rate of churn shifts. Tracked monthly.

### 7.3 Fairness and Bias

Quarterly fairness audit across:

- Customer region (Riyadh / Eastern / Western / Northern / Southern)
- Customer size (SMB / Mid / Enterprise)
- Customer industry sub-segment (independent garage / fleet operator / franchise / specialty)
- Customer language (Arabic-first vs English-first)

If any sub-population shows materially worse precision or recall, the team investigates and rebalances training data or adjusts the model.

### 7.4 The "Why?" Audit

Monthly, the CS Operations Lead samples 20 model predictions across the score distribution and writes a short "why this score?" explanation in plain language. The explanation is shared with the assigned CSM, who confirms (or rejects) it matches their understanding. Disagreements feed model refinement.

### 7.5 Retraining Cadence

Weekly model refresh with the latest 4 weeks of new data. Quarterly full retraining with hyperparameter re-tuning. Annual review of feature catalogue with addition/removal decisions.

## 8. The Tooling and Production Stack

| Layer | Tool |
|---|---|
| Data warehouse | Snowflake |
| Feature store | Feast |
| Training & experimentation | Python + LightGBM + Optuna + MLflow |
| Model registry | MLflow |
| Serving | FastAPI on AWS ECS, daily batch |
| Explanation | SHAP |
| Monitoring | Evidently AI |
| CS surfacing | Gainsight CTA |

The stack is intentionally boring. Predictability matters more than cleverness for a production CS model.

## 9. KPIs, Calibration, and Realised Impact

### 9.1 Reported KPIs

| KPI | Target 2026 | 2025 Actual |
|---|---|---|
| AUC | >0.88 | 0.89 |
| Precision @ threshold | >0.70 | 0.71 |
| Recall @ threshold | >0.75 | 0.78 |
| Intervention save rate (% of intervened that renew) | >60% | 65% |
| Attributed retained ARR (model-driven saves) | >SAR 12M | SAR 11.4M |
| False alarm rate (% intervened that would have renewed anyway) | <30% | 27% |
| Time from score crossover to CSM action (median) | <72h | 48h |

### 9.2 Calibration Plot

Calibration is monitored on a 10-bin reliability plot weekly. A miscalibrated model whose 0.7-probability bin actually churns 0.85 of the time will mislead the CSM org. The current model's max bin error is 4 percentage points.

### 9.3 Impact Decomposition

The retained ARR figure is broken down to show which features drove which saves:

```
Champion stability features    -> ~SAR 2.8M
Product usage features         -> ~SAR 4.1M
Support pattern features       -> ~SAR 1.6M
Payment behaviour features     -> ~SAR 1.4M
Composite/derived features     -> ~SAR 1.5M
                                ----------
Total                          ->  SAR 11.4M
```

## 10. Practical Use Cases

### 10.1 Use Case — A High-Risk Mid-Market Save

A 6-bay multi-branch customer in Dammam, mid-market, Year 3, ARR SAR 62,000. Score crossed from Watch (0.34) to High (0.66) over 28 days. SHAP factors: champion change (the operations manager had left), module breadth narrowing, payment delay on last invoice. Senior CSM conducted the diagnostic call within 48 hours; discovered the new operations manager had not been onboarded. Plan: free Academy refresh, weekly check-ins for 8 weeks, configuration audit, a make-good 30-day payment extension. Score dropped to Watch (0.31) within 9 weeks. Customer renewed and added a 7th bay. Attributed retention: ~SAR 62k + ~SAR 14k expansion.

### 10.2 Use Case — A Critical Customer Lost Gracefully

A 12-bay enterprise customer in Riyadh, Year 4, ARR SAR 180,000. Score went Critical (0.84). SHAP factors: NPS pulse -45, multiple escalation tickets unresolved, executive contact at the customer had departed. Diagnostic conversation revealed the customer was being acquired and the acquirer used a different DMS. No realistic save. The relationship transitioned to graceful departure: data export, recommendation letters to the team for their new tooling, exit interview that produced 3 product insights worth ~SAR 800K in feature backlog acceleration. Departure handled with dignity; the customer's CEO publicly endorsed SalisAuto in a LinkedIn post post-acquisition. The model accurately predicted; the right answer was not to fight, it was to depart well.

### 10.3 Use Case — A False Alarm That Refined the Model

A small single-branch SMB scored 0.71 (High) in late 2025. CSM diagnostic call revealed the owner had simply gone on a 4-week umrah trip and not logged in. The model had no feature representing "expected long absence" — a legitimate gap. The feature catalogue was updated in the next quarterly revision to include a "communicated absence" flag the CSM could set, which the model now treats as a strong de-risking signal.

## 11. Related Topics, Sources, and Audiences

### 11.1 Related Topics

- `03_customer_success_automation.md` — playbooks consume churn scores
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/02_customer_onboarding_playbook.md` — onboarding health is the precursor signal
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/03_retention_and_renewal_playbook.md` — retention plays use the score
- `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/04_winback_churn_recovery.md` — what happens when prediction proves correct
- `01_customer_community_building.md` — community is a model feature

### 11.2 Sources

- Model card v3.1 (internal)
- Feature catalogue v3 (internal)
- Q4 2025 Model Governance Council minutes (internal)
- 2025 cohort retrospective on intervention outcomes (internal)
- VP CS quarterly review Q1 2026 (internal)

### 11.3 Audiences

- VP Customer Success
- Head of Data
- CS Operations Lead
- CSM team (consumers of scores and SHAP explanations)
- Founder (quarterly impact review)

---

*Document length: ~2,500 words. Part of `_TOPIC_WAVE2_DISCOVERIES/theme_05_customer_lifecycle/`.*
