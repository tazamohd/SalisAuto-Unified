# SDAIA — AI Governance, Ethics Framework & Registration: Full Treatment

**Regulatory authority:** Saudi Data and Artificial Intelligence Authority (SDAIA), established by Royal Order A/471 dated 30 August 2019; SDAIA also administers the PDPL
**Primary instruments:** SDAIA AI Ethics Principles (published 2023, version 2.0); SDAIA Generative AI Guidelines (2023); SDAIA Deepfake Guidelines (2024); Personal Data Protection Law (PDPL); National Strategy for Data & AI (NSDAI 2030)
**Document audience:** AI/ML engineers, AI ethics owners, product leads on AI features, compliance officers reviewing AI deployments, executive AI strategy
**Related canonical topic:** `_TOPIC_FULL/07_ai_and_automation.md`; `_TOPIC_FULL/25_project_history_and_governance.md`

---

## Executive Summary

SDAIA — the Saudi Data and Artificial Intelligence Authority — sits at the intersection of three of the Kingdom's most strategic regulatory mandates: data, artificial intelligence, and Vision 2030's National Strategy for Data & AI (NSDAI 2030). For SalisAuto, SDAIA matters in three distinct ways. First, SDAIA administers PDPL — every AI feature that processes personal data is doubly regulated. Second, SDAIA publishes the AI Ethics Principles that establish the substantive standards an AI system must meet — fairness, accountability, transparency, privacy, safety, social and environmental wellbeing, human oversight, robustness and reliability. Third, SDAIA's risk-based classification of AI systems implies that high-risk AI must be registered, subject to an AI Impact Assessment, and operated under human oversight. SalisAuto's AI surface — the AI Service Advisor, the Fraud Detection model, the Neural Network Predictive Maintenance, the customer chatbot, the parts recommender — each carries a different risk classification and therefore a different SDAIA-driven control burden. This document walks the SDAIA framework, classifies each SalisAuto AI feature, sets out the AI Impact Assessment process, and aligns SalisAuto's AI governance with the Vision 2030 ambitions. It also notes the overlap with ISO/IEC 23894 (AI risk management) and ISO/IEC 42001 (AI management system) which serve as international certification overlays.

---

## Table of Contents

1. SDAIA in Context: Mandate, Mission, NSDAI 2030
2. The SDAIA AI Ethics Principles
3. The Risk-Based Classification of AI Systems
4. Classifying SalisAuto's AI Features
5. The AI Impact Assessment Methodology
6. Human Oversight, Explainability, and the Right to a Human Decision
7. AI Lifecycle Governance — Model Cards, Datasheets, Continuous Evaluation
8. Generative AI Guidelines and the Customer Chatbot
9. Vision 2030 Alignment
10. Practical Use Cases
11. Related Topics & Cross-References
12. Sources & Further Reading
13. Audiences

---

## 1. SDAIA in Context: Mandate, Mission, NSDAI 2030

SDAIA was established by Royal Order A/471 of 30 August 2019, in the wake of the announcement of the National Strategy for Data & AI (NSDAI) at the Global AI Summit in Riyadh in October 2020. SDAIA has three operational arms:

- **NDMO (National Data Management Office)** — data governance, NDMO standards, personal-data administration.
- **NIC (National Information Center)** — government information systems, Absher, Nafath.
- **NCAI (National Center for AI)** — AI policy, capability building, ethics, partnerships.

The NSDAI 2030 sets the Kingdom's ambition to be a global leader in data and AI, with target outcomes including: 20,000 trained AI/data specialists; 300 AI startups; AI contribution of SAR 100 billion to GDP by 2030. SDAIA's regulatory function is positioned to support — not impede — this growth: the framework is principle-led, risk-tiered, and proportionate.

For private-sector AI deployers like SalisAuto, the regulatory mechanics are:

- **Voluntary alignment** with the AI Ethics Principles is the baseline expectation for any deployment.
- **AI Impact Assessment** is recommended for any AI system that materially affects individuals.
- **Registration** is required for "high-risk" systems where defined sub-classifications apply.
- **PDPL compliance** is mandatory whenever the AI processes personal data.
- **Generative AI Guidelines** apply specifically to LLM-based applications.

SDAIA does not yet have a formal "AI license" comparable to NCA-ECC certification; the regulatory regime is in its early enforcement phase. However, government and semi-government buyers cite SDAIA principles in procurement, and SDAIA can in principle audit any AI deployment.

## 2. The SDAIA AI Ethics Principles

SDAIA's AI Ethics Principles v2.0 articulates seven principles. Each principle is operationalized inside SalisAuto's AI governance:

**(a) Fairness.** AI systems must not produce biased outcomes that adversely affect individuals or groups on prohibited grounds. SalisAuto's AI features that produce decisions affecting customers (recommendations, fraud scoring) are evaluated quarterly for demographic-parity-style metrics. Training data is audited for representativeness. Where a model uses any proxy that correlates with a protected attribute, the proxy is removed or counter-weighted.

**(b) Accountability and Responsibility.** A named accountable owner exists for every AI system. SalisAuto's AI Ownership Register names a Responsible Person (typically the product lead for the feature) and a Responsible Engineer (typically the ML engineer who maintains the model) for each AI component.

**(c) Transparency and Explainability.** Users affected by an AI decision must be informed of its use and given an explanation appropriate to the context. The AI Service Advisor's recommendations are presented with the top-3 factors that drove the recommendation. The Fraud Detection score, when used by a human reviewer, is accompanied by a structured "reasons" payload (e.g., "unusual time-of-day", "out-of-pattern parts request", "new device fingerprint").

**(d) Privacy and Security.** AI development and operation must protect personal data and uphold PDPL principles. SalisAuto's AI pipelines use pseudonymized training data (customer identifiers replaced with persistent hashes); production inference paths do not log inputs by default; explicit consent is captured where personal data is used for model improvement.

**(e) Safety and Security.** AI systems must be designed for safe operation; failure modes are anticipated and managed. Each AI feature has documented failure modes and a graceful-degradation path (e.g., chatbot falls back to scripted FAQ; recommender falls back to rules-based defaults).

**(f) Social and Environmental Wellbeing.** AI must contribute positively. SalisAuto's AI features improve customer service quality (reduce wait time), reduce waste (predictive maintenance prevents unnecessary parts replacement), and free human labor for higher-value tasks. Environmental cost (model training energy) is tracked.

**(g) Human Oversight and Determination.** Where AI affects a person's rights or interests, a human must remain in the loop. The Fraud Detection score does not block a transaction unilaterally; a human reviews scores above the threshold. The AI Service Advisor recommends, never decides. The chatbot offers an escalation path to a human at any time.

A "Reliability and Robustness" eighth principle in some SDAIA texts is captured under (e). Where SDAIA's principle list is updated, SalisAuto's mapping is revised within 30 days.

## 3. The Risk-Based Classification of AI Systems

SDAIA's classification approach (drawing from international practice, including the EU AI Act and OECD AI Principles) places AI systems into four risk tiers:

| Tier | Description | Typical examples | Regulatory implication |
|------|-------------|------------------|-----------------------|
| 1. Minimal | No material impact on individuals | Internal classifier for ticket routing | None beyond general principles |
| 2. Limited | Affects user experience but not rights | Recommendation engine, chatbot | Transparency obligation, opt-out |
| 3. High | Affects rights, opportunities, finances | Credit scoring, fraud blocking, employment screening | AI Impact Assessment; documented oversight; possible registration |
| 4. Prohibited | Manipulative or rights-infringing | Social scoring, surreptitious manipulation | Not deployed |

The risk classification is **deployment-specific** — the same model may be Limited in one context and High in another, depending on how its output is used. The classification is performed at the AI Impact Assessment stage and documented in the model's record.

## 4. Classifying SalisAuto's AI Features

SalisAuto's AI surface and risk classification:

| AI Feature | Description | Classification | Rationale |
|-----------|-------------|---------------|-----------|
| **AI Service Advisor** | Recommends service items based on vehicle history, mileage, common patterns | Limited (Tier 2) | Recommendation only; final decision rests with human technician and customer; transparency obligation met via "why this recommendation" disclosure |
| **Fraud Detection** | Scores transactions for fraud risk; flags for review | High (Tier 3) | Output affects a customer's transaction; if the score blocks, it materially affects their interest. Mitigation: human reviewer mandatory on flagged transactions; appeal path exists |
| **Neural Network Predictive Maintenance** | Predicts vehicle component failure based on telemetry and history | Limited (Tier 2) | Output is a recommendation; technician confirms or rejects |
| **Customer Chatbot (LLM-based)** | Conversational support, FAQ, basic appointment booking | Limited (Tier 2) | No high-impact decisions; clear human escalation; under Generative AI Guidelines |
| **Parts Recommender** | Suggests parts for a service order based on vehicle and labor | Minimal–Limited | Internal recommendation, technician validates |
| **Image-based Damage Assessment** (where deployed) | Classifies vehicle damage from photos for insurance claims | High (Tier 3) | Output materially affects claim outcome; human assessor reviews |
| **Dynamic Pricing** (if/when deployed) | Adjusts labor or parts pricing based on demand | High (Tier 3) | Affects what customer pays; transparency and oversight critical |
| **Resume Screening** (if deployed in HR module) | Pre-filters applicants | High (Tier 3) | Affects employment; significant bias risk; not currently deployed without explicit customer opt-in |

For each High-tier feature, SalisAuto maintains:

- An AI Impact Assessment (see Section 5).
- A documented training-data lineage.
- Periodic fairness audits (quarterly).
- A model card (see Section 7).
- Explicit human-in-the-loop integration.
- An opt-out path where the customer may request a human decision.

## 5. The AI Impact Assessment Methodology

The AI Impact Assessment (AIIA) is a structured document modeled on Data Protection Impact Assessments under PDPL and on ISO/IEC 23894 AI risk-management guidance. Its sections:

**Section 1 — System description.** The purpose, intended use, scope. What the system does, in plain Arabic and English. Who uses it. Where it sits in the workflow.

**Section 2 — Stakeholder mapping.** Whose interests are affected. Customers, employees, partners, regulators. For each, the nature of the impact.

**Section 3 — Data inventory.** Training data sources, classes, classifications, lawful basis, consent status. Production input data, lawful basis, processing purpose.

**Section 4 — Risk identification.** Potential harms: discriminatory outcomes, privacy breaches, false positives/negatives and their consequences, model drift, adversarial manipulation.

**Section 5 — Risk evaluation.** Likelihood × impact. Risk score.

**Section 6 — Mitigations.** Controls applied. Human-in-the-loop. Fairness metrics monitored. Explanation provided. Appeal path.

**Section 7 — Residual risk.** Post-mitigation. Acceptable? If not, what additional mitigation is required.

**Section 8 — Approval.** Sign-off by Product Owner, Responsible Engineer, Compliance Officer, CISO (where security is implicated), DPO (where personal data is implicated).

**Section 9 — Review schedule.** Quarterly fairness re-evaluation; annual full review; trigger-based re-review on material change.

For SalisAuto's Fraud Detection module, the AIIA explicitly documents:
- False-positive rate target and current; how a false positive is detected and remediated for the affected customer.
- Demographic-parity analysis across age, gender, nationality (where lawful to collect).
- Adversarial-attack resilience analysis.
- Drift-detection alerting.

## 6. Human Oversight, Explainability, and the Right to a Human Decision

SDAIA's principle of Human Oversight implies a concrete product requirement for Tier 3 features: a customer affected by an AI-driven outcome must be able to **request a human review**.

SalisAuto implements this via:

- **Implicit human-in-the-loop** for blocking actions: a fraud-flag does not block a transaction without a human reviewer's approval; an image-based damage assessment is reviewed by a human assessor before final claim disposition.
- **Explicit opt-out** at the customer portal: a "Request human review" button on any decision communicated to the customer (e.g., "This service item was recommended by AI; you can ask a human advisor to review").
- **Audit log** for AI-driven decisions: every Tier 2 or Tier 3 AI output is logged with input features (within privacy constraints), model version, output, and downstream action.
- **Explanation surface** for the user: structured "reasons" payloads attached to outputs and presented in human-readable form.

The Generative AI chatbot adds the further requirement that the user be made aware that they are interacting with an AI: the opening message explicitly identifies the AI nature, and a "Talk to a person" command is always available.

## 7. AI Lifecycle Governance — Model Cards, Datasheets, Continuous Evaluation

SalisAuto adopts the model-card and datasheet practice from the academic literature (Mitchell et al. 2019; Gebru et al. 2018) as the documentation backbone for SDAIA compliance.

**Model card** — a brief structured document per model:

- Model name, version, owner.
- Intended use; out-of-scope use.
- Training data summary (sources, dates, sizes; not individual records).
- Performance metrics overall and by relevant subgroup.
- Known limitations and failure modes.
- Ethical considerations.

**Datasheet for the dataset** — for the training data:

- Provenance.
- Collection methodology.
- Subjects / instances.
- Pre-processing steps.
- Splits used.
- Refresh frequency.
- Known biases.

**Continuous evaluation** — production monitoring:

- Input-distribution drift detection.
- Output-distribution drift detection.
- Fairness metrics over rolling 30 days.
- Latency, error rate, availability.
- Cost (especially for LLM features).

Each Tier 2/3 model has these artefacts. They are exported as part of the Compliance Evidence Pack on request.

**Model registry.** Every model in production is registered in the internal model registry with version, training run reference, evaluation report, deployment timestamp, retiring date. Rollback is one command.

**Retraining policy.** Frequency depends on drift; minimum annual; triggered by drift alerts or major data shifts.

## 8. Generative AI Guidelines and the Customer Chatbot

SDAIA's Generative AI Guidelines (2023) address LLM-based applications specifically. Key requirements:

- **Disclosure of AI use.** Users must be informed they are interacting with an AI.
- **Output verification.** Outputs that could influence decisions must be verifiable.
- **Hallucination mitigation.** Confidence thresholds, retrieval-augmented generation, citation, refusal patterns for unknown topics.
- **Sensitive-content filters.** Filters for content the user should not receive (e.g., medical advice; legal advice).
- **No deepfakes or impersonation.** Outputs do not impersonate real persons or generate fraudulent identifying content.
- **PDPL compliance.** No personal data is included in prompts without lawful basis; no personal data is leaked in outputs.

SalisAuto's customer chatbot is built on a retrieval-augmented architecture: the chatbot answers from a structured knowledge base (FAQ, service catalog, garage policies) and refuses or escalates when the requested information is not in the knowledge base. The system prompt explicitly forbids: legal advice, medical advice, financial advice not covered by the garage's published policies. The chatbot identifies itself as an AI in its first message. A "Talk to a person" command is always available.

Cost management for the LLM is a separate concern (covered in Theme 4) but SDAIA cares that the model is reliable and that hallucinations are mitigated. Per-feature evaluation metrics include hallucination rate (sampled, human-rated), refusal-correctness rate, and escalation rate.

## 9. Vision 2030 Alignment

Vision 2030 and NSDAI 2030 are not regulations, but they shape procurement and partnership conversations. SalisAuto's positioning, when relevant in enterprise pitches:

- Contributes to **NSDAI 2030's economic-impact target** by deploying AI in the SME-dominant automotive-services sector.
- Supports **Saudization of AI talent** by training local engineers on its AI pipeline (where the customer's procurement values local capacity).
- Maintains **data sovereignty** by operating from Kingdom-resident infrastructure.
- Aligns with **Vision 2030 sustainability themes** by using predictive maintenance to reduce waste and parts churn.

Where Vision 2030 alignment is a procurement criterion, SalisAuto's response cites the specific NSDAI 2030 pillars it supports.

## 10. Practical Use Cases

**Use Case 1 — Fraud Detection false positive.**

A customer's transaction is flagged by Fraud Detection. The human reviewer takes 4 minutes, reviews the reasons payload (new device, unusually high parts amount), checks the customer's history, contacts the customer for verification, approves the transaction. The transaction proceeds with a 4-minute delay. The customer is unaware of the AI flag. The audit log records the flag, the reasons, the human decision, the outcome. Quarterly fairness audit aggregates these events and confirms no demographic skew in false-positive rates.

**Use Case 2 — Customer requests an explanation of a Service Advisor recommendation.**

The customer asks why the system recommended a brake-pad replacement at 38,000 km when the manual states 45,000 km. The portal displays: "Based on your vehicle's driving pattern (high city traffic, brake-pad wear sensor on last service), the AI recommends inspection now. A technician will verify." The customer accepts the inspection. The technician confirms wear is within tolerance; replacement is deferred. The customer's trust in the recommendation engine is reinforced because the explanation was honest and the human verified.

**Use Case 3 — Annual SDAIA review (internal).**

SalisAuto's AI Ethics Committee reviews the AI portfolio annually. The review covers: new features deployed, classification changes, AIIA updates, fairness metrics trends, any incidents. The 2025 review documented one incident (chatbot escalation failure for 4 hours due to a deployment bug; no harm to customers; root-cause addressed) and approved the next year's plan.

**Use Case 4 — A government customer asks for SDAIA-registration evidence.**

The customer's compliance team asks whether SalisAuto's High-tier AI features are SDAIA-registered. SalisAuto's response: "SDAIA does not yet operate a formal registration for the AI categories applicable to SalisAuto's features. We have, however, performed AI Impact Assessments mapped to SDAIA AI Ethics Principles v2.0, available in the Compliance Evidence Pack. When SDAIA publishes a registration mechanism, our High-tier features are pre-prepared for registration." The response is accepted as accurate.

**Use Case 5 — Generative AI Guidelines update triggers chatbot revision.**

SDAIA updates its Generative AI Guidelines to require explicit disclosure of the underlying foundation model. SalisAuto updates the chatbot's first-message disclosure ("I'm SalisAuto's AI assistant, built on a large language model") and updates the public AI Transparency Statement. Update completes within 14 days.

## 11. Related Topics & Cross-References

**Within this theme:**
- `01_pdpl_personal_data_protection.md` — PDPL is SDAIA-administered; AI features processing personal data are doubly regulated.
- `03_nca_ecc_cybersecurity_controls.md` — security controls underpinning AI systems.
- `05_sama_central_bank_requirements.md` — if AI is used in any financial-decision pathway.

**Canonical topic files:**
- `_TOPIC_FULL/07_ai_and_automation.md` — primary AI feature catalog.
- `_TOPIC_FULL/22_emerging_technologies.md` — AI roadmap.
- `_TOPIC_FULL/25_project_history_and_governance.md` — references SDAIA, ISO 23894, IEEE 7000.

**Other themes:**
- Theme 4 (AI/ML Ops & Governance) — operationalizes much of SDAIA compliance.

**Sources in `_ORGANIZED/`:**
- `business/impact_and_governance.md` — governance posture references.
- `product_features/ai_automation_and_workflows.md`.

## 12. Sources & Further Reading

- **SDAIA AI Ethics Principles v2.0** (SDAIA, 2023).
- **SDAIA Generative AI Guidelines** (SDAIA, 2023).
- **SDAIA Deepfake Guidelines** (SDAIA, 2024).
- **PDPL** Royal Decree M/19; Implementing Regulation September 2023.
- **NSDAI 2030** — National Strategy for Data & AI, 2020.
- **Royal Order A/471** establishing SDAIA.
- **ISO/IEC 23894:2023** — AI Risk Management.
- **ISO/IEC 42001:2023** — AI Management System.
- **ISO/IEC 22989:2022** — AI concepts and terminology.
- **OECD AI Principles** (2019).
- **EU AI Act** — referenced for comparative risk tiering.
- **Mitchell et al. (2019)** — Model Cards for Model Reporting.
- **Gebru et al. (2018)** — Datasheets for Datasets.
- SalisAuto internal: `07_ai_and_automation.md`, `25_project_history_and_governance.md`.

## 13. Audiences

- **AI/ML engineers and product leads** owning AI features.
- **AI ethics owners** (CISO, DPO, Compliance Officer) signing AIIAs.
- **Executive sponsors** at customer organizations curious about AI risk.
- **Government and semi-government buyers** assessing AI compliance posture.
- **Sales engineers** in AI-heavy customer conversations.
- **Customer-facing teams** explaining AI-driven decisions to end users.
- **Internal AI Ethics Committee** maintaining the framework.
- **External counsel and auditors** validating AI governance practice.
