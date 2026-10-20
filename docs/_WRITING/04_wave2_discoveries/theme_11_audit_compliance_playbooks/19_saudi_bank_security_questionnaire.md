# Saudi Bank Security Questionnaire Response Library — SalisAuto / SLIS-GMS

## Executive Summary
Saudi banks have, in practice, the most demanding vendor-security due diligence in the KSA market. Driven by SAMA Cyber Security Framework (CSF) obligations, banks issue lengthy security questionnaires that combine local regulatory specifics (NCA ECC, SAMA CSF, PDPL, ZATCA, Saudization context) with international frameworks (ISO 27001, NIST). SalisAuto serves bank corporate-fleet relationships and aspires to broader bank-customer footprints; a maintained Saudi-bank questionnaire response library shortens onboarding from months to weeks and signals operating maturity. This document defines the library: question coverage, mapping to existing frameworks, response standards specific to KSA banks, governance, and the workflow that delivers a complete response within 1-2 weeks for new submissions and 3-5 days for refreshes.

## Table of Contents
1. KSA Bank Vendor-Security Context
2. Common Question Patterns
3. Library Structure and Coverage
4. Mapping to Frameworks
5. Response Standards
6. Governance and Workflow
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. KSA Bank Vendor-Security Context
KSA banks operate under SAMA's Cyber Security Framework, which assigns Third-Party Risk Management explicit board-level responsibility. Each bank implements TPRM differently, leading to bespoke but overlapping vendor questionnaires.

**Drivers behind the questionnaire scope.**
- SAMA CSF section on third-party risk management
- NCA ECC supplier-management controls (1-4)
- PDPL processor obligations
- Bank's internal ORM framework
- Card scheme requirements (PCI-DSS where in scope)
- SWIFT CSP (where in scope)
- Audit committee expectations

**Common bank vendor-questionnaire scope (illustrative).**
- 200-400 questions across security, BCM, privacy, compliance
- Site visit and walkthrough expected for higher-risk relationships
- Annual reassessment with delta-questionnaires
- Right-to-audit clauses in contracts
- Right-to-onsite-review

**Why ours is harder than international.**
- Combines KSA-specific frameworks (NCA, SAMA, PDPL) with international (ISO, NIST)
- Arabic-language expectations in some banks
- KSA data residency requirements affecting cloud answers
- Saudization questions affecting personnel
- Government-engagement / sanctions-screening expectations

```
KSA BANK QUESTIONNAIRE STRUCTURE (typical)

Section A — Vendor profile (20-40 Q)
Section B — Governance & Risk (30-50 Q)
Section C — Information Security (60-100 Q)
Section D — BCM & DR (30-50 Q)
Section E — Data Privacy / PDPL (20-40 Q)
Section F — Compliance & Audit (15-30 Q)
Section G — Operations & Personnel (20-40 Q)
Section H — Specific to engagement (varies)
Total typically 200-400 questions
```

## 2. Common Question Patterns
Across banks we see recurring patterns. The library answers these generically; bank-specific overlays adapted as needed.

**Recurring areas.**
- ISO 27001 certification status and scope
- NCA ECC self-assessment status
- SAMA-CSF maturity (vendors are not directly bound but expected to meet aligned controls)
- Data center locations and KSA residency
- Encryption standards
- IAM architecture, MFA coverage, privileged access management
- Logging and SIEM coverage
- Incident response playbooks and SLA
- BCM RTO / RPO per service line
- Third-party / sub-processor inventory
- Saudization percentages
- Sanctions screening processes
- Anti-bribery / anti-money-laundering posture
- Audit rights and frequency

**Bank-specific overlays often request.**
- Specific tooling names (sometimes not shared in tier 1)
- Source-code escrow (typically NA for service businesses)
- Personnel screening detail
- Physical inspection rights
- Specific RTO / RPO commitments

## 3. Library Structure and Coverage
Library structure mirrors CAIQ / SIG Lite / HECVAT patterns plus KSA-specific extensions.

**Per question record.**
- Question text (often bank-specific phrasing; library deduplicates conceptually)
- Standard answer
- Narrative
- Evidence references
- Cross-framework tags (ISO, NCA ECC, SAMA CSF, PDPL, NIST)
- Confidentiality tier
- KSA-language version of answer (Arabic) where applicable

**Coverage targets.**
- Top 200 most-asked KSA bank questions: written, reviewed, KSA-language ready
- Bank-specific overlays maintained as bank-specific addenda
- Quarterly review with KSA-focused legal / compliance partner

**Bilingual readiness.** Arabic-language responses prepared for banks that require them or where Arabic copy will accelerate review.

```
LIBRARY COVERAGE STAGE

Stage 1 — Core 200 (English, Arabic) — DONE
Stage 2 — Bank-specific overlays for top 5 customer banks — IN PROGRESS
Stage 3 — Quarterly refresh discipline — IN PROGRESS
Stage 4 — Site-visit briefing packs — PLANNED
```

## 4. Mapping to Frameworks
Mapping leverages our existing audit-prep evidence (ISO 27001, NCA ECC, SAMA-aligned controls).

| Bank Question Category | ISO 27001 | NCA ECC | SAMA CSF | NIST | PDPL |
|---|---|---|---|---|---|
| Governance | A.5 | 1-2 | 3.1 | ID.GV | — |
| HR Security | A.7 | 1-3 | 3.2 | PR.AT | Art. 27 |
| Asset Mgmt | A.8 | 2-3 | 3.3 | ID.AM | Art. 18 |
| Access Control | A.9 | 2-2 | 3.4 | PR.AC | Art. 19 |
| Crypto | A.10 | 2-7 | 3.5 | PR.DS | Art. 19 |
| Physical | A.11 | 2-6 | 3.6 | PR.AC | — |
| Ops Security | A.12 | 2-5 | 3.7 | PR.PT | — |
| Comms | A.13 | 2-8 | 3.7 | PR.PT | — |
| App Sec | A.14 | 2-10 | 3.8 | PR.IP | — |
| Supplier | A.15 | 1-4 | 3.9 | ID.SC | Art. 22 |
| Incident | A.16 | 2-13 | 3.10 | RS | Art. 28 |
| BCM | A.17 | 2-13 | 3.11 | RC | — |
| Compliance | A.18 | 2-9 | 3.12 | ID.GV | All |
| Privacy / PDPL | A.18 | 1-5 | 3.12 | ID.RM | All |
| Cyber Resilience | A.16, A.17 | 2-13 | 3.13 | RC | — |

## 5. Response Standards
Higher rigor than commercial CAIQ / SIG Lite because banks audit answers.

**Standards.**
1. Literal, evidence-backed answers.
2. Reference the specific KSA framework where applicable.
3. Quantitative where asked (e.g., MFA coverage percentage).
4. Provide attestation document IDs as evidence.
5. Honest gaps; show remediation plan with dates.
6. Arabic version reviewed by native-speaker compliance officer where included.

**Sample answer (English).**
> Q: Describe your data residency posture for KSA-resident data.
> A: Personal data of KSA residents processed by SalisAuto in support of the bank's services is hosted in KSA-resident cloud regions (AWS me-central-1). Backups are stored in the same KSA region. Cross-border replication is only to a designated secondary KSA region. No KSA-resident personal data is transferred outside KSA for processing without documented consent and SDAIA-recognized adequacy or contractual safeguards. Evidence: Data Residency Policy v2.0; cloud configuration attestation; ISO 27001 audit report A.18.

**Anti-patterns.**
- Marketing copy without specifics
- Mixing aspirational and current state
- Inconsistency with prior bank submissions
- Promising commitments without operating model behind them

## 6. Governance and Workflow
**Ownership.** CISO accountable. KSA Compliance Director jointly accountable for KSA-specific content. GRC Manager operational.

**Refresh cadence.**
- Quarterly: review across all questions; SME sign-off
- Annual: comprehensive review with KSA legal counsel
- Event-driven: regulatory changes (PDPL, ECC, SAMA CSF updates) trigger updates within 30 days
- Pre-submission: spot-check on outbound

**Inbound workflow.**
1. Intake (0-1 day): sales/RM relays request; GRC manager scopes; NDA confirmed; engage account manager + bank security contact
2. Mapping (1-3 days): map bank-specific questions to library
3. Assembly (3-7 days): library answers populated, gaps assigned to SMEs
4. SME review (7-10 days): domain SMEs validate
5. Compliance / Legal review (10-12 days): including KSA legal counsel
6. Delivery (12-14 days): secure channel; bank-specific format

**Site visits.** Some banks require post-questionnaire site visits or virtual walkthroughs. We maintain a briefing pack: facility tour, control demos, evidence walkthrough, SME availability.

```
INBOUND WORKFLOW (target SLA — new bank)

Day 0       Intake
Day 1-3     Mapping to library
Day 3-7     Assembly
Day 7-10    SME review
Day 10-12   Compliance + KSA Legal
Day 12-14   Delivery

Refresh (existing bank): 3-5 days
```

## 7. Three Use Cases

**Use Case 1: Tier-1 KSA Bank Onboarding.**
A tier-1 bank evaluates SalisAuto for a multi-year corporate-fleet contract. Sends 320-question questionnaire. Library answers 240; SMEs address 80. Site visit scheduled at week 3. Delivered at day 12; site visit at day 21. Bank security team rates favorably; deal advances. Cycle time prior to library: 8-10 weeks.

**Use Case 2: Annual Bank Reassessment.**
Existing bank customer issues 90-question delta questionnaire focused on PDPL alignment and recent control changes. Library current; updates to 12 questions reflecting recent control deployments. Delivered at 5 days. Renewal advances.

**Use Case 3: Sub-Contractor Pass-Through to Bank.**
SalisAuto's parts vendor is being assessed by our bank customer's TPRM under fourth-party rules. We mediate: provide our oversight evidence on this sub-processor (audit reports, contractual flow-down, monitoring). Library has the framework for sub-processor evidence; assembled in 4 days. Bank accepts; sub-processor relationship continues.

## Related Topics
- Theme 11 — SAMA CSF audit prep, NCA ECC audit prep, ISO 27001
- Theme 10 — Data privacy risk PDPL
- Theme 11 — CAIQ, SIG Lite, HECVAT libraries
- Sales — Bank-customer playbook

## Sources
- SAMA Cyber Security Framework
- NCA ECC framework
- KSA PDPL and Implementing Regulations
- ISO/IEC 27001:2022
- Internal: customer questionnaire history, evidence pack catalog

## Audiences
- Primary: CISO, KSA Compliance Director, GRC Manager
- Secondary: Sales engineering, relationship managers
- Tertiary: General Counsel, board (high-value bank relationships)
