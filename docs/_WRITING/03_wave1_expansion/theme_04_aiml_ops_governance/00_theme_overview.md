# Theme 4 — AI/ML Operations & Governance: Overview

## Executive Summary

SalisAuto operates one of the most ambitious AI surfaces in the automotive ERP category — 13 production AI features spanning customer chat, service advisory, computer vision, fraud detection, predictive maintenance, parts recommendation, sentiment analysis, smart job assignment, voice control, neural-network forecasting, and quantum-inspired optimisation. Each of these features carries a published accuracy benchmark (Chatbot 87%, Fraud 96%, Job Assignment 94%, Vision QC 91%, Predictive Maintenance 89%, Parts Rec 96%, Sentiment 92%) and appears as a card on the central `/ai-automation` Hub. Building those features is the easy part. Running them safely, cheaply, fairly and accountably over multiple years — that is the AI Operations and AI Governance problem, and it is the subject of this entire theme. The discipline of MLOps treats machine learning models as living systems that need retraining cadences, prompt-versioning, cost controls, fairness audits, bias monitoring, fallback paths, ethics oversight, and regulator-facing transparency. SalisAuto today sits at MLOps maturity level 2 of 4: features are in production with monitoring, but retraining is partly manual, prompt management is partly informal, and the ethics committee is not yet chartered. This theme documents the target state, the 12-month roadmap to get there, and the operational mechanics — model registry, prompt git repository, token budgets per feature, bias dashboards, ethics charter, SDAIA alignment — that move SalisAuto from "AI features that work" to "AI infrastructure that scales responsibly."

## Table of Contents

1. Why AI Operations Is Its Own Discipline
2. The MLOps Maturity Model and Where SalisAuto Sits
3. The AI Surface SalisAuto Operates Today
4. The Eight Pillars of AI/ML Operations & Governance
5. Organisational Model — Who Owns What
6. Regulatory and Compliance Landscape (KSA + Global)
7. Cost Envelope and Economics of AI at SalisAuto Scale
8. The 12-Month AI Operations Roadmap (Summary)
9. Risks of Not Investing in AI Ops
10. Theme Map — How the Eleven Documents Fit Together
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why AI Operations Is Its Own Discipline

There is a temptation, especially in small product organisations, to conflate "we shipped an AI feature" with "we operate AI in production." The two are different problems on every meaningful axis. Shipping an AI feature is a software-engineering task: design an API, write a prompt, hook up the model, ship the UI, measure usage. Operating an AI feature in production is an ongoing discipline: data drifts, model accuracy decays, prompts become outdated when the business changes, costs grow non-linearly with adoption, regulators ask new questions, customers report bias, vendors deprecate models, prompt-injection attacks evolve, and every one of these problems has to be solved without taking the feature down.

SalisAuto's AI portfolio has crossed the threshold where this distinction matters. Thirteen features, eight underlying models (GPT-4o, GPT-4o-mini, Whisper, custom predictive-maintenance classifier, fraud-detection ensemble, time-series demand forecaster, job-assignment scorer, computer-vision QC network), tens of thousands of inferences per garage per month, and three regulatory regimes (KSA PDPL, SDAIA AI Ethics, GDPR for cross-border data) — that is a production AI system, not a collection of features.

Software engineering best practices answer questions like "how do we deploy without downtime?" MLOps answers a different set of questions: "How do we know the model is still accurate? How do we know the prompt still works? How do we know the cost is still bounded? How do we know the model is still fair? How do we know we are still compliant?" Those questions need their own toolchain, their own metrics, their own runbooks, and their own governance structure — and that toolchain is the subject of this theme.

A useful frame: in classical software, the codebase is the artefact. In ML and LLM systems, **the model, the prompt, the data, and the code are all artefacts**, and any one of them can change without warning. A vendor model upgrade (OpenAI moves from GPT-4o to GPT-4o-2025-09-01) can shift behaviour overnight. A change in customer behaviour (more Arabic chat, fewer English) can shift accuracy. A change in prompt (someone tweaks the system message) can shift cost. A change in training data (technicians annotate damage differently this quarter) can shift fairness. AI Operations is the discipline of treating all four artefacts — model, prompt, data, code — with the same rigour software engineering has historically applied to code alone.

## 2. The MLOps Maturity Model and Where SalisAuto Sits

The industry has converged on a four-level MLOps maturity model. It is described differently by different sources (Google, Microsoft, Databricks, Anthropic) but the levels map cleanly:

| Level | Name | Characteristics | Typical Organisation |
|---|---|---|---|
| 0 | Manual | Models trained ad-hoc, deployed by data scientists copying files, no monitoring, no versioning. | Early-stage startup, research lab. |
| 1 | ML pipeline automation | Training pipeline automated, basic monitoring, models versioned, but deployment still manual. | Scaling startup with first production ML feature. |
| 2 | CI/CD for ML | Automated training pipeline, automated deployment, automated monitoring, model registry in use, A/B testing infrastructure exists. **SalisAuto is here.** | Mid-stage company with multiple production models. |
| 3 | Full MLOps | All of Level 2 plus: automated retraining triggered by drift, formal feature store, full lineage tracking, prompt versioning in git, fairness monitoring dashboards, cost monitoring per request, ethics review board operational, regulatory reporting automated. | Enterprise AI organisation. Anthropic, Google AI, mature fintech. |

SalisAuto's current state is honestly assessed as Level 2 with some Level 1 holdovers. Specifically:

- **Level 2 characteristics present:** Model registry exists conceptually (each custom ML model has a tracked version). The `/ai-automation` Hub provides monitoring. Per-feature toggles enable safe rollout. Accuracy is measured on rolling 30-day windows. Confidence thresholds drive escalation. PII is excluded from training data. GDPR + Saudi PDPL stance is documented.

- **Level 2 characteristics partly present:** Retraining is partly automated (scheduled cron) but not drift-triggered. Prompt versioning happens in git but the testing harness is informal. A/B testing infrastructure is single-arm canary rather than full multi-armed bandit. Cost monitoring is at the OpenAI-account level rather than per-request.

- **Level 3 characteristics not yet present:** No formal drift detection. No feature store. No fairness dashboard. No chartered ethics committee. No automated regulatory reporting to SDAIA. No prompt-cost optimisation engine. No formal fallback runbook for AI outages.

The 12-month roadmap (Document 09 in this theme) targets the gaps. The target end state is full Level 3 by Q4 2026, with selective Level 4 capabilities (automated retraining for the highest-traffic models) by mid-2027.

## 3. The AI Surface SalisAuto Operates Today

For context, the operational surface consists of 13 production AI features grouped into five categories:

**Customer-facing AI (2 features):**
- Customer AI Chatbot (`/ai-chatbot`) — GPT-4o, 87% intent-resolution accuracy, < 2 s p95 latency, Arabic + English.
- AI Service Advisor (`/ai-service-advisor`) — GPT-4o with vehicle-history context, produces P1–P4 ranked recommendations.

**Staff-facing AI (3 features):**
- Staff AI Chatbot Assistant (`/ai-chatbot-assistant`) — GPT-4o, internal-data access, technical tone.
- Voice Commands (`/voice-commands`, `/voice-command-interface`) — Whisper STT + intent classifier + action layer.
- Smart Job Assignment (`/smart-assignment`) — Custom scorer, 94% accuracy, < 1 s.

**Computer-vision AI (2 features):**
- Smart Damage Assessment (`/smart-damage-assessment`) — GPT-4o Vision + custom object detector, multi-angle photo pipeline.
- Computer Vision QC (`/computer-vision-qc`) — Custom CNN, 91% accuracy, < 3 s, covers tire wear, brake pad wear, fluid levels, corrosion.

**Operational ML (4 features):**
- Predictive Maintenance (`/predictive-maintenance`) — Custom classifier, 89% accuracy, OBD telemetry input.
- Smart Parts Recommendation (`/smart-parts-recommender`) — Custom recommender, 96% accuracy across 10M+ parts.
- Neural Network Forecasting (`/neural-network-prediction`) — Time-series, revenue/demand/churn.
- ML Fraud Detection (`/ml-fraud-detection`) — Ensemble model, 96% accuracy.

**Cross-cutting AI (2 features):**
- Sentiment Analysis (`/customer-feedback`) — GPT-4o-mini, 92% accuracy.
- Quantum-Inspired Optimisation (`/quantum-computing-optimization`) — QUBO encoding, 35% routing efficiency, 42% scheduling utilisation gain.

Each feature is owned by a specific persona on the SalisAuto team (typically a primary engineer plus a product owner). Each carries an SLA, a monitoring dashboard, an accuracy KPI, and a documented fallback. The AI Operations work documented in this theme is what keeps all 13 features running in concert.

## 4. The Eight Pillars of AI/ML Operations & Governance

A useful mental model splits the discipline into eight pillars. Each pillar is a separate document later in this theme, but it helps to see them on one page:

```
┌──────────────────────────────────────────────────────────────────┐
│              AI/ML OPERATIONS & GOVERNANCE                       │
├──────────────────────────────────────────────────────────────────┤
│ 1. Model Lifecycle      │ Train → register → deploy → retrain    │
│    (Doc 01)             │ → retire. Drift detection. A/B tests.  │
├──────────────────────────────────────────────────────────────────┤
│ 2. Prompt Engineering   │ System prompts in git. Versioning.     │
│    (Doc 02)             │ Testing harness. Injection defences.   │
├──────────────────────────────────────────────────────────────────┤
│ 3. Cost Management      │ Token budgets per feature. Caching.    │
│    (Doc 03)             │ Model tier selection. Burn forecasts.  │
├──────────────────────────────────────────────────────────────────┤
│ 4. Bias & Fairness      │ Demographic parity tests. Audit logs.  │
│    (Doc 04)             │ False-positive parity. SDAIA disclosure.│
├──────────────────────────────────────────────────────────────────┤
│ 5. Ethics Governance    │ Ethics committee charter. Review       │
│    (Doc 05)             │ cadence. Escalation. Transparency report.│
├──────────────────────────────────────────────────────────────────┤
│ 6. Data Labelling       │ Annotation pipeline. Inter-annotator   │
│    (Doc 06)             │ agreement. Label quality audits.        │
├──────────────────────────────────────────────────────────────────┤
│ 7. Failure Modes        │ Confidence thresholds. Human fallback. │
│    (Doc 07)             │ Read-only degradation. Incident runbook.│
├──────────────────────────────────────────────────────────────────┤
│ 8. Strategic Alignment  │ Vision 2030 + SDAIA. 12-month roadmap. │
│    (Docs 08, 09)        │ Build vs buy. Partner ecosystem.        │
└──────────────────────────────────────────────────────────────────┘
```

The pillars are not equal in priority. Cost Management (Pillar 3) and Failure Modes (Pillar 7) are the most operationally urgent because they prevent immediate business pain (a billing surprise from OpenAI, a customer-facing outage). Bias & Fairness (Pillar 4) and Ethics Governance (Pillar 5) are the most regulatorily urgent because SDAIA is actively scrutinising AI deployments in KSA. Model Lifecycle (Pillar 1) and Data Labelling (Pillar 6) are the most accuracy-critical because they are how models stay good over time. Prompt Engineering (Pillar 2) is the most velocity-critical because it is how the team ships features without engineering involvement. Strategic Alignment (Pillar 8) is the most narrative-critical because it is what investors, partners and regulators all want to see.

## 5. Organisational Model — Who Owns What

AI Operations cuts across functions. A clear ownership map prevents both gaps ("nobody owns prompt versioning") and overlaps ("legal and engineering disagree on who reviews bias reports"). SalisAuto's RACI for AI Ops:

| Pillar | Responsible (does the work) | Accountable (owns the outcome) | Consulted | Informed |
|---|---|---|---|---|
| Model Lifecycle | ML Engineer | Head of Engineering | Product, QA | Executive |
| Prompt Engineering | AI/ML Specialist | Head of AI | Product, Customer Success | All engineering |
| Cost Management | FinOps + ML Eng | CTO | Finance, Sales | Board (monthly) |
| Bias & Fairness | AI Ethics Reviewer | Head of AI + Head of Legal | Product, Customer | Ethics Committee |
| Ethics Governance | Ethics Committee Chair | CEO | Board, External Advisor | Public (annual) |
| Data Labelling | Annotation Team Lead | Head of AI | Field technicians, QA | Engineering |
| Failure Modes | SRE | Head of Engineering | AI/ML, Customer Success | Status page |
| Strategic Alignment | Head of AI | CEO | Board, SDAIA liaison | Investors |

This is a 10-person operating model at full maturity. SalisAuto today runs it with approximately five people wearing multiple hats: the Head of Engineering covers ML Eng + SRE roles, the Head of AI covers the AI/ML Specialist and Annotation Team Lead roles, and the Ethics Committee is currently a virtual body with the CEO chairing. The roadmap calls for dedicated hires in three roles by Q4 2026: a dedicated MLOps Engineer, a dedicated Annotation Lead, and an external Ethics Committee Chair.

## 6. Regulatory and Compliance Landscape (KSA + Global)

AI governance is no longer optional in any market SalisAuto operates in. The relevant frameworks:

**Saudi Arabia (primary jurisdiction):**
- **SDAIA AI Ethics Principles** (2023) — seven principles: fairness, privacy, transparency, accountability, reliability, social benefit, humanity. Applies to all AI systems deployed in KSA.
- **PDPL (Personal Data Protection Law)** — enforced since September 2023, governs how customer data can be used for AI training. SalisAuto's "no PII in training data" stance is the direct response.
- **Vision 2030 AI strategy** — National Strategy for Data and AI targets 75 billion SAR contribution by 2030; SalisAuto positions as a Vision 2030-aligned automotive AI vendor.
- **NCA (National Cybersecurity Authority) ECC** — controls 2-13-2-3 and others apply to AI-system security.

**GCC + cross-border:**
- **UAE AI strategy and DIFC AI ethics framework** — for SalisAuto's near-term GCC expansion.
- **GDPR** — for any European data subjects whose information passes through AI features.

**Global model-provider obligations:**
- **OpenAI Enterprise terms** — data residency, no training on customer data, audit rights.
- **Anthropic and Mistral terms** — equivalent commitments; relevant for the planned partner ecosystem in Doc 09.

The takeaway: SalisAuto's AI Ops practice is not just an internal engineering discipline. It is a regulatory-facing surface. SDAIA can request audit logs. PDPL inspectors can request data-flow diagrams. Customers can request bias reports. Every one of these external requests has to be answerable in days, not months, and the AI Ops infrastructure is what makes that possible.

## 7. Cost Envelope and Economics of AI at SalisAuto Scale

A back-of-envelope to ground the operational discussion. Assumed scale: 200 garage customers by end-2026, average 8 active staff per garage, average 800 customer conversations per garage per month, average 1,200 vision inferences per garage per month.

**OpenAI spend (annual, projected end-2026):**
- Chatbot: 200 × 800 × 12 conversations/year × ~2,500 tokens × $5/M tokens (input) + ~$15/M tokens (output, 1/3 ratio) ≈ $96K/year.
- Service Advisor: 200 × 250 sessions/month × 12 × ~6,000 tokens × blended $7.50/M ≈ $54K/year.
- Staff Assistant: 200 × 8 × 30 queries/month × 12 × ~3,000 tokens × $7.50/M ≈ $130K/year.
- Damage Assessment (Vision): 200 × 250/month × 12 × ~5,000 tokens × $10/M ≈ $30K/year.
- Sentiment (GPT-4o-mini): 200 × 500/month × 12 × ~800 tokens × $0.60/M ≈ $0.6K/year (negligible).
- Whisper (voice): 200 × 200 commands/month × 12 × 3 seconds × $0.006/min ≈ $1.4K/year.

**Annual blended OpenAI spend at 200-garage scale ≈ $312K USD ≈ 1.17M SAR.**

**Custom ML infrastructure (annual):**
- GPU training (predictive maintenance, fraud, vision QC): ~$36K/year (AWS p3 instances batched).
- GPU inference (always-on for vision, fraud): ~$60K/year.
- Annotation tooling and labour: ~$120K/year (50% staff cost, 50% Roboflow/Label Studio licences).

**Total AI annual operating cost projection at 200-garage scale: ~$528K USD ≈ 2.0M SAR.**

At 200 garages × 1,500 SAR/month average ARR per garage = 3.6M SAR/year revenue, AI cost is **~55% of revenue at scale** — unsustainable. The cost-management work in Document 03 (token budgets, caching, model-tier selection) is the most economically important single workstream in this theme. The target end-state is **AI cost < 15% of revenue**, which requires roughly 4× cost reduction from current trajectory. The roadmap shows how to get there.

## 8. The 12-Month AI Operations Roadmap (Summary)

Full detail in Document 09. Headline by quarter:

| Quarter | Key Deliverables |
|---|---|
| Q3 2026 | Prompt-git repository operational. Token-budget dashboard per feature. Model registry formalised. Bias-testing methodology documented. |
| Q4 2026 | Ethics Committee chartered. First annual AI Transparency Report published. Fairness dashboard live. Drift detection on three models. |
| Q1 2027 | Falcon-Arabic model integrated for Arabic-first chat. Caching layer deployed. Cost reduced to <30% of revenue. |
| Q2 2027 | Full automated retraining pipeline on top-3 models. SDAIA disclosure portal live. AI failure-mode runbook tested via tabletop. |

## 9. Risks of Not Investing in AI Ops

A short catalogue, by severity:

**High severity (could end the business):**
- Regulator finds bias in service-advisor recommendations; SDAIA suspends AI features pending audit; customers churn.
- Prompt injection results in a chatbot leaking another customer's data; PDPL fine + reputational damage.
- OpenAI cost spike from a viral customer (one garage with 100K conversations in a month) wipes out monthly margin.
- Model accuracy decays silently below 70% on fraud detection; large fraud event slips through; customer sues.

**Medium severity (could damage growth):**
- Competitor publishes a fairness report; SalisAuto cannot match; loses enterprise deal.
- Annotation drift causes vision QC accuracy to fall to 78%; customer complaints accumulate.
- Vendor deprecates GPT-4o without notice; chatbot breaks for 12 hours; 200 garages affected.

**Low severity (would be embarrassing):**
- Ethics committee has no minutes when an investor asks.
- A bias-test result leaks because there is no controlled-disclosure process.
- A journalist tests the chatbot with adversarial prompts and gets quotable responses.

Every one of these has been observed in the broader industry within the past 24 months. The AI Ops practice is the immune system.

## 10. Theme Map — How the Eleven Documents Fit Together

```
00_theme_overview.md (this document)
   │
   ├─→ Operational Mechanics
   │     ├─ 01_model_retraining_strategy.md
   │     ├─ 02_prompt_engineering_production.md
   │     ├─ 03_llm_cost_management.md
   │     ├─ 06_data_labeling_annotation.md
   │     └─ 07_ai_failure_modes_fallbacks.md
   │
   ├─→ Governance & Ethics
   │     ├─ 04_ai_bias_detection_fairness.md
   │     └─ 05_ai_ethics_committee_charter.md
   │
   ├─→ Strategy & Alignment
   │     ├─ 08_vision_2030_sdaia_alignment.md
   │     └─ 09_ai_roadmap_12_months.md
   │
   └─→ Discovery
         └─ 99_discovered_additional_opportunities.md
```

Read in order for completeness. Read 03 + 07 first if the pressing question is cost or reliability. Read 04 + 05 + 08 first if the pressing question is regulatory or ethics. Read 09 if the pressing question is "what do we do next?"

## 11. Practical Use Cases

### Use Case 1 — Investor due diligence pack on AI governance
A Series B investor's technical advisor sends a 14-item AI-readiness questionnaire: model registry, retraining cadence, bias audits, ethics committee, prompt management, cost controls, fallback procedures, SDAIA alignment, regulatory disclosures, training-data provenance, vendor diversification, security audits, incident response, talent. SalisAuto answers all 14 by mapping each to the corresponding document in this theme plus the live dashboards on `/ai-automation`. Diligence completes in two weeks; the partner specifically calls out AI governance maturity as a differentiator versus three competing investments in the same round.

### Use Case 2 — SDAIA pre-emptive disclosure
SDAIA publishes new disclosure requirements for "high-risk AI systems" deployed in KSA. SalisAuto's Head of AI uses Documents 04, 05 and 08 plus the AI Hub's existing accuracy and audit-log infrastructure to produce a 12-page disclosure within five working days. SDAIA accepts the disclosure as exemplary and uses SalisAuto as a reference case in subsequent industry guidance. Reputational value is significant in the KSA market.

### Use Case 3 — A customer asks "is the AI biased against my female customers?"
A garage owner notices that her female customers seem to get more aggressive service-advisor recommendations than male customers and asks SalisAuto for evidence. The bias-monitoring infrastructure described in Document 04 produces a quarterly demographic-parity report. The Head of AI walks the customer through the latest report (which shows parity within tolerance), the methodology, and the action thresholds. The customer is satisfied, and the report becomes a sales asset for future enterprise pitches.

### Use Case 4 — OpenAI 12-hour outage
At 03:00 local time, OpenAI's API in the eu-west-1 region experiences a degraded-service incident. SalisAuto's chatbot and service-advisor features go into degraded mode. The fallback runbook from Document 07 routes chatbot traffic to a templated FAQ + human-escalation system; service-advisor sessions are queued with explicit user notice; fraud detection and predictive maintenance are unaffected (custom models). Customers see graceful degradation rather than errors. Post-incident review identifies the need for a secondary LLM provider (covered in Document 09's roadmap).

### Use Case 5 — Quarterly board update on AI cost
The CFO needs a clear AI-cost narrative for the board: what was spent, what is the trajectory, what are the unit economics, what are the optimisations in flight. Document 03's cost-management framework provides the structure; per-feature dashboards provide the numbers; the burn forecasting model provides the trajectory. The board approves the AI cost envelope as part of the annual budget rather than treating it as an open-ended variable.

## 12. Related Topics

- Theme 1 (Saudi Regulatory) — PDPL, SDAIA, NCA ECC mechanics that underpin AI compliance.
- Theme 3 (DevOps & Engineering) — CI/CD foundations that AI deployment plugs into.
- Theme 10 (Risk Management) — AI risk register feeds the enterprise risk register.
- Theme 11 (Audit & Compliance Playbooks) — Audit-day playbooks for AI-related controls.
- Theme 17 (Founder & Executive) — The CEO narrative on AI strategy and governance.

## 13. Sources

- `/sessions/peaceful-intelligent-johnson/mnt/docs/_TOPIC_FULL/07_ai_and_automation.md` — full AI feature catalogue, accuracy benchmarks, architecture.
- `/sessions/peaceful-intelligent-johnson/mnt/docs/_ORGANIZED/product_features/ai_automation_and_workflows.md` — workflow diagrams and per-flow automation logic.
- `/sessions/peaceful-intelligent-johnson/mnt/docs/TOPIC_EXPANSION_OPPORTUNITIES.md` — expansion plan for this theme.
- SDAIA AI Ethics Principles (2023, public).
- KSA PDPL (Personal Data Protection Law, 2023).
- Google Cloud MLOps maturity model (public reference framework).
- OpenAI Enterprise Privacy and Data Processing Addendum.

## 14. Audiences

- **AI/ML engineers** — for technical orientation across all eight pillars.
- **Heads of AI / CTO** — for organisational and roadmap framing.
- **AI ethics reviewers and external advisors** — for governance context.
- **Regulators (SDAIA, NCA, PDPL inspectors)** — for compliance overview.
- **Executive leadership (CEO, CFO)** — for cost and risk framing.
- **Investors and board members** — for due-diligence depth.
- **Customer success teams** — for enterprise-customer questions on AI governance.
