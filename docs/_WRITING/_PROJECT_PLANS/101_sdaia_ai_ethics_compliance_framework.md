# 101 — SDAIA AI Ethics Compliance Framework

## 1. Purpose

The operating framework for complying with the **Saudi Data and AI Authority (SDAIA)** AI Ethics principles and reporting obligations. Triggered by uploading SDAIA's 11 canonical reporting templates (filed under `_SDAIA_AI_ETHICS/`) into the canonical library on 2026-06-13.

This plan complements plan 39 (AI / ML Strategy & Governance), plan 13 (Security & Compliance §4 PDPL), plan 28 (Public Affairs — SDAIA stakeholder), plan 51 (ESG), and plan 95 (Saudi Compliance Calendar).

## 2. SDAIA AI Ethics Principles (the seven)

SDAIA's framework rests on seven principles. SalisAuto must demonstrate compliance with all seven for any AI feature touching customer data or customer-facing decisions:

1. **Fairness & Equality** (العدالة والمساواة) — no bias against protected categories
2. **Privacy & Security** (الخصوصية والأمان) — PDPL-aligned data handling
3. **Humanity** (الإنسانية) — human dignity, autonomy, well-being
4. **Reliability & Safety** (الموثوقية والسلامة) — robust, predictable performance
5. **Transparency & Explainability** (الشفافية والقابلية للتفسير) — explainable AI decisions
6. **Accountability & Responsibility** (المساءلة والمسؤولية) — clear ownership lines
7. **Social & Environmental Benefits** (الفوائد الاجتماعية والبيئية) — net positive impact

## 3. The 11 SDAIA reporting templates

Stored as both Arabic-original (`_SDAIA_AI_ETHICS/`) and ASCII-safe local copies. SalisAuto must produce all 11 per material AI feature before deployment, and refresh annually.

| # | Report | Owner at SalisAuto | Cadence |
|---|---|---|---|
| 01 | Accountability & Responsibility | Tech Lead + Founder | Per feature + annual |
| 02 | AI Impact on Human Rights | Legal + Tech Lead | Per feature + annual |
| 03 | Social, Environmental & Cultural Impact | ESG owner + Founder | Per feature + annual |
| 04 | System Performance Indicators (KPIs) | Tech Lead | Per feature + quarterly |
| 05 | Risk Management | Tech Lead + Risk Owner | Per feature + quarterly |
| 06 | Stakeholder Engagement | Public Affairs + CS | Per feature + quarterly |
| 07 | Principles Compliance | Tech Lead + Compliance Officer | Per feature + annual |
| 08 | Privacy & Security | Tech Lead + Legal | Per feature + quarterly |
| 09 | Transparency | Product + Tech Lead | Per feature + annual |
| 10 | Fairness & Equality | Product + Data Lead | Per feature + quarterly |
| 11 | Employee Training Initiatives | HR + Tech Lead | Annual |

## 4. SalisAuto-specific operating model for each report

### 4.1 Report 01 — Accountability & Responsibility (المساءلة والمسؤولية)

**Sections SDAIA expects:**
1. Organizational structure (roles, lines of authority, accountability)
2. Accountability mechanisms (audit logs, complaint mechanisms)
3. Internal and external review processes
4. Performance assessments and corrective action plans
5. Human intervention protocols (escalation, override criteria)
6. Incident reporting

**SalisAuto's standing answers:**
- **Roles.** Tech Lead is SalisAuto's AI Officer. Founder is ultimately accountable. Product Manager owns each feature.
- **Authority.** AI features ship only with Tech Lead + Founder approval.
- **Audit log.** Plan 13 §5.4 — immutable, hash-chained.
- **Reviews.** Quarterly internal review per plan 65 §11; annual external review per plan 75.
- **Human intervention.** No AI decision auto-acts on irreversible operations (refunds, contract changes, payment) per plan 39 §6.2.
- **Incident reporting.** Per plan 30 (Crisis Comms) + plan 13 §4.5 (PDPL).

### 4.2 Report 02 — AI Impact on Human Rights (تأثير على حقوق الإنسان)

**Standing answers:**
- SalisAuto AI features do not make legal, medical, or life-altering decisions
- All AI suggestions reviewable + overridable by humans
- No facial recognition, no biometric identification, no protected-category profiling
- Customer agency preserved on all AI-influenced workflow

### 4.3 Report 03 — Social, Environmental & Cultural Impact

**Standing answers:**
- Cultural: Arabic-first design respects Saudi business register (plan 15)
- Social: SME digitization aligns with Vision 2030 (plan 28)
- Environmental: cloud-energy estimates per plan 51 §3
- Customer-side: helps reduce paper, improves quoting accuracy

### 4.4 Report 04 — System Performance Indicators

**SalisAuto KPIs aligned to SDAIA expectations:**
- Accuracy on benchmark sets (Arabic-specific)
- Drift detection
- Latency
- Availability
- Customer-reported AI errors
- Hold-out test performance
- Per plan 39 §5

### 4.5 Report 05 — Risk Management

**Risks tracked per plan 11 + plan 39 §6.2:**
- Hallucination / wrong recommendation
- Bias against tenant type
- Privacy leak
- Model drift
- Adversarial prompt injection (plan 39 §7)
- Vendor risk (plan 39 §8)

Each risk: likelihood, impact, mitigation, owner. Reviewed quarterly.

### 4.6 Report 06 — Stakeholder Engagement

**Stakeholders we engage:**
- Customers (CAB — plan 55)
- Regulators (SDAIA, ZATCA, NCA — plan 28)
- Accountants (Trusted Accountant program — plan 17)
- Employees (annual training — plan 82)
- Industry coalition (plan 79)

### 4.7 Report 07 — Principles Compliance

**Compliance evidence:**
- SDAIA AI Ethics Principles (this plan + plan 39)
- ISO/IEC 27001 (plan 13, Y3 target)
- ISO/IEC 23894 (AI risk management — adopt per plan 39)
- IEEE 7000-2021 (ethical system design — reference)
- OECD AI Principles (reference)
- Internal audits quarterly; external annual (Y2+)

### 4.8 Report 08 — Privacy & Security

**SalisAuto's standing answers:**
- Data minimization: AI processes only what's needed
- No customer PII in event payloads
- TLS 1.2+ everywhere, KMS-backed keys
- PDPL-compliant data residency (in-Kingdom)
- Customer data NOT used to train external general models (plan 39 §6.1)
- Privacy-by-Design (per plan 13 §4)
- Incident response per plan 30

### 4.9 Report 09 — Transparency

**SalisAuto's transparency stance:**
- AI use disclosed in product where material
- "Why this recommendation" explanations
- Human override always available
- Customer-facing docs explain limits
- Audit log accessible to tenant admin

### 4.10 Report 10 — Fairness & Equality

**Bias-prevention measures:**
- Training data composition documented
- Fairness review pre-launch per plan 39 §10
- Periodic re-evaluation
- Saudi-specific evaluation sets (not English-only benchmarks)
- No protected-category profiling
- Escalation path for customer-reported bias

### 4.11 Report 11 — Employee Training Initiatives

**Training cadence per plan 82:**
- Onboarding security training (60 min)
- Quarterly refresh
- Annual deep-dive on AI/PDPL
- Role-specific: engineering (secure ML, prompt-injection defense)
- AI-tool use policy reviewed annually

## 5. Reporting cadence

| Trigger | Reports filed |
|---|---|
| New AI feature pre-launch | All 11 (pre-deployment compliance) |
| Material model change | Reports 04, 05, 07, 10 |
| Annual cycle | All 11 (refresh) |
| Quarterly cycle | Reports 04, 05, 06, 08, 10 |
| Incident | Reports 01, 05, 08 (incident-specific addendum) |
| Audit | All 11 (provided to auditor) |

## 6. Filing workflow

### 6.1 Per-feature pre-launch
1. PM + Tech Lead trigger SDAIA pre-launch review at PRD approval
2. Reports 01–11 drafted by report-owners
3. Founder + Tech Lead sign-off
4. Filed in internal compliance repo
5. Filed with SDAIA where the feature requires it (per current SDAIA guidelines)

### 6.2 Annual cycle
1. Reports refreshed in October–November
2. Annual compliance attestation by external advisor (Y2+)
3. Filed by year-end
4. Summary in annual report (plan 50)

### 6.3 Per-incident
1. Incident response per plan 30
2. SDAIA-relevant incident → Report 01 + 05 + 08 addendum
3. SDAIA notification if statutorily required
4. Postmortem includes SDAIA-specific lessons

## 7. Integration with other plans

| Plan | Integration |
|---|---|
| 13 (Security & Compliance) | Adds SDAIA reporting to compliance baseline |
| 28 (Public Affairs) | SDAIA stakeholder relationship + annual engagement |
| 39 (AI/ML Strategy & Governance) | Implements SDAIA principles operationally |
| 50 (Annual Report Suite) | SDAIA-aligned section in annual report |
| 51 (ESG) | Cross-reference SDAIA reports for ESG disclosures |
| 65 (Engineering Excellence) | AI feature ship gate includes SDAIA pre-launch |
| 67 (Government Tender / RFP) | SDAIA reports prefilled in security questionnaire library |
| 82 (Cybersecurity Awareness) | Adds SDAIA-aware training module |
| 95 (Saudi Compliance Calendar) | Adds SDAIA reporting deadlines |

## 8. Templates

The 11 SDAIA-issued reporting templates are stored at:
- **Arabic originals (PDF):** `_SDAIA_AI_ETHICS/تحميل_نموذج_*.pdf`
- **Editable Arabic (DOCX):** `_SDAIA_AI_ETHICS/01_*.docx` … `_SDAIA_AI_ETHICS/11_*.docx`
- **Index:** `_SDAIA_AI_ETHICS/_INDEX.md`

When filing, SalisAuto starts from these templates rather than re-creating structure.

## 9. SalisAuto's AI inventory (Y1–Y3 target)

Tracked features that fall under SDAIA scope per plan 39 §2:

| Feature | Phase | SDAIA tier |
|---|---|---|
| Voice-notes → text (Arabic STT) | Y1 (vendor) | Low-impact (transcription) |
| Internal support copilot | Y2 (vendor LLM) | Medium-impact |
| Customer churn signal (in-house) | Y2 | Low-impact (internal decision support) |
| Estimate suggestion (vendor + custom logic) | Y2 | High-impact (customer-facing) |
| Anomaly detection for usage abuse | Y2 | Medium-impact |
| Parts demand forecasting | Y3 | Medium-impact |
| Vision classification for photos | Y3 | Medium-impact |
| Auto-reply suggestions | Y3 | High-impact (customer-facing) |
| Predictive maintenance recommendations | Y3 | High-impact (customer-facing) |

High-impact = customer-facing decisions or recommendations → full 11-report cycle pre-launch.

## 10. Anti-patterns to avoid

- Treating SDAIA reports as paperwork rather than design discipline
- Filing once and forgetting (annual refresh is required)
- Letting non-Saudi-trained models slip without Saudi-context evaluation
- Skipping fairness evaluation because "model is small"
- Using customer data to train external general models (forbidden — plan 39 §6.1)
- Letting AI auto-act on irreversible operations
- Pasting customer PII into external LLMs (forbidden — plan 13)

## 11. Penalties and risk

SDAIA non-compliance can result in:
- Public censure
- Regulatory orders to halt features
- Reputational damage
- Loss of Vision-2030 program eligibility
- Customer trust erosion
- Insurance carrier ineligibility

We treat this as Tier-1 institutional discipline.

## 12. Owner

- **Operational lead.** Tech Lead (until CISO hired)
- **Accountable executive.** Founder
- **Filing coordination.** Compliance Officer (Y2 hire)
- **Stakeholder relationship.** Public Affairs Lead

## 13. KPIs

| KPI | Target |
|---|---|
| Pre-launch SDAIA cycle completion (high-impact features) | 100% |
| Annual SDAIA report refresh on time | 100% |
| SDAIA-relevant incidents | 0 |
| Fairness incidents reported by customers | 0 |
| Bias-evaluation pre-launch completion | 100% |
| Customer NPS impact of AI features | net positive |
| Internal audit findings on SDAIA framework | 0 critical |
| External audit (Y2+) opinion | unqualified |

## 14. Review cadence

- Quarterly: all 11 reports' status, any updates needed
- Annual: full re-baseline aligned with SDAIA guidance refreshes
- Per-feature: pre-launch full cycle
- Per-incident: report 01/05/08 addendum

## 15. References

- SDAIA AI Ethics Principles (canonical Arabic source)
- SDAIA AI Ethics reporting templates (this folder)
- Personal Data Protection Law (PDPL)
- NCA Essential Cybersecurity Controls (ECC)
- ISO/IEC 27001:2022
- ISO/IEC 23894:2023
- IEEE 7000-2021
- OECD AI Principles
