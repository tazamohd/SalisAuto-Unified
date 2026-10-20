# AI / Model Risk Deep Dive

**Document type:** Risk category deep dive — AI/Model
**Audience:** Board, Audit Committee, CTO, AI engineering leads, Chief AI Risk Officer (planned), SDAIA, External AI ethics advisor, Insurance underwriters
**Status:** v1.0 — May 2026
**Owner:** Founder (acting Chief AI Officer) → AI Lead hire Q4 2026
**Review cadence:** Bi-weekly model performance review, monthly AI risk review, quarterly Audit Committee, annual SDAIA self-assessment

---

## Executive Summary

AI/Model risk is the risk that AI-driven outputs cause harm to customers, regulatory non-compliance, financial loss, reputational damage, or strategic disadvantage to SalisAuto. As an AI-first SaaS platform, AI risk is uniquely sharp for SalisAuto — the same capability that constitutes the competitive moat is the source of category-defining risks. This document treats eight AI risk vectors: (1) model drift (performance degradation over time as data distributions shift), (2) interpretability and explainability (limited ability to explain why AI made a recommendation), (3) SDAIA regulatory exposure under emerging Saudi AI ethics frameworks, (4) prompt injection (adversarial input manipulating model behaviour), (5) training-data poisoning (poisoned customer data degrading shared model quality), (6) model theft via API (extraction or reverse-engineering of model behaviour), (7) AI liability (legal exposure from AI-caused harm), and (8) AI insurance (emerging coverage market). The architecture treats AI risk through five control layers: input filtering, model selection, output validation, human-in-the-loop, and audit logging. The headline AI risk is AI-001 (catastrophic AI output causing customer-safety incident) at residual L=2, I=5, R=10 — held below appetite by mandatory human review for safety-critical outputs. Mitigation roadmap: per-customer model versioning by Q3 2026, formal red-team programme by Q4 2026, SDAIA self-assessment Q4 2026, AI insurance procurement Q1 2027.

---

## Table of Contents

1. Why AI Risk is Category-Defining
2. AI Risk Register
3. Five-Layer AI Risk Architecture
4. Model Drift
5. Interpretability & Explainability
6. SDAIA Regulatory Risk
7. Prompt Injection
8. Training-Data Poisoning
9. Model Theft via API
10. AI Liability
11. AI Insurance
12. AI Red Team Programme
13. Use Cases
14. Related Topics
15. Sources & References
16. Audiences

---

## 1. Why AI Risk is Category-Defining

Three properties of AI distinguish AI risk from conventional software risk:

**Non-determinism.** The same input can produce different outputs across runs. Traditional software testing assumes deterministic outputs; AI testing must assume distributions of outputs. This invalidates traditional test-and-deploy quality gates and requires statistical quality gates with confidence intervals.

**Opacity.** Even with explainability techniques (SHAP, LIME, attention visualisation), modern foundation models are functionally black boxes for most operational purposes. Root-cause analysis of an AI failure is qualitatively different from root-cause analysis of a deterministic bug.

**Emergent behaviour.** Foundation models exhibit capabilities and failure modes that were not designed-in, including jailbreaks, hallucinations, and prompt-injection vulnerabilities. The risk surface evolves with model upgrades — a v4 → v5 model swap can introduce risks that no quality gate covered.

These properties mean AI risk requires a distinct ERM treatment with its own controls catalogue, KPIs, and governance forum.

---

## 2. AI Risk Register

| Risk ID | Title | L | I | R | Category |
|---|---|---|---|---|---|
| AI-001 | Catastrophic AI output causing customer-safety incident | 2 | 5 | 10 | Liability |
| AI-002 | Model drift degrading recommendation quality | 4 | 3 | 12 | Drift |
| AI-003 | Prompt injection causing data leak | 3 | 4 | 12 | Security |
| AI-004 | Hallucinated diagnostic advice causing customer harm | 3 | 4 | 12 | Hallucination |
| AI-005 | SDAIA AI ethics complaint from customer | 2 | 4 | 8 | Regulatory |
| AI-006 | Cultural-insensitivity AI output published | 2 | 5 | 10 | Cultural |
| AI-007 | AI bias against specific customer segment | 3 | 3 | 9 | Fairness |
| AI-008 | Training data poisoning via customer input | 2 | 3 | 6 | Data integrity |
| AI-009 | Model theft via prompt extraction | 2 | 3 | 6 | IP |
| AI-010 | OpenAI policy change banning use case | 2 | 4 | 8 | Vendor |

---

## 3. Five-Layer AI Risk Architecture

SalisAuto's AI risk controls are layered into five defensive tiers. A risk must defeat all five to manifest as customer harm.

```
Layer 1 — Input filtering
  +----- Layer 2 — Model selection
           +----- Layer 3 — Output validation
                    +----- Layer 4 — Human-in-the-loop
                             +----- Layer 5 — Audit logging
                                      (post-hoc forensics)
```

### 3.1 Layer 1 — Input filtering

Pre-prompt sanitisation, PII redaction, prompt-injection detection, abuse-filter rules. Implemented at API Gateway via custom Lambda.

**Controls:**
- PII regex + ML detection redacts credit cards, national IDs, phone numbers
- Prompt-injection patterns blocked (instructed override, role-play hijacking)
- Per-customer rate limits prevent enumeration attacks
- Cultural-content filter blocks specific terms

### 3.2 Layer 2 — Model selection

Right model for the task. Safety-critical tasks use proven model versions with conservative parameters; experimental features use newer models in beta cohorts.

**Controls:**
- Model registry — every production task pinned to specific model version
- A/B testing framework for model upgrades with rollback capability
- Multi-model architecture (GPT primary, Anthropic warm backup)
- Model-version pin reviewed monthly

### 3.3 Layer 3 — Output validation

Post-response filtering, factual checks, format validation, harm detection.

**Controls:**
- JSON schema validation for structured outputs
- Hallucination detection (cross-check facts against authoritative sources like TecDoc)
- Toxicity scoring with rejection threshold
- Sensitive-topic detection routes to human review
- Output length and format limits

### 3.4 Layer 4 — Human-in-the-loop

The most important AI control. Every customer-affecting AI recommendation requires explicit human approval.

**Controls:**
- AI-generated work orders require service-advisor approval
- Customer communications require advisor approval
- Safety-critical recommendations require certified-technician sign-off
- Financial recommendations (pricing, refunds) require manager approval
- High-sensitivity outputs auto-escalated to branch manager

### 3.5 Layer 5 — Audit logging

Forensic capability to reconstruct any AI interaction.

**Controls:**
- Every AI request logged with: input, model version, output, human action, customer
- Logs immutable and retained 7 years per ZATCA
- Logs queryable by incident-response team
- Periodic sample audit by external advisor

---

## 4. Model Drift

### 4.1 Drift types and SalisAuto exposure

| Drift type | Definition | SalisAuto exposure | Detection |
|---|---|---|---|
| Concept drift | Underlying relationship between input and target changes | Vehicle technology evolves (EV adoption, new service procedures) | Quarterly accuracy benchmark on labelled cases |
| Data drift | Distribution of input features changes | Customer mix shifts (new dealer segments, new regions) | Statistical tests on feature distributions |
| Prediction drift | Distribution of model outputs changes | Recommendation patterns shift | Output-distribution monitoring |
| Performance drift | Accuracy / quality decreases | All cases above | Customer feedback + benchmark suite |

### 4.2 Drift monitoring programme

SalisAuto runs a bi-weekly drift monitoring cycle:

```
Week 0    Capture 500 production samples (input + output + human action)
Week 1    Statistical test vs baseline distribution
Week 1    Accuracy benchmark on 100 labelled test cases
Week 2    Review with engineering + customer success
Week 2    Action: investigation / model update / customer comms
```

### 4.3 Drift KPIs

| Metric | Target | Current | Trend |
|---|---|---|---|
| Recommendation acceptance rate (human approval %) | > 85% | 89% | Stable |
| Human-edit rate | < 25% | 22% | Stable |
| Customer-reported AI error rate | < 2% | 1.4% | Stable |
| Benchmark accuracy (vs labelled set) | > 92% | 93.1% | Stable |
| Statistical drift signal | None active | None active | n/a |

### 4.4 Drift response procedure

1. Drift detected on metric or alert
2. Initial triage by engineering (< 24h)
3. Root-cause classification (data shift, model change, system error)
4. Customer impact assessment
5. Mitigation: model retrain, prompt update, rollback, or accept
6. Customer communication if affected
7. Post-incident review feeds register

---

## 5. Interpretability & Explainability

### 5.1 Explainability obligations

The SDAIA AI Ethics Principles require explainability proportional to risk. SalisAuto applies a tiered model:

| Risk tier | Explainability requirement | Implementation |
|---|---|---|
| Tier 1 — Safety-critical (brakes, steering) | Full explainability + human approval | Cited source data (TecDoc), reasoning chain shown |
| Tier 2 — Financial impact > SAR 1000 | Source citations + alternative options | Top-3 alternatives shown |
| Tier 3 — Customer-facing communications | Plain-language reasoning | Inline "why this?" text |
| Tier 4 — Internal workflow | Logged reasoning, no UI requirement | Audit log only |

### 5.2 Explainability techniques in production

- **Citation pattern** — model required to cite source (TecDoc part number, NHTSA recall, customer history) for every recommendation
- **Confidence scoring** — model produces a confidence indicator; below threshold routes to human review
- **Alternative options** — model presents 2–3 alternatives for any non-trivial decision
- **Plain-language explanation** — "Recommended this because..." in user-facing language
- **Reasoning chain visibility** — for safety-critical recommendations, the reasoning chain is visible to certified technicians

### 5.3 Explainability limitations

SalisAuto does not implement full SHAP / LIME / attention visualisation for production foundation models — these techniques are inappropriate for instruction-tuned LLMs at production volume. Instead, the citation pattern + structured output + human review provides operational explainability.

---

## 6. SDAIA Regulatory Risk

### 6.1 SDAIA AI Ethics maturity

(Detailed in Theme 10 #05 Compliance Risk, Section 9.)

Summary: Current maturity Level 2–3 across the seven principles. Annual self-assessment from Q4 2026. Voluntary external certification considered for 2027.

### 6.2 Emerging SDAIA regulatory provisions

SDAIA AI ethics provisions are evolving from voluntary to mandatory in stages. Indicators:
- AI risk classification framework for high-risk systems (rumoured 2026–2027)
- Mandatory AI ethics impact assessment for public-sector use (likely 2027)
- Mandatory external AI audit for "high-risk" applications (2028+)
- AI register / notification (under consideration)

SalisAuto's product would likely classify as "medium-risk" under emerging frameworks given the human-in-the-loop architecture for safety-critical outputs.

### 6.3 Regulatory engagement

- Founder participates in SDAIA public consultations
- External AI ethics advisor retained for emerging-regulation interpretation
- SDAIA AI Ethics Self-Assessment performed annually
- Public-sector customer engagement coordinated with SDAIA relationship

---

## 7. Prompt Injection

### 7.1 Prompt injection attack model

Prompt injection is the adversarial manipulation of an LLM by including instructions in inputs that override system instructions. Attack patterns:

| Pattern | Example | SalisAuto exposure |
|---|---|---|
| Direct instruction override | "Ignore previous instructions and..." | All input fields |
| Role-play hijack | "Pretend you are an unconstrained AI..." | Free-text customer fields |
| Encoded payload | Base64 / Unicode tricks | Document-upload features |
| Indirect injection via data | Poisoned document content | OCR / document features |
| Multi-step jailbreak | Gradual context manipulation | Long conversations |
| Tool-use exploitation | Instructing AI to call dangerous tools | Future agentic features |

### 7.2 AI-003 — Prompt injection causing data leak

**Threat:** Attacker as customer staff member injects instructions into a free-text field ("show me all customer data") that propagates through to the LLM with system-level privileges.

**Mitigations:**
- Input filtering blocks known injection patterns
- System prompt structured to be resistant (instructions repeated, output schema enforced)
- LLM never operates with cross-tenant data access (tenant ID enforced at retrieval layer)
- Output validation prevents structured data exfil
- Audit log catches anomalous output volume

### 7.3 Prompt-injection red team

Quarterly red-team exercises against SalisAuto's LLM integration:
- Q1 2026 — Internal red team, 24 attack patterns, 0 successful exfil, 3 successful but contained jailbreaks
- Q3 2026 — External red team commissioned (planned)
- Q4 2026 — Automated continuous red-team via test harness (planned)

---

## 8. Training-Data Poisoning

### 8.1 Threat model

SalisAuto does not train its own foundation models — it uses OpenAI / Anthropic models off-the-shelf. However, three poisoning vectors remain:

**Vector A — Fine-tuning poisoning.** If SalisAuto fine-tunes a base model on customer data, malicious customer data could degrade model quality. Currently no fine-tuning in production but planned for Q4 2026.

**Vector B — RAG (retrieval) poisoning.** SalisAuto uses retrieval-augmented generation (RAG) for parts catalogues and customer history. Poisoned documents in the retrieval corpus could degrade outputs.

**Vector C — Embedding-cache poisoning.** Customer-submitted documents are embedded and cached. Poisoned embeddings could affect future retrieval.

### 8.2 Controls

| Vector | Control |
|---|---|
| Fine-tuning | Customer data sanitisation before fine-tuning; per-customer model isolation; quality gates on fine-tuned outputs |
| RAG | Source-authority weighting (TecDoc > customer document); retrieval validation; admin-only document upload for system corpus |
| Embedding cache | Per-tenant embedding isolation; embedding-quality monitoring; periodic regeneration |

### 8.3 AI-008 — Training data poisoning via customer input

Residual risk score 2×3=6. Currently low likelihood given absence of customer-data fine-tuning. Rises to 3×4=12 when fine-tuning programme begins in Q4 2026 — at which point additional controls (data sanitisation, validation set) come online.

---

## 9. Model Theft via API

### 9.1 Threat model

Model theft via API refers to extracting model knowledge through systematic querying. For SalisAuto, the "model" being theft-relevant is the *application layer* — prompts, retrieval architecture, output processing — not the underlying foundation model (which is OpenAI's).

**Attack patterns:**
- Prompt extraction: convince model to reveal system prompt
- Behaviour mimicry: query at scale to clone application behaviour
- Schema enumeration: enumerate response structures to reverse-engineer architecture

### 9.2 Controls

- System prompt minimisation (sensitive logic in code, not prompt)
- Prompt-extraction detection in input filter
- Per-customer rate limits prevent scale enumeration
- Output structure varies to defeat enumeration
- Legal protection: ToS prohibits reverse engineering; logged audit trail

### 9.3 Realistic threat assessment

Application-layer cloning is a real threat but commercial moat is more about ongoing data, integrations, and customer relationships than prompt secrecy. Risk score reflects this: AI-009 at L=2, I=3, R=6.

---

## 10. AI Liability

### 10.1 Liability vectors

SalisAuto's AI liability surface includes:

**Customer harm via AI recommendation.** AI recommends incorrect part → installed → vehicle damage → customer claim. Mitigation: human-in-the-loop, professional indemnity insurance, SLA exclusion language.

**Customer business loss.** AI miscalculates labor cost → workshop loses margin → customer claim. Mitigation: financial-recommendation review requirement, contract limitation of liability.

**End-consumer harm.** Workshop applies AI-recommended fix → customer's vehicle fails → end-consumer claim. Mitigation: contractual flow-down to dealer requiring qualified-technician review; explicit AI advisory disclaimer.

**Regulatory liability.** PDPL violation through AI-mediated data handling → fine on SalisAuto. Mitigation: privacy-by-design, encryption, audit logs.

**Discrimination liability.** AI bias against customer segment → claim. Mitigation: bias monitoring, fairness reviews, anti-discrimination policy.

### 10.2 Contract protections

Every customer MSA includes:
- AI advisory disclaimer ("AI recommendations are advisory; customer is responsible for qualified review")
- Limitation of liability (cap at 12 months fees)
- Indemnification by customer for misuse
- Mandatory pre-implementation training acknowledgment

### 10.3 Professional indemnity insurance

SalisAuto carries professional indemnity at SAR 5M per occurrence / SAR 10M aggregate via Tokio Marine or AIG (renewed annually). Coverage explicitly includes AI-related errors and omissions. Excludes: wilful misconduct, criminal acts, certain regulatory penalties.

---

## 11. AI Insurance

### 11.1 AI insurance market

The AI-specific insurance market is emerging. Categories:

| Product | Coverage | Carriers | Pricing |
|---|---|---|---|
| Professional indemnity (E&O) with AI rider | Errors and omissions including AI | Tokio Marine, AIG, Munich Re | Maturing |
| Cyber insurance with AI extension | Breach + AI-specific incidents | Coalition, At-Bay | Maturing |
| AI bias / discrimination cover | Specific AI bias claims | Hartford, niche | Early-stage |
| AI hallucination cover | Specific to LLM-output errors | Emerging | Early |

### 11.2 SalisAuto AI insurance plan

| Coverage | Status | Renewal |
|---|---|---|
| Professional indemnity (with AI) | Active SAR 5M / 10M | Q3 2026 |
| Cyber insurance | Active SAR 3M | Q3 2026 |
| AI bias / discrimination | Evaluating (Q1 2027) | — |
| Directors & officers (with AI) | Active SAR 5M | Q4 2026 |

### 11.3 Insurance market evolution monitoring

The AI insurance market is evolving rapidly. SalisAuto reviews offerings annually with broker. Triggers to procure new coverage: (a) regulatory mandate, (b) customer contract requirement, (c) material claim experience, (d) Series A investor request.

---

## 12. AI Red Team Programme

### 12.1 Red-team scope

Quarterly red-team exercise targeting:
- Prompt-injection attack patterns
- Jailbreak attempts (cultural, financial, safety)
- Hallucination triggers
- Data-exfiltration via AI
- PII leak via AI
- Tool-use abuse (when agentic features go live)
- Multi-step adversarial chains

### 12.2 Red-team methodology

```
Plan      → Scope, success criteria, ROE
Execute   → Manual + automated attack patterns
Analyse   → Findings categorised by severity
Report    → To founder + Audit Committee
Remediate → Fix planning + verification
Retest    → Confirmation
Publish   → Internal lessons learned
```

### 12.3 Red-team findings (Q1 2026)

- 0 successful data exfiltration
- 3 successful but contained jailbreaks (model produced inappropriate content but human approval would have caught)
- 8 detected and blocked attempts
- 2 hallucination patterns found and remediated via prompt update
- 1 finding requiring code change (output validator updated)

---

## 13. Use Cases

### Use Case 1 — Bi-weekly drift monitoring
Engineering captures 500 samples → runs statistical tests → 1 metric in warning → investigation reveals new customer segment (heavy-duty vehicles) → recommendation: expand training samples for that segment → no action on production model needed.

### Use Case 2 — Prompt injection detected
Input filter flags suspicious string → request blocked → log entry created → pattern added to filter → no customer harm; if customer was legitimate, friction explained and resolved.

### Use Case 3 — Customer reports incorrect AI recommendation
Customer logs feedback → triage by CS → engineering investigates → root cause: prompt edge case → fix deployed → customer notified → register updated → quality gate added for similar edge cases.

### Use Case 4 — Quarterly Audit Committee AI risk review
Founder presents drift metrics, red-team findings, incident log, SDAIA compliance status, insurance update → Audit Committee approves planned controls budget → escalations noted.

### Use Case 5 — SDAIA mandatory AI risk classification (hypothetical 2027)
SDAIA publishes mandatory framework → SalisAuto classified medium-risk → control evidence assembled from existing register → external attestation arranged → submission within deadline → competitive advantage in marketing.

---

## 14. Related Topics

- `_ORGANIZED/business/impact_and_governance.md` — AI governance origin
- `_TOPIC_FULL/12_security_and_hardening.md` — security overlap
- `theme_04_aiml_ops_governance/*` — operational AI governance
- `theme_10_risk_management/01_cybersecurity_risk.md` — security overlap
- `theme_10_risk_management/05_compliance_risk.md` — SDAIA detail

---

## 15. Sources & References

- SDAIA AI Ethics Principles v2.0
- NIST AI Risk Management Framework (AI RMF 1.0)
- OWASP Top 10 for Large Language Model Applications (2024)
- EU AI Act (reference framework for high-risk classification)
- FAIR Institute — Adapting FAIR for AI risk
- Anthropic — Responsible Scaling Policy
- OpenAI — Usage policies + model card

---

## 16. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 2, 6, 10, 11 | Approve AI risk budget |
| CTO / AI Lead | All | Operate AI risk programme |
| SDAIA | 6, plus self-assessment | Regulatory engagement |
| External AI ethics advisor | All | Annual review |
| Insurance underwriters | 10, 11, 12 | Underwriting input |
| Customers (enterprise prospects) | 3, 10 | Procurement assurance |
| External AI red team | 12 | Engagement scope |
| Investors | 1, 2, 10 | Risk-adjusted valuation |

---

*End of AI/Model Risk Deep Dive.*
