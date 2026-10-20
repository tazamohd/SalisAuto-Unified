# NIST CSF v2.0 Audit Prep for SalisAuto / SLIS-GMS

## Executive Summary

NIST Cybersecurity Framework version 2.0 (released February 2024) introduced the **Govern** function alongside the original five (Identify, Protect, Detect, Respond, Recover), restructured the categories, and explicitly broadened scope from critical infrastructure to organisations of all sizes and sectors. For SalisAuto / SLIS-GMS, CSF 2.0 is not a regulatory mandate in KSA, but it is the lingua franca that translates our existing NCA ECC-2, SAMA CSF and ISO 27001 evidence into terms North-American and European enterprise buyers understand. This document maps every CSF 2.0 subcategory to a SalisAuto control, establishes our current and target profiles, and provides the 12-week plan to reach Tier 3 (Repeatable) across all six functions before the FY26 enterprise sales cycle.

## Table of Contents

1. Why NIST CSF 2.0
2. The Six Functions at a Glance
3. Current Profile and Target Profile
4. Function-by-Function Mapping
5. Tier Progression (1-4)
6. Crosswalk to KSA Frameworks
7. 12-Week Readiness Plan
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why NIST CSF 2.0

Three forces are pushing CSF onto the SalisAuto roadmap. First, our largest US-headquartered prospects — two Tier-1 automotive OEMs with KSA operations — embed CSF profile maturity in their third-party risk questionnaires; both moved from CSF 1.1 to 2.0 in 2025. Second, our cyber-insurance broker (Marsh) now offers 12% premium reductions for organisations attesting to CSF Tier 3+. Third, CSF 2.0's new **Govern** function aligns one-to-one with NCA ECC-2's governance domain, allowing us to write evidence once and present it three times.

CSF is voluntary and risk-based, not prescriptive. It is an outcomes framework: it tells you what good looks like, not exactly how to get there. That makes it an ideal "umbrella" view above the prescriptive controls of ECC, SAMA CSF and ISO 27001.

## 2. The Six Functions at a Glance

```
            +-------------+
            |   GOVERN    |  <- New in v2.0
            +------+------+
                   |
   +--------+------+------+--------+
   |        |             |        |
IDENTIFY PROTECT  DETECT  RESPOND  RECOVER
```

| Function | Categories | Subcategories | SalisAuto Owner |
|---|---|---|---|
| Govern (GV) | 6 | 31 | CEO + CISO |
| Identify (ID) | 3 | 21 | CISO |
| Protect (PR) | 5 | 22 | Head of Platform Eng |
| Detect (DE) | 3 | 11 | SOC Lead |
| Respond (RS) | 5 | 13 | IR Manager |
| Recover (RC) | 4 | 8 | BCP Manager |

Total: 26 categories, 106 subcategories.

## 3. Current Profile and Target Profile

The CSF "Profile" is the mechanism for tailoring the framework. SalisAuto's profile process:

1. List business mission objectives (uptime, customer trust, regulatory standing, growth).
2. For each subcategory, score current (0-4) and target (0-4) maturity.
3. Identify gaps, prioritise by risk × business impact.
4. Build action plan.

Aggregate snapshot (May 2026):

| Function | Current Tier | Target Tier | Priority Gaps |
|---|---|---|---|
| Govern | 2.1 | 3.5 | GV.SC (Supply Chain Risk) |
| Identify | 2.8 | 3.5 | ID.IM (Improvement) |
| Protect | 3.0 | 3.5 | PR.IR (Tech Infrastructure Resilience) |
| Detect | 2.4 | 3.5 | DE.AE (Adverse Event Analysis) |
| Respond | 2.6 | 3.5 | RS.CO (Communication) |
| Recover | 2.2 | 3.5 | RC.CO (Communication) |

## 4. Function-by-Function Mapping

### 4.1 Govern (GV)

CSF 2.0's flagship addition. Categories: Organizational Context (GV.OC), Risk Management Strategy (GV.RM), Roles, Responsibilities, and Authorities (GV.RR), Policy (GV.PO), Oversight (GV.OV), Cybersecurity Supply Chain Risk Management (GV.SC).

SalisAuto evidence: Board cybersecurity charter, quarterly board reporting, CISO job description, security policy stack (28 documents), SBOM programme, vendor security assessment process, supplier code of conduct, ESG report (cyber section).

Gap: GV.SC-07 (Approval of changes to supplier relationships based on cyber risk) — currently informal; remediation = formalise procurement gate.

### 4.2 Identify (ID)

Categories: Asset Management (ID.AM), Risk Assessment (ID.RA), Improvement (ID.IM).

ID.AM-01 (inventories of hardware) — Snipe-IT covers 100% of corporate and 92% of workshop terminals; gap remediation in progress.

ID.AM-02 (software) — covered via Intune for endpoints, AWS SSM Inventory for cloud, OWASP Dependency-Track for open-source.

ID.AM-04 (services) — service catalogue in Backstage, 97% coverage.

ID.AM-08 (systems, hardware, software, services are managed throughout their life cycles) — covered by asset-tagging-lifecycle programme.

ID.RA-08 (Processes for receiving, analyzing, and responding to vulnerability disclosures are established) — VDP published on `salisauto.com/security`.

### 4.3 Protect (PR)

Categories: Identity Management, Authentication and Access Control (PR.AA), Awareness and Training (PR.AT), Data Security (PR.DS), Platform Security (PR.PS), Technology Infrastructure Resilience (PR.IR).

PR.AA-01 (identities and credentials are managed) — Okta as IdP, MFA mandatory, just-in-time admin via AWS IAM Identity Center.

PR.DS-01 (data-at-rest is protected) — KMS, customer-managed keys for Tier-1 customers, S3 default encryption.

PR.DS-02 (data-in-transit is protected) — TLS 1.3 enforced, public-key pinning for mobile apps.

PR.PS-06 (Secure software development practices are integrated) — SSDF v1.1 mapping, SAST/DAST/IAST, threat modelling on every new service.

PR.IR-04 (Adequate resource capacity to ensure availability is maintained) — auto-scaling, capacity reviews.

### 4.4 Detect (DE)

Categories: Continuous Monitoring (DE.CM), Adverse Event Analysis (DE.AE).

DE.CM-01 (networks and network services are monitored) — VPC flow logs to OpenSearch, Suricata IDS on the workshop network.

DE.CM-09 (computing hardware and software are monitored) — CrowdStrike Falcon EDR.

DE.AE-02 (Potentially adverse events are analyzed) — SIEM (Splunk) with 47 use cases, MITRE ATT&CK coverage 68%.

DE.AE-07 (Cyber threat intelligence and other contextual information are integrated) — Recorded Future feed, ISACs (Auto-ISAC, FS-ISAC for fleet financial integrations).

### 4.5 Respond (RS)

Categories: Incident Management (RS.MA), Incident Analysis (RS.AN), Incident Response Reporting and Communication (RS.CO), Incident Mitigation (RS.MI).

Playbooks in PagerDuty: ransomware, data-breach, DDoS, supply-chain-compromise, insider-threat, lost-device, account-takeover.

RS.CO-02 (Internal and external stakeholders are notified of incidents) — 24h NCA notification clock, 72h SDAIA PDPL, customer SLA notifications via Statuspage.

### 4.6 Recover (RC)

Categories: Incident Recovery Plan Execution (RC.RP), Incident Recovery Communication (RC.CO).

RC.RP-01 (recovery portion of IR plan is executed) — DR runbooks per system, RTO/RPO matrix.

RC.CO-04 (Public updates on incident recovery are shared) — Statuspage, executive briefing template.

## 5. Tier Progression (1-4)

```
Tier 1 - Partial    : Ad hoc, reactive, limited awareness
Tier 2 - Risk Informed : Approved, not org-wide
Tier 3 - Repeatable : Formalised, updated based on changes
Tier 4 - Adaptive   : Continuous improvement, sharing
```

SalisAuto's target by EoY 2026: Tier 3 across all functions, Tier 4 in Protect and Detect by EoY 2027.

## 6. Crosswalk to KSA Frameworks

| CSF Function | NCA ECC-2 Domain | SAMA CSF Domain | ISO 27001:2022 Clause |
|---|---|---|---|
| Govern | Cybersecurity Governance | Cyber Security Leadership & Governance | 5, 6 |
| Identify | Cybersecurity Risk Management | Cyber Security Risk Management | 6.1 |
| Protect | Cybersecurity Defence | Cyber Security Operations & Technology | 8 |
| Detect | Cybersecurity Defence | Cyber Security Operations & Technology | 8.16 |
| Respond | Cybersecurity Resilience | Cyber Security Operations & Technology | 5.24-5.30 |
| Recover | Cybersecurity Resilience | Cyber Security Operations & Technology | 5.29 |

Evidence-reuse ratio: ~78%. Single evidence pack feeds NCA, SAMA, ISO 27001 and CSF self-attestation.

## 7. 12-Week Readiness Plan

```
W1-2    Profile workshop (current & target)
W3-4    Gap analysis & action plan
W5-6    Govern function uplift (supply chain)
W7-8    Detect function uplift (use cases)
W9      Recover communications plan
W10     Internal validation
W11     Independent attestation engagement
W12     Customer-facing summary report
```

Estimated effort: 90 person-days. Budget: SAR 180,000 incl. independent attestation.

## Use Cases

**Use Case A — Ford Pro RFP.** Ford Pro's fleet-services RFI requires a current/target CSF profile and Tier rating. SalisAuto submits the profile spreadsheet and the 12-week uplift plan; advances to RFP shortlist.

**Use Case B — Cyber-insurance renewal.** Marsh requests CSF self-attestation Tier 3+. SalisAuto provides the profile and independent attestation letter, securing 12% premium reduction (~SAR 95,000 annual saving).

**Use Case C — Board cyber update.** The Board Audit Committee receives a one-page CSF heatmap (red/amber/green by function) every quarter, replacing a 14-page technical report. Engagement improves; cyber budget for FY27 approved without challenge.

## Related Topics

- `01_nca_ecc_audit_prep.md`
- `02_sama_csf_audit_prep.md`
- `_TOPIC_SECURITY/SIEM use case catalogue`
- `_TOPIC_RISK/Risk register methodology`

## Sources

- NIST Cybersecurity Framework 2.0 (February 2024)
- NIST CSF 2.0 Quick Start Guide
- NIST CSF 2.0 Implementation Examples
- NIST IR 8286 series — Integrating Cybersecurity and ERM
- NCA ECC-2 controls catalogue (2024 edition)
- SAMA Cyber Security Framework v1.0
- ISO/IEC 27001:2022 controls

## Audiences

CISO, Security Architects, SOC, IR Team, BCP Manager, Procurement, Legal, Board Audit Committee, Sales Engineering, Compliance Officers, Independent Attesting Auditor, Cyber-insurance Broker.
