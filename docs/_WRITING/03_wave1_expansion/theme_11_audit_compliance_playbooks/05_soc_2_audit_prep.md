# SOC 2 Type 2 Audit Preparation Playbook

## Executive Summary

SOC 2 (Service Organization Control 2) is an AICPA framework that lets a service organisation demonstrate to customers — through an independent CPA-firm report — that controls relevant to security, availability, processing integrity, confidentiality, and privacy are designed effectively (Type 1) and operating effectively over a period (Type 2). For SalisAuto, the SOC 2 Type 2 report is the single most powerful sales artifact for enterprise buyers in KSA, GCC, and any future US/EU prospects — it is the document the customer's CISO will ask for before contract signature. SalisAuto is targeting its first SOC 2 Type 2 report by Q4 2026, with the observation window starting June 2026 and the report issued December 2026. This playbook walks through the five Trust Services Criteria (TSC) and SalisAuto's mapping, the Type 1 vs Type 2 decision (SalisAuto goes straight to Type 2 with a 6-month initial observation), evidence collection workflow (Drata-style automation), AICPA reporting standards (SSAE No. 18 and SSAE No. 21), the gap assessment template, the auditor selection criteria (CPA firm registered with AICPA Peer Review), and the common findings pattern. A compliance officer can run the SOC 2 program with this playbook as the operating manual, supported by the underlying ISO 27001 control framework (every SOC 2 criterion maps to a SalisAuto control already documented in the ISO 27001 SoA).

## Table of Contents

1. SOC 2 — The Framework
2. The Five Trust Services Criteria
3. Type 1 vs Type 2 Decision
4. SalisAuto's TSC Selection
5. Criteria-to-Control Mapping
6. Evidence Collection Workflow
7. Gap Assessment Template
8. AICPA Reporting Standards
9. CPA Firm Selection
10. The Observation Window
11. The Audit Report Structure
12. Common Findings & Remediation
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. SOC 2 — The Framework

### 1.1 Owner

SOC 2 is governed by the AICPA (American Institute of CPAs). The current authoritative criteria are the **2017 Trust Services Criteria** (TSC) with **2022 revisions** that align security criteria more closely with COSO 2013 and add specificity around remote workforce and cloud.

### 1.2 Audience

SOC 2 reports are restricted (not public). They are designed to be shared with current and prospective customers under NDA so those customers can rely on the service organisation's controls when evaluating their own internal control over financial reporting or operations.

### 1.3 Position in the Compliance Stack

SOC 2 sits alongside ISO 27001 — both address information security, both have similar control coverage. The key differences:

| Aspect | ISO 27001 | SOC 2 |
|--------|-----------|-------|
| Geography | Global | Primarily US (but globally recognised) |
| Standard owner | ISO | AICPA |
| Auditor | Certification body | CPA firm |
| Output | Certificate | Report |
| Public? | Certificate is public; SoA isn't | Report fully confidential |
| Cycle | 3-yr cert + surveillance | Annual report |
| Cost | $$ | $$$ |

Many SalisAuto enterprise prospects ask for both.

---

## 2. The Five Trust Services Criteria

### 2.1 Security (Common Criteria — Mandatory)

Security is the **mandatory** TSC; every SOC 2 includes it. It contains 9 Common Criteria series:

- **CC1** — Control environment.
- **CC2** — Communication and information.
- **CC3** — Risk assessment.
- **CC4** — Monitoring activities.
- **CC5** — Control activities.
- **CC6** — Logical and physical access controls.
- **CC7** — System operations.
- **CC8** — Change management.
- **CC9** — Risk mitigation.

### 2.2 Availability (Optional)

The system is available for operation and use as committed or agreed. Adds criteria around capacity, environmental protection, backup, and disaster recovery.

### 2.3 Processing Integrity (Optional)

System processing is complete, valid, accurate, timely, and authorised. Adds criteria around input validation, processing controls, error handling, output controls.

### 2.4 Confidentiality (Optional)

Information designated as confidential is protected. Adds criteria around classification, retention, destruction.

### 2.5 Privacy (Optional)

Personal information is collected, used, retained, disclosed, and disposed of in conformity with the entity's commitments. Adds GDPR-like criteria.

---

## 3. Type 1 vs Type 2 Decision

### 3.1 Type 1

Auditor opines on whether controls are **designed** appropriately and **in place** as of a single date. No operating-effectiveness testing.

- Pros: Fast (4–6 weeks); cheap; produces a report customers can see.
- Cons: Weak evidence; many customers won't accept Type 1 alone.

### 3.2 Type 2

Auditor opines on Type 1 plus whether controls **operated effectively** over a period (typically 6–12 months).

- Pros: Strong evidence; the report enterprise customers actually want.
- Cons: Requires observation window; more expensive; first report takes 9–12 months wall-clock.

### 3.3 SalisAuto Decision

SalisAuto goes **straight to Type 2** with a **6-month initial observation window** (June–November 2026). Type 1 first is sometimes recommended for first-time entities; SalisAuto skips because the ISO 27001 work in 2025–H1 2026 already established effective controls.

---

## 4. SalisAuto's TSC Selection

SalisAuto's first SOC 2 covers:

- **Security** (mandatory).
- **Availability** (customer expectation for SaaS).
- **Confidentiality** (customer expectation for customer data).

Privacy and Processing Integrity are excluded from the first report; they will be added in Year 2 as the GDPR/PDPL programme matures (privacy) and as the transaction-financial integration work concludes (processing integrity).

---

## 5. Criteria-to-Control Mapping

### 5.1 Mapping Approach

Every TSC criterion maps to one or more controls in SalisAuto's control framework (CTRL-001 through CTRL-247) and, transitively, to ISO 27001 Annex A controls.

### 5.2 Sample Mappings

| TSC | Criterion | SalisAuto Control(s) | ISO 27001 |
|-----|-----------|----------------------|-----------|
| CC1.1 | Demonstrates commitment to integrity & ethics | CTRL-001 Code of conduct | A.5.10, A.7.4 (legacy) |
| CC1.2 | Board independence & oversight | CTRL-002 Board charter | A.5.2 |
| CC1.3 | Org structure, authority, responsibility | CTRL-003 Org chart | A.5.2 |
| CC1.4 | Attracts/develops/retains competent | CTRL-004 HR practices | A.6.1, A.6.3 |
| CC1.5 | Holds individuals accountable | CTRL-005 Performance mgmt | A.6.4 |
| CC2.1 | Obtains/uses relevant info | CTRL-010 KPI dashboard | A.5.36 |
| CC2.2 | Internal communication | CTRL-011 All-hands; town hall | A.5.1 |
| CC2.3 | External communication | CTRL-012 Customer comms | A.5.1 |
| CC3.1 | Specifies objectives | CTRL-020 Strategic objectives | A.5.1 |
| CC3.2 | Identifies & analyses risk | CTRL-021 Risk register | A.5.7, A.6.1 (risk) |
| CC3.3 | Considers fraud potential | CTRL-022 Fraud risk assessment | A.5.7 |
| CC3.4 | Identifies/analyses change | CTRL-023 Change risk assessment | A.8.32 |
| CC4.1 | Selects/develops monitoring | CTRL-030 KPI dashboard | A.5.36 |
| CC4.2 | Evaluates/communicates deficiencies | CTRL-031 NC tracker | A.5.35 |
| CC5.1 | Selects/develops control activities | CTRL-040 Control framework | A.5.1 |
| CC5.2 | Selects/develops general IT controls | CTRL-041 ITGC | A.8 series |
| CC5.3 | Deploys through policies/procedures | CTRL-042 Policy framework | A.5.1 |
| CC6.1 | Restricts logical/physical access | CTRL-050 RBAC, CTRL-051 MFA | A.5.15, A.9.4 |
| CC6.2 | Authorises new internal/external | CTRL-052 Provisioning | A.5.16 |
| CC6.3 | Authorises/modifies/removes access | CTRL-053 JML process | A.5.17 |
| CC6.4 | Restricts physical access | CTRL-054 Office badges | A.7.2 |
| CC6.5 | Discontinues/disposes assets | CTRL-055 Asset retirement | A.7.14 |
| CC6.6 | External access boundaries | CTRL-056 Network controls | A.8.20 |
| CC6.7 | Restricts transmission/movement | CTRL-057 DLP, encryption | A.8.12, A.8.24 |
| CC6.8 | Prevents/detects unauthorized software | CTRL-058 EDR | A.8.7 |
| CC7.1 | Detection/monitoring procedures | CTRL-060 CloudWatch | A.8.16 |
| CC7.2 | Monitors anomalies | CTRL-061 GuardDuty | A.8.16 |
| CC7.3 | Evaluates incidents | CTRL-062 IR triage | A.5.25 |
| CC7.4 | Responds to incidents | CTRL-063 5-phase IR | A.5.26 |
| CC7.5 | Recovers from incidents | CTRL-064 DR | A.5.30, A.8.14 |
| CC8.1 | Authorises/designs/develops changes | CTRL-070 Change mgmt | A.8.32 |
| CC9.1 | Risk-mitigation activities | CTRL-080 Risk treatment | A.5.7 |
| CC9.2 | Vendor risk management | CTRL-081 Vendor risk | A.5.19–22 |
| A1.1 | Maintains/monitors capacity | CTRL-090 Capacity mgmt | A.8.6 |
| A1.2 | Environmental protections, backup, DR | CTRL-091 BCP/DR | A.8.13, A.8.14 |
| A1.3 | Tests recovery plans | CTRL-092 DR test | A.5.30 |
| C1.1 | Identifies confidential info | CTRL-100 Classification | A.5.12 |
| C1.2 | Disposes of confidential info | CTRL-101 Disposal | A.8.10 |

---

## 6. Evidence Collection Workflow

### 6.1 Continuous Evidence Collection

SOC 2 Type 2 demands evidence across the entire observation window, not just on audit day. SalisAuto uses **Drata** (or Vanta/Secureframe equivalent) to continuously collect:

- Cloud configuration evidence (AWS Config snapshots).
- Identity evidence (Okta user lists, MFA enrollment).
- Vulnerability evidence (Snyk, GitHub Advanced Security).
- HR evidence (Workday — hires, terminations, training).
- Change evidence (GitHub PRs, JIRA tickets).
- Incident evidence (PagerDuty incidents).

### 6.2 Sampling

Auditors don't review every evidence item. They sample. For population sizes:

- 1–25: review all.
- 26–250: sample 25.
- 251–2,500: sample 45.
- > 2,500: sample 60.

Population of changes over 6 months might be ~1,800 PRs → sample 45.

### 6.3 Evidence Quality Standards

Each evidence item must show:

- The date/timestamp (within observation window).
- The control being demonstrated.
- The subject (user, system, ticket).
- The outcome (approved, blocked, escalated).

A screenshot lacking timestamp is reject.

### 6.4 PBC (Provided By Client) List

The auditor issues a PBC list at start of fieldwork. Compliance officer tracks each item in JIRA, assigns owner, due date. SalisAuto's target: 95% of PBC closed within 5 working days of request.

---

## 7. Gap Assessment Template

### 7.1 Gap Assessment Workflow

Before observation window starts, run a gap assessment:

1. List every TSC criterion.
2. For each, identify SalisAuto's current control.
3. Score: Met, Partially Met, Not Met.
4. For Not Met / Partial — open remediation ticket with due date before observation window starts.
5. Re-test pre-observation.

### 7.2 Gap Assessment Template

```
TSC: CC6.6
Criterion: Restricts the transmission, movement, and removal of information to
authorised internal and external users.
Current control: TLS 1.2+ for all transit; egress restrictions in AWS Security
Groups; email DLP via Microsoft Purview.
Gap: Cloud DLP not yet covering Box and Dropbox.
Severity: Medium
Remediation: Extend Purview to Box; add Dropbox to scope.
Owner: CISO
Target: 2026-05-31 (before observation window June 1)
Status: In progress
```

### 7.3 SalisAuto Gap Assessment Results (Q1 2026)

- Total criteria: 64 (Security 33 CC, Availability 3 A1, Confidentiality 2 C1; plus subcriteria).
- Met: 51.
- Partially met: 11.
- Not met: 2.
- Remediation plan: 13 items, all due before June 1, 2026.

---

## 8. AICPA Reporting Standards

### 8.1 SSAE No. 18 / No. 21

The AICPA Statement on Standards for Attestation Engagements (SSAE) No. 18, as amended by SSAE No. 21, governs SOC 2 engagements. Key points:

- Auditor must be independent.
- Auditor must obtain written representation from management.
- Auditor must consider materiality.
- Report must include specific sections (independent service auditor's report, management's assertion, system description, criteria, controls, tests, results).

### 8.2 Report Sections

```
Section 1 — Independent Service Auditor's Report (the opinion)
Section 2 — Management's Assertion (signed by management)
Section 3 — System Description (the service organisation's description)
Section 4 — Trust Services Criteria, related controls, tests, results
Section 5 — Other information provided by the service organisation (optional)
```

### 8.3 Opinion Types

- **Unqualified** — controls are suitably designed and operating effectively. Goal.
- **Qualified** — exception in specific area; rest is clean.
- **Adverse** — controls not suitably designed or not operating; bad.
- **Disclaimer** — auditor unable to form opinion; bad.

---

## 9. CPA Firm Selection

### 9.1 Selection Criteria

- Registered with AICPA Peer Review.
- SOC 2 experience (preferably with SaaS, MENA).
- Reasonable price ($30k–$80k for first Type 2 in this scope).
- Lead auditor accessible.
- Reputation with target customers.

### 9.2 SalisAuto Shortlist

- **A-LIGN** — strong SaaS reputation; ~$65k.
- **Schellman** — premium brand; ~$85k.
- **Prescient Assurance** — competitive; ~$45k.
- **MENA accounting firm partnerships** — local, ~$50k.

Selected: A-LIGN (Q1 2026 decision).

---

## 10. The Observation Window

### 10.1 Window Selection

First Type 2 SalisAuto window: **June 1, 2026 — November 30, 2026** (6 months).

After Year 1, the standard window is 12 months (calendar year or fiscal year).

### 10.2 What Happens During the Window

- Continuous evidence collection.
- Monthly internal mini-audits against TSC.
- Monthly auditor checkpoint calls.
- Findings remediated in real time (vs at-audit).

### 10.3 Window Discipline

A single control failure during the window can cause an exception in the report. Therefore:

- All sensitive controls have backup performers (a holiday absent owner isn't an excuse).
- All evidence collected with timestamps.
- All exceptions documented immediately with reason.

---

## 11. The Audit Report Structure

### 11.1 Report Length

A typical SOC 2 Type 2 report is 60–150 pages.

### 11.2 Section 4 — Controls Detail

The largest section. For each control:

```
Criterion: CC6.1
Control description: SalisAuto restricts logical access through multi-factor
authentication and role-based access controls (RBAC) on production systems.
Tests performed:
  T1. Inspected 25 randomly selected user access records to verify provisioning
      followed the documented process.
  T2. For 25 sampled administrative actions, observed that 2FA was enforced.
  T3. Inspected a sample of 45 PRs to verify access changes followed change
      management.
Results: No exceptions noted.
```

### 11.3 Bridge Letter / Continued Reliance

Customers may request a "bridge letter" covering the gap between the last report's window-end and today. SalisAuto issues bridge letters quarterly.

---

## 12. Common Findings & Remediation

| # | Finding | Remediation |
|---|---------|------------|
| F1 | Termination access revocation > 24h | HR-IT bridge automation |
| F2 | Quarterly access review skipped 1 quarter | Calendar lock + escalation |
| F3 | Vulnerability scan not run on schedule | Auto-scheduled scan |
| F4 | Change approved without ticket | PR template, CI check |
| F5 | Encryption key rotation overdue | KMS automation |
| F6 | Incident retro not held | PIR template, mandatory step |
| F7 | Vendor risk review skipped | Quarterly tracker |
| F8 | Capacity threshold breached without action | Alert + on-call playbook |

---

## 13. Use Cases

### 13.1 First Type 2 Report

December 2026 — report issued. Compliance officer reviews draft, negotiates Section 5 wording, CEO signs management's assertion. PDF distributed to enterprise prospects under NDA.

### 13.2 Customer Asks for Bridge Letter

A customer requests a bridge letter from December 1 (report end) through today (e.g., March 15). Compliance officer requests from A-LIGN; turnaround 5 working days; SalisAuto sends bridge letter under NDA.

### 13.3 Mid-Window Control Failure

In September, the quarterly access review is delayed. Compliance officer documents incident, completes review in catch-up, notifies auditor. Auditor flags as exception unless rapidly remediated with explanation.

### 13.4 Auditor Requests Additional Sample

Auditor expands sample on CC6.1 from 25 to 45 due to growth in user base. Compliance officer provides extended sample within 3 working days.

### 13.5 Adding Privacy in Year 2

In planning for Year 2, sponsor decides to add Privacy. Compliance officer maps Privacy criteria to existing GDPR programme, identifies gaps, plans remediation, agrees with auditor on scope expansion.

---

## 14. Related Topics

- Theme 11 overview (control framework).
- Theme 11 ISO 27001 playbook (shared controls).
- Theme 11 GDPR/PDPL playbook (privacy).
- Theme 10: Risk management.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 15. Sources

- AICPA TSP Section 100 (2017 with 2022 revisions).
- AICPA SSAE No. 18 and No. 21.
- AICPA SOC 2 Description Criteria DC Section 200.
- A-LIGN guidance documents.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 16. Audiences

- Compliance officer (primary).
- CISO (sponsor).
- Sales (downstream consumer of the report).
- CPA firm.
- Enterprise prospects.
