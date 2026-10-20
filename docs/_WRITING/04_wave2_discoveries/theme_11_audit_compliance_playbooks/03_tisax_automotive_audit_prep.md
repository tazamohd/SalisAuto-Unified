# TISAX Automotive Information Security Audit Preparation Playbook

## Executive Summary

TISAX (Trusted Information Security Assessment Exchange) is the automotive-industry-specific information security assessment scheme operated by the ENX Association on behalf of the European Automobile Manufacturers' Association (VDA, originally Verband der Automobilindustrie). TISAX is the de-facto requirement for any organisation in the OEM supply chain that handles confidential OEM information, prototype parts, personal data of OEM employees, or production data. SalisAuto's SLIS-GMS, by virtue of its integrations with OEM-sanctioned dealer-management portals (Toyota Saudi Arabia DCS, BMW SalesNet, Hyundai DMS, MG IDMS), processes confidential information classified by OEM partners and is being requested to demonstrate TISAX label assignment as a condition of continued integration. This playbook is the Compliance Officer's operational handbook for TISAX preparation: it covers the VDA ISA (Information Security Assessment) catalogue, the three Assessment Levels (AL 1, AL 2, AL 3), the ENX TISAX portal workflow, the scope-definition process, the self-assessment + on-site / remote audit pathway, the labels (Info High, Info Very High, Confidential, Strictly Confidential, Proto Parts, Proto Vehicles, Proto Test Vehicles, Data), the audit lifecycle, and common findings. The compliance officer can use this playbook to drive a 6-9 month sprint from OEM request through label assignment.

## Table of Contents

1. TISAX — Standard Overview
2. Scoping TISAX for SalisAuto
3. VDA ISA Catalogue Structure
4. Assessment Levels (AL 1, AL 2, AL 3)
5. TISAX Labels
6. Control Mapping — VDA ISA vs ISO 27001 vs ECC
7. Evidence Catalogue
8. Audit Lifecycle (Self-Assessment, On-Site, Label Issuance)
9. Common Findings and Remediation Playbook
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. TISAX — Standard Overview

### 1.1 Authoring and Authority

TISAX was established in 2017 by the German automotive industry association VDA and is operated by the ENX Association, a not-for-profit body originally created to operate the secure network ENX for automotive data exchange. The underlying catalogue is the VDA ISA (Information Security Assessment), updated periodically; current major version at the time of writing is VDA ISA 6.x. TISAX defines:

- A common assessment catalogue (VDA ISA).
- A common assessment methodology (Assessment Levels 1-3).
- A common results-sharing platform (the ENX Portal).
- A network of approved Audit Providers (TISAX-accredited firms).

### 1.2 Why TISAX

The automotive industry exchanges large volumes of confidential information across a long, branched supply chain: OEMs to Tier-1, Tier-1 to Tier-2, OEMs to dealers, dealers to integrators, OEMs to test partners, etc. Each OEM previously ran its own supplier audits. TISAX consolidates these into a single industry standard with labels that flow to all consumers, eliminating duplicate audits.

### 1.3 Scope of Application

TISAX applies to any organisation in or seeking to be in the automotive value chain that:

- Handles confidential OEM information.
- Handles prototype parts or vehicles.
- Processes OEM employee or customer personal data.
- Operates production systems integrated with OEMs.

SalisAuto handles confidential OEM information (DMS integration data, parts catalogue authoritative price lists, dealer performance metrics) and falls into the **Information Security label** category at minimum. Depending on the integration depth with each OEM, the **High** or **Very High** protection requirement applies.

### 1.4 Structure of the VDA ISA Catalogue

VDA ISA 6.x is organised into:

- Information Security (general info security baseline; mandatory for all assessments).
- Prototype Protection (additional controls if prototype-handling label sought).
- Data Protection (additional controls aligning with GDPR if data-protection label sought).

The Information Security catalogue contains roughly 41 control questions across:

| Control Area | Approximate Question Count |
|--------------|---------------------------|
| Information Security Policies and Organisation | 6 |
| Human Resources | 4 |
| Physical Security and Business Continuity | 5 |
| Identity and Access Management | 4 |
| IT Security / Cyber Security | 8 |
| Supplier Relationships | 3 |
| Compliance | 3 |
| Incident Management | 3 |
| Information Security Management for Customer Information | 5 |

Each control is assessed against three target maturity levels by Assessment Level (see Section 4).

---

## 2. Scoping TISAX for SalisAuto

### 2.1 Scope Statement

The TISAX scope is:

> "All sites, business processes, and ICT systems operated by SalisAuto Technologies LLC where confidential information of OEM partners is processed, stored, or transmitted, including the Riyadh head-office site, the SLIS-GMS production environment on AWS Middle East (Bahrain), and all employees and contractors with role-based access to OEM data."

### 2.2 Scope Definition — TISAX Scope ID

In ENX Portal the scope is registered with a unique Scope ID. Key fields:

| Field | Value |
|-------|-------|
| Scope name | SalisAuto SLIS-GMS Operations |
| Sites | Riyadh HQ; AWS Bahrain (cloud annexe) |
| Assessment Level | AL 2 (target for Phase 1); AL 3 considered for Phase 2 |
| Labels sought | Info High (initial); Confidential add-on under review |
| Standard scope | TISAX Standard Scope (no extensions) |

### 2.3 Site Scoping

TISAX is site-centric. The Riyadh head-office is a physical site. The AWS Bahrain region is treated as an outsourced/cloud annexe with an attached cloud-handling control set (mapped through Supplier Management controls). Subprocessors with access to confidential information (Snowflake, Datadog) are evaluated under Supplier Relationships.

---

## 3. VDA ISA Catalogue Structure

### 3.1 Control Identifier Format

VDA ISA controls use a hierarchical identifier: `<chapter>.<section>.<control>`. For example:

- 1.1.1 — Are information security policies available?
- 1.2.1 — Is information security organised within the company?
- 4.1.1 — Is the use of mobile IT devices managed?
- 5.2.4 — Is sensitive information protected in non-production environments?

### 3.2 Three Maturity Dimensions

Each control is evaluated on three dimensions:

| Dimension | Meaning |
|-----------|---------|
| Target maturity | What level VDA ISA expects for AL 1 / 2 / 3 |
| Actual maturity | Self-assessed level (0-5 on the VDA scale) |
| Result | Gap and remediation if Actual < Target |

VDA maturity levels (0-5):

| Level | Name | Description |
|-------|------|-------------|
| 0 | Incomplete | Process not implemented |
| 1 | Performed | Implemented; outcomes achieved |
| 2 | Managed | Planned and tracked |
| 3 | Established | Standardised across organisation |
| 4 | Predictable | Quantitative metrics |
| 5 | Optimising | Continuously improved |

For AL 2 assessments, target maturity is typically Level 3 (Established) for most controls.

### 3.3 Sample Controls

| ID | Control | AL 2 Target |
|----|---------|------------|
| 1.1.1 | Information security policies | 3 |
| 1.2.1 | Information security organisation | 3 |
| 2.1.1 | Information security responsibilities at HR onboarding | 3 |
| 2.1.2 | Information security awareness training | 3 |
| 3.1.1 | Physical site security | 3 |
| 4.1.1 | Mobile devices | 3 |
| 5.1.1 | User identification | 3 |
| 5.2.4 | Sensitive information in non-prod | 3 |
| 5.2.5 | Logging and monitoring | 3 |
| 6.1.1 | Supplier relationships | 3 |
| 7.1.1 | Compliance with legal | 3 |
| 8.1.1 | Incident management | 3 |

---

## 4. Assessment Levels (AL 1, AL 2, AL 3)

### 4.1 Three Levels Explained

| Level | Used When | Method | Effort |
|-------|-----------|--------|--------|
| AL 1 | Internal use; not for label issuance | Self-assessment only | Low |
| AL 2 | Standard protection requirement (Info High) | Self-assessment + audit-provider plausibility check (often remote interviews + evidence review) | Medium |
| AL 3 | High protection requirement (Info Very High, Confidential, Prototype, Strictly Confidential) | Self-assessment + on-site audit + full evidence inspection | High |

### 4.2 SalisAuto Trajectory

- **Phase 1 (2026):** AL 2 for Information Security with the High protection requirement. This is the OEM-requested baseline.
- **Phase 2 (2027):** AL 3 for Information Security with Very High protection requirement, in anticipation of expanded OEM data handling (vehicle telemetry, prototype service data).
- **Phase 3 (optional):** Add Prototype Protection labels if SalisAuto extends to pre-launch model handling.

### 4.3 Effort Estimate

| AL | Self-Assessment | Audit Provider Effort | SalisAuto Effort | Calendar |
|----|------------------|------------------------|---------------------|----------|
| AL 1 | 4 weeks | n/a | 80h | 1 month |
| AL 2 | 8 weeks | 5-7 days | 240h | 3-4 months |
| AL 3 | 10 weeks | 8-12 days | 480h | 5-6 months |

---

## 5. TISAX Labels

### 5.1 Label Catalogue

Labels are the published outcomes of a TISAX assessment, visible to OEM partners on the ENX Portal:

| Label | Protection Requirement | Assessment Level |
|-------|------------------------|------------------|
| Info High | High | AL 2 |
| Info Very High | Very High | AL 3 |
| Confidential | High | AL 2 |
| Strictly Confidential | Very High | AL 3 |
| Proto Parts | High/Very High | AL 2/3 |
| Proto Vehicles | High/Very High | AL 2/3 |
| Proto Test Vehicles | High/Very High | AL 2/3 |
| Data (Personal Data) | High/Very High | AL 2/3 |
| Special Data (Personal Data of Special Categories) | Very High | AL 3 |

Each label has a 3-year validity from the date of issuance, with a mid-cycle surveillance assessment in some cases.

### 5.2 SalisAuto's Label Plan

| Label | Phase | OEM Driver |
|-------|-------|-----------|
| Info High | Phase 1 | Toyota Saudi Arabia, BMW Group importer |
| Confidential | Phase 1 (add-on) | BMW SalesNet integration |
| Info Very High | Phase 2 | Connected vehicle telemetry partnership |
| Data | Phase 2 | OEM customer-data exchange (warranty, loyalty) |

---

## 6. Control Mapping — VDA ISA vs ISO 27001 vs ECC

### 6.1 Cross-Walk

| VDA ISA | ISO 27001:2022 | NCA ECC | SAMA CSF |
|---------|----------------|---------|----------|
| 1.1.1 Policies | A.5.1 | ECC-1-3 | 1.3 |
| 1.2.1 Organisation | A.5.2 | ECC-1-4 | 1.4 |
| 2.1.1 HR onboarding | A.6.1 | ECC-1-9 | 3.1 |
| 2.1.2 Awareness | A.6.3 | ECC-1-10 | 3.10 |
| 3.1.1 Physical site | A.7.1 | ECC-2-14 | 3.2 |
| 4.1.1 Mobile devices | A.8.1 | ECC-2-6 | 3.4 |
| 5.1.1 User identification | A.5.16 | ECC-2-2 | 3.5 |
| 5.2.4 Non-prod data | A.8.11 | ECC-2-7 | 3.6 |
| 5.2.5 Logging | A.8.15 | ECC-2-12 | 3.8 |
| 6.1.1 Suppliers | A.5.19 | ECC-4-1 | 4.1 |
| 7.1.1 Compliance | A.5.31 | ECC-1-7 | 2.2 |
| 8.1.1 Incident management | A.5.24 | ECC-2-13 | 5.2 |

### 6.2 Coverage Reuse

Of the 41 VDA ISA Information Security controls:

- 38 controls reuse ISO 27001 evidence.
- 3 controls require automotive-specific evidence (e.g., supplier flow-down using ENX Portal mechanism; OEM-specific data handling SOPs).

---

## 7. Evidence Catalogue

### 7.1 Evidence Pack Structure

```
/TISAX-Evidence/
   /VDA-ISA/
      /1-Policies/
         POL-001_InfoSec_Policy.pdf
         POL-Index.pdf
      /2-HR/
         Onboarding_Checklist.pdf
         Awareness_Training_LMS_Report.pdf
      /3-Physical/
         Riyadh_HQ_Site_Plan.pdf
         CCTV_Coverage_Map.pdf
         Access_Card_Log_Sample.csv
      /4-Mobile/
         MDM_Policy.pdf
         Intune_Compliance_Dashboard.pdf
      /5-IT-Sec/
         IAM_Standard.pdf
         RBAC_Matrix.xlsx
         Non-Prod_Data_Masking_SOP.pdf
         CloudWatch_Logging_Architecture.pdf
      /6-Suppliers/
         Vendor_Risk_Register.xlsx
         OEM_Sub-Vendor_DDQ_Pack.zip
      /7-Compliance/
         Compliance_Register.pdf
      /8-Incident/
         IR_Plan_v3.pdf
         IR_Tabletop_AAR_2026-Q1.pdf
   /Site-Files/
      Riyadh_HQ_Site_Inspection_Photos.zip
      AWS_Bahrain_Annexe_Description.pdf
   /OEM-Annex/
      Toyota_KSA_Data_Handling_SOP.pdf
      BMW_SalesNet_Integration_SOP.pdf
```

### 7.2 Evidence Quality Standards

| Standard | Expectation |
|----------|-------------|
| Site applicability | Evidence tagged with site (HQ vs AWS) |
| Maturity demonstration | Evidence proves Level 3 (planned + standardised + reviewed) |
| Cross-OEM | Where OEM-specific SOPs exist, all OEMs covered |
| Currency | Within 12 months |
| Owner-attributed | Control owner identified |

---

## 8. Audit Lifecycle

### 8.1 End-to-End Workflow

```
+------------------------------------------------------+
| TISAX END-TO-END LIFECYCLE                           |
+------------------------------------------------------+
|                                                      |
|  Step 1   Register on ENX Portal; create Scope       |
|   |                                                  |
|   v                                                  |
|  Step 2   Select Audit Provider (TISAX-accredited)   |
|   |                                                  |
|   v                                                  |
|  Step 3   Self-assessment in VDA ISA spreadsheet     |
|   |                                                  |
|   v                                                  |
|  Step 4   Internal gap closure sprints               |
|   |                                                  |
|   v                                                  |
|  Step 5   Submit self-assessment to Audit Provider   |
|   |                                                  |
|   v                                                  |
|  Step 6   Audit Provider plausibility check (AL 2)   |
|           or on-site assessment (AL 3)               |
|   |                                                  |
|   v                                                  |
|  Step 7   Initial Findings: Major / Minor / Obs.     |
|   |                                                  |
|   v                                                  |
|  Step 8   Corrective Action Plan (CAP) and follow-up |
|   |                                                  |
|   v                                                  |
|  Step 9   Final Report and Label Assignment          |
|   |                                                  |
|   v                                                  |
|  Step 10  Publish Label in ENX Portal                |
|   |                                                  |
|   v                                                  |
|  Step 11  Share Label with OEMs                      |
|   |                                                  |
|   v                                                  |
|  Step 12  3-Year Surveillance / Recertification      |
|                                                      |
+------------------------------------------------------+
```

### 8.2 ENX Portal Workflow

The ENX Portal is the system of record for TISAX assessments. SalisAuto's authorised representative:

1. Creates the legal entity profile.
2. Registers a Scope with Scope ID.
3. Selects target labels and Assessment Levels.
4. Selects the Audit Provider from the approved list.
5. Receives Scope-ID-specific credentials for the Audit Provider.
6. Submits the self-assessment.
7. After audit, the result is published to the Portal and visible only to OEMs to whom SalisAuto grants access.

### 8.3 Audit Provider Selection

SalisAuto evaluated four TISAX-accredited Audit Providers:

| Provider | Region | Estimate (EUR) | Selected |
|----------|--------|----------------|----------|
| TÜV NORD | DE, ME | ~38,000 | Shortlisted |
| TÜV SÜD | DE, ME | ~42,000 | Shortlisted |
| DEKRA | DE | ~36,000 | Not shortlisted (no ME presence) |
| Bureau Veritas | DE, ME | ~40,000 | Selected |

Bureau Veritas selected for Middle East presence and prior experience with KSA-hosted automotive suppliers.

---

## 9. Common Findings and Remediation Playbook

### 9.1 Top Findings

| # | Finding | Frequency | Remediation |
|---|---------|-----------|-------------|
| F1 | Awareness training not differentiated for confidential-handling roles | High | Add role-based awareness modules |
| F2 | OEM-specific data SOPs absent | High | Author SOP per OEM integration |
| F3 | Non-production data not masked / synthetic | High | Implement data masking pipeline |
| F4 | Logging retention < 12 months | Med | Move to S3 Glacier; lifecycle policy |
| F5 | Mobile device controls not enforced on BYOD | Med | Restrict OEM data access from BYOD |
| F6 | Supplier flow-down clauses missing TISAX requirement | Med | Update MSA template |
| F7 | Site access log retention < 6 months | Med | Extend retention; CCTV 60-day default |
| F8 | Incident management lacks OEM-notification scenario | Med | Add OEM notification step to IR runbook |
| F9 | Cloud annexe responsibility matrix not signed | Low | Refresh AWS SCR |
| F10 | Maturity self-score inflated vs evidence | Low | Independent reviewer scoring |

### 9.2 Remediation Playbook Steps

1. **Acknowledge** within 5 working days.
2. **Communicate** to Audit Provider via ENX Portal.
3. **Plan** within 15 working days.
4. **Implement** within 90 days for minor; 30 days for major.
5. **Submit corrective action plan evidence** via Portal.
6. **Verify** by Audit Provider.

---

## 10. Use Cases

### 10.1 OEM Onboarding Trigger

Toyota Saudi Arabia (Abdul Latif Jameel) announces that all integrated DMS partners must hold TISAX Info High by 2027. The Compliance Officer initiates the readiness sprint: registers Scope on ENX Portal, selects Bureau Veritas, runs internal self-assessment, closes 7 gaps over 4 months, hosts the audit, achieves Info High label, and shares the Scope ID with Toyota's procurement team within the deadline.

### 10.2 Confidential Add-On Label

BMW Group's importer integrates SalesNet with SLIS-GMS for parts ordering and warranty workflows. BMW requests the Confidential add-on label in addition to Info High. The Compliance Officer expands scope to include BMW SalesNet data flows, drafts the BMW-specific SOP, runs a delta self-assessment, requests scope extension with Bureau Veritas, and adds the Confidential label within 90 days.

### 10.3 Surveillance Cycle

Two years after initial label issuance, the Audit Provider conducts a surveillance assessment focused on residual risk areas and previous CAP closure verification. The Compliance Officer hosts the 3-day remote review, demonstrates closure of all previous CAP items, and confirms label continuity through Year 3.

---

## 11. Related Topics

- Playbook 1: NCA ECC audit prep — domestic regulatory baseline.
- Playbook 2: SAMA CSF audit prep — financial sector baseline.
- Theme 06 (`02_oem_integrations_overview.md`) — OEM integration architecture.
- `_TOPIC_FULL/12_security_and_hardening.md`.
- VDA ISA cross-walk with ISO 27001 Annex A.

## 12. Sources

- VDA ISA Information Security Assessment catalogue (current version).
- ENX Association TISAX Participant Handbook.
- ENX TISAX Assessment & Results Process documentation.
- ENX TISAX Portal user guide.
- VDA ISA Maturity Level definitions.
- ISO/IEC 27001:2022 cross-walk reference.

## 13. Audiences

- Compliance Officer (primary owner).
- CISO (sponsor).
- CTO (technical control owner).
- DPO (data label considerations).
- OEM integration leads (downstream consumer).
- ENX Portal authorised representative.
- TISAX-accredited Audit Providers.
