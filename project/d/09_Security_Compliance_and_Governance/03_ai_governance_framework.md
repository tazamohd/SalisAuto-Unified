# AI Governance Framework

| | |
|---|---|
| **Audience** | Product, engineering, legal, compliance officer, SDAIA liaison, enterprise buyers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_security_program.md](01_security_program.md) · [02_saudi_compliance_matrix.md](02_saudi_compliance_matrix.md) · [../12_Innovation_AI_and_Future_Trends/01_ai_strategy.md](../12_Innovation_AI_and_Future_Trends/01_ai_strategy.md) · [../04_Investor_and_Legal_Documents/02_corporate_governance_manual_summary.md](../04_Investor_and_Legal_Documents/02_corporate_governance_manual_summary.md) |

## Summary

SALIS AUTO AI Governance v2.0.0 (March 2025; legal documents effective April 2026) governs the 13 production AI features. It rests on the principle that all AI is advisory with mandatory human approval, aligns with the SDAIA AI Ethics principles and the 11 SDAIA reporting templates, and adds internal use policy, customer-facing rules, prompt-injection defence, vendor risk, bias review, MLOps practice, and a risk register. This document is the operating reference.

## Principles

1. AI ships only where it materially helps the user, with a measurable outcome and a kill criterion.
2. Customer data is never used to train external general models.
3. Arabic-first, including model evaluation; no English-only benchmarks.
4. PDPL and contract terms govern data flows; AI gets no exception.
5. Human oversight: AI does not auto-act on irreversible operations (refunds, contract changes, safety-critical repairs).

Standards alignment: SDAIA AI Ethics, ISO/IEC 27001:2022, ISO/IEC 23894:2023, OECD AI Principles, Saudi PDPL, IEEE 7000-2021, IEEE Ethically Aligned Design v2.

## SDAIA principles and reporting

Seven principles: Fairness and Equality; Privacy and Security; Humanity; Reliability and Safety; Transparency and Explainability; Accountability and Responsibility; Social and Environmental Benefits.

| Report | Owner | Cadence |
|---|---|---|
| 01 Accountability and Responsibility | Tech Lead and Founder | Per feature, annual |
| 02 AI Impact on Human Rights | Legal and Tech Lead | Per feature, annual |
| 03 Social, Environmental, Cultural Impact | ESG owner and Founder | Per feature, annual |
| 04 System Performance Indicators | Tech Lead | Per feature, quarterly |
| 05 Risk Management | Tech Lead and Risk owner | Per feature, quarterly |
| 06 Stakeholder Engagement | Public Affairs and CS | Per feature, quarterly |
| 07 Principles Compliance | Tech Lead and Compliance Officer | Per feature, annual |
| 08 Privacy and Security | Tech Lead and Legal | Per feature, quarterly |
| 09 Transparency | Product and Tech Lead | Per feature, annual |
| 10 Fairness and Equality | Product and Data Lead | Per feature, quarterly |
| 11 Employee Training Initiatives | HR and Tech Lead | Annual |

Triggers: new AI feature pre-launch (all 11); material model change (04, 05, 07, 10); annual refresh in October to November (all 11, with external attestation from Year 2); quarterly (04, 05, 06, 08, 10); incident (01, 05, 08 addenda); audit (all 11). High-impact features (customer-facing decisions or recommendations) require the full cycle before launch. The company's earlier governance package produced 11 reports and an AI human-rights impact assessment that led to the mandatory human-approval workflow; a SDAIA assessment was planned for Q4 2025 `[to confirm]` outcome.

## Risk framework and register

Three factors (Decision Autonomy, Data Sensitivity, Impact Scope) yield Low, Medium, or High. The platform overall rates low-to-medium because all AI is advisory.

| Risk | Category | Likelihood / impact | Priority and mitigation |
|---|---|---|---|
| AI parts inaccuracy for obscure vehicles | Technical | Medium / Medium | Human review; feedback loop |
| OpenAI outage | Technical | Low / High | Graceful degradation; queued retries; feature toggles |
| NHTSA data latency or gaps | Technical | Medium / Low | Cache; manual entry fallback |
| Multi-branch sync issues | Technical | | Reconciliation jobs |
| Technician over-reliance on AI | Ethical | Medium / High | Critical priority: training, mandatory approval, 5% weekly manual sample review by senior technicians |
| Pricing inconsistency | Ethical | | Price optimiser bounded by policy |
| Arabic linguistic and cultural gaps | Ethical | Medium / Medium | Arabic evaluation sets; native review |
| Prompt injection | Operational | | Layered prompts, schema-validated outputs, no unrestricted tool execution, red-team prompts |
| Accidental PII in queries | Operational | Low / High | Input filtering; anonymisation; audit |
| Peak performance degradation | Operational | | Token budgets; rate limits; caching |

## Internal AI use policy

- Pasting customer personal data or source code with secrets into external LLMs is prohibited.
- LLM-assisted drafting is permitted with human review.
- Approved-tool usage is logged; annual AI training for all staff (SDAIA report 11).

## Customer-facing AI rules

- Disclose AI involvement where material; explain why a recommendation was made.
- Allow the user to override; keep an audit trail of AI-influenced decisions.
- Customers may opt out where the tier allows; data anonymised for any internal training.
- Fraud alerts escalate by level: low logged, medium manager notified, high flagged with approval required.

## Vendor and data governance

- AI vendors go through the standard vendor-risk procedure with data residency stipulated and training-data use forbidden by contract; annual review.
- Eight underlying models today: GPT-4o, GPT-4o-mini, Whisper, and custom predictive-maintenance, fraud, demand-forecasting, job-assignment, and vision-QC models.
- AI-specific audit log; customer contracts state per tier which AI processing is permitted.

## MLOps practice

Maturity today is level 2 of 4: features in production with monitoring, retraining partly manual, prompt management partly informal, ethics committee not yet chartered. Target practices:

| Practice | Requirement |
|---|---|
| Reproducibility | Data version, code version, hyperparameters tracked; containerised training |
| Registry | Versioned models with lineage and evaluation; prompts in version control |
| Evaluation | Hold-out sets never leaked; Arabic-specific evaluation; fairness across regions and tenant types; A/B against control before rollout; continuous post-launch evaluation |
| Deployment | Shadow → canary → full rollout |
| Monitoring | Drift detection, accuracy decay, cost per feature with token budgets, business impact |
| Retirement | Documented model retirement policy; features that hit their kill criterion are removed |

## Bias and ethics

Document training-data composition; pre-launch fairness review for every user-facing model; periodic re-evaluation; clear escalation path for customer-reported bias; charter an ethics committee within the 12-month AI operations roadmap.

## Governance KPIs

| KPI | Target |
|---|---|
| AI features with measurable lift | 100% |
| Customer-reported AI errors per quarter | Under 5 |
| Bias incidents | 0 |
| Vendor compliance audits passed | 100% |
| AI-related support tickets | Under 2% of total |
| SDAIA reports filed on time | 100% |

## Open items

- Charter the AI ethics committee `[to confirm]` date.
- Outcome of the planned SDAIA assessment `[to confirm]`.
- Reconcile the shipped 13-feature inventory with the planning-era roadmap of AI use cases.
