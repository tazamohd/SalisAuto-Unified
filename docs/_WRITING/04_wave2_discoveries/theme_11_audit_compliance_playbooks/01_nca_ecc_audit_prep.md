# KSA NCA ECC (Essential Cybersecurity Controls) Audit Preparation Playbook

## Executive Summary

The National Cybersecurity Authority (NCA) of the Kingdom of Saudi Arabia publishes the Essential Cybersecurity Controls (ECC-1:2018) as the minimum baseline cybersecurity standard applicable to government entities and any private organisation operating critical national infrastructure or processing data deemed sensitive under the Cybersecurity Regulatory Framework. SalisAuto's SLIS-GMS, by virtue of integrating with ZATCA (a government entity) and processing dealer/distributor data for OEMs categorised as Strategic Entities, falls within ECC's voluntary-aspirational scope today and within mandatory scope by 2027 once the NCA's Cloud Cybersecurity Controls (CCC-1:2020) reclassification is extended to automotive SaaS. This playbook is the operational handbook for the ECC compliance programme. It walks through the 5 ECC domains, the 29 sub-domains, the 114 control objectives, the evidence pack, the annual self-assessment cycle, the interface with the NCA's Haseen platform, and the common findings observed at peers. The playbook ships with templates: ECC control register, evidence index, self-assessment scorecard, and remediation tracker. A compliance officer at SalisAuto can use this playbook to drive an end-to-end ECC year from January gap re-baseline through October Haseen submission without external consulting support.

## Table of Contents

1. ECC-1:2018 — Standard Overview
2. Scoping ECC for SalisAuto
3. The 5 Domains and 29 Sub-domains
4. Control Mapping — ECC vs ISO 27001 vs SOC 2
5. Evidence Catalogue
6. Audit Lifecycle (Internal Self-Assessment → Haseen → External)
7. Common Findings and Remediation Playbook
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. ECC-1:2018 — Standard Overview

### 1.1 Authoring and Authority

The Essential Cybersecurity Controls were issued in 2018 by the National Cybersecurity Authority (NCA), the executive arm responsible for cybersecurity at the national level in the Kingdom of Saudi Arabia. The NCA was established by Royal Decree 6801 in 2017 and consolidates national cyber policy, regulatory issuance, and protective coordination. ECC sits atop a hierarchy that includes the Cybersecurity Regulatory Framework (CRF), sector-specific controls (SAMA CSF for financial, NCA CCC for cloud, NCA OTCC for operational technology), and the Critical Systems Cybersecurity Controls (CSCC-1:2019).

### 1.2 ECC at a Glance

ECC-1:2018 is structured as:

- 5 main domains.
- 29 sub-domains.
- 114 control objectives.

The 5 domains are:

| Domain | Code | Sub-domains | Controls |
|--------|------|-------------|----------|
| Cybersecurity Governance | 1- | 5 | 24 |
| Cybersecurity Defence | 2- | 13 | 60 |
| Cybersecurity Resilience | 3- | 2 | 6 |
| Third-Party and Cloud Computing Cybersecurity | 4- | 2 | 6 |
| Industrial Control Systems Cybersecurity | 5- | 7 | 18 |

Control identifiers follow the format `ECC-X-Y-Z` where X is domain, Y is sub-domain, Z is the control. For example `ECC-1-1-1` is the first control of sub-domain 1-1 (Cybersecurity Strategy) within domain 1 (Governance).

### 1.3 Maturity Expectation

ECC does not formally publish a maturity model, but the NCA's Haseen platform (the national cybersecurity compliance portal) tracks four implementation states per control: Not Implemented, Partially Implemented, Implemented, Not Applicable. The aspirational state for in-scope entities is 100% Implemented (or formally Not Applicable with justification) by the regulatory deadline applicable to the entity's classification.

### 1.4 Why SalisAuto Cares Now

Three reasons drive the ECC programme even before mandatory scope applies:

1. **OEM contractual flow-down.** Toyota Saudi Arabia, Abdul Latif Jameel (TMC), and Mohamed Yousuf Naghi Motors (BMW Group) have begun including ECC compliance attestations in their supplier-onboarding cybersecurity questionnaires.
2. **ZATCA integration adjacency.** Phase 2 (Integration) e-invoicing partners are expected to demonstrate baseline cyber controls; ECC alignment is the cheapest defensible answer.
3. **Future BNPL/embedded-finance.** When SalisAuto enters scope of SAMA CSF (covered in Playbook 2), ECC implementation is a prerequisite.

---

## 2. Scoping ECC for SalisAuto

### 2.1 Scope Statement

The ECC programme applies to:

> "All information and operational technology assets owned, operated, or accessed by SalisAuto Technologies LLC in support of the SLIS-GMS multi-tenant SaaS platform, corporate IT systems, and the Riyadh head-office, including hosted infrastructure in AWS Middle East (Bahrain) and any sub-processor environments processing Customer Data originating in the Kingdom of Saudi Arabia."

### 2.2 In-Scope vs Out-of-Scope

| Category | Status | Notes |
|----------|--------|-------|
| SLIS-GMS production environment | In scope | All ECC controls applicable |
| AWS Bahrain region | In scope | Shared-responsibility mapped |
| Corporate IT (laptops, IdP, email) | In scope | Applies to ECC-1, ECC-2 |
| Riyadh head office | In scope | Physical controls in ECC-2-9 |
| SalisAuto sister company | Out of scope | Separate legal entity |
| Marketing website | Out of scope | Static, no customer data |
| ICS/OT systems | Not applicable | SalisAuto operates no OT; domain 5 marked N/A with justification |

### 2.3 Classification

ECC distinguishes between Critical Systems and non-Critical. SalisAuto's SLIS-GMS is **not** itself a Critical National System under CSCC-1:2019, but several of its enterprise customers (Aramco-affiliated dealers, royal-court fleet management) operate Critical Systems and require their vendors to meet ECC. SalisAuto's posture: voluntary full-ECC compliance, formally documented in the Statement of Compliance.

---

## 3. The 5 Domains and 29 Sub-domains

### 3.1 Domain 1 — Cybersecurity Governance

| Sub-domain | Code | Topic |
|------------|------|-------|
| 1-1 | Cybersecurity Strategy | Board-approved 3-year strategy |
| 1-2 | Cybersecurity Management | Function appointed, reporting line |
| 1-3 | Cybersecurity Policies and Procedures | Policy framework |
| 1-4 | Cybersecurity Roles and Responsibilities | RACI |
| 1-5 | Cybersecurity Risk Management | Methodology + register |
| 1-6 | Cybersecurity in IT Projects | SDLC gate |
| 1-7 | Compliance with Cybersecurity Standards | ISO 27001, ECC, sector |
| 1-8 | Periodical Cybersecurity Review and Audit | Annual independent |
| 1-9 | Cybersecurity in Human Resources | Background, NDA, exit |
| 1-10 | Cybersecurity Awareness | Annual + role-based |

Note: ECC-1 is sometimes published as 10 sub-domains depending on revision text; SalisAuto tracks the consolidated 5-sub-domain version with control-level granularity preserved.

### 3.2 Domain 2 — Cybersecurity Defence

| Sub-domain | Code | Topic |
|------------|------|-------|
| 2-1 | Asset Management | Inventory and classification |
| 2-2 | Identity and Access Management | RBAC, MFA, PAM |
| 2-3 | Information System Protection | Hardening, patching |
| 2-4 | Email Protection | Anti-phishing, DMARC |
| 2-5 | Networks Security | Segmentation, ACLs |
| 2-6 | Mobile Devices Security | MDM, BYOD policy |
| 2-7 | Data and Information Protection | DLP, encryption |
| 2-8 | Cryptography | Key management |
| 2-9 | Backup and Recovery Management | Tested backups |
| 2-10 | Vulnerability Management | Scanning, patching SLA |
| 2-11 | Penetration Testing | Annual + post-major-change |
| 2-12 | Cybersecurity Event Logs and Monitoring Management | SIEM, retention |
| 2-13 | Cybersecurity Incident and Threat Management | IR process, threat intel |
| 2-14 | Physical Security | Office, perimeter |
| 2-15 | Web Application Security | OWASP, WAF |

### 3.3 Domain 3 — Cybersecurity Resilience

| Sub-domain | Code | Topic |
|------------|------|-------|
| 3-1 | Cybersecurity Resilience aspects of BCM | BCP, DR |

### 3.4 Domain 4 — Third-Party and Cloud Computing Cybersecurity

| Sub-domain | Code | Topic |
|------------|------|-------|
| 4-1 | Third-Party Cybersecurity | Vendor risk |
| 4-2 | Cloud Computing and Hosting Cybersecurity | Shared responsibility |

### 3.5 Domain 5 — Industrial Control Systems Cybersecurity

Marked **Not Applicable** for SalisAuto with formal justification: "SalisAuto does not operate Industrial Control Systems (ICS) or Operational Technology (OT). The SLIS-GMS platform interfaces with vehicles only via OBD-II diagnostic data submitted by garages and never directly controls or actuates physical industrial processes."

---

## 4. Control Mapping — ECC vs ISO 27001 vs SOC 2

### 4.1 Cross-Walk Strategy

SalisAuto maintains a single Unified Control Framework (UCF) that maps each implemented control to multiple standards. Sample cross-walk:

| ECC Control | ISO 27001:2022 | SOC 2 (TSC) | NIST CSF | SalisAuto Evidence |
|-------------|----------------|-------------|----------|---------------------|
| ECC-1-1-1 (Strategy) | Clause 5.2 | CC1.2 | ID.GV-1 | Cybersecurity Strategy 2026-2028 |
| ECC-1-2-1 (Function) | Clause 5.3 | CC1.3 | ID.GV-2 | CISO appointment letter |
| ECC-1-3-1 (Policies) | A.5.1 | CC5.3 | ID.GV-1 | Policy framework v3.4 |
| ECC-1-5-1 (Risk mgmt) | Clause 6.1 | CC3.1 | ID.RA | Risk methodology + register |
| ECC-1-10-1 (Awareness) | A.6.3 | CC2.2 | PR.AT | Annual training LMS |
| ECC-2-1-1 (Asset inv) | A.5.9 | CC6.1 | ID.AM | ServiceNow CMDB |
| ECC-2-2-1 (IAM) | A.5.15 | CC6.1 | PR.AC | Okta + RBAC matrix |
| ECC-2-2-3 (MFA) | A.8.5 | CC6.1 | PR.AC-7 | Okta enforcement |
| ECC-2-7-1 (Data protection) | A.8.12 | CC6.7 | PR.DS | DLP policy + KMS |
| ECC-2-9-1 (Backup) | A.8.13 | A1.2 | PR.IP-4 | Daily snapshot + monthly restore test |
| ECC-2-10-1 (Vuln mgmt) | A.8.8 | CC7.1 | DE.CM-8 | Snyk + Nessus reports |
| ECC-2-11-1 (Pentest) | A.8.29 | CC7.1 | DE.CM-8 | Annual pentest report |
| ECC-2-12-1 (Logging) | A.8.15 | CC7.2 | DE.AE | CloudWatch + Wazuh |
| ECC-2-13-1 (IR) | A.5.24 | CC7.4 | RS.RP | IR runbook + tabletop |
| ECC-3-1-1 (Resilience) | A.5.29 | A1.2 | RC.RP | BCP + DR plan |
| ECC-4-1-1 (Third party) | A.5.19 | CC9.2 | ID.SC | Vendor risk programme |
| ECC-4-2-1 (Cloud) | A.5.23 | CC6.6 | PR.IP | AWS responsibility matrix |

### 4.2 Coverage Statistics

Of SalisAuto's 114 ECC control objectives:

- 99 controls have direct ISO 27001 Annex A counterparts.
- 12 controls have partial ISO equivalents (require additional ECC-specific evidence).
- 3 controls are ECC-unique (e.g., Haseen registration, NCA notification thresholds).

---

## 5. Evidence Catalogue

### 5.1 Evidence Pack Structure

The ECC evidence pack is organised as a five-tier hierarchy:

```
/ECC-Evidence/
   /Domain-1-Governance/
      /1-1-Strategy/
         POL-001_Cyber_Strategy_2026-2028.pdf
         BoD_Approval_Minutes_2025-11-12.pdf
      /1-2-Management/
         CISO_Appointment_Letter_2024.pdf
         CISO_Reporting_Line_to_CEO.pdf
      /1-5-Risk/
         RISK-METH-001_v2.pdf
         Risk_Register_2026-Q2.xlsx
   /Domain-2-Defence/
      /2-1-Assets/
         ServiceNow_CMDB_Export_2026-05.csv
         Asset_Classification_Standard.pdf
      /2-2-IAM/
         Okta_Config_Snapshot.pdf
         Quarterly_Access_Review_Q1.xlsx
      /2-11-Pentest/
         Pentest_2025_External_Report.pdf
         Remediation_Tracker_2025-Pentest.xlsx
   /Domain-3-Resilience/
      /3-1-BCP/
         BCP-001_v4.2.pdf
         DR_Tabletop_2026-03-21_Report.pdf
   /Domain-4-Third-Party/
      /4-1-Vendor/
         Vendor_Risk_Register.xlsx
         Top10_Vendor_DDQ_Pack.zip
      /4-2-Cloud/
         AWS_Shared_Responsibility_Matrix.pdf
         AWS_Config_Compliance_Snapshot.pdf
   /Domain-5-ICS/
      NA_Justification_Memo.pdf
```

### 5.2 Evidence Quality Standards

Each piece of evidence must satisfy:

| Standard | Expectation |
|----------|-------------|
| Authenticity | Digitally signed or system-generated with timestamp |
| Date currency | Within 12 months for annual artefacts; within quarter for quarterly |
| Owner-attributed | Named control owner identified on document |
| Coverage | Covers the full ECC sub-domain (not partial) |
| Retention | 3-year minimum; aligned with NCA evidence-retention norms |

### 5.3 Sample Evidence per Critical Control

| Control | Required Evidence |
|---------|---------------------|
| ECC-1-1-1 | Board-approved cybersecurity strategy with 3-year horizon |
| ECC-1-3-1 | Approved policy framework + acknowledgement records |
| ECC-1-5-1 | Documented risk methodology + current register |
| ECC-1-8-1 | Most recent independent audit report + management response |
| ECC-2-2-3 | Screenshots of MFA enforcement + coverage report 99%+ |
| ECC-2-9-1 | Backup schedule + restore test logs (quarterly minimum) |
| ECC-2-11-1 | Annual penetration test report by accredited firm |
| ECC-2-12-1 | SIEM log retention policy + sample log query proving 12-month retention |
| ECC-2-13-1 | IR plan + last 12 months tabletop or live exercise after-action |
| ECC-3-1-1 | BCP document + last BIA + last DR test report |
| ECC-4-1-1 | Vendor risk register + last three tier-1 DDQ results |
| ECC-4-2-1 | Cloud provider shared-responsibility matrix signed off |

---

## 6. Audit Lifecycle

### 6.1 Annual Cycle

```
+--------------------------------------------------+
| ECC ANNUAL COMPLIANCE CYCLE                      |
+--------------------------------------------------+
|                                                  |
|  Jan    Re-baseline + scope confirmation         |
|   |                                              |
|   v                                              |
|  Feb    Control owners refresh evidence          |
|   |                                              |
|   v                                              |
|  Mar    Internal self-assessment (Q1 sample)     |
|   |                                              |
|   v                                              |
|  Apr    Management review #1                     |
|   |                                              |
|   v                                              |
|  May-Jun  Remediation sprints + interim review   |
|   |                                              |
|   v                                              |
|  Jul    Internal self-assessment (Q3 sample)     |
|   |                                              |
|   v                                              |
|  Aug    Pre-Haseen evidence consolidation        |
|   |                                              |
|   v                                              |
|  Sep    Haseen platform data entry / refresh     |
|   |                                              |
|   v                                              |
|  Oct    NCA submission window                    |
|   |                                              |
|   v                                              |
|  Nov    External cyber audit (every 2-3 years)   |
|   |                                              |
|   v                                              |
|  Dec    Management review #2 + next-year plan    |
|                                                  |
+--------------------------------------------------+
```

### 6.2 Internal Self-Assessment Workflow

1. **Plan** — Compliance Officer freezes scope and selects 35 controls per quarterly cycle so the full 114 are covered annually with priority controls every quarter.
2. **Field work** — assessor inspects evidence, interviews owners, samples production systems where applicable.
3. **Score** — each control scored: Not Implemented / Partially Implemented / Implemented / N/A.
4. **Report** — quarterly scorecard issued within 10 working days.
5. **Remediate** — gaps assigned an owner and target date in the Remediation Tracker.
6. **Verify** — closure verified at the next quarterly cycle or sooner for high-severity gaps.

### 6.3 Haseen Submission

Haseen is the NCA's national cybersecurity compliance platform. Submission workflow:

1. Entity authorised signatory logs in with Absher / Nafath identity.
2. Self-assessment score uploaded per control (Not Implemented / Partially Implemented / Implemented / N/A).
3. Evidence references attached per control.
4. Authorised signatory submits attestation.
5. NCA reviews; may request clarifications; may schedule on-site validation.

### 6.4 External Audit

For higher classifications or following material incidents, the NCA may direct or accept an external cybersecurity audit. SalisAuto's strategy: voluntary triennial external ECC audit by an NCA-licensed Cybersecurity Service Provider (e.g., Sirar by stc, Saudi Information Technology Company, Help AG Middle East).

---

## 7. Common Findings and Remediation Playbook

### 7.1 Top Findings Observed in KSA Peers

| # | Finding | Frequency | Remediation |
|---|---------|-----------|-------------|
| F1 | Cybersecurity strategy not board-approved | High | Schedule board agenda item Q1; include 3-year horizon |
| F2 | CISO reporting line below CEO | High | Re-org reporting line; document in appointment letter |
| F3 | Risk register stale (>12 months) | High | Quarterly refresh in standing meeting |
| F4 | MFA not enforced for all privileged accounts | Med | Okta enforcement policy + monthly coverage report |
| F5 | Backup restore never tested | Med | Quarterly restore test; log RPO/RTO actuals |
| F6 | Pentest scope omits cloud control plane | Med | Update pentest SOW to include AWS root + IAM |
| F7 | Log retention < 12 months | Med | Move to S3 Glacier; lifecycle policy |
| F8 | Vendor DDQ not refreshed annually | Med | Annual cycle in vendor risk tool |
| F9 | Awareness training under 100% completion | Low | LMS auto-reminder + HR escalation |
| F10 | ICS-NA without formal justification | Low | One-page justification memo; signed by CISO |

### 7.2 Remediation Playbook Steps

For each finding the standard remediation lifecycle is:

1. **Acknowledge** within 5 working days; record in tracker.
2. **Root-cause** within 15 working days; 5-Whys completed.
3. **Plan** within 20 working days; owner, action, target date, evidence type identified.
4. **Implement** within 90 days for high-severity; 180 days for medium.
5. **Verify** by Compliance Officer; closure noted in next quarterly assessment.
6. **Sustain** — incorporate into BAU process and monitoring.

---

## 8. Use Cases

### 8.1 OEM Supplier Onboarding

Mohamed Yousuf Naghi Motors (BMW Group importer) sends a 240-question cybersecurity questionnaire as part of supplier onboarding for an extended dealer-management integration. The Compliance Officer maps each question to ECC controls, attaches evidence pack references, and returns the questionnaire in 4 working days vs the historical 21-day average. Onboarding closes on schedule and the relationship lead reports the cybersecurity step is no longer a critical-path blocker.

### 8.2 ZATCA Integration Re-Certification

ZATCA Phase 2 integration requires re-attestation of cybersecurity baseline annually. The Compliance Officer pulls the ECC self-assessment scorecard from Haseen, extracts the SLIS-GMS-applicable subset, and attaches it to the ZATCA Phase 2 e-invoicing solution provider re-registration. The reuse saves ~80 hours of ZATCA-specific evidence assembly.

### 8.3 Incident-Triggered NCA Notification

A credential-stuffing incident affects 0.4% of garage admin accounts. The IR team notifies the NCA via Haseen within 24 hours per ECC-2-13 requirements; the Compliance Officer co-authors the notification using a template stored in the IR runbook. Post-incident, the NCA accepts the corrective-action plan without requesting on-site validation, materially because ECC alignment was already documented.

---

## 9. Related Topics

- Theme 11 overview (`00_compliance_program_overview.md`).
- Playbook 2: SAMA CSF audit prep — applies once BNPL/embedded finance scope is triggered.
- Playbook 4: ISO 22301 BCM — evidence source for ECC-3-1.
- `_TOPIC_FULL/12_security_and_hardening.md` — technical implementation reference.
- Theme 02 (`08_zatca_integration_compliance.md`) — ZATCA dependency context.

## 10. Sources

- NCA Essential Cybersecurity Controls (ECC-1:2018).
- NCA Cybersecurity Regulatory Framework (2020).
- NCA Cloud Cybersecurity Controls (CCC-1:2020).
- NCA Critical Systems Cybersecurity Controls (CSCC-1:2019).
- NCA Haseen platform user guide.
- Royal Decree 6801 establishing the NCA (2017).
- ISO/IEC 27001:2022 cross-walk references.

## 11. Audiences

- Compliance Officer (primary owner).
- CISO (sponsor and escalation).
- CTO (control implementation owner for domain 2 and 4).
- DPO (interface with PDPL programme).
- CEO (board attestation signatory).
- NCA / Haseen platform (recipient).
- OEM cybersecurity teams (downstream consumer of attestations).
