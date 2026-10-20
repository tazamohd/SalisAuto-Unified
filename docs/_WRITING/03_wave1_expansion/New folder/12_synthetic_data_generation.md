# Synthetic Data Generation for SalisAuto and SLIS-GMS

## Executive Summary

SalisAuto and SLIS-GMS face a chronic data-scarcity problem. Real parts-demand history is short — five years of digitised records — and skewed by COVID-era distortions. Customer-scenario data for chatbot training is small, biased toward English, and silent on the most sensitive edge cases. Synthetic data generation is how the organisation manufactures the data it needs without waiting a decade for it to accumulate, and without exposing real customer PII to training pipelines. This document specifies the synthetic-data programme: the three generation families (GAN, diffusion, LLM-generated), the validation protocols that prevent synthetic data from poisoning models, the privacy guarantees, the use cases across parts demand and customer conversation, and the governance that keeps the practice safe.

## Table of Contents

1. Why Synthetic Data Is Strategic
2. Generation Families and Their Uses
3. Parts-Demand Synthetic Data
4. Customer-Scenario Synthetic Data
5. Validation and Quality Gates
6. Privacy and Compliance
7. Production Pipeline Architecture
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Synthetic Data Is Strategic

Three structural conditions make synthetic data a necessity rather than a luxury at SalisAuto.

The first is **history depth.** The dealer-management system has five years of clean transaction data; building a parts-demand forecaster that anticipates a five-year cycle (the typical replacement interval for many components) requires at least 1.5x that span of history. Synthetic data filled with structurally plausible patterns extends the effective history without inventing facts.

The second is **scenario coverage.** Customer chatbot training data is dominated by frequent, easy scenarios (oil change booking, opening hours). Edge cases — accident reporting, warranty disputes, gulf-dialect mechanical descriptions — are under-represented in the dozens-to-hundreds range, far below what a robust classifier needs. Synthetic scenarios fill the gap with plausible, evaluable examples that the eval set can validate.

The third is **privacy.** Real customer conversations contain PII (names, license plates, VINs, phone numbers, addresses) that even after redaction carry leakage risk. PDPL compliance is materially easier when the training corpus is synthetic and validated against a privacy budget, rather than redacted real data that auditors must inspect.

The strategic position: **synthetic data is a competitive moat as much as a data-scarcity tactic.** A competitor with the same model and the same compute cannot match the SalisAuto model if SalisAuto has 10x the training data through high-quality synthesis.

## 2. Generation Families and Their Uses

SalisAuto operates three generation families, each suited to different data types.

| Family | Data Type | Strength | Weakness | SalisAuto Use |
|---|---|---|---|---|
| GAN (Generative Adversarial Network) | Tabular, structured | Captures distribution well | Hard to train, mode collapse | Parts-demand series |
| Diffusion | Images, tabular | High fidelity, controllable | Compute-heavy | Damage photos, sensor traces |
| LLM-generated | Text, conversation | Coherent, controllable via prompt | Risk of hallucinated patterns | Customer scenarios, support tickets |

### 2.1 GANs for Tabular Demand Data

The CTGAN (Conditional Tabular GAN) architecture is used for parts-demand synthesis. It learns a joint distribution over (part SKU, dealer, week, region, weather, promotion-flag, demand-quantity) and generates new rows that preserve the marginal and conditional distributions of the real data. Training takes 6 hours on a single A100 GPU per quarter's worth of new real data.

### 2.2 Diffusion for Damage Photos

Diffusion models are used to augment the damage-classification dataset. The Inventory Agent receives photos of damaged parts from technicians; the underlying classifier was trained on 12,000 real photos and 38,000 diffusion-generated photos that depict plausible damage scenarios across lighting conditions, angles, and damage types under-represented in the real set.

### 2.3 LLM Generation for Conversations

LLM-generated synthetic conversations power chatbot training. A controller prompt specifies the scenario (customer reports brake noise, in Gulf dialect, on a 2019 Toyota Camry, frustrated tone, expects callback). A teacher LLM produces 50–200 plausible conversation transcripts; a smaller eval-LLM filters for naturalness and policy compliance; surviving conversations are added to the training corpus with a synthetic flag.

## 3. Parts-Demand Synthetic Data

The parts-demand forecasting model is the highest-stakes consumer of synthetic data at SalisAuto. The base forecasting model is a temporal-fusion-transformer trained on real DMS history augmented with three synthetic streams.

### 3.1 The Three Synthetic Streams

**Counter-factual history.** What if the 2020 COVID shutdown had not happened? A counter-factual stream extrapolates the 2019 trend through the affected period using GAN-synthesised demand consistent with the pre-COVID conditional distribution. The forecasting model treats the counter-factual stream as a regularisation signal, preventing it from over-learning the COVID anomaly.

**Long-horizon synthesis.** The real DMS history is five years. The GAN produces a synthetic ten-year history consistent with seasonal, regional, and product-life-cycle patterns observed in the real data. The synthetic stream is weighted lower in training (0.3 vs 1.0 for real data) to prevent dominance, but it materially improves the model's behaviour at cycle boundaries.

**Rare-event amplification.** Saudi heat-wave events, Ramadan demand spikes, EV-recall surges — these happen rarely in the real data, typically 1–3 times per year per category. The GAN, conditioned on the rare-event flag, generates additional plausible instances; the forecasting model now sees dozens of examples of each rare condition rather than two or three.

### 3.2 Validation Gates for Demand Synthesis

Synthetic demand data passes through three validation gates before reaching the training pipeline.

```
Gate 1: Statistical fidelity
  - Wasserstein distance between real and synthetic marginal distributions
    must be below 0.15 per column
  - Correlation matrix Frobenius distance below 0.1
  - KS test p-value above 0.05 per column

Gate 2: Domain plausibility
  - No part SKU appears in a region where it has zero real-history sales
  - No demand quantity exceeds the historical maximum by more than 2.5x
  - No demand week violates known holiday closures

Gate 3: Downstream utility
  - Model trained on real + synthetic must outperform model trained on
    real alone on the holdout test set
  - Specifically, MAPE must improve by at least 1.5% absolute on the
    rare-event-amplified test slice
```

A batch that fails any gate is rejected. The PM and ML lead receive an alert; the synthesis run is investigated before another batch is attempted.

## 4. Customer-Scenario Synthetic Data

The chatbot, Service Advisor agent, and Staff Assistant all consume synthetic conversation data. The volume runs to roughly 80,000 synthetic turns per quarter, against approximately 25,000 real turns.

### 4.1 The Scenario Taxonomy

Synthetic conversations are generated against a structured scenario taxonomy with five dimensions:

| Dimension | Cardinality | Examples |
|---|---|---|
| Topic | 47 | brake noise, EV warranty, scheduling, complaint |
| Language register | 6 | MSA, Gulf dialect, Egyptian, English, mixed, transliterated |
| Customer emotional state | 4 | calm, hurried, frustrated, distressed |
| Channel | 3 | chat, voice, email |
| Vehicle profile | 12 | Saudi-region fleet mix |

The Cartesian product is 47 × 6 × 4 × 3 × 12 = 40,608 unique scenario combinations. Real data covers approximately 6% of the combinations meaningfully; synthetic data is generated to cover the remaining 94% to a minimum of 20 examples per cell.

### 4.2 The Conversation Generator

```
Generator pipeline (per scenario cell)
--------------------------------------
1. Controller fills the scenario template
2. Teacher LLM (GPT-class) drafts conversation
3. Eval-LLM (smaller, cheaper) scores naturalness, register fidelity,
   policy compliance, on a 0-1 scale per dimension
4. Conversations scoring > 0.75 on all dimensions pass
5. Human reviewer audits 5% sample per scenario cell weekly
6. Approved conversations enter the training corpus with synthetic flag
```

The synthetic flag is preserved through training so that the model and the eval framework can distinguish synthetic from real provenance in any audit.

### 4.3 The Anti-Hallucination Discipline

LLM-generated conversations carry a specific risk: the teacher LLM invents facts (part numbers that do not exist, prices that are wrong, model years for vehicles never sold in Saudi Arabia). A grounding pass cross-checks every generated conversation against the SalisAuto product catalog, vehicle registry, and pricing database; conversations containing unverifiable facts are flagged for human review or rejection. The catalog cross-check is a separate quality gate, run after the eval-LLM filtering and before human audit.

## 5. Validation and Quality Gates

Synthetic data without rigorous validation is worse than no data at all; it poisons models with confident-looking falsehoods. The SalisAuto validation stack runs five protocols.

**Distributional fidelity** is measured per generation run. Synthetic data must match real-data marginal and conditional distributions within a published tolerance.

**Membership inference resistance** is measured to ensure the generator does not memorise individual real records. A membership-inference attack is run against the generator; if the attack succeeds above a 60% AUC, the generator is retrained with stronger privacy guarantees.

**Downstream utility** is measured per consumer model. A model trained with synthetic data must outperform the same model trained without synthetic data on the holdout test; if it does not, the synthetic data is not adding value and the synthesis run is suspended pending investigation.

**Adversarial robustness** is measured by injecting deliberately poor synthetic data and confirming the validation pipeline rejects it. The pipeline is tested quarterly against red-team-curated bad synthesis.

**Provenance traceability** is enforced. Every synthetic record carries a generation-run identifier, a generator-version, and a seed; an auditor can reproduce any synthetic record on demand.

## 6. Privacy and Compliance

The synthetic-data programme is the largest privacy lever available to SalisAuto. PDPL Article 19 requires data minimisation and purpose limitation for personal data used in model training; a fully synthetic training corpus removes the personal-data dimension entirely, provided the synthesis is properly disentangled from the source.

### 6.1 The Differential-Privacy Budget

The CTGAN used for demand synthesis is trained with differential privacy (DP-SGD) at ε = 3.0 per quarter. The conversation generator does not use DP because the source data is teacher-LLM output rather than customer transcripts; however, the controller prompts are reviewed monthly to confirm no PII has leaked into the templates.

### 6.2 The PDPL Compliance Map

| PDPL Article | Synthetic-data position |
|---|---|
| Art. 4 (lawful basis) | Not required; data is non-personal |
| Art. 19 (minimisation) | Trivially satisfied |
| Art. 25 (cross-border transfer) | Trivially satisfied if generation is local |
| Art. 32 (security) | Generators classified at confidential-internal; access logged |
| Art. 36 (right to erasure) | Trivially satisfied; no individual to erase |

The compliance map is reviewed annually with the SDAIA-appointed Data Protection Officer.

## 7. Production Pipeline Architecture

```
+---------------------------------------------------------------+
|  Real Data Lake (DMS, CRM, chat logs, photos)                |
+---------------------------------------------------------------+
                           |
                           v
+---------------------------------------------------------------+
|  Generator Layer                                              |
|   - CTGAN cluster (tabular)                                   |
|   - Diffusion service (images)                                |
|   - Teacher-LLM service (conversations)                       |
+---------------------------------------------------------------+
                           |
                           v
+---------------------------------------------------------------+
|  Validation Gates                                             |
|   - Statistical fidelity                                      |
|   - Membership inference resistance                           |
|   - Downstream utility check                                  |
|   - Catalog cross-check (text only)                           |
+---------------------------------------------------------------+
                           |
                           v
+---------------------------------------------------------------+
|  Synthetic Data Mart (flagged, versioned, provenance-tracked) |
+---------------------------------------------------------------+
                           |
                           v
+---------------------------------------------------------------+
|  Training Pipelines (forecaster, NLU, classifier, etc.)      |
+---------------------------------------------------------------+
```

The Synthetic Data Mart is the canonical source for downstream training. No model is trained against direct generator output; the mart enforces the validation gates as a precondition for ingestion.

## 8. Practical Use Cases

### 8.1 Use Case: Cold-Start a New Region

SalisAuto plans to enter the Eastern Province with three new dealer locations in 2026 Q3. There is zero real demand history for those locations. The CTGAN, conditioned on (Eastern Province climate, demographic profile, fleet mix), generates a 24-month synthetic demand history. The forecasting model trained on the augmented set produces dealer-level demand forecasts at launch that are within 18% MAPE; without synthetic data, the cold-start MAPE would be above 40% for the first six months.

### 8.2 Use Case: Train EV-Warranty Chatbot Capability

The customer chatbot needed to handle EV-warranty conversations before the first EV-fleet customer transactions had generated meaningful real chat data. The conversation generator produced 6,400 synthetic EV-warranty conversations across the scenario taxonomy. The chatbot's accuracy on the EV-warranty eval set rose from 41% (no synthetic) to 79% (with synthetic), reaching production threshold six weeks ahead of when real-data alone would have allowed.

### 8.3 Use Case: Privacy-Safe Vendor Evaluation

A foreign vendor proposed an upgraded NLU model and asked for representative training data to benchmark on. SalisAuto supplied 50,000 synthetic conversations from the validation-cleared corpus rather than real customer chats. The vendor produced a benchmark; SalisAuto's PDPL exposure was zero because no personal data left the country. The synthetic corpus is now a standard artefact in vendor procurement.

## 9. Related Topics

- Embeddings Architecture (Document 01) — synthetic embeddings extend the corpus
- AI Pricing Strategy (Document 04) — synthesis cost vs model-quality trade-off
- Hallucination Detection (Document 07) — anti-hallucination discipline shared
- Federated Learning for Parts Demand (Document 14) — the complementary privacy approach
- Arabic LLM Benchmarking (Document 09) — synthetic Arabic scenarios feed evaluation

## 10. Sources

- Xu et al., "Modeling Tabular Data using Conditional GAN" (CTGAN, NeurIPS 2019)
- Ho et al., "Denoising Diffusion Probabilistic Models" (NeurIPS 2020)
- Abadi et al., "Deep Learning with Differential Privacy" (CCS 2016)
- SDAIA PDPL Implementing Regulations, 2023 Update
- Internal SalisAuto Synthetic-Data Programme charter, January 2026

## 11. Audiences

- ML Engineering — pipeline operators
- AI PMs — quality-gate owners
- Data Protection Officer — compliance reviewer
- Group CTO — strategic-asset owner
- External auditors — provenance and validation reviewer
