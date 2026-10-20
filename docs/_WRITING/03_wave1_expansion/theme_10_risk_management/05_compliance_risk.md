# Compliance Risk Deep Dive

**Document type:** Risk category deep dive — Compliance
**Audience:** Board, Audit Committee, CEO, Compliance Lead (founder, acting), External legal counsel, Saudi regulators (PDPL, NCA, SDAIA, ZATCA)
**Status:** v1.0 — May 2026
**Owner:** Founder (acting Compliance Lead) → Compliance Lead hire Q2 2027
**Review cadence:** Monthly compliance review, quarterly Audit Committee, annual compliance attestation

---

## Executive Summary

Compliance risk for SalisAuto is concentrated across four primary Saudi regulatory regimes (ZATCA e-invoicing & VAT, PDPL personal data protection, NCA cybersecurity, SDAIA AI ethics) plus secondary obligations (MOC commercial law, MoMRAH municipal licensing, MHRSD labour law, GOSI social insurance, ZATCA Zakat & corporate income tax). The company's stated risk appetite for compliance is "Very Low" — zero tolerance for High-rated findings. Regulatory-change monitoring is currently informal (founder + external counsel reading announcements) and must be formalised before the second compliance hire. Government-affairs and lobbying activity is limited but growing as SalisAuto pursues Vision-2030 alignment narratives and Saudi government tender bids. The annual compliance audit calendar covers 11 distinct attestation, filing, or audit cycles. Compliance KPIs roll up into a single Compliance Health Index reported monthly to founder and quarterly to Audit Committee. The headline risk is COM-001 (PDPL non-compliance leading to enforcement) with residual score 4×5=20, currently in active mitigation including external PDPL gap assessment commissioned for Q3 2026. The compliance maturity roadmap targets ISO 27001 certification Q2 2028, formal SDAIA AI Ethics Self-Assessment annually starting Q4 2026, and a dedicated Compliance Lead hire by Q2 2027.

---

## Table of Contents

1. Compliance Risk Landscape
2. Compliance Risk Register
3. Regulatory-Change Monitoring
4. Lobbying & Government Affairs
5. Compliance Audit Calendar
6. PDPL Compliance Posture
7. ZATCA Compliance Posture
8. NCA ECC Compliance Posture
9. SDAIA AI Ethics Compliance Posture
10. Compliance KPI Dashboard
11. Use Cases
12. Related Topics
13. Sources & References
14. Audiences

---

## 1. Compliance Risk Landscape

SalisAuto operates at the intersection of four regulatory regimes, each with independent authority, enforcement mechanism, and update cadence. Aggregate compliance burden is high relative to company size but the burden is rational — every regime reflects a real public-policy concern (tax integrity, personal data, cybersecurity, AI ethics) and the company's serious engagement with each is itself a competitive advantage in procurement.

### 1.1 Primary regulators

| Regulator | Domain | Statutory authority | Enforcement |
|---|---|---|---|
| ZATCA | Tax (VAT, Zakat, CIT, withholding), e-invoicing | Royal decrees, ZATCA regulations | Audits, fines, criminal referral |
| SDAIA / NDMO | Data governance, AI ethics | PDPL & implementing regs | Fines (SAR 5M max), corrective orders, criminal |
| NCA | Cybersecurity | NCA controls (ECC, CCC, OTCC) | Mandatory controls, audits, regulatory cooperation |
| SDAIA | AI ethics | AI Ethics Principles v2.0 | Voluntary now, mandatory provisions emerging |

### 1.2 Secondary regulators

| Regulator | Domain | Activity |
|---|---|---|
| MOC (Ministry of Commerce) | Commercial registration, e-commerce | Annual CR renewal, e-commerce regulations |
| MoMRAH | Municipal licensing | Office, branch licensing |
| MHRSD | Labour | Saudization, contracts, working hours, end-of-service |
| GOSI | Social insurance | Monthly contributions, calculations |
| CMA (Capital Market Authority) | Securities (when fundraising) | Triggered if regulated capital raising |
| SAMA | Financial services | Triggered if expanded into fintech |
| MCIT | ICT and telecom | Some AI/SaaS implications |
| MOI | Identity / Absher | API integration governance |

---

## 2. Compliance Risk Register

| Risk ID | Title | L | I | R | Status |
|---|---|---|---|---|---|
| COM-001 | PDPL non-compliance leading to enforcement | 4 | 5 | 20 | Mitigating |
| COM-002 | ZATCA e-invoicing breach causing customer fines | 2 | 5 | 10 | Mitigating |
| COM-003 | NCA ECC non-conformance blocking gov tenders | 3 | 4 | 12 | Mitigating |
| COM-004 | SDAIA AI ethics breach (cultural offence at scale) | 2 | 5 | 10 | Mitigating |
| COM-005 | Saudization (Nitaqat) status downgrade | 3 | 3 | 9 | Mitigating |
| COM-006 | Late VAT filing | 1 | 3 | 3 | Closed (calendar + reminders) |
| COM-007 | GOSI miscalculation | 2 | 3 | 6 | Closed (external bureau) |
| COM-008 | Withholding-tax error on USD vendor payments | 3 | 3 | 9 | Mitigating |
| COM-009 | Commercial-registration lapse | 1 | 4 | 4 | Closed (calendar) |
| COM-010 | Customer-data jurisdiction error (Saudi data leaving KSA) | 3 | 4 | 12 | Mitigating |
| COM-011 | Cross-border data-transfer non-compliance | 3 | 4 | 12 | Mitigating |
| COM-012 | Marketing claim unsubstantiated under MOC e-commerce regs | 2 | 3 | 6 | Open |

---

## 3. Regulatory-Change Monitoring

### 3.1 Monitoring architecture

Regulatory-change monitoring is the systematic detection, assessment, and response to changes in applicable law and regulation. SalisAuto's three-layer architecture:

**Layer 1 — Source monitoring.** Subscriptions and feeds:
- ZATCA developer announcements (RSS + email)
- SDAIA newsroom (weekly review)
- NCA publications (monthly review)
- Saudi Gazette + Argaam regulatory section (daily Google Alerts)
- External legal counsel monthly digest
- IAPP (PDPL international community) newsletters

**Layer 2 — Assessment.** New regulatory items reviewed within 5 business days against:
- Does it apply to SalisAuto? (jurisdiction, sector, size)
- What is the effective date?
- What is the impact rating?
- Who owns the response?

**Layer 3 — Response.** Tracked in Notion "Regulatory Calendar" database with status (Identified / Assessing / Implementing / Implemented). Material changes (impact rating High+) reported to Audit Committee.

### 3.2 Top monitored regulatory developments (May 2026)

| Item | Source | Status | Impact | Action |
|---|---|---|---|---|
| PDPL implementing regulations v2 (rumored 2026) | SDAIA | Identified | High | External counsel watch |
| ZATCA e-invoicing Phase-2 Wave 9 onboarding | ZATCA | Implementing | High | Customer enablement programme |
| NCA cloud cybersecurity controls update | NCA | Identified | Medium | Quarterly review |
| SDAIA AI Ethics formal certification programme | SDAIA | Identified | High | Pursue voluntary cert |
| Cross-border data transfer regs amendment | SDAIA | Identified | High | Architecture review for OpenAI |
| Saudization tier review (Nitaqat) | MHRSD | Implementing | Medium | Annual review |

### 3.3 Regulatory-change response SLA

| Impact rating | Assessment SLA | Implementation SLA |
|---|---|---|
| Critical | 24 hours | Per statutory date |
| High | 5 business days | Per statutory date, no earlier than 90 days notice |
| Medium | 10 business days | 6 months |
| Low | 30 business days | 12 months |

---

## 4. Lobbying & Government Affairs

### 4.1 Government-affairs strategy

SalisAuto's government-affairs activity is limited but deliberately growing. The current posture is "engaged citizen" rather than "lobbying" — participation in industry consultations, alignment of public communications with Vision 2030, and direct relationship-building with relevant ministry officials.

### 4.2 Engagement channels

| Channel | Purpose | Cadence | Owner |
|---|---|---|---|
| SDAIA AI Ethics consultation | Voice on AI policy | Per call for comment | Founder |
| Saudi Automotive Association | Industry voice | Quarterly meetings | Founder |
| ZATCA industry developer forum | Tax-tech feedback | Per session | Founder + Sr Eng |
| Saudi National Investment Strategy events | Visibility | 2–4 events/year | Founder |
| Local Chamber of Commerce | Business community | Monthly | Founder |
| Saudi Venture Capital Company | Capital alignment | As triggered | Founder |

### 4.3 Boundaries

SalisAuto explicitly does NOT:
- Make political donations (illegal under Saudi law)
- Engage external lobbying firms
- Take public positions on contested political questions
- Participate in any activity that could be construed as influence peddling

### 4.4 Lobbying-equivalent risks

Even without formal lobbying, SalisAuto carries reputational and compliance risk through:
- Founder public statements on regulatory matters
- Sponsorships and event participation
- "Partnership" announcements with government entities
- Use of Vision 2030 branding without alignment to actual policy

Mitigation: all public references to government, Vision 2030, or specific officials reviewed by external counsel before publication.

---

## 5. Compliance Audit Calendar

The annual compliance calendar consolidates 11 cycles:

| # | Filing / audit | Frequency | Owner | Q1 | Q2 | Q3 | Q4 |
|---|---|---|---|:---:|:---:|:---:|:---:|
| 1 | VAT filing | Monthly | External CPA | M | M | M | M |
| 2 | Withholding tax | Monthly | External CPA | M | M | M | M |
| 3 | GOSI contributions | Monthly | Payroll bureau | M | M | M | M |
| 4 | Zakat / CIT annual filing | Annual | External CPA | | X | | |
| 5 | Annual financial audit | Annual | External Big-4 affil. | | | X | |
| 6 | Commercial registration renewal | Annual | Founder | | | | X |
| 7 | Saudization (Nitaqat) review | Annual | People Ops | | X | | |
| 8 | PDPL DPIA refresh | Annual | Compliance | X | | | |
| 9 | NCA ECC self-assessment | Annual | Compliance | | | X | |
| 10 | SDAIA AI Ethics self-assessment | Annual | Founder | | | | X |
| 11 | External penetration test | Annual | Compliance | | | X | |

### 5.1 Calendar enforcement

- All cycles tracked in Notion Compliance Calendar with statutory and target dates
- Automated reminders at T-30, T-14, T-7, T-1 days
- Each cycle has a designated owner and a designated approver
- Late-filing risk reviewed monthly by founder

---

## 6. PDPL Compliance Posture

### 6.1 PDPL applicability

SalisAuto processes personal data of: (a) customer staff (technicians, advisors, owners), (b) end consumers (vehicle owners), (c) prospects (lead data), (d) employees. As both Data Controller (for customer staff and employees) and Data Processor (for end-consumer data on behalf of dealer customers), SalisAuto is subject to PDPL in full.

### 6.2 PDPL compliance status (May 2026)

| PDPL Article | Requirement | Status | Gap |
|---|---|---|---|
| Art 4 — Lawful basis | Lawful basis documented per processing | Partial | Document remaining edge cases |
| Art 7 — Data minimization | Collect only necessary data | OK | — |
| Art 8 — Accuracy | Mechanisms to maintain accuracy | OK | — |
| Art 11 — Privacy notice | Provide notice to data subjects | OK | — |
| Art 12 — Consent | Consent mechanism, withdrawal | OK | — |
| Art 18 — Data subject rights | Access, correction, deletion, portability | Partial | Portability not implemented |
| Art 20 — Breach notification | 72-hour notification | Documented | Not yet exercised |
| Art 25 — Cross-border transfer | Adequate protections | Partial | OpenAI transfer mechanism |
| Art 30 — Data Protection Officer | DPO required if certain criteria | Optional now | Founder acts as DPO |
| Art 31 — Records of processing | Records maintained | OK | — |
| Art 33 — DPIA | Required for high-risk | OK | Annual refresh |

### 6.3 OpenAI cross-border transfer mitigation

The OpenAI integration involves transfer of customer data outside KSA. Mitigations:
- Contractual Data Processing Agreement with OpenAI (signed)
- Adequate-protection assessment documented
- Customer prompts contain minimum-necessary PII
- Customer consent obtained at onboarding for AI feature usage
- Architecture migration to Azure OpenAI (KSA region planned) under evaluation

### 6.4 PDPL gap-assessment commissioning

External PDPL specialist engaged Q3 2026 to perform formal gap assessment against current state. Cost: SAR 65K. Deliverables: detailed gap report, remediation roadmap, sample DPIA refresh, board attestation.

---

## 7. ZATCA Compliance Posture

### 7.1 ZATCA obligations

| Obligation | Status |
|---|---|
| VAT registration | Active |
| Monthly VAT filing | Current |
| E-invoicing Phase-1 (generation) | Implemented |
| E-invoicing Phase-2 (integration) | Implemented for SalisAuto + customers |
| Zakat / CIT calculation | Annual via external CPA |
| Withholding tax on USD payments | Compliant via external CPA |

### 7.2 E-invoicing customer enablement

SalisAuto's customers must comply with ZATCA Phase-2 (FATOORA integration). SalisAuto's product is the compliance vehicle. Risk: a customer non-compliance issue caused by a SalisAuto product defect would expose SalisAuto to indirect regulatory consequences and reputational damage.

Mitigations:
- Pre-release regression test against FATOORA sandbox
- ZATCA-published test cases run on every release
- Phase-2 Wave onboarding tracker for customers
- ZATCA developer forum participation

### 7.3 Withholding-tax risk (COM-008)

Saudi withholding tax applies to most USD payments to non-resident vendors at 5%–20% depending on service category. SalisAuto's external CPA calculates and remits withholding on USD vendor payments (OpenAI, AWS, etc.). Risk: misclassification of service type leading to incorrect withholding rate. Mitigation: external CPA reviews vendor classification annually; rates documented in tax memo.

---

## 8. NCA ECC Compliance Posture

(Detailed in Theme 10 #01 Cybersecurity Risk, Section 8.)

Summary: Current ECC maturity is Level 2 (out of 5). Target Level 3 by end-2026. 13 specific gaps identified for closure including formal vulnerability management programme, SIEM deployment, formal cyber resilience plan.

---

## 9. SDAIA AI Ethics Compliance Posture

### 9.1 SDAIA AI Ethics Principles

SDAIA published seven AI Ethics Principles, mapped to SalisAuto practice:

| Principle | SalisAuto practice | Maturity |
|---|---|---|
| 1 — Fairness | Cultural-content filter, bias monitoring, non-discrimination | L2 |
| 2 — Privacy & Security | PDPL alignment, encryption, RBAC | L3 |
| 3 — Humanity | Human-in-the-loop for all customer-affecting decisions | L3 |
| 4 — Social & Environmental Benefit | Vision 2030 alignment, no harmful use cases | L3 |
| 5 — Reliability & Safety | Testing, monitoring, fallback paths | L2 |
| 6 — Transparency & Explainability | AI-output labelling, explainability for safety-critical | L2 |
| 7 — Accountability | Audit logs, incident reporting, governance | L3 |

### 9.2 SDAIA AI Ethics Self-Assessment

Annual self-assessment from Q4 2026 forward. Components:
- Use-case inventory
- Risk classification per use case
- Control evidence per principle
- Incident history
- External advisor attestation (optional, planned starting 2027)

---

## 10. Compliance KPI Dashboard

### 10.1 Compliance Health Index (monthly)

| KPI | Definition | Target | May 2026 |
|---|---|---|---|
| Filings on time | % of statutory filings on time | 100% | 100% |
| Filings within target | % of filings within internal target | 100% | 96% |
| Open audit findings | Count of open findings by severity | 0 High | 0 High, 2 Med |
| Regulatory changes assessed | % within SLA | 100% | 100% |
| PDPL DSR response time | Mean days | < 15 | 11 |
| Cross-border data transfer reviews | % current | 100% | 90% |
| Compliance training completion | % staff | 100% | 92% |
| External counsel hours used | YTD budget | < SAR 120K | SAR 38K |
| Vendor compliance assessments | Tier-1 vendors current | 100% | 100% |
| Compliance Health Index | Composite | > 90 | 93 |

### 10.2 Compliance Health Index thresholds

| Index | Status | Action |
|---|---|---|
| 95–100 | Excellent | Maintain |
| 90–94 | Strong | Continue |
| 80–89 | Adequate | Identify weakest, focus |
| < 80 | Concerning | Audit Committee escalation |

---

## 11. Use Cases

### Use Case 1 — Quarterly compliance review
Compliance Lead (founder) assembles dashboard → reviews open findings, regulatory changes, training status, KPI trends → Audit Committee 30-min review → decisions captured.

### Use Case 2 — New regulation identified (cross-border data transfer amendment)
Source: SDAIA newsroom post → assessed within 5 days → High impact identified → external counsel briefing → architecture review for OpenAI transfer → remediation plan → status reported to Audit Committee.

### Use Case 3 — Data Subject Request handling
Customer requests data deletion → routed to founder via in-app form → identity verified → scope confirmed → deletion executed within 30 days → confirmation issued → record retained per Article 31.

### Use Case 4 — PDPL data breach hypothetical
Breach identified → 72h clock starts → external counsel engaged within 4h → SDAIA notification drafted within 24h → submitted within 72h → customer notifications within 7 days per assessment → public communication coordinated.

### Use Case 5 — Annual SDAIA AI Ethics self-assessment
Q4 cycle activated → use-case inventory refreshed → control evidence assembled → external advisor review → submission → distributed in marketing materials → competitive advantage in tenders.

---

## 12. Related Topics

- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` — ZATCA detail
- `_ORGANIZED/security_compliance/compliance_flows_and_guide.md` — flow detail
- `theme_01_saudi_regulatory/*` — regulatory deep dives
- `theme_10_risk_management/01_cybersecurity_risk.md` — NCA ECC detail
- `theme_10_risk_management/07_ai_model_risk.md` — AI / SDAIA detail
- `theme_11_audit_compliance_playbooks/*` — playbooks

---

## 13. Sources & References

- Saudi Personal Data Protection Law (PDPL) — Royal Decree M/19 of 1443H
- Saudi PDPL Implementing Regulations 2024
- ZATCA E-Invoicing Resolution + technical specifications
- NCA Essential Cybersecurity Controls (ECC-1:2018)
- NCA Cloud Cybersecurity Controls (CCC-1:2020)
- SDAIA AI Ethics Principles v2.0
- Saudi Tax Law (Royal Decree M/113)
- MHRSD Labour Law (Royal Decree M/51) and Nitaqat regulations

---

## 14. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 2 (register), 10 (KPIs) | Approve risk responses |
| Compliance Lead | All | Operate the programme |
| External legal counsel | 3 (change monitoring), 6 (PDPL) | Advisory |
| External CPA | 5 (calendar), 7 (ZATCA) | Operating |
| Saudi regulators (PDPL, NCA, SDAIA, ZATCA) | 6, 7, 8, 9 | Compliance evidence |
| Customers (enterprise) | 6, 7, 9 | Procurement evidence |
| Investors | 10 (KPIs) | Due-diligence |
| External auditor | 5, 10 | Audit input |

---

*End of Compliance Risk Deep Dive.*
