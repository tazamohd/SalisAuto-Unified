# SAMA Cyber Security Framework Audit Preparation Playbook

## Executive Summary

The Saudi Central Bank (SAMA) Cyber Security Framework (CSF) v1.0, issued in May 2017, is the mandatory cybersecurity standard applicable to all SAMA-regulated Member Organizations: banks, insurance companies, finance companies, payment service providers, and — increasingly — fintech platforms operating as embedded finance partners. SalisAuto's SLIS-GMS itself is not currently a Member Organization, but the moment SalisAuto offers BNPL ("buy-now-pay-later" parts financing for garages), embedded-insurance bundles for retail customers, or co-branded card products with a SAMA-licensed issuer, the platform enters scope through the contractual flow-down required by SAMA Circular 41031343 and the Outsourcing Regulation. This playbook is the Compliance Officer's runbook for SAMA CSF preparation, covering the 5 domains, 22 sub-domains, 114 control objectives, the 4-tier maturity model, the annual SAMA self-assessment cycle, the SAMA External Audit (every 2 years) interface, common findings, and a remediation playbook. The compliance officer can use this playbook to drive a 12-18 month readiness sprint from contract trigger through first SAMA Self-Assessment submission.

## Table of Contents

1. SAMA CSF — Standard Overview
2. When SalisAuto Enters Scope
3. The 5 Domains and 22 Sub-domains
4. The 4-Tier Maturity Model
5. Control Mapping — SAMA vs ECC vs ISO 27001
6. Evidence Catalogue
7. Audit Lifecycle (Self-Assessment, External Audit)
8. Common Findings and Remediation Playbook
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. SAMA CSF — Standard Overview

### 1.1 Authoring and Authority

The Saudi Central Bank (formerly Saudi Arabian Monetary Authority, abbreviation SAMA retained) is the central bank of the Kingdom of Saudi Arabia. SAMA issued the Cyber Security Framework v1.0 in May 2017 under its general authority for prudential regulation of financial institutions, supported by the Banking Control Law (1966), the Finance Companies Control Law (2012), the Insurance Control Law (2003), and subsequent fintech and payment service circulars. The Framework is the binding cybersecurity standard for all Member Organizations and flows down to outsourced service providers via the Outsourcing Regulation (2008, refreshed periodically).

### 1.2 Scope of Application

The CSF applies to:

- All Banks operating in KSA.
- All Insurance and Reinsurance companies.
- All Finance Companies (including BNPL, leasing, consumer finance).
- All Payment Service Providers (PSPs) licensed under the Payment Services Provider Regulations.
- Credit Bureaus.
- Other entities as SAMA designates from time to time.

Critically, Section 1.4 of the Framework extends responsibility to outsourced and third-party services where the Member Organization remains accountable for the controls applied to its data and processes. This is the route by which SalisAuto would enter scope.

### 1.3 Structure

SAMA CSF is structured as:

- 4 main areas (Cyber Security Leadership and Governance, Risk Management and Compliance, Operations and Technology, Third Party Cyber Security).
- 22 sub-domains.
- 114 control objectives expressed as paragraphs with sub-controls.

Each control objective has a four-tier maturity expectation: Level 1 (Initial) — Level 4 (Optimized). Member Organizations are expected to operate at Level 3 (Established) or above for all applicable controls.

### 1.4 Common Industry Reference

The CSF is commonly summarised as "5 domains, 22 sub-domains" in market briefings; this reflects the original 5-area breakout where Compliance was treated as a separate area before consolidation. SalisAuto's working framework retains the 5-domain mental model for legacy mapping reasons:

| Domain | Sub-domains | Control Areas |
|--------|-------------|---------------|
| 1. Leadership and Governance | 4 | Strategy, accountability, structure |
| 2. Risk Management and Compliance | 4 | Risk methodology, compliance register |
| 3. Operations and Technology | 9 | Most controls — IAM, crypto, monitoring |
| 4. Third Party Cyber Security | 2 | Vendor risk, cloud |
| 5. Resilience (BCM aspects) | 3 | BCP, IR, recovery |

---

## 2. When SalisAuto Enters Scope

### 2.1 Trigger Events

SalisAuto enters SAMA CSF scope (indirectly via outsourcing flow-down) the moment one of these contracts is executed:

| Trigger | Counterparty Type | Effect |
|---------|---------------------|--------|
| BNPL parts financing partnership | Finance Company | SAMA CSF applies in full to SalisAuto data and processes used by the partnership |
| Embedded insurance bundle for retail | Insurance Company | SAMA CSF applies to data, possibly limited subset by policy type |
| Co-branded card with issuer | Bank | Full CSF; plus PCI DSS via card scheme |
| Payment gateway integration as merchant | PSP | Subset CSF, primary obligation on PSP |
| Direct PSP licence application | SalisAuto | Full CSF as Member Organization |

### 2.2 Lead Time

From contract signature, SalisAuto has approximately **12 to 18 months** to demonstrate SAMA CSF readiness through the Member Organization's audit. SalisAuto's readiness programme therefore begins at the term-sheet stage of any in-scope partnership.

### 2.3 Statement of Applicability

SalisAuto's CSF SoA marks the following:

- Domains 1, 2, 3, 5 — fully applicable from trigger.
- Domain 4 (Third-Party) — applicable but interpreted as SalisAuto being the third party; the SoA documents responsibility allocation.
- Specific banking-only controls (e.g., SWIFT) — Not Applicable with justification.

---

## 3. The 5 Domains and 22 Sub-domains

### 3.1 Domain 1 — Cyber Security Leadership and Governance

| Sub-domain | Topic |
|------------|-------|
| 1.1 | Cyber Security Governance |
| 1.2 | Cyber Security Strategy |
| 1.3 | Cyber Security Policy |
| 1.4 | Cyber Security Roles and Responsibilities |

### 3.2 Domain 2 — Cyber Security Risk Management and Compliance

| Sub-domain | Topic |
|------------|-------|
| 2.1 | Cyber Security Risk Management |
| 2.2 | Regulatory Compliance |
| 2.3 | Compliance with International Industry Standards |
| 2.4 | Cyber Security Review and Audit |

### 3.3 Domain 3 — Cyber Security Operations and Technology

| Sub-domain | Topic |
|------------|-------|
| 3.1 | Human Resources |
| 3.2 | Physical Security |
| 3.3 | Asset Management |
| 3.4 | Cyber Security Architecture |
| 3.5 | Identity and Access Management |
| 3.6 | Application and Interface Security |
| 3.7 | Change Management |
| 3.8 | Infrastructure Security |
| 3.9 | Cryptography |
| 3.10 | Cyber Security Awareness |

### 3.4 Domain 4 — Third Party Cyber Security

| Sub-domain | Topic |
|------------|-------|
| 4.1 | Contracts and Vendor Management |
| 4.2 | Outsourcing |
| 4.3 | Cloud Computing |

### 3.5 Domain 5 — Resilience (BCM)

| Sub-domain | Topic |
|------------|-------|
| 5.1 | Cyber Security Event Management |
| 5.2 | Cyber Security Incident Management |
| 5.3 | Threat and Vulnerability Management |
| 5.4 | Business Continuity and Disaster Recovery |

---

## 4. The 4-Tier Maturity Model

### 4.1 Maturity Levels

SAMA CSF expects Member Organizations to assess each control on a 4-tier maturity scale:

| Level | Name | Description |
|-------|------|-------------|
| 1 | Initial | Ad-hoc; reactive; no defined process |
| 2 | Repeatable | Documented; partially implemented; performed |
| 3 | Established | Standardised; consistently applied; reviewed |
| 4 | Optimised | Measured; continuously improved; benchmark |

There is also a Level 0 (Non-Existent) for legacy reporting but it is not a target state for any applicable control.

### 4.2 Target State

SAMA expects:

- Level 3 minimum for all applicable controls.
- Level 4 for critical controls (defined in CSF Appendix B).

SalisAuto's internal target is Level 3 across the board with Level 4 stretch on identity (3.5), application security (3.6), and incident management (5.2) given the SaaS nature of the platform.

### 4.3 Self-Scoring Template

```
Control: 3.5.1 Identity Lifecycle
Current Maturity: 3 (Established)
Target Maturity: 4 (Optimised)
Evidence:
  - HRIS-IdP automation (Workday > Okta)
  - Quarterly access review with sign-off
  - Just-in-time PAM for production
Gap to Target: Add KPI dashboard + auto-revocation SLA <4h.
Action Owner: CISO
Target Date: 2026-Q4
```

---

## 5. Control Mapping — SAMA vs ECC vs ISO 27001

### 5.1 Cross-Walk Strategy

SalisAuto extends the Unified Control Framework (UCF) to include SAMA. Selected mappings:

| SAMA Control | ECC | ISO 27001 | SOC 2 | PCI DSS v4 |
|--------------|-----|-----------|-------|-----------|
| 1.1 Governance | ECC-1-1 | Cl 5.1 | CC1.1 | 12.1 |
| 1.2 Strategy | ECC-1-1-1 | Cl 5.2 | CC1.2 | 12.1.1 |
| 1.3 Policy | ECC-1-3 | A.5.1 | CC5.3 | 12.1.2 |
| 2.1 Risk mgmt | ECC-1-5 | Cl 6.1 | CC3.1 | 12.3 |
| 2.4 Audit | ECC-1-8 | Cl 9.2 | CC4.1 | 11.3 |
| 3.1 HR | ECC-1-9 | A.6.x | CC1.4 | 12.7 |
| 3.5 IAM | ECC-2-2 | A.5.15 | CC6.1 | 8.x |
| 3.6 App security | ECC-2-15 | A.8.25 | CC7.1 | 6.x |
| 3.9 Crypto | ECC-2-8 | A.8.24 | CC6.1 | 3.x, 4.x |
| 4.1 Vendor | ECC-4-1 | A.5.19 | CC9.2 | 12.8 |
| 4.3 Cloud | ECC-4-2 | A.5.23 | CC6.6 | n/a |
| 5.2 IR | ECC-2-13 | A.5.24 | CC7.4 | 12.10 |
| 5.4 BC/DR | ECC-3-1 | A.5.29 | A1.2 | 12.10 |

### 5.2 Coverage Reuse

Of the 114 SAMA controls:

- 92 controls reuse evidence already maintained for ECC + ISO 27001.
- 18 controls require SAMA-specific evidence (e.g., Member Organization Board attestation, SAMA-specific reporting templates, SWIFT-related where applicable).
- 4 controls are partially applicable depending on product line.

---

## 6. Evidence Catalogue

### 6.1 Evidence Pack Structure

```
/SAMA-CSF-Evidence/
   /D1-Leadership/
      /1.1-Governance/
         Board_Charter_Cybersecurity.pdf
         Cyber_Committee_TOR.pdf
         Last_4_Quarterly_Minutes.zip
      /1.2-Strategy/
         Strategy_2026-2028_Board_Approved.pdf
      /1.3-Policy/
         Policy_Framework_Index.pdf
         17_Policies_Approved.zip
   /D2-Risk-Compliance/
      /2.1-Risk/
         Risk_Methodology_v2.pdf
         Risk_Register_Quarterly.xlsx
      /2.4-Audit/
         Internal_Audit_Programme_2026.pdf
         Last_External_Audit_Report.pdf
   /D3-Ops-Tech/
      /3.5-IAM/
         IAM_Standard.pdf
         Quarterly_Access_Review_Records.zip
         MFA_Coverage_Report.pdf
         PAM_Just-in-Time_Logs_Sample.csv
      /3.6-AppSec/
         SDLC_Standard.pdf
         SAST_DAST_Reports_Last_4_Quarters.zip
         Pentest_Report_2025.pdf
      /3.9-Crypto/
         Crypto_Standard.pdf
         KMS_Key_Inventory.csv
         Cert_Lifecycle_Report.pdf
   /D4-Third-Party/
      /4.1-Vendor/
         Vendor_Risk_Register.xlsx
         Top10_DDQ_Pack.zip
      /4.3-Cloud/
         AWS_SCR_Matrix.pdf
         AWS_Config_Compliance_Snapshot.pdf
   /D5-Resilience/
      /5.2-IR/
         IR_Plan_v3.pdf
         IR_Tabletop_AAR_2026-Q1.pdf
         IR_Live_Incident_PostMortems_2025.zip
      /5.4-BCDR/
         BCP_v4.2.pdf
         BIA_2026.pdf
         DR_Test_Report_2026-03.pdf
```

### 6.2 SAMA-Specific Evidence

Evidence requirements unique to SAMA CSF:

| Evidence | Frequency | Owner |
|----------|-----------|-------|
| Board cybersecurity attestation | Annual | CEO + Chair |
| SAMA Quarterly KPI return (where applicable) | Quarterly | CISO |
| Incident notification log to SAMA | As-incident | CISO |
| SAMA External Auditor report | Every 2 years | External firm |
| Member Organization sub-processor register | Annual | Compliance |
| SAMA Cloud Computing Regulatory Framework attestation | Annual | CISO + DPO |

---

## 7. Audit Lifecycle

### 7.1 SAMA Annual Cycle for SalisAuto

```
+--------------------------------------------------+
| SAMA CSF ANNUAL CYCLE (SalisAuto subcontractor)  |
+--------------------------------------------------+
|                                                  |
|  Jan   Scope reconfirmation with each MO         |
|   |                                              |
|   v                                              |
|  Feb   Evidence refresh per control owner        |
|   |                                              |
|   v                                              |
|  Mar   Internal self-assessment (Q1)             |
|   |                                              |
|   v                                              |
|  Apr   MO Audit Window #1 begins                 |
|   |                                              |
|   v                                              |
|  May-Jun  Remediation sprints                    |
|   |                                              |
|   v                                              |
|  Jul   Internal self-assessment (Q3)             |
|   |                                              |
|   v                                              |
|  Aug   MO Audit Window #2 (if 2nd MO partner)    |
|   |                                              |
|   v                                              |
|  Sep   External SAMA auditor (every 2 years)     |
|   |                                              |
|   v                                              |
|  Oct   Board attestation refresh                 |
|   |                                              |
|   v                                              |
|  Nov   SAMA quarterly KPI return (where required)|
|   |                                              |
|   v                                              |
|  Dec   Management review + next-year plan        |
|                                                  |
+--------------------------------------------------+
```

### 7.2 Audit Workflow When MO Auditor Visits

1. **Kickoff** — MO's internal auditor or external firm books an audit; SalisAuto Compliance Officer hosts.
2. **Scope walk** — defined to data and processes SalisAuto provides to the Member Organization.
3. **Evidence sampling** — auditor selects controls and samples evidence from the SAMA folder.
4. **Interviews** — control owners interviewed (CISO, CTO, DPO, Compliance Officer).
5. **Findings** — logged in the audit-finding tracker; classified Major / Minor / Observation.
6. **Closure** — minor findings within 90 days; major within 30 days with interim mitigation.

### 7.3 SAMA External Audit

Every 2 years (or as triggered) an MO must commission an independent CSF audit by a SAMA-recognised assurance firm (Big-4 or specialist). The SalisAuto evidence pack is consumed by this audit. The output report is filed with SAMA.

### 7.4 Notification Thresholds

SalisAuto-side cyber events must be notified to the Member Organization within contractually agreed SLAs (typically 24-72 hours for material events). The Member Organization in turn notifies SAMA per the framework. SalisAuto must track:

- Initial detection.
- Notification to MO.
- Confirmation of MO-onward notification to SAMA.
- Closure communication.

---

## 8. Common Findings and Remediation Playbook

### 8.1 Top Findings Observed at SAMA Audits

| # | Finding | Frequency | Remediation |
|---|---------|-----------|-------------|
| F1 | Outsourced provider lacks board attestation | High | Annual board attestation cycle for SalisAuto |
| F2 | Risk methodology not aligned with SAMA Risk Management Framework | High | Adopt SAMA RMF crosswalk in methodology v3 |
| F3 | IAM lacks Just-in-Time privileged access | High | Implement PAM tool with JIT request flow |
| F4 | Crypto inventory missing certificates | Med | Build cert lifecycle dashboard |
| F5 | Cloud responsibility matrix not signed | Med | Refresh AWS SCR; both-side sign |
| F6 | IR tabletop in last 12 months missing scenario | Med | Schedule SAMA-specific scenario tabletop |
| F7 | BCP RTO not aligned to MO service-level | Med | Renegotiate RTO; re-test |
| F8 | Vendor risk for sub-processors omits SAMA flow-down | Med | Update MSA template + DDQ for sub-processors |
| F9 | Awareness training omits SAMA-specific topics | Low | Add SAMA module to LMS |
| F10 | Maturity self-score inflated | Low | Independent reviewer scoring |

### 8.2 Remediation Playbook Steps

1. **Acknowledge** within 5 working days.
2. **Communicate** to the Member Organization counterpart within 5 working days.
3. **Root-cause** within 15 working days.
4. **Plan** within 20 working days.
5. **Implement** within 30 days (major) or 90 days (minor).
6. **Notify SAMA via MO** if a control gap was material to the MO's audit.
7. **Verify** at next quarterly assessment.

---

## 9. Use Cases

### 9.1 BNPL Partner Term-Sheet Trigger

A BNPL finance company signs a term sheet with SalisAuto for parts-financing integration. The Compliance Officer initiates the SAMA CSF readiness sprint: convenes kickoff with CISO and Product, ratifies SoA, schedules quarterly self-assessments, and books a SAMA-experienced advisor for the 12-month readiness path. First Member Organization audit successfully passed 14 months later with 3 minor findings closed within 60 days.

### 9.2 Embedded Insurance Bundle

A motor insurance carrier proposes embedding policy renewal in the SLIS-GMS retail flow. The Compliance Officer scopes the data-flow to the controls actually affected, prepares a control-level applicability statement excluding banking-only controls, and presents a scoped 9-month readiness plan to the carrier. Reduced scope materially lowers implementation cost vs full SAMA programme.

### 9.3 Member Organization External Audit

A Member Organization's bi-annual SAMA external audit selects SalisAuto for sub-processor sampling. The Compliance Officer hosts the audit team in Riyadh for 3 days, walks through the SAMA evidence pack, demos the IAM and IR processes, and clears 2 minor observations on the spot. The MO's audit report files cleanly with SAMA.

---

## 10. Related Topics

- Playbook 1: NCA ECC audit prep — prerequisite baseline.
- Playbook 4: ISO 22301 BCM audit prep — feeds SAMA Domain 5.
- Theme 04 (`07_payments_and_compliance.md`) — payment integration context.
- `_TOPIC_FULL/12_security_and_hardening.md`.
- SAMA Outsourcing Regulation — contractual underlay.

## 11. Sources

- SAMA Cyber Security Framework v1.0 (May 2017).
- SAMA Outsourcing Regulation (2008 with periodic refresh).
- SAMA Business Continuity Management Framework.
- SAMA Cloud Computing Regulatory Framework.
- SAMA IT Governance Framework.
- Banking Control Law (1966).
- Finance Companies Control Law (2012).
- SAMA fintech regulatory sandbox documentation.

## 12. Audiences

- Compliance Officer (primary owner).
- CISO (sponsor).
- CFO (Member Organization commercial relationship owner).
- CTO (technical control owner).
- DPO (data flow with MO).
- Member Organization counterparties (downstream auditors / consumers).
- SAMA-recognised audit firms (when triggered).
