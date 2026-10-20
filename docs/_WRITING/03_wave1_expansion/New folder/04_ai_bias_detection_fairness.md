# AI Bias Detection and Fairness

## Executive Summary

Bias in machine learning is not a hypothetical risk for an automotive ERP. The Smart Job Assignment scorer (94% accuracy) decides which technician gets which job — a decision with direct compensation and career-progression consequences. The AI Service Advisor recommends services worth thousands of riyals — biased recommendations could systematically inflate costs for some customer demographics. The ML Fraud Detection ensemble (96% accuracy) flags transactions for manual review — a higher false-positive rate for a particular customer segment is a discrimination risk. The Parts Recommendation engine (96% accuracy across 10M+ parts) shapes purchase patterns that flow through to suppliers. Every one of these models has the capacity to encode and amplify historical bias from training data. SalisAuto's fairness practice — documented in this manual — establishes a per-model testing methodology covering demographic parity, equal opportunity, predictive parity, and disparate impact; a quarterly fairness audit cadence with formal reporting to the AI Ethics Committee (Document 05); an AI audit-log infrastructure that records every consequential AI decision with sufficient detail to reproduce and challenge it; and a regulatory disclosure workflow aligned to SDAIA expectations for high-risk AI deployments. The current state shows demographic parity within tolerance on five of seven measured models; gaps on fraud detection (slightly higher FPR for one customer segment) and service advisor (slight recommendation-cost differential by garage region) are being closed via the methodology described here. The work is consequential because bias incidents are reputation-ending events; the discipline is what prevents them.

## Table of Contents

1. Why Fairness Is Different from Accuracy
2. The Bias Surface at SalisAuto — Where Bias Can Enter
3. Fairness Metrics and Methodology
4. Per-Model Fairness Testing
5. Demographic Parity in the Service Advisor
6. Fraud Detection False-Positive Parity
7. Smart Job Assignment Fairness
8. Audit Logs for AI Decisions
9. Regulatory Disclosure for High-Risk AI (SDAIA)
10. Bias Remediation Workflow
11. Operational Cadence and Reporting
12. Practical Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Why Fairness Is Different from Accuracy

A model can be 96% accurate and still be deeply unfair. Accuracy is the average correctness across the whole population. Fairness is the distribution of that correctness across protected subgroups. A fraud-detection model that achieves 96% accuracy by being 98% accurate on the majority customer segment and 88% accurate on a minority customer segment is "good on average" and discriminatory in practice. The minority segment receives more false positives — more legitimate transactions flagged as fraud — more friction, more delays, more aggravation. Over time, those customers churn.

This is not a hypothetical. Documented examples in the broader industry include:

- Healthcare risk-prediction models found to under-recommend follow-up care for minority patients (Obermeyer et al., 2019).
- Credit-scoring models with materially different default-rate predictions for equivalent applicants of different demographics.
- Recidivism-prediction models (ProPublica's COMPAS investigation) showing different false-positive rates by race.
- Hiring models penalising resumes from women's colleges.

The automotive-service context is just as susceptible. The Service Advisor's training data — historical service records — encodes whatever biases the human service advisors who created those records held. If historically, certain customer segments were over-recommended for premium services, the model will replicate that pattern. If certain technicians were disproportionately assigned the difficult jobs (or the easy jobs), the job-assignment model will replicate that pattern. If fraud-detection labels were applied disproportionately to certain customer segments, the model will reproduce the disproportionate flagging.

The fairness practice exists to break those replication loops. It is the discipline of (a) defining what fairness means for a given model, (b) measuring whether the deployed model achieves it, (c) intervening when it does not, (d) documenting both the measurement and the intervention for regulators and customers.

## 2. The Bias Surface at SalisAuto — Where Bias Can Enter

There are five pathways by which bias enters an ML system:

**Pathway 1: Biased training data.** The labels themselves reflect historical discrimination. Example: historical fraud labels were applied disproportionately to a particular nationality; the model learns to flag that nationality.

**Pathway 2: Biased proxies.** A feature is "neutral" on its face but acts as a proxy for a protected attribute. Example: residential postcode in KSA correlates with nationality, income, and other protected characteristics. A model that uses postcode is using a proxy.

**Pathway 3: Sampling bias.** The training data underrepresents some subgroup. Example: 90% of damage-assessment photos in training data are sedans; SUV damage is systematically less accurate.

**Pathway 4: Labelling bias.** Inter-annotator inconsistency across demographics. Example: annotators apply "moderate damage" labels differently to luxury vs economy vehicles.

**Pathway 5: Deployment feedback loops.** The model's outputs influence what future training data looks like. Example: a job-assignment model that initially under-assigns junior technicians to complex jobs reduces the data the model can later use to learn that they can handle them.

SalisAuto's bias surface maps onto these pathways:

| Model | Highest-Risk Pathway | Why |
|---|---|---|
| Service Advisor | Pathway 1 + 2 | Historical service records reflect existing advisor patterns; vehicle make is a proxy for customer income |
| Fraud Detection | Pathway 1 | Fraud labels are applied by managers whose biases enter the labels |
| Job Assignment | Pathway 5 | Strong feedback loop: assignments determine experience determines future performance |
| Parts Recommendation | Pathway 2 + 3 | Brand preferences proxy demographics; suppliers underrepresented in catalogue |
| Chatbot | Pathway 4 | Language-detection biases against dialects |
| Vision QC | Pathway 3 | Vehicle-class imbalance in training data |
| Predictive Maintenance | Pathway 3 | Some vehicle makes underrepresented in OBD data |

The fairness practice addresses all five pathways with different interventions: data audits for Pathway 1, feature audits for Pathway 2, sample augmentation for Pathway 3, annotator agreement protocols for Pathway 4 (covered in Document 06), and feedback-loop monitoring for Pathway 5.

## 3. Fairness Metrics and Methodology

Several fairness metrics exist in the literature; they are not equivalent and not all can be satisfied simultaneously (the "impossibility theorems" of algorithmic fairness). SalisAuto uses three primary metrics, chosen per model based on what fairness means in that context:

**Demographic Parity (DP).** The model's positive prediction rate should be similar across groups.

```
DP_diff = | P(prediction=positive | group=A) - P(prediction=positive | group=B) |
```

Used when the underlying positive rate is expected to be similar across groups (e.g., service-advisor recommendations should not be systematically higher-cost for one group).

**Equal Opportunity (EO).** Among true positives, the model's recall should be similar across groups.

```
EO_diff = | P(prediction=positive | actual=positive, group=A) 
            - P(prediction=positive | actual=positive, group=B) |
```

Used when the underlying positive rate differs across groups but the model should catch true positives at the same rate (e.g., fraud detection — actual fraud rates may differ, but the model should catch real fraud equally well in all groups).

**Predictive Parity (PP).** Among predicted positives, the model's precision should be similar across groups.

```
PP_diff = | P(actual=positive | prediction=positive, group=A) 
            - P(actual=positive | prediction=positive, group=B) |
```

Used when the cost of false positives is high and should be borne equally across groups (e.g., fraud detection — false-positive friction should be distributed equally).

**Tolerance thresholds.** SalisAuto's commitments:

| Metric | Acceptable | Investigate | Action Required |
|---|---|---|---|
| DP_diff | ≤ 5pp | 5-10pp | > 10pp |
| EO_diff | ≤ 5pp | 5-10pp | > 10pp |
| PP_diff | ≤ 5pp | 5-10pp | > 10pp |

A model that violates any tolerance triggers a remediation workflow (Section 10).

**Protected groups in the SalisAuto context:**

| Group Axis | Categories |
|---|---|
| Customer segment | Individual / Fleet / Corporate / Insurance |
| Customer geography | Riyadh / Jeddah / Eastern Province / Other |
| Vehicle class | Economy / Standard / Premium / Luxury |
| Garage cohort | Small / Medium / Large |
| Language preference | Arabic / English / Code-switch |
| Vehicle make-of-origin | Asian / European / American |

Demographic axes that would be highest-priority for fairness work in many industries — race, religion, gender — are intentionally not used as features in any SalisAuto model and are not directly observed in the data. The proxies that exist (vehicle make, residential geography, name-based language preference) are monitored for proxy-bias effects.

## 4. Per-Model Fairness Testing

Each of the seven measured models has a fairness test suite that runs:
- On every retraining cycle, before promotion (a gate, per Document 01).
- Quarterly on the live production model regardless of retraining.
- On-demand when a fairness concern is raised (customer complaint, audit, regulator request).

The test suite per model:

```
For each model:
  1. Pull a held-out fairness evaluation set (separate from training/val/test).
     Stratified by all protected-group axes.
  2. Compute predictions on the evaluation set.
  3. For each protected-group axis, compute:
     - DP_diff (positive prediction rate)
     - EO_diff (recall on true positives)
     - PP_diff (precision)
     - Group-wise accuracy, precision, recall, F1
  4. Generate a fairness report comparing to baseline thresholds.
  5. Write report to fairness registry with timestamps.
  6. If any threshold exceeded: trigger remediation workflow.
```

The fairness evaluation set is **larger than typical test sets** to ensure subgroup samples are statistically reliable (~30K samples per protected-group axis combination, with minimum 1,000 samples per subgroup). It is refreshed annually.

## 5. Demographic Parity in the Service Advisor

The Service Advisor is the highest-stakes fairness model — its outputs directly affect what customers pay. The fairness contract:

**Contract.** Holding constant vehicle make/model, mileage, complaint, and OBD codes, the Service Advisor should produce recommendations with similar:
- Number of P1 (safety-critical) items.
- Number of total items.
- Total estimated cost.
- Distribution across cost tiers.

…regardless of customer segment, geography, vehicle make-of-origin, or language preference.

**Test methodology.** A counterfactual evaluation set is generated: take 500 real vehicle/complaint/OBD combinations and run the model against each under several customer contexts (different segments, different geographies). Compare outputs. Any context-driven differential beyond a noise threshold flags as bias.

**Findings (Q2 2026 audit).**

- Demographic parity across customer segments: ≤ 4pp differential on item count → within tolerance.
- Demographic parity across geography (Riyadh vs other): ≤ 6pp differential on total recommended cost → marginal; investigate.
- Demographic parity across vehicle make-of-origin (European vs Asian): 11pp differential on premium-services rate → exceeds tolerance; remediation triggered.

The European-vehicle differential was attributed to training-data bias: historical service records show European vehicles received more premium maintenance recommendations (likely a combination of legitimate manufacturer guidance and historical advisor over-recommendation). Remediation:

1. The prompt was updated to remove vehicle make-of-origin from the reasoning chain unless the manufacturer schedule explicitly differentiates.
2. The few-shot examples library was rebalanced to show equivalent recommendations for equivalent issues regardless of make.
3. The audit set was expanded to monitor the differential weekly until it closed to within tolerance.

Status by Q3 2026: differential reduced to 6pp; ongoing.

## 6. Fraud Detection False-Positive Parity

Fraud detection's fairness contract is different: actual fraud rates legitimately differ across segments (fleet customers commit different fraud patterns than individual customers), so demographic parity on positive rate is not the right metric. The right metric is **predictive parity** and **equal opportunity** — false-positive friction should not fall disproportionately on a particular group.

**Contract.** Among transactions the model flags as suspicious:
- The precision (true fraud / flagged) should be similar across customer segments. (Predictive parity.)
- Among true fraud, the recall (flagged / true fraud) should be similar across customer segments. (Equal opportunity.)

**Findings (Q2 2026 audit).**

- Predictive parity across customer segments: ≤ 3pp differential on precision → within tolerance.
- Equal opportunity across segments: ≤ 4pp differential on recall → within tolerance.
- Predictive parity across customer geography (Riyadh vs Eastern Province): 7pp lower precision for Eastern Province → exceeds tolerance.

The geographic differential was traced to data sparsity (fewer Eastern Province training samples) plus a feature that proxied geography (a transaction-time-of-day feature differed regionally). Remediation:

1. Eastern Province samples were upsampled (synthetic minority oversampling).
2. The time-of-day feature was decomposed into "business hours flag" + "after-hours flag" rather than a raw timestamp.
3. The model was retrained.

Status by Q3 2026: differential closed to within 3pp.

## 7. Smart Job Assignment Fairness

The Smart Job Assignment model decides which technician gets which job. Fairness here means **technicians have equitable access to skill-building work, total hours, and high-value jobs**.

**Contract.** Holding constant skill profile, certification level, and tenure:
- Total hours assigned per technician per week should be within tolerance.
- High-complexity job allocation rate should be within tolerance.
- High-revenue job allocation rate should be within tolerance.

**Test methodology.** Sliding-window analysis over 30-day windows, comparing technicians grouped by:
- Tenure cohort (junior < 1 year, mid 1-3 years, senior > 3 years).
- Certification cohort.
- Bay location (some bays handle more complex work by physical layout).

**Findings.**

- Within-tenure-cohort variance: junior cohort showed 12pp variance in high-complexity allocation rates → investigated.

The variance was attributed to a feedback loop. The model's "historical performance on similar jobs" feature was using a small historical sample for juniors who joined in the last six months, which made the model uncertain and conservative; uncertain-and-conservative meant assigning easier jobs; assigning easier jobs meant the historical sample stayed small. Pathway 5 in action.

Remediation:
1. Add an **exploration term** to the assignment: a small percentage of jobs go to the second-best match rather than the top match, with priority given to technicians whose historical sample is small.
2. Add a **mentorship pairing** feature: when a junior tech is paired with a senior, the assignment is biased toward complex jobs.
3. Add a **fairness target** to the optimisation: skill-building hours equitably distributed.

Status by Q3 2026: variance reduced to 6pp; monitored continuously.

This case illustrates that fairness work is not just about avoiding discrimination — it is sometimes about breaking adverse feedback loops that the model would otherwise entrench.

## 8. Audit Logs for AI Decisions

Every consequential AI decision is logged in a way that allows it to be reproduced, challenged, and explained.

**What gets logged per decision:**

```
ai_decision_log:
  decision_id            (UUID)
  model                  (e.g., "fraud_detection")
  model_version          (e.g., "3.2.5")
  timestamp              (UTC)
  inputs                 (feature vector or full prompt — see retention)
  prediction             (model output)
  confidence             (model's confidence score)
  features_importance    (top-5 features that drove the decision)
  prompt_version         (for LLM decisions)
  cache_status           (hit or miss)
  downstream_action      (what happened as a result)
  override                (was a human override applied? by whom?)
  customer_id_hashed     (so the decision can be tied to a complaint)
  garage_id              (so decisions are queryable per garage)
```

**Retention.** Audit logs are retained for **24 months** at full fidelity (the period during which a customer or regulator might surface a complaint) and **7 years** in summarised form (per Saudi PDPL record-keeping expectations). KSA-region storage with full encryption.

**Access.** Audit logs are accessible to:
- Engineering for debugging.
- The AI Ethics Reviewer for fairness audits.
- The Ethics Committee for governance review.
- Customers (a summary of decisions concerning their data, on request, per PDPL data-subject rights).
- Regulators (full access on lawful request).

**Privacy of audit logs.** Customer PII is not stored in logs; the hashed customer_id allows the log to be tied to a customer only via a separate, restricted-access mapping table. This protects against the log becoming a PII surface itself.

**Use case.** A customer complains: "Your fraud detection flagged my transaction unfairly." The Customer Success team queries the audit log by hashed customer ID, retrieves the decision, sees the model version, the confidence score, the features that drove the decision, and the override (if any). They can explain to the customer what happened. They can challenge the decision and feed it into the bias audit. This level of transparency is a regulator and customer expectation now, not a nice-to-have.

## 9. Regulatory Disclosure for High-Risk AI (SDAIA)

SDAIA's AI ethics framework distinguishes "high-risk" AI from lower-risk. The SalisAuto models classified as high-risk:

- **Fraud Detection** — affects customer access to services and financial fairness.
- **Smart Job Assignment** — affects technician livelihoods.
- **Service Advisor** — affects customer financial outcomes.

For these models, SalisAuto's disclosure posture:

**Public disclosure (Annual Transparency Report).** Each year, SalisAuto publishes a transparency report covering:
- Model purpose and scope.
- Training data sources and anonymisation methods.
- Accuracy metrics.
- Fairness metrics by protected group.
- Audit log coverage.
- Override rates and patterns.
- Bias incidents discovered and remediation.
- Roadmap for the next year.

The first report is targeted for Q4 2026; details in Document 05 (Ethics Committee charter).

**Customer-facing disclosure.** Customers (garage owners) using high-risk AI receive:
- A model card per high-risk feature, in the AI Hub.
- An explanation of when AI is in the loop.
- An opt-out for each high-risk feature (consistent with the existing "AI Data Privacy" stance documented in `product_features/ai_automation_and_workflows.md`).
- The ability to request a per-decision explanation.

**Regulator-facing disclosure (SDAIA).** On request:
- Full audit logs.
- Full model documentation.
- Full fairness audit history.
- Remediation evidence.

A standing template is maintained for each disclosure type so responses can be produced within five working days of a request.

## 10. Bias Remediation Workflow

When a fairness test fails, the remediation workflow:

```
Step 1: Investigate         (root-cause: data, feature, label, feedback, prompt?)
   ↓
Step 2: Hypothesise fix     (data rebalance, feature change, prompt change, etc.)
   ↓
Step 3: Pilot fix offline   (re-train candidate; re-run fairness suite)
   ↓
Step 4: Verify no regression on accuracy KPIs
   ↓
Step 5: Stage candidate     (per standard promotion process)
   ↓
Step 6: Canary with fairness-as-gate
   ↓
Step 7: Full deploy
   ↓
Step 8: Monitor for 90 days (does the fix hold? does it regress on other groups?)
   ↓
Step 9: Document in fairness registry
```

The 90-day post-deployment monitoring is critical. Fairness fixes can "leak" — closing a gap on one axis can open a gap on another. Continuous monitoring catches these.

The fairness registry records every remediation: what was found, what was tried, what worked, what residual gap remains. This becomes the audit trail for regulators and the institutional memory for the team.

## 11. Operational Cadence and Reporting

**Weekly.** AI Ethics Reviewer reviews the previous week's drift on fairness metrics; flags any threshold approach for the Head of AI.

**Monthly.** Head of AI presents fairness status to the Engineering all-hands; covers per-model metrics, recent remediations, upcoming retraining cycles.

**Quarterly.** AI Ethics Committee (Document 05) reviews:
- Full fairness audit results.
- Any remediations in flight.
- Any customer complaints related to AI decisions.
- Recommendations for the next quarter.

**Annually.** Annual AI Transparency Report published.

**Ad-hoc.** Customer complaint about an AI decision → audit log retrieved within 24 hours → explanation provided within 5 business days → if bias detected → remediation workflow initiated immediately.

## 12. Practical Use Cases

### Use Case 1 — Quarterly fairness audit catches drift
The Q1 2027 fairness audit shows service-advisor recommendation cost differential creeping up to 8pp between geographies (within "investigate" zone). Root cause: a recent prompt update introduced subtle steering that interacted with geography-correlated vehicle types. Prompt is reverted; differential drops to 4pp. Documented in the fairness registry; reported to the Ethics Committee.

### Use Case 2 — Customer complaint triggers audit
A customer's owner of a Riyadh fleet files a complaint that their transactions are being flagged for fraud at higher rates than peer fleets. Customer Success retrieves audit logs, finds 11 flags in the past month against an expected ~5. The Bias Reviewer runs the fraud-detection fairness suite specifically on this customer cohort; finds elevated PP_diff for fleet customers with similar profiles. Remediation triggered; partial customer credit; transparent communication to the customer explaining the issue and the fix timeline.

### Use Case 3 — SDAIA requests model documentation
SDAIA issues a request under their AI ethics framework for documentation on SalisAuto's high-risk models. The Head of AI assembles the disclosure pack from existing artefacts: model cards from the AI Hub, fairness audit reports from the registry, audit log statistics, training-data documentation, ethics committee minutes. Total assembly time: 3.5 working days. Disclosure submitted; SDAIA acknowledges; no follow-up required.

### Use Case 4 — Annual Transparency Report drives sales conversation
A prospective enterprise customer asks for the AI Transparency Report during diligence. The 2026 report is shared. The customer's compliance team is impressed; the report becomes a sales asset cited in subsequent enterprise pitches. The Head of Sales requests an updated version to send proactively to top-of-funnel enterprise leads.

### Use Case 5 — Job assignment fairness intervention demonstrated to customers
A garage owner asks how the smart job assignment ensures her newer technicians get growth opportunities. The Customer Success Manager walks the owner through the exploration-term, mentorship-pairing, and fairness-target mechanisms (Section 7). The owner is reassured; later, two of her junior technicians are nominated for advancement based on documented complex-job success rates that the fairness work enabled.

## 13. Related Topics

- Document 01 (Model Retraining Strategy) — fairness metrics are a promotion gate.
- Document 02 (Prompt Engineering Production) — prompt-driven bias mechanics.
- Document 05 (AI Ethics Committee Charter) — governance body that reviews fairness work.
- Document 06 (Data Labelling) — annotator-agreement protocols that prevent Pathway 4 bias.
- Document 08 (Vision 2030 + SDAIA Alignment) — regulatory framing for fairness work.
- Theme 1 (Saudi Regulatory) — PDPL data-subject rights including AI-decision transparency.
- Theme 9 (HR & Talent Strategy) — technician fairness in job assignment cross-references HR's equitable-opportunity policies.

## 14. Sources

- `07_ai_and_automation.md` — model inventory and accuracy benchmarks.
- `product_features/ai_automation_and_workflows.md` — AI Data Privacy section.
- SDAIA AI Ethics Principles (2023).
- KSA PDPL (2023) — data-subject rights including AI-decision rights.
- Obermeyer et al. (2019), "Dissecting racial bias in an algorithm used to manage the health of populations" — Science.
- ProPublica COMPAS investigation (public).
- Hardt, Price, Srebro (2016), "Equality of Opportunity in Supervised Learning" — NeurIPS.
- Chouldechova (2017), "Fair Prediction with Disparate Impact" — Big Data.

## 15. Audiences

- AI Ethics Reviewer — primary operational owner.
- ML Engineers — for implementing fairness tests and remediations.
- Head of AI / CTO — for governance.
- Ethics Committee members — for review cadence.
- Legal — for regulatory alignment.
- Customer Success — for handling customer-facing complaints.
- Regulators (SDAIA, PDPL inspectors) — for disclosure depth.
- Enterprise customers — during AI-governance diligence.
- The broader public — via the Annual AI Transparency Report.
