# 39 — AI / ML Strategy & Governance

## 1. Principles

1. AI ships only where it materially helps the user, not because it's trendy.
2. Customer data is not used to train external general models.
3. Every AI feature has a measurable outcome and a kill criterion.
4. Arabic-first, including model evaluation.
5. PDPL and contract terms govern data flows; AI does not get an exception.

## 2. Where AI lands (priority)

| Use case | Phase | Value | Risk |
|---|---|---|---|
| Estimate suggestion from VIN + symptoms | Y2 | Faster quoting | Hallucination -> wrong quote |
| Customer churn / health prediction | Y2 | CSM prioritization | Bias against legitimate users |
| Anomaly detection on tenant usage | Y2 | Fraud / abuse signal | False positives |
| Parts demand forecasting (multi-branch) | Y3 | Inventory savings | Data sparsity early on |
| Voice notes -> text (Arabic STT) | Y1 (vendor) | Field productivity | Privacy of voice data |
| Photo classification (damage / part recognition) | Y3 | Faster job-card photo organization | Model accuracy variance |
| Automated reply suggestions for customer service | Y2 | Productivity | Tone risk |
| Internal copilots for support agents | Y2 | Resolution speed | Hallucination |
| Predictive maintenance recommendations | Y3 | Customer value | Liability without OEM data |

## 3. Build vs buy

- STT (speech-to-text): vendor with Arabic support; do not build
- LLM-based reply suggestions: vendor models with strict prompts
- Domain ML (estimate suggestion, churn, demand forecasting): build (privacy + competitive advantage)
- Vision (photo classification): vendor first; revisit build only if differentiation matters

## 4. Data pipeline for ML

- Source: warehouse mart layer
- Feature store: simple to start (PostgreSQL feature tables)
- Training: notebooks + tracked experiments; reproducible
- Model registry: versioned with metadata, lineage, evaluation
- Deployment: shadow -> canary -> full rollout
- Monitoring: drift detection, performance, business impact

## 5. Evaluation

- Hold-out test sets, never leaked into training
- Arabic-specific evaluation (no English-only benchmarks)
- Fairness across regions / tenant types
- A/B test against control before full rollout
- Continuous evaluation post-launch

## 6. Governance

### 6.1 Internal AI use policy

- Customer PII pasted into external LLMs: prohibited
- Source code with secrets pasted into external LLMs: prohibited
- LLM-assisted drafting permitted with human review
- Logs of approved-tool usage retained
- Annual training for all staff

### 6.2 Customer-facing AI

- Disclose AI involvement where material
- Explain "why" for recommendations
- Allow user to override
- Maintain audit trail of AI-influenced decisions
- Do not auto-act on irreversible operations (refunds, contract changes) without human confirmation

## 7. Prompt-injection and abuse defense

- Treat all user-supplied text as untrusted
- Layered prompts: system + tool + user
- Output validation against schemas
- No unrestricted tool execution from model outputs
- Red-team prompts maintained

## 8. Vendor risk

- AI vendors processed via standard vendor-risk procedure (plan 13)
- Data residency stipulated
- Training-data use forbidden in contracts
- Annual review

## 9. Compliance

- PDPL covers personal data flowing through AI
- Customer contracts allow or forbid AI processing per tier and use case
- Sectoral regulations watched (Saudi-AI Authority guidance)
- AI-specific audit log

## 10. Bias and ethics

- Document training-data composition
- Pre-launch fairness review for any user-facing model
- Periodic re-evaluation
- Clear escalation path for customer-reported bias incidents

## 11. Engineering practices

- Reproducibility (data version + code version + hyperparams)
- Containerized training environments
- Cost monitoring
- Model retirement policy

## 12. Roadmap

| Quarter | Initiative | Phase |
|---|---|---|
| Q1 Y2 | Internal support copilot (vendor model) | Beta |
| Q2 Y2 | Customer churn signal (in-house) | Beta |
| Q3 Y2 | Estimate suggestion (vendor + custom logic) | Beta |
| Q4 Y2 | Anomaly detection for usage abuse | GA |
| Q1 Y3 | Parts demand forecasting | Beta |
| Q2 Y3 | Vision classification for photos | Beta |
| Q3 Y3 | Automated reply suggestions | Beta |
| Q4 Y3 | Predictive maintenance recommendations | Beta |

## 13. KPIs

| KPI | Target |
|---|---|
| AI features with measurable lift | 100% |
| AI features hit kill criterion and retired (vs lingering) | clean record |
| Customer-reported AI errors per quarter | < 5 |
| Bias incidents | 0 |
| Drift-triggered retrains | reactive only when warranted; documented |
| Vendor compliance audits passed | 100% |
| AI-related support tickets | < 2% of total |
