# FedRAMP-Equivalent KSA Audit Prep: NCA CCC + Government Procurement

## Executive Summary

Saudi Arabia is rapidly building a FedRAMP-equivalent regime for cloud services consumed by government bodies. The cornerstone is the National Cybersecurity Authority's Cloud Cybersecurity Controls (CCC) plus complementary procurement, data-residency, and classification rules. For SalisAuto and SLIS-GMS, the relevance is two-fold: (1) any time we host a government fleet client's data we inherit a chain of controls that the customer is audited against, and (2) our own ability to bid on government tenders depends on Cloud Service Provider (CSP) certification of our SaaS stack. This document is the audit-prep playbook covering scope, evidence, gaps, and timeline.

## Table of Contents

1. The KSA Government Cloud Regime in Context
2. NCA Cloud Cybersecurity Controls (CCC-1:2020) Walkthrough
3. Data Classification & Residency Obligations
4. Procurement Pathway: Etimad, Local Content, and CCC Certification
5. Evidence Architecture for Audit
6. Gap Assessment for SalisAuto/SLIS-GMS Today
7. Twelve-Month Roadmap to Audit-Ready
8. Use Cases, Related Topics, Sources, Audiences

## 1. The KSA Government Cloud Regime in Context

The Kingdom does not call its regime "FedRAMP" but the architectural choices mirror it: a national authority defines a baseline of controls, an authorization process gates CSPs into a marketplace, and government customers consume from the authorized list. The actors:

- **NCA** (National Cybersecurity Authority) — issues the CCC, the ECC, the OTCC, and the Critical Systems Cybersecurity Controls. CCC is the cloud overlay.
- **CST** (Communications, Space and Technology Commission) — licenses CSPs operating in KSA, classifies them by tier (A, B, C), and enforces the Cloud Computing Regulatory Framework.
- **SDAIA** (Saudi Data & AI Authority) — owns the Personal Data Protection Law (PDPL) and data classification standards.
- **DGA** (Digital Government Authority) — runs procurement-side rules including the Government Cloud First policy and the Cloud Marketplace.
- **MCIT** — oversight on national digital infrastructure.

The Cloud First Policy (issued 2020, updated 2023) mandates that government entities prefer cloud over on-prem, and prefer authorized CSPs whose offerings are aligned with CCC and data residency. The Cloud Computing Regulatory Framework (CCRF v2) sets the licensing categories: Category A CSPs may host government Level 3 and Level 4 data; Category C is restricted to public data only.

```
+--------------------------------------------------+
|   KSA "FedRAMP-Equivalent" Stack                 |
+--------------------------------------------------+
|  NCA CCC-1:2020  --> Cloud security baseline     |
|  CST CCRF v2     --> CSP licensing & categories  |
|  SDAIA PDPL      --> Personal data protection    |
|  DGA Cloud First --> Procurement preference      |
|  Etimad          --> Tender platform             |
+--------------------------------------------------+
        |                                           
        v                                           
   Authorized CSP List  -->  Government customers   
```

For SLIS-GMS, the practical chain is: *we operate as a SaaS provider* whose underlying IaaS is an authorized CSP (e.g., Oracle Jeddah, Google Dammam, STC Cloud, Mobily Cloud, Saudi Cloud Services). Our SaaS layer must inherit and extend the CCC controls.

## 2. NCA Cloud Cybersecurity Controls (CCC-1:2020) Walkthrough

CCC-1:2020 is structured around four main domains and approximately 96 controls. The domains:

| Domain | Focus | Controls (approx.) |
|---|---|---|
| 1. Cybersecurity Governance | Strategy, roles, risk, awareness | 18 |
| 2. Cybersecurity Defence | Asset, identity, data, network, app, cryptography | 47 |
| 3. Cybersecurity Resilience | BCM, incident, log management | 12 |
| 4. Third-Party & Cloud | CSP relationship, supply chain | 19 |

The CCC distinguishes between **CSP controls** (the cloud provider) and **CST controls** (the cloud subscriber / tenant). SalisAuto sits in *both* roles depending on the relationship:

- When we resell or repackage cloud services into our SaaS (SLIS-GMS for a government client), we are a **CSP** and inherit CSP-side controls.
- When we use Microsoft 365 or AWS for our own operations, we are a **CST** and apply CST-side controls.

Key CSP-side controls that SLIS-GMS must demonstrably implement:

- **CCC-2-1-1** Asset Management: every cloud asset cataloged with owner, classification, location.
- **CCC-2-3-1** Data Protection: encryption at rest and in transit using approved algorithms (AES-256, TLS 1.2+).
- **CCC-2-3-3** Data Residency: government Level 3/4 data physically inside KSA.
- **CCC-2-5-1** Identity & Access: MFA for all admin access, separation of customer tenants.
- **CCC-4-1-2** Right to Audit: customer (government entity) may audit at any time.
- **CCC-4-1-5** Transparent Sub-processors: full disclosure of every sub-processor, region, and purpose.

```
+------------------- CCC-1:2020 -------------------+
|                                                  |
|   D1: Governance  --[18 controls]--> Strategy    |
|   D2: Defence     --[47 controls]--> Tech ctrls  |
|   D3: Resilience  --[12 controls]--> BCM/IR      |
|   D4: 3P & Cloud  --[19 controls]--> Supply chain|
|                                                  |
|   Each control is mapped to: CSP / CST / Both    |
+--------------------------------------------------+
```

## 3. Data Classification & Residency Obligations

SDAIA's Data Classification Policy defines four levels: Public, Restricted, Confidential, Top Secret. CST's CCRF maps these to cloud tiers:

| Data Level | Definition | Permitted Cloud Tier | Residency |
|---|---|---|---|
| Level 1 (Public) | Open data | Any Cat A/B/C | Any |
| Level 2 (Restricted) | Internal | Cat A/B | KSA preferred |
| Level 3 (Confidential) | Sensitive personal/operational | Cat A only | KSA required |
| Level 4 (Top Secret) | National security | Cat A + sovereign | KSA required + sovereign keys |

For a government fleet (e.g., a ministry's vehicle fleet handled by SLIS-GMS) we usually deal with Level 2-3 data: driver names, license numbers, vehicle locations, maintenance records. If we host on Oracle Jeddah Region or Google Dammam, residency is satisfied. We must additionally prove:

- Encryption keys under customer (government) control (BYOK or HYOK).
- No cross-border data flow without explicit consent.
- Backup and DR replicas also in KSA.
- Log data (where it may contain Level 3 attributes) retained in KSA.

## 4. Procurement Pathway: Etimad, Local Content, and CCC Certification

The procurement journey:

```
Tender Posted on Etimad  -->  Pre-qualification check
       |
       v
CCC-Aligned CSP Required? ---YES---> Must show CSP cert
       |
       NO
       v
Local Content score (LCGPA)  -->  Final scoring
       |
       v
Award --> Contract --> Quarterly compliance reporting
```

Three certifications/registrations matter for SLIS-GMS:

1. **Etimad registration** — the unified government procurement portal. Required for any bid.
2. **CST CSP License** — Category A, B, or C. SalisAuto would pursue Category B initially (covers Level 1-2 data) and elevate to Category A only when a government client requires it.
3. **LCGPA Local Content Certificate** — Local Content & Government Procurement Authority. Higher local content score = price preference up to 10% in tender evaluation.

Local content for our SaaS is calculated as: (Saudi salaries + Saudi-purchased goods + locally-developed IP) / (Total cost). To score well we must document Saudi engineer salaries, Riyadh-developed code, and locally-hosted infrastructure.

## 5. Evidence Architecture for Audit

The audit body (a CST-authorized auditor or NCA inspector) will request evidence in a standard form. We pre-build the evidence locker:

```
/audit-locker/
  /CCC/
    /D1_Governance/
      policy_set_v2.pdf
      board_charter.pdf
      risk_register_q1.xlsx
    /D2_Defence/
      asset_inventory_export.csv
      encryption_attestation.pdf
      iam_role_matrix.xlsx
      pen_test_report_2026Q1.pdf
    /D3_Resilience/
      bcm_plan_v3.pdf
      ir_runbook_v4.pdf
      dr_test_2026_03.pdf
    /D4_ThirdParty/
      subprocessor_register.xlsx
      csp_contract_oracle.pdf
      audit_rights_letter.pdf
  /Etimad/
    cr_extract.pdf
    zatca_compliance_cert.pdf
  /LCGPA/
    local_content_calculation_2026.xlsx
    saudi_employee_roster.xlsx
```

Every control gets at minimum: a written procedure (the "what"), a recent execution record (the "when/who"), and a sample artifact (the "proof"). For continuous controls (logging, MFA), the artifact is a monthly attestation dump.

## 6. Gap Assessment for SalisAuto/SLIS-GMS Today

Honest baseline as of Q2 2026:

| Domain | Current State | Gap | Effort |
|---|---|---|---|
| D1 Governance | ECC implementation in progress | Cloud-specific policies missing | Medium |
| D2 Defence | MFA, TLS, AES-256 in place; tenant isolation partial | Multi-tenant data segregation hardening | High |
| D3 Resilience | BCM draft from ISO 22301 work | Cloud DR test cadence not formal | Medium |
| D4 Third-Party | Oracle and Google contracts | Sub-processor register not published | Low |
| Etimad reg | Done for SalisAuto LLC | SLIS-GMS as separate brand not registered | Low |
| CST License | Not held | Apply for Cat B | High (6-9 mo) |
| LCGPA | 42% local content | Push to 55% | Medium |

The CST Category B license is the long pole: application requires CCC-aligned controls already in place, two years of audited financials, and a Saudi-incorporated entity. SalisAuto LLC qualifies; SLIS-GMS may need to be a registered trade name or subsidiary.

## 7. Twelve-Month Roadmap to Audit-Ready

```
Q1 2026  --> Gap closure on CCC D1/D4 + Etimad refresh
Q2 2026  --> Tenant isolation hardening + DR test program
Q3 2026  --> CST Cat B license application + LCGPA audit
Q4 2026  --> Mock audit by external assessor + remediation
Q1 2027  --> Authorization in hand; first gov bid
```

Critical path: CST application requires CCC self-attestation; CCC self-attestation requires the evidence locker; the evidence locker requires the cloud-specific policies. We sequence accordingly.

## 8. Three Use Cases

**Use Case A: Ministry-of-Municipal-Affairs Fleet Tender.** A 12,000-vehicle fleet maintenance tender is posted on Etimad with a CCC-Category-B requirement. SalisAuto needs to bid through SLIS-GMS. Without the license, we are ineligible. With the license and our 55% local content, we win a 7-10% price preference over GCC competitors.

**Use Case B: Hosting Government-Affiliated University Workshop.** A university wants its fleet workshop managed by SLIS-GMS. Their compliance team requests our CCC alignment statement and sub-processor list. We provide it from the evidence locker in 48 hours instead of rebuilding from scratch.

**Use Case C: Audit Right Triggered by Suspected Incident.** A government client suspects a data leak. They exercise CCC-4-1-2 audit rights. Our pre-built locker, runbooks, and log retention let us respond within the 72-hour clock without operational disruption.

## Related Topics

- `theme_11_audit_compliance_playbooks/01_nca_ecc_audit_prep.md`
- `theme_11_audit_compliance_playbooks/08_nca_otcc_audit_prep.md`
- `theme_01_saudi_regulatory/` (PDPL, residency notes)
- `theme_07_partner_channel/` (CSP partnerships)

## Sources

- NCA Cloud Cybersecurity Controls CCC-1:2020 (public PDF)
- CST Cloud Computing Regulatory Framework v2 (2023)
- SDAIA Personal Data Protection Law Implementing Regulations
- DGA Cloud First Policy
- LCGPA Local Content Calculation Guide
- Etimad procurement portal documentation
- Internal SalisAuto compliance assessment Q2 2026

## Audiences

- CISO and compliance lead (primary)
- Government accounts BD team
- SLIS-GMS product engineering (controls owner)
- Legal & contracts
- Finance (LCGPA calculation owner)
