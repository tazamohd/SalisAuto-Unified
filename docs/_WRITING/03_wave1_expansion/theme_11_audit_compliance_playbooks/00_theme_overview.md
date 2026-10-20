# Theme 11 — Audit & Compliance Playbooks: Overview

## Executive Summary

SalisAuto operates inside a dense regulatory thicket: ZATCA Phase 2 (Saudi e-invoicing), ISO 27001 (information security), ISO 9001 (quality management), PCI DSS (payment cards), SOC 2 Type 2 (trust services), GDPR (EU personal data when serving multi-country tenants), Saudi PDPL (Personal Data Protection Law), and a growing library of customer security questionnaires from banks, insurers, and enterprise buyers. Each standard carries its own evidence requirements, its own auditor-preferred wording, its own portal, and its own cycle — but SalisAuto's underlying control set is unified. This theme codifies a single control framework that maps once and audits many: each Annex A control in ISO 27001 maps to PCI DSS requirements, SOC 2 criteria, GDPR articles, and customer-questionnaire questions, so evidence collected for one audit serves several. The theme covers eight standalone playbooks (ZATCA, ISO 27001, ISO 9001, PCI DSS, SOC 2, GDPR/PDPL, customer-questionnaire library, and an opportunities catalogue), each runnable by a compliance officer on Day 1. The audit lifecycle is treated as a continuous loop — planning, fieldwork, reporting, remediation, continuous monitoring — and an audit-prep maturity model is provided so SalisAuto can track its progression from reactive (audits trigger panic) to optimised (auditors are guests, evidence is continuous).

## Table of Contents

1. Why Per-Standard Playbooks
2. The SalisAuto Audit & Compliance Landscape
3. The Universal Audit Lifecycle
4. The Audit-Prep Maturity Model
5. The Unified Control Framework
6. Cross-Standard Mapping Tables
7. Roles & Responsibilities (RACI)
8. Evidence Architecture
9. Tooling & Automation
10. Year-Round Compliance Calendar
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why Per-Standard Playbooks

### 1.1 The Problem with Generic Compliance

A generic "compliance program" sounds tidy but breaks on contact with reality. Each standard has its own vocabulary, evidence format, and auditor expectations. PCI DSS wants quarterly ASV scans; SOC 2 wants a year-long observation window; ZATCA wants live API calls to a sandbox before production cutover; ISO 27001 wants Statement of Applicability documents; GDPR wants Records of Processing Activities and Data Protection Impact Assessments. A compliance officer faced with a generic "policy binder" cannot answer a ZATCA inspector's question about how QR codes were generated for August 2025 invoices — they need the ZATCA-specific playbook with the FATOORA portal walkthrough.

Per-standard playbooks solve this by giving each standard its own runnable artefact: an evidence checklist, a control narrative, a sample test, a portal walkthrough, a remediation guide for common findings, and a calendar. A new compliance hire can pick up the ZATCA playbook on Monday and have a defensible evidence pack on Friday.

### 1.2 The Counter-Risk of Silos

The risk of per-standard playbooks is silos — each standard becomes a separate kingdom with duplicate evidence collection, duplicate policy authoring, and contradictory wording. SalisAuto neutralises this with the unified control framework (Section 5): a single library of controls (CTRL-001 through CTRL-247) that maps to ISO 27001 Annex A, PCI DSS requirements, SOC 2 Trust Services Criteria, GDPR articles, and customer-questionnaire questions. Each playbook references the framework by control ID, so evidence is collected once and served many.

### 1.3 The Three Audiences

Every playbook in this theme serves three audiences:

- **The compliance officer** (Day 1 operator) — needs a checklist, a portal walkthrough, and a sample evidence pack.
- **The auditor** (external party) — needs control narratives, evidence linkage, and exception documentation.
- **The executive sponsor** (CEO, CFO, COO) — needs the cost, the risk, the timeline, and the certification value.

---

## 2. The SalisAuto Audit & Compliance Landscape

### 2.1 Active Standards

The standards SalisAuto is actively certified against, or actively preparing for, are:

| Standard | Status | Cycle | Owner | First Cert | Next Audit |
|----------|--------|-------|-------|-----------|-----------|
| ZATCA Phase 2 (KSA) | Certified | Annual | Tax/Finance | 2023 | Mar 2026 |
| ISO 9001:2015 | Certified | Annual surveillance, 3-yr recert | QMS Lead | 2023 | Jun 2026 |
| ISO 27001:2022 | In progress (Stage 2 done) | Annual surveillance, 3-yr recert | CISO | Q3 2026 target | Aug 2026 |
| SOC 2 Type 2 | In progress (gap assessment complete) | Annual | CISO | Q4 2026 target | Oct–Dec 2026 (observation) |
| PCI DSS SAQ A | Self-attested annually | Annual | CTO | 2024 | Sep 2026 |
| GDPR (EU tenants) | Operational | Continuous | DPO | n/a | Continuous |
| Saudi PDPL | Operational | Continuous | DPO | n/a | Continuous |
| Customer questionnaires | Library mode | Ad hoc | Sales Ops + CISO | 2024 | As requested |

### 2.2 Standards on the Horizon

Standards SalisAuto is monitoring but has not yet committed to:

- **TISAX** (Trusted Information Security Assessment Exchange) — automotive-industry information-security assessment used by OEMs and tier-1 suppliers; relevant if SalisAuto integrates with dealer/manufacturer systems.
- **NCA ECC** (National Cybersecurity Authority Essential Cybersecurity Controls) — Saudi-government-mandated cybersecurity baseline for critical sectors; relevant if a government tenant is acquired.
- **NIST CSF 2.0** — voluntary US framework increasingly requested by US insurance partners.
- **FedRAMP-equivalent (KSA)** — emerging Saudi government cloud accreditation programme.
- **ISO 14001** environmental management — relevant for ESG-driven enterprise tenants.

### 2.3 Standards Explicitly Out of Scope

To avoid scope creep, SalisAuto explicitly excludes:

- **HIPAA** — SalisAuto does not process US healthcare data.
- **FedRAMP** — SalisAuto does not sell to US federal agencies.
- **PCI DSS Level 1** — SalisAuto's card-data flow is tokenised through Stripe/PayPal; Level 1 is for direct card processors.

---

## 3. The Universal Audit Lifecycle

Every audit, regardless of standard, follows the same five-phase lifecycle. The vocabulary differs but the shape is identical.

### 3.1 Phase 1 — Planning (T-90 to T-60 days)

Planning is where audits succeed or fail. The compliance officer:

- Confirms scope (which entities, which systems, which geographies).
- Selects or confirms the auditor and signs the engagement letter.
- Reviews the control framework against current state — what has changed since last audit.
- Triggers the evidence collection workflow.
- Books the audit dates and blocks key stakeholder calendars.
- Notifies department heads of evidence requests they will receive.

Output: A planning memo with scope, schedule, evidence checklist, and stakeholder map.

### 3.2 Phase 2 — Fieldwork (T-30 to T-0)

Fieldwork is where the auditor actively reviews evidence, interviews staff, and tests controls. The compliance officer:

- Hosts the kick-off meeting (typically 60–90 minutes).
- Provides read-only access to evidence repositories (SharePoint, Confluence, or dedicated audit portal).
- Schedules control walkthroughs (developer screen-shares, finance walkthroughs, etc.).
- Logs every auditor request in a request tracker (PBC list — Provided By Client).
- Responds to follow-up questions within 24 hours.

Output: A request log with every auditor question and SalisAuto's response, plus all evidence provided.

### 3.3 Phase 3 — Reporting (T+0 to T+30)

The auditor drafts the report. The compliance officer:

- Reviews draft findings for factual accuracy (this is the only window to correct misunderstandings before publication).
- Drafts management responses to each finding.
- Negotiates classification of borderline findings (e.g., observation vs minor nonconformity).
- Reviews the final report with the executive sponsor before sign-off.

Output: Final audit report with findings, management responses, and any required remediation plans.

### 3.4 Phase 4 — Remediation (T+30 to T+180)

For findings classified as nonconformities, SalisAuto must remediate within the timeline specified by the auditor (typically 30, 90, or 180 days depending on severity). The compliance officer:

- Logs each finding into the corrective-action tracker.
- Assigns owners and due dates.
- Tracks weekly until closure.
- Collects evidence of remediation (screenshots, policy revisions, training records).
- Submits closure evidence to the auditor for sign-off.

Output: A closed-finding ledger with evidence packs.

### 3.5 Phase 5 — Continuous Monitoring (T+180 to next audit)

The mature program treats the year between audits as the real compliance work. The compliance officer:

- Runs monthly control checks against the framework.
- Maintains the evidence repository with rolling collection.
- Holds quarterly internal audits.
- Holds quarterly management review meetings.
- Reports control health to the executive sponsor.

Output: A continuously-fresh evidence repository so the next audit's planning phase is a low-effort confirmation rather than a panic.

---

## 4. The Audit-Prep Maturity Model

SalisAuto tracks its compliance maturity against a five-level model adapted from CMMI.

### 4.1 Level 1 — Reactive

Audits trigger panic. Evidence is collected in the weeks before the audit, often by extracting screenshots and logs in a frenzy. Findings are common (10–30 per audit). Remediation is rushed and often fails closure on the first attempt.

**Indicator:** "Audit week" is on everyone's calendar as a stressful event.

### 4.2 Level 2 — Repeatable

The same compliance officer runs the same checklist year after year. Evidence collection is manual but predictable. Findings drop to 5–15 per audit. Remediation closes within the auditor's timeline.

**Indicator:** Last year's evidence pack is reused as a template.

### 4.3 Level 3 — Defined

Per-standard playbooks exist (this theme). Evidence is mapped to controls. The control framework is documented. Cross-functional roles are clear. Findings drop to 2–10 per audit.

**Indicator:** A new compliance hire can run the playbook with two weeks of training.

### 4.4 Level 4 — Managed

Evidence collection is automated. Control health is monitored continuously. Quarterly internal audits identify findings before external auditors. Findings drop to 0–5 per audit, mostly observations.

**Indicator:** The compliance officer can answer any auditor question within minutes by querying the evidence repository.

### 4.5 Level 5 — Optimising

The compliance program drives business value: faster sales cycles (because customer questionnaires are answered in hours), lower insurance premiums, regulatory goodwill. Continuous improvement loops feed back into the control framework.

**Indicator:** Sales, not compliance, sees compliance as competitive advantage.

### 4.6 SalisAuto's Current Level

As of May 2026: **Level 3 (Defined)** with progression to Level 4 targeted by Q4 2026. ZATCA and ISO 9001 are at Level 4 (multiple cycles, automated evidence, near-zero findings). ISO 27001 and SOC 2 are at Level 3 (playbooks exist, first cycle in progress). PCI DSS is at Level 2.

---

## 5. The Unified Control Framework

### 5.1 Control Library Structure

SalisAuto maintains a single control library of 247 controls, each with:

- **Control ID** (CTRL-001 to CTRL-247).
- **Control statement** — what the control does in plain English.
- **Control owner** — who is accountable.
- **Control type** — preventive, detective, corrective.
- **Implementation evidence** — links to policies, configurations, screenshots, logs.
- **Test procedure** — how the control is tested (manual, automated, sampled).
- **Test frequency** — how often the control is tested.
- **Standard mappings** — which external standards this control satisfies.

### 5.2 Control Domain Catalogue

The 247 controls are organised into 14 domains:

| Domain | Control Count | Primary Owner |
|--------|---------------|---------------|
| Access control & identity | 28 | CISO |
| Cryptography & key management | 12 | CISO |
| Physical & environmental | 8 | Facilities |
| Operations security | 22 | DevOps |
| Communications security | 14 | DevOps |
| System acquisition & development | 18 | CTO |
| Supplier relationships | 11 | Procurement |
| Incident management | 9 | CISO |
| Business continuity | 7 | COO |
| Compliance | 14 | Compliance Officer |
| HR security | 15 | HR |
| Asset management | 13 | IT |
| Risk management | 16 | CRO |
| Data protection & privacy | 24 | DPO |
| Application security | 18 | CTO |
| Customer & financial controls | 18 | CFO |

### 5.3 Example Control

```
CTRL-014: Multi-factor authentication for administrative access
Owner: CISO
Type: Preventive
Statement: All administrative accounts (system_admin, garage_owner, finance_manager
roles) must authenticate using two factors: password + TOTP.
Implementation: Passport.js + speakeasy TOTP. Enforced in middleware
require2FA() on all /admin/* routes.
Test: Sample 25 administrative accounts. Verify TOTP is configured and last
used within 30 days. Attempt login without TOTP and confirm rejection.
Frequency: Quarterly.
Standards: ISO 27001 A.9.4.2, PCI DSS 8.3, SOC 2 CC6.1, NIST 800-53 IA-2(1).
Evidence:
  - Policy: /policies/access-control.md
  - Configuration: /config/auth/2fa-enforcement.json
  - Test report: /audits/2026-Q1/CTRL-014-test.pdf
```

---

## 6. Cross-Standard Mapping Tables

### 6.1 Authentication Controls — Cross-Reference

| Control | ISO 27001 | PCI DSS | SOC 2 | GDPR | CSA CAIQ |
|---------|-----------|---------|-------|------|----------|
| Password policy | A.9.4.3 | 8.2.3–8.2.6 | CC6.1 | Art 32 | IAM-08 |
| MFA | A.9.4.2 | 8.3 | CC6.1 | Art 32 | IAM-04 |
| Session management | A.9.4.2 | 8.1.8 | CC6.1 | Art 32 | IAM-12 |
| Account lockout | A.9.4.2 | 8.1.6 | CC6.1 | — | IAM-09 |
| Privileged access | A.9.2.3 | 7.1 | CC6.3 | Art 32 | IAM-05 |

### 6.2 Logging & Monitoring — Cross-Reference

| Control | ISO 27001 | PCI DSS | SOC 2 | GDPR |
|---------|-----------|---------|-------|------|
| Audit log of access | A.12.4.1 | 10.2 | CC7.2 | Art 30 |
| Log integrity | A.12.4.2 | 10.5 | CC7.2 | — |
| Time synchronization | A.12.4.4 | 10.4 | CC7.2 | — |
| Log review | A.12.4.1 | 10.6 | CC7.2 | Art 32 |
| Retention | A.18.1.3 | 10.7 | CC7.2 | Art 5 |

---

## 7. Roles & Responsibilities (RACI)

| Activity | CEO | CFO | CTO | CISO | DPO | Compliance Officer | Auditor |
|----------|-----|-----|-----|------|-----|--------------------|---------|
| Standard selection | A | C | C | R | C | R | I |
| Scope definition | A | C | C | R | C | R | C |
| Evidence collection | I | C | C | A | C | R | I |
| Auditor liaison | I | I | C | C | C | R | A |
| Finding remediation | I | I | R | R | R | A | I |
| Management review | A | R | R | R | R | R | I |

R = Responsible, A = Accountable, C = Consulted, I = Informed.

---

## 8. Evidence Architecture

### 8.1 The Evidence Repository

A dedicated Confluence space, `/wiki/compliance/`, holds:

- One page per control (CTRL-001 through CTRL-247).
- One page per standard with the mapping to controls.
- One page per audit (planning, fieldwork, reporting, remediation).
- One page per finding with remediation tracker.

Read access: compliance officer, CISO, CFO. Write access: compliance officer and named delegates.

### 8.2 Evidence Types

Auditors accept four evidence types:

- **Inquiry** — interviews (lowest reliability).
- **Observation** — auditor watches a process being performed.
- **Inspection** — auditor reviews documents, screenshots, configurations.
- **Re-performance** — auditor independently re-runs the control (highest reliability).

Most evidence is **inspection**. SalisAuto reaches for **re-performance** where possible — e.g., providing the auditor read-only DB access so they can run their own SELECT against `action_history`.

### 8.3 Evidence Lifecycle

Each evidence item has a lifecycle: Drafted → Reviewed → Approved → Archived → Expired. Retention is 7 years for financial-control evidence (ZATCA), 3 years for ISO 27001, 3 years for SOC 2, indefinite for GDPR ROPA.

---

## 9. Tooling & Automation

The compliance toolchain:

- **Drata** (or equivalent — Vanta, Secureframe) for SOC 2 / ISO 27001 evidence automation.
- **OneTrust** for GDPR ROPA, consent records, DSR fulfilment.
- **JIRA** for finding remediation tracking.
- **Confluence** for the evidence repository.
- **Snyk / GitHub Advanced Security** for vulnerability management evidence.
- **AWS Config + CloudTrail** for infrastructure-control evidence.
- **PagerDuty** for incident-management evidence.
- **FATOORA portal** for ZATCA submissions.

---

## 10. Year-Round Compliance Calendar

| Month | Activity |
|-------|----------|
| Jan | Annual policy review; GDPR ROPA update; ASV scan |
| Feb | ISO 27001 quarterly internal audit |
| Mar | ZATCA annual audit; ASV scan |
| Apr | ISO 9001 surveillance audit prep |
| May | ISO 9001 surveillance audit; ASV scan |
| Jun | SOC 2 observation window kickoff; ISO 27001 quarterly internal audit |
| Jul | Penetration test (annual) |
| Aug | ISO 27001 recertification audit; ASV scan |
| Sep | PCI DSS SAQ submission |
| Oct | SOC 2 fieldwork; ISO 27001 quarterly internal audit |
| Nov | SOC 2 fieldwork concludes; ASV scan |
| Dec | Year-end management review; SOC 2 report received; ISO 27001 quarterly internal audit |

---

## 11. Use Cases

### 11.1 New Enterprise Tenant Requesting SOC 2 Report

A Saudi bank tenant requests the SalisAuto SOC 2 Type 2 report before signing. The compliance officer pulls the latest report from the evidence repository, redacts customer-specific details, sends under an NDA, and follows up with the customer-questionnaire library to pre-answer the bank's vendor-risk questionnaire. Time to close: 3 days vs 3 weeks without the playbook.

### 11.2 ZATCA Inspector Surprise Visit

A ZATCA inspector visits a tenant garage and asks for sample e-invoices from August 2025 with full QR code validation. The compliance officer pulls the ZATCA evidence pack, generates the sample-invoice harness output, and demonstrates the FATOORA portal submission. Time to close: 2 hours.

### 11.3 ISO 27001 Stage 2 Audit

The certification body arrives for Stage 2. The compliance officer hosts the kick-off meeting using the ISO 27001 playbook's agenda template, provides Confluence read-only access, and walks the auditor through the Statement of Applicability. 8 controls are sampled deeply; 4 nonconformities are raised (3 minor, 1 observation). All 4 are remediated within 60 days.

### 11.4 Insurance Underwriter Questionnaire

A cyber-insurance underwriter sends a 200-question questionnaire. The compliance officer pulls 187 pre-answered responses from the questionnaire library, drafts 13 new ones, and submits in 2 days vs the typical 2 weeks. Premium reduced by 12% based on documented controls.

### 11.5 PCI DSS Scope Reduction Decision

The CFO asks whether SalisAuto can move from SAQ A-EP to SAQ A by changing how Stripe Elements are embedded. The compliance officer pulls the PCI DSS playbook, walks the CFO through the scope-reduction diagram, recommends the iframe approach, and submits the SAQ A the following quarter — saving 80 engineering hours and reducing the scope by 75%.

---

## 12. Related Topics

- Theme 01: Saudi Regulatory (ZATCA upstream).
- Theme 04: AI/ML Ops Governance (model-risk audits).
- Theme 10: Risk Management (risk register feeds compliance).
- Theme 12: DR/BCP Tabletop (BCP evidence for ISO 27001 A.17).
- Theme 13: Hardware Infrastructure (physical-security evidence).
- Theme 17: Founder/Executive (board-level compliance reporting).

## 13. Sources

- `_TOPIC_FULL/12_security_and_hardening.md`
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`
- `_TOPIC_FULL/25_project_history_and_governance.md`
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md`
- `_ORGANIZED/security_compliance/security_audit_and_hardening.md`
- `_ORGANIZED/security_compliance/compliance_flows_and_guide.md`
- ISO/IEC 27001:2022 (BSI publication)
- PCI DSS v4.0 (PCI SSC, March 2022)
- AICPA TSP Section 100 (2017 with 2022 revisions)
- GDPR (Regulation EU 2016/679)
- Saudi PDPL Implementing Regulations (September 2023)

## 14. Audiences

- Compliance officer (primary)
- CISO, DPO, CFO (sponsors)
- Executive team (governance)
- External auditors (recipients)
- Sales operations (customer-questionnaire reuse)
