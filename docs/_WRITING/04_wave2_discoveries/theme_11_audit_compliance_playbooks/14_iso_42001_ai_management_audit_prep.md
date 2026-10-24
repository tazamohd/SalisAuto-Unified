# ISO 42001 (AI Management System) Audit Prep for SalisAuto / SLIS-GMS

## Executive Summary

ISO/IEC 42001:2023 is the world's first management system standard for Artificial Intelligence. As SalisAuto (SLIS-GMS) embeds AI features — VIN-OCR, predictive maintenance scoring, customer-churn prediction, RAG-based knowledge assistants and computer-vision damage detection — certification to ISO 42001 is rapidly moving from "differentiator" to "buyer requirement," especially for Saudi government and enterprise tenders. This document maps every Annex A control of ISO 42001 to a SalisAuto evidence artefact, surfaces gaps, defines a 16-week audit-readiness sprint and supplies the auditor-facing answer for the 30 most likely Stage-2 questions.

## Table of Contents

1. Why ISO 42001 Matters for SalisAuto
2. Scope, Boundaries and AI System Inventory
3. Clause-by-Clause Readiness (4-10)
4. Annex A Controls Mapped to SLIS-GMS Artefacts
5. AI Impact Assessment Methodology
6. Stage-1 / Stage-2 Audit Walkthrough
7. 16-Week Readiness Plan
8. Use Cases
9. Related Topics, Sources, Audiences

---

## 1. Why ISO 42001 Matters for SalisAuto

The Saudi Data & AI Authority (SDAIA) has signalled that ISO 42001 will become the de-facto evidence vehicle for compliance with the AI Ethics Principles (Version 2.0, 2023) and the forthcoming Generative AI Guidelines. The Communications, Space & Technology Commission (CST) referenced ISO 42001 in its 2024 cloud-AI consultation. Enterprise customers — particularly those subject to NCA ECC-2 and SAMA CSF — are starting to embed "AIMS certification or documented gap plan" as a pre-qualification clause.

For SalisAuto specifically the business drivers are:

| Driver | Impact |
|---|---|
| SDAIA tender pre-qualification | +12 RFP eligibility points |
| Enterprise (Aramco, STC, Almarai) onboarding | Reduces vendor-risk questionnaire from 240 to 90 items |
| EU AI Act extraterritorial reach | Annex IV technical file ≈ 70% reusable from AIMS records |
| Insurance | Cyber + AI-liability premium reduction 8-15% |
| Brand | Trust signal in B2B2C workshop network |

SalisAuto's AI footprint today includes nine production models and three in development. The portfolio is mixed-risk: VIN-OCR is low-risk, but the customer-churn classifier and the parts-pricing recommender touch areas where bias or drift would directly harm customers, qualifying as "high impact" under our internal taxonomy and likely "limited-risk" under the EU AI Act.

## 2. Scope, Boundaries and AI System Inventory

Scope statement (draft for the Statement of Applicability):

> "The design, development, deployment, monitoring and decommissioning of AI systems embedded in the SLIS-GMS SaaS platform and its mobile companion apps, operated from Riyadh data-centre region and AWS me-south-1, supporting automotive workshop, fleet and parts customers in the Kingdom of Saudi Arabia and the GCC."

Exclusions: third-party LLM APIs used purely for back-office productivity (e.g., marketing copy), provided no customer data is sent. These are governed by the procurement policy instead.

### AI System Register (excerpt)

```
ID     Name                      Type            Risk   Owner          Stage
AI-01  VIN-OCR                   CV / OCR        Low    Eng-Vision     Prod
AI-02  Damage Detection (DCV)    CV              Med    Eng-Vision     Prod
AI-03  Churn Predictor           Tabular ML      High   Data-Sci       Prod
AI-04  Parts-Price Recommender   Tabular ML      High   Data-Sci       Prod
AI-05  Predictive Maintenance    Time-series     Med    Data-Sci       Prod
AI-06  RAG Knowledge Assistant   LLM + RAG       Med    Eng-Platform   Prod
AI-07  Voice IVR (Arabic)        ASR + NLU       Med    Eng-Voice      Prod
AI-08  Service-Advisor Copilot   LLM             Med    Eng-Platform   Prod
AI-09  Lead Scoring              Tabular ML      Med    Growth         Prod
AI-10  Image-based Tyre Wear     CV              Med    Eng-Vision     Beta
AI-11  Insurance-Quote Optimizer Tabular ML      High   Data-Sci       Beta
AI-12  Multilingual Summariser   LLM             Low    Eng-Platform   Pilot
```

## 3. Clause-by-Clause Readiness (Clauses 4-10)

ISO 42001 follows the Harmonized Structure shared with ISO 27001, 9001 and 14001 — every clause SalisAuto has already operationalised for ISO 27001:2022 can be reused with AI-specific extensions.

### Clause 4 — Context

The auditor will expect a documented analysis of internal and external issues affecting the AIMS. SalisAuto's PESTLE-AI register lists: (a) Saudi AI Ethics Principles, (b) PDPL Article 31 on automated decision-making, (c) EU AI Act for European spare-parts suppliers, (d) UAE AI Charter for cross-border customers, (e) talent-market scarcity, (f) GPU supply constraints. Interested parties include regulators (SDAIA, CST, NCA, SAMA, MoH for fleet-health), customers, drivers/end-users, workshop technicians, investors and the AI Ethics Advisory Board (external, quarterly).

### Clause 5 — Leadership

The CEO has issued the AI Policy (v1.2, signed 2026-02-04). The CTO is the appointed Top Management representative; the Head of Data Science is the AIMS Manager. The RACI is published at `docs/aims/raci.xlsx`. The AI Ethics Advisory Board has terms of reference and meets quarterly with documented minutes.

### Clause 6 — Planning

Risks are managed in JIRA project AIMS-RISK with the ISO 31000 lens. Each AI system has an AI Impact Assessment (see §5). Objectives are SMART: e.g., "Reduce false-positive damage-detection rate from 4.2% to <2.5% by Q4 2026."

### Clause 7 — Support

Resources are budgeted per system. Competence matrix covers ML-Eng, Data-Eng, MLOps, AI-Risk Officer, Prompt-Engineer. Awareness training is mandatory annually (LMS course `AIMS-101`). Documented information lives in Confluence space `AIMS` with versioning and access control.

### Clause 8 — Operation

The full AI lifecycle is governed by the SLIS-GMS MLOps pipeline: data acquisition → feature store → training → evaluation → red-team → staging → canary → production → monitoring → retirement. Each gate has documented criteria.

### Clause 9 — Performance Evaluation

KPIs (latency, accuracy, fairness, drift, hallucination rate for LLMs) are dashboarded in Grafana `aims-perf`. Internal audits run quarterly. Management review is biannual.

### Clause 10 — Improvement

Nonconformities flow through JIRA `AIMS-NC`. Root-cause analysis uses 5-Whys + fishbone for systemic NCs.

## 4. Annex A Controls Mapped to SLIS-GMS Artefacts

ISO 42001 Annex A contains 38 controls grouped in 9 objectives. Selected mappings:

| Control | Title | SalisAuto Evidence |
|---|---|---|
| A.2.2 | AI policy | `policies/AI-POL-001.pdf` |
| A.2.3 | Alignment with other policies | Cross-ref matrix `aims/cross-ref.xlsx` |
| A.3.2 | AI roles & responsibilities | RACI + JD updates |
| A.4.2 | Resources for AI systems | Capex plan `Fin-2026-AI.xlsx` |
| A.4.3 | Tooling | MLflow, SageMaker, Bedrock, LangSmith licences |
| A.4.4 | Data resources | Feature store doc + data lineage in OpenLineage |
| A.5.2 | AI Impact Assessment process | `aims/AIIA-procedure.md` |
| A.5.3 | Documentation of AI impacts | One AIIA per system AI-01…AI-12 |
| A.5.4 | Assessing AI system impact on individuals | Sub-section of AIIA |
| A.5.5 | Societal impact | DPIA + ethics review |
| A.6.1.2 | Objectives for the AI system | Model cards |
| A.6.2.2 | Documentation of AI system | Model cards + datasheets |
| A.6.2.3 | Data for AI systems | Data sheets per dataset |
| A.6.2.4 | Tooling for AI development | Toolchain BoM |
| A.6.2.5 | Acquired vs developed | Build-vs-buy register |
| A.6.2.6 | AI verification & validation | Test reports per release |
| A.6.2.7 | Deployment | Deployment runbooks |
| A.6.2.8 | Operation & monitoring | Grafana dashboards |
| A.6.2.9 | Documentation for users | Help-centre articles |
| A.7.2 | Data quality for AI | Great Expectations suites |
| A.7.3 | Data provenance | OpenLineage |
| A.7.4 | Data privacy | DPIA + PDPL register |
| A.8.2 | Information for interested parties | Trust portal |
| A.8.3 | External reporting | Annual transparency report |
| A.8.4 | Communication of incidents | Incident-response playbook |
| A.9.2 | Use of AI systems | Acceptable-use policy |
| A.9.3 | Objectives for responsible use | OKRs |
| A.9.4 | Intended use | Defined per system |
| A.10.2 | Allocation of responsibilities (3rd-party) | Vendor register |
| A.10.3 | Suppliers | Supplier code of conduct |
| A.10.4 | Customers | Customer responsibility matrix |

## 5. AI Impact Assessment Methodology

The AIIA is the heart of the AIMS. SalisAuto uses a five-axis rubric scored 1-5:

```
            Risk surface
           /            \
   Affected            Reversibility
   stakeholders       of harm
       |                  |
   Magnitude  ----  Likelihood
       \                /
        Trust criticality
```

A composite >12 triggers ethics-board review; >18 requires CEO sign-off and a kill-switch design.

The template captures: purpose, stakeholders, data sources, model type, performance metrics, fairness metrics by protected attribute, explainability mechanism, human-oversight design, fallback path, residual risk, mitigations, monitoring plan, retirement criteria.

## 6. Stage-1 / Stage-2 Audit Walkthrough

Stage-1 (documentation review, 2 days remote) — auditor expects:

- Scope statement
- SoA with all 38 Annex A controls and justification for any exclusion
- AI policy
- Risk register
- AIIA for at least three representative systems (low, medium, high risk)
- Internal audit report (one cycle completed)
- Management review minutes
- Evidence of competence (training records)

Stage-2 (4-5 days, hybrid) — auditor will:

- Sample 3-5 AI systems and trace evidence end-to-end
- Interview the AIMS Manager, two ML engineers, one product manager, one customer-success rep
- Walk through an incident response simulation
- Verify monitoring dashboards live
- Examine third-party AI components (Bedrock, Azure OpenAI) and supplier evidence

## 7. 16-Week Readiness Plan

```
W1-2   Gap assessment vs Annex A
W3-4   Scope, policy, RACI, ethics-board ToR signed
W5-7   AIIAs for all 12 systems
W8-9   Model cards + datasheets backfill
W10    Risk register migration
W11    Internal audit cycle 1
W12    Management review #1
W13    Stage-1 audit
W14    Findings remediation
W15    Stage-2 audit
W16    Closure & certification
```

Estimated effort: 220 person-days. Budget incl. certification body: SAR 410,000.

## Use Cases

**Use Case A — Aramco Fleet RFP.** Aramco's 2026 fleet-management RFP awards 8 points for ISO 42001 certification or a credible roadmap. SalisAuto includes the Stage-1 audit report and 16-week plan in the technical envelope; wins on technical score, advances to commercial round.

**Use Case B — Bias incident in churn model.** A customer-success agent notices the churn model flags female fleet managers at 1.7× the male rate. The AIMS incident playbook triggers: model frozen, AIIA reopened, fairness metrics recomputed, root cause traced to a training-data sampling bias, retrained model A/B-tested, public transparency note published. The audit trail satisfies Clause 10 and Annex A.5.4.

**Use Case C — EU spare-parts customer.** A German parts distributor asks for evidence of EU AI Act readiness. SalisAuto exports the AIIA, model card, monitoring metrics and incident log for the parts-pricing recommender — 70% of the EU Annex IV technical file is generated automatically from the AIMS Confluence space.

## Related Topics

- `10_eu_ai_act_audit_prep.md` (sister regulation)
- `02_sama_csf_audit_prep.md` (financial-services overlay)
- `_TOPIC_AI_GOVERNANCE/SDAIA AI Ethics Principles` (national overlay)
- `_TOPIC_RISK/ISO 31000` (risk methodology)

## Sources

- ISO/IEC 42001:2023 — Information technology — Artificial intelligence — Management system
- ISO/IEC 23894:2023 — AI Risk Management
- ISO/IEC 22989:2022 — AI concepts and terminology
- ISO/IEC 38507:2022 — Governance implications of AI
- SDAIA AI Ethics Principles v2.0 (2023)
- NIST AI RMF 1.0 (2023) — cross-walk reference
- EU AI Act (Regulation 2024/1689)

## Audiences

CTO, CISO, AIMS Manager, Head of Data Science, ML Engineers, Product Managers, Legal & Compliance, AI Ethics Advisory Board, Internal Auditors, External Certification Body, Enterprise Sales (for RFP support).
