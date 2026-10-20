# ISO/IEC 27001:2022 Audit Preparation Playbook

## Executive Summary

ISO/IEC 27001:2022 is the international standard for Information Security Management Systems (ISMS). SalisAuto is targeting Stage 2 certification by Q3 2026, with surveillance audits in Years 2 and 3 and recertification in Year 4. This playbook is the operational handbook for the ISO 27001 program: it walks through the ISMS scope, the Statement of Applicability (SoA) covering all 93 Annex A controls of the 2022 revision (down from 114 in the 2013 revision but with cross-walks for legacy mapping), the quarterly internal-audit cycle, the management-review agenda, the nonconformity-and-corrective-action process, and the certification-body selection criteria. The playbook ships with templates: SoA control inventory, internal-audit programme, management-review minutes, nonconformity log, and a control-evidence matrix. It also provides specific narrative starters for each of the four Annex A control themes (Organisational — 37 controls, People — 8 controls, Physical — 14 controls, Technological — 34 controls) so that the compliance officer can produce defensible evidence packages quickly. A compliance officer at SalisAuto can use this playbook to drive an end-to-end ISMS year — from January annual policy review through August certification audit through December management review — without external consulting support.

## Table of Contents

1. ISO 27001:2022 — What's New vs 2013
2. SalisAuto's ISMS Scope
3. Statement of Applicability (SoA) Template
4. The 93 Annex A Controls — Evidence by Control
5. Internal Audit Programme (Quarterly Cycle)
6. Management Review Meeting — Agenda & Minutes
7. Nonconformity & Corrective-Action Tracking
8. Risk Treatment Plan
9. Certification Body Selection
10. Stage 1 vs Stage 2 Audit
11. Surveillance Audit Cycle
12. Common Findings & Remediation
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. ISO 27001:2022 — What's New vs 2013

### 1.1 The Restructure

The 2022 revision restructures Annex A from 14 domains and 114 controls to 4 themes and 93 controls (with 11 new controls and several consolidations). The four themes are:

- **A.5 Organisational controls** (37 controls).
- **A.6 People controls** (8 controls).
- **A.7 Physical controls** (14 controls).
- **A.8 Technological controls** (34 controls).

### 1.2 The 11 New Controls

The 11 new 2022 controls reflect the cloud era:

| New Control | Theme | Subject |
|-------------|-------|---------|
| A.5.7 | Org | Threat intelligence |
| A.5.23 | Org | Information security for use of cloud services |
| A.5.30 | Org | ICT readiness for business continuity |
| A.7.4 | Physical | Physical security monitoring |
| A.8.9 | Tech | Configuration management |
| A.8.10 | Tech | Information deletion |
| A.8.11 | Tech | Data masking |
| A.8.12 | Tech | Data leakage prevention |
| A.8.16 | Tech | Monitoring activities |
| A.8.23 | Tech | Web filtering |
| A.8.28 | Tech | Secure coding |

### 1.3 Transition Window

Organisations certified against the 2013 revision had until October 2025 to transition. SalisAuto is on the 2022 revision from day one — no transition burden.

---

## 2. SalisAuto's ISMS Scope

### 2.1 Scope Statement

The ISMS covers:

> "The design, development, hosting, and operation of the SalisAuto Garage Management System (SLIS-GMS), a multi-tenant SaaS platform serving automotive service centres in the Kingdom of Saudi Arabia and selected GCC markets, including all supporting infrastructure on AWS (Middle East — Bahrain region), corporate IT systems, and the Riyadh head-office. The ISMS includes all employees and contractors with access to customer data."

### 2.2 Scope Boundaries

- **In scope:** Production SaaS platform, AWS Bahrain region, corporate IT (laptops, identity, email), Riyadh office, all 124 employees.
- **Out of scope:** SalisAuto's sister company (not yet certified), the marketing website (separately hosted, no customer data), personal devices used outside BYOD policy.

### 2.3 Interested Parties

ISO 27001 requires explicit identification of "interested parties":

| Party | Interest |
|-------|----------|
| Customers (tenant garages) | Data confidentiality, availability |
| Regulators (ZATCA, SDAIA, NCA) | Compliance with KSA laws |
| Investors | Risk-managed growth |
| Employees | Job security, training |
| Suppliers (AWS, Stripe, Twilio) | Security expectations |
| Insurers | Risk profile |
| Banks (lending) | Risk profile |

---

## 3. Statement of Applicability (SoA) Template

### 3.1 SoA Structure

The SoA is the central ISMS document. It lists every Annex A control with: applicability, implementation status, justification (or for excluded controls, justification for exclusion), and reference to evidence.

```markdown
# Statement of Applicability — SalisAuto SLIS-GMS
# Document ID: ISMS-SOA-001 | Version: 4.2 | Date: 2026-05-15
# Approved by: CISO | Reviewed by: CEO

## Annex A.5 — Organisational Controls

### A.5.1 Policies for information security
Applicable: YES
Status: Implemented
Justification: Foundational; SalisAuto maintains 17 policies under InfoSec Policy Framework.
Evidence:
  - Master Information Security Policy v3.4 (POL-001)
  - Annual policy review minutes 2026-01-12
  - All-staff acknowledgment records (124/124)
Control owner: CISO

### A.5.2 Information security roles and responsibilities
Applicable: YES
Status: Implemented
Justification: Roles defined in job descriptions and RACI matrix.
Evidence:
  - Org chart with ISMS roles overlaid
  - 24-role catalogue with ISMS responsibilities
  - CISO appointment letter
Control owner: HR + CISO

[... continues for all 93 controls ...]
```

### 3.2 Applicability Decisions

Of the 93 Annex A controls, SalisAuto's SoA marks 91 applicable and 2 not applicable:

- **A.7.5 Protecting against physical and environmental threats** — partial scope (covered by AWS), no SalisAuto physical data centre.
- **A.8.27 Secure system architecture and engineering principles** — applicable but reduced scope (no embedded/IoT/OT systems).

Strictly speaking, no Annex A control is required to be excluded; SalisAuto applies all 93 with scope notes.

---

## 4. The 93 Annex A Controls — Evidence by Control

### 4.1 Organisational Controls (A.5) — Selected Examples

| Control | SalisAuto Evidence |
|---------|---------------------|
| A.5.1 Policies | 17 policies, annual review minutes |
| A.5.2 Roles | RACI, job descriptions |
| A.5.7 Threat intelligence | Subscription to KSA-CERT advisories; quarterly intel review |
| A.5.8 InfoSec in project management | InfoSec gate in SDLC; CISO sign-off |
| A.5.9 Inventory of information and assets | Asset register in ServiceNow; quarterly reconciliation |
| A.5.10 Acceptable use | AUP signed by all staff |
| A.5.15 Access control | RBAC documentation, 2,500+ permissions |
| A.5.16 Identity management | Workday → Azure AD provisioning |
| A.5.17 Authentication information | Password policy, vault use |
| A.5.18 Access rights | Quarterly access review |
| A.5.19 InfoSec in supplier relationships | Vendor risk programme |
| A.5.20 Addressing InfoSec in supplier agreements | Standard MSA clauses |
| A.5.21 Managing InfoSec in ICT supply chain | SBOMs for critical components |
| A.5.22 Monitoring & review of supplier services | Annual supplier review |
| A.5.23 InfoSec for use of cloud services | AWS Shared Responsibility Matrix |
| A.5.24 InfoSec incident management planning | IR policy, runbooks |
| A.5.25 Assessment of InfoSec events | Triage process in PagerDuty |
| A.5.26 Response to InfoSec incidents | 5-phase IR process |
| A.5.27 Learning from incidents | Post-mortem template, KB |
| A.5.28 Collection of evidence | Forensic readiness procedure |
| A.5.29 InfoSec during disruption | BCP plan |
| A.5.30 ICT readiness for BC | BCP testing, RTO/RPO |
| A.5.31 Legal, statutory, regulatory and contractual req. | Compliance register |
| A.5.32 Intellectual property rights | License inventory |
| A.5.33 Protection of records | Records retention policy |
| A.5.34 Privacy and PII protection | GDPR/PDPL programme |
| A.5.35 Independent review of InfoSec | Internal audit, external |
| A.5.36 Compliance with policies, rules, standards | Compliance dashboard |
| A.5.37 Documented operating procedures | Runbook library |

### 4.2 People Controls (A.6) — All 8 Controls

| Control | SalisAuto Evidence |
|---------|---------------------|
| A.6.1 Screening | Background-check vendor; records on file |
| A.6.2 Terms & conditions of employment | Employment contract clauses |
| A.6.3 InfoSec awareness | Annual training, biannual role-specific, quarterly phishing |
| A.6.4 Disciplinary process | HR policy section 12; sanction matrix |
| A.6.5 Responsibilities after termination | Exit checklist; access revocation within 4h |
| A.6.6 Confidentiality agreements | NDA at onboarding |
| A.6.7 Remote working | Remote work policy; VPN-only access |
| A.6.8 InfoSec event reporting | Whistleblower channel; security@ email |

### 4.3 Physical Controls (A.7) — All 14 Controls

| Control | Evidence |
|---------|----------|
| A.7.1 Physical security perimeters | Office lease; security guard contract |
| A.7.2 Physical entry | Badge access logs |
| A.7.3 Securing offices, rooms and facilities | Server room locked (legacy minimal kit) |
| A.7.4 Physical security monitoring | CCTV; retention 30 days |
| A.7.5 Protecting against physical and environmental threats | Fire suppression, UPS |
| A.7.6 Working in secure areas | Visitor escort policy |
| A.7.7 Clear desk and clear screen | Quarterly walk-throughs |
| A.7.8 Equipment siting and protection | Asset placement guidelines |
| A.7.9 Security of assets off-premises | Laptop policy; tracking |
| A.7.10 Storage media | USB-disabled by GPO |
| A.7.11 Supporting utilities | UPS contract |
| A.7.12 Cabling security | Office wiring diagram |
| A.7.13 Equipment maintenance | Maintenance log |
| A.7.14 Secure disposal or re-use of equipment | NIST 800-88 wipe; certificates of destruction |

### 4.4 Technological Controls (A.8) — All 34 Controls

| Control | Evidence |
|---------|----------|
| A.8.1 User endpoint devices | MDM (Jamf, Intune) enrollment |
| A.8.2 Privileged access rights | PAM tool; just-in-time access |
| A.8.3 Information access restriction | RBAC config |
| A.8.4 Access to source code | GitHub branch protection; PR review |
| A.8.5 Secure authentication | 2FA enforced; SSO via Okta |
| A.8.6 Capacity management | CloudWatch dashboards |
| A.8.7 Protection against malware | EDR (CrowdStrike) on all endpoints |
| A.8.8 Management of technical vulnerabilities | Snyk + monthly patch report |
| A.8.9 Configuration management | Terraform; AWS Config rules |
| A.8.10 Information deletion | Data retention runbook; tested deletion |
| A.8.11 Data masking | Lower-env masking script |
| A.8.12 DLP | Email DLP rules; cloud DLP |
| A.8.13 Information backup | Daily incremental, weekly full, RPO 24h |
| A.8.14 Redundancy of information processing facilities | Multi-AZ deployment |
| A.8.15 Logging | CloudWatch Logs; immutable S3 archive |
| A.8.16 Monitoring activities | CloudWatch + GuardDuty |
| A.8.17 Clock synchronisation | NTP via AWS Time Sync |
| A.8.18 Use of privileged utility programs | PAM control |
| A.8.19 Installation of software on operational systems | Change-management process |
| A.8.20 Networks security | Network ACLs, security groups |
| A.8.21 Security of network services | Service-level reviews |
| A.8.22 Segregation of networks | VPC-per-environment |
| A.8.23 Web filtering | Cisco Umbrella |
| A.8.24 Use of cryptography | Crypto policy; KMS |
| A.8.25 Secure development lifecycle | SDLC policy |
| A.8.26 Application security requirements | SAST in CI |
| A.8.27 Secure system architecture | Reference architecture |
| A.8.28 Secure coding | OWASP training; secure-coding guidelines |
| A.8.29 Security testing in development and acceptance | DAST in CI; pentest annual |
| A.8.30 Outsourced development | None currently |
| A.8.31 Separation of development, test and production | Three-environment strategy |
| A.8.32 Change management | Change advisory board; tickets |
| A.8.33 Test information | Synthetic data only |
| A.8.34 Protection of information systems during audit testing | Read-only access for auditors |

---

## 5. Internal Audit Programme (Quarterly Cycle)

### 5.1 The Programme

SalisAuto runs four quarterly internal audits, each touching a subset of controls so all 93 are audited over the year, with high-risk controls audited every quarter.

| Quarter | Theme | Controls Sampled |
|---------|-------|------------------|
| Q1 | Identity & access | A.5.15–A.5.18, A.8.2–A.8.5, A.6.1 |
| Q2 | Operations | A.5.37, A.8.6–A.8.20, plus all quarterly-mandatory |
| Q3 | Suppliers & cloud | A.5.19–A.5.23, A.8.23–A.8.27 |
| Q4 | Incident, BC, change | A.5.24–A.5.30, A.8.31–A.8.34 |

Quarterly-mandatory regardless of quarter: A.5.1 policies, A.6.3 awareness, A.8.15 logging, A.8.16 monitoring.

### 5.2 Internal Audit Workflow

1. **Plan** — auditor selects controls, reads SoA, requests evidence.
2. **Fieldwork** — auditor inspects evidence, interviews owners, samples.
3. **Findings** — auditor logs nonconformities and observations.
4. **Report** — circulated within 10 working days.
5. **Management response** — within 10 working days of report.
6. **Closure** — evidence of remediation reviewed by auditor.

### 5.3 Internal Auditor Independence

SalisAuto's internal auditor is the Compliance Officer, who reports to the CFO (not to CTO/CISO whose teams own most controls). For controls owned by Compliance Officer's own function (e.g., training records), an independent reviewer from Internal Audit (CFO direct report) performs the test.

---

## 6. Management Review Meeting — Agenda & Minutes

### 6.1 Required Inputs (Clause 9.3)

ISO 27001 Clause 9.3 mandates management review inputs:

- Status of actions from previous reviews.
- Changes in external/internal issues.
- Feedback on InfoSec performance (KPIs, NCs, audit results).
- Feedback from interested parties.
- Results of risk assessment and treatment.
- Opportunities for continual improvement.

### 6.2 Required Outputs (Clause 9.3)

The management review output must document decisions on:

- Continual improvement opportunities.
- Need for changes to the ISMS.

### 6.3 Standing Agenda (Quarterly)

```
Management Review Meeting — Quarterly
Duration: 90 minutes
Attendees: CEO (chair), CFO, CTO, CISO, DPO, COO, Compliance Officer, Internal Audit Lead

1. Welcome & approval of previous minutes (5 min)
2. Action items from previous review (10 min)
3. Internal/external issue updates (10 min)
4. Performance KPIs (15 min):
   - Incident count & MTTR
   - Audit findings open/closed
   - Risk register changes
   - Training compliance %
   - Patch SLA compliance
5. Audit results — internal & external (10 min)
6. Risk treatment plan progress (10 min)
7. Interested-party feedback (5 min)
8. Improvement opportunities & decisions (15 min)
9. AOB (5 min)
10. Action items confirmation (5 min)
```

### 6.4 Minutes Template

```markdown
# Management Review Minutes — 2026-Q2
Date: 2026-06-25 | Duration: 92 min | Quorum: 8/8

## Actions from 2026-Q1
- AR-2026-Q1-01: ... CLOSED. Evidence attached.
- AR-2026-Q1-02: ... OPEN. New due 2026-Q3.

## KPI Highlights
- Incidents YTD: 7 (target ≤ 12) — GREEN
- MTTR: 3.2h (target ≤ 4h) — GREEN
- Audit findings open: 3 (target ≤ 5) — GREEN
- Risk register: 41 risks, 2 new high

## Decisions
- D-2026-Q2-01: Approve scope extension to GCC region.
- D-2026-Q2-02: Increase pentest frequency to biannual.

## New Actions
- AR-2026-Q2-01: CISO to update SoA for scope extension by 2026-08-01.
- AR-2026-Q2-02: CTO to procure 2nd pentest vendor by 2026-09-30.
```

---

## 7. Nonconformity & Corrective-Action Tracking

### 7.1 NC Classification

- **Major NC** — failure of an entire clause/control, or systemic failure; certification at risk.
- **Minor NC** — isolated lapse; remediation within 90 days.
- **Observation** — opportunity for improvement; no formal commitment.

### 7.2 NC Register

Maintained in JIRA with fields: ID, source (internal/external/customer), control, description, owner, severity, due date, status, evidence link.

### 7.3 Root-Cause Analysis Template

```
NC ID: NC-2026-014
Statement: 5 of 50 sampled access-review records lacked approver signature.
Immediate correction: Approver re-confirmed each retroactively.
Root cause (5 Whys):
  Why? Approver did not sign.
  Why? UI did not require signature.
  Why? Field was optional in form.
  Why? Form designed pre-policy.
  Why? No design review against policy.
Corrective action: Make signature mandatory; design review of all compliance forms.
Preventive action: Add policy-form check to SDLC gate.
Owner: CTO | Due: 2026-08-15 | Verification: 2026-09-30
```

---

## 8. Risk Treatment Plan

### 8.1 Risk Register

Top-tier risks tracked with owner, likelihood, impact, treatment, residual risk, target date. Sample:

| Risk | Likelihood | Impact | Treatment | Residual | Target |
|------|------------|--------|-----------|----------|--------|
| Credential stuffing | M | H | MFA, rate limit, CAPTCHA | L | Live |
| Insider data theft | L | H | DLP, log review, RBAC | L | Live |
| AWS region outage | L | H | Cross-region DR | L | Q3 2026 |
| Supplier breach | M | M | Vendor risk, SBOM | L | Live |
| Ransomware | L | H | EDR, backups, IR | L | Live |

### 8.2 Risk Acceptance

Where treatment is not feasible, residual risk is formally accepted by the risk owner (typically a C-suite signature). Acceptance has a sunset date and is reviewed annually.

---

## 9. Certification Body Selection

### 9.1 Accreditation

The certification body must be accredited by an IAF-member national accreditation body (e.g., UKAS, ANAB, SASO-NAS). Unaccredited "certificates" are worthless.

### 9.2 Shortlist Criteria

- Accredited (IAF MLA).
- Presence in KSA or remote-friendly audits accepted.
- Industry experience (SaaS, automotive).
- Lead auditor English+Arabic proficiency.
- Pricing transparent.

### 9.3 SalisAuto Shortlist

- BSI Group — strong reputation, KSA presence, ~SAR 95k.
- DNV — KSA presence, ~SAR 88k.
- TÜV SÜD — KSA presence, ~SAR 80k.
- Bureau Veritas — KSA presence, ~SAR 78k.

Selected: BSI (Q4 2025 decision) for brand value with enterprise customers.

---

## 10. Stage 1 vs Stage 2 Audit

### 10.1 Stage 1 — Documentation Review

Stage 1 is a desktop review of the ISMS documentation: scope, SoA, policies, risk assessment, internal-audit results, management-review minutes. Duration ~2–3 days. The auditor may flag readiness issues that, if uncorrected, prevent Stage 2 from being booked.

### 10.2 Stage 2 — Certification Audit

Stage 2 is a 5–8 day implementation audit. The auditor samples controls, interviews staff, and verifies that the ISMS works as documented. Outputs: certification recommendation (with any nonconformities to be cleared first).

### 10.3 Closing Nonconformities Before Certificate

Major NCs must be closed before certificate issuance (with corrective-action plan + evidence of correction). Minor NCs may be accepted with a corrective-action plan to be verified at next surveillance.

---

## 11. Surveillance Audit Cycle

- **Year 1** — Stage 1 + Stage 2 (certification issued).
- **Year 2** — Surveillance 1 (sample subset of controls; ~3 days).
- **Year 3** — Surveillance 2 (sample subset; ~3 days).
- **Year 4** — Recertification audit (full scope; ~5 days).

---

## 12. Common Findings & Remediation

| # | Finding | Remediation |
|---|---------|------------|
| F1 | SoA out of sync with new controls | Quarterly SoA refresh task |
| F2 | Access review incomplete | UI mandatory approver field |
| F3 | Asset register incomplete | Auto-discovery via AWS Config |
| F4 | Training gaps | LMS auto-reminder; HR escalation |
| F5 | Internal audit schedule slipped | Rebaseline; calendar lock |
| F6 | Risk treatments overdue | Monthly tracker review |
| F7 | Management review missed quarter | Calendar lock + CEO chair |
| F8 | Policies not reviewed annually | Annual review task assigned Jan |

---

## 13. Use Cases

### 13.1 First Certification Audit

The certification body arrives August 2026. The compliance officer hosts kickoff using the agenda template, walks through SoA, then opens the evidence repository read-only. Over 5 days the auditor samples ~30 controls; 3 minor NCs and 2 observations are raised. All closed within 60 days.

### 13.2 Customer Asks for ISO 27001 Cert

A bank customer asks for the certificate. The compliance officer pulls the PDF from the evidence repository and shares under NDA along with the SoA and scope statement.

### 13.3 Annex A Control Added in Future Revision

A future revision adds a new control. The compliance officer updates SoA, drafts implementation plan, assigns owner, presents at the next management review.

### 13.4 Major NC at Surveillance

A surveillance audit raises a major NC. The compliance officer executes the major-NC playbook: containment within 24h, root-cause within 5 working days, corrective action within 30, evidence within 60, auditor verification within 90.

### 13.5 Scope Extension

SalisAuto adds a new product line. The compliance officer triggers scope-extension: update scope statement, update SoA, run risk assessment, schedule interim audit if material.

---

## 14. Related Topics

- Theme 11 overview (control framework).
- Theme 12: DR/BCP (evidence for A.5.29, A.5.30, A.8.13, A.8.14).
- Theme 10: Risk management (risk register).
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 15. Sources

- ISO/IEC 27001:2022 (International standard).
- ISO/IEC 27002:2022 (Code of practice; control implementation guidance).
- ISO/IEC 27005:2022 (Risk management).
- IAF MD 1, 5, 11, 17.
- BSI guidance documents.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 16. Audiences

- Compliance officer (primary).
- CISO (sponsor).
- Internal auditor.
- Department heads (control owners).
- Certification body (recipient).
