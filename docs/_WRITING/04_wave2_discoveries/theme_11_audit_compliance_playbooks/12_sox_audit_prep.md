# SOX Audit Prep for SalisAuto (US Listing Path)

## Executive Summary

Sarbanes-Oxley (SOX) is the US federal law that governs public-company financial-reporting integrity. If SalisAuto pursues a US listing (NYSE/NASDAQ direct, ADR, or de-SPAC), Sections 302 and 404 require CEO/CFO certification and an external auditor's opinion on Internal Control over Financial Reporting (ICFR). For a Saudi-incorporated company this is a multi-year transformation: process documentation, control design, evidence automation, and a year of operating-effectiveness testing. This document is the SOX readiness playbook covering scope, framework, control set, walkthroughs, technology, deficiency rating, and a realistic 24-month roadmap to first 404(b) opinion.

## Table of Contents

1. SOX Scope and Why It Matters for SalisAuto
2. The COSO 2013 + COBIT Frameworks
3. Significant Accounts and the Risk Assessment
4. Entity-Level vs. Process-Level vs. IT General Controls
5. The SalisAuto Control Set Draft
6. Walkthroughs, Testing, and Deficiency Evaluation
7. Technology, Automation, and Continuous Controls Monitoring
8. Twenty-Four-Month Roadmap, Use Cases, Sources

## 1. SOX Scope and Why It Matters for SalisAuto

SOX applies to any company filing with the SEC. If SalisAuto pursues:

- **Direct US listing** (Form S-1 or F-1): Full SOX from year one of filing; Section 404(a) management report immediately; 404(b) external auditor opinion the second year (after the EGC transition).
- **ADR Level III** (e.g., NYSE ADR with capital raise): Same as F-1 path with home-country reconciliation.
- **De-SPAC merger**: SOX clock starts at de-SPAC; first 10-K typically requires 404(a).
- **Cross-listing while remaining Tadawul-primary**: Often qualifies as Foreign Private Issuer (FPI), reducing some disclosure but not SOX.

The cost is non-trivial: $1-3M annually in audit fees, internal SOX team of 4-8 FTEs, and external advisor support of $0.5-1.5M in year one. The benefit: access to deeper capital markets, currency diversification, and a recognized governance signal.

```
+-----------------------------------------+
|   SOX Sections of Practical Concern     |
+-----------------------------------------+
|  Sec 302: Quarterly CEO/CFO cert         |
|  Sec 404(a): Mgmt ICFR report (annual)   |
|  Sec 404(b): External auditor opinion    |
|  Sec 906: Criminal certification         |
|  Sec 802: Records retention              |
|  Sec 906/802: Whistleblower & audit cmte |
+-----------------------------------------+
```

## 2. The COSO 2013 + COBIT Frameworks

SOX itself does not prescribe a control framework. PCAOB AS 2201 effectively requires one, and 95%+ of issuers use COSO Internal Control – Integrated Framework (2013). The five components and 17 principles are the audit yardstick.

| COSO Component | Principles | Examples |
|---|---|---|
| Control Environment | 1-5 | Tone at top, board oversight, integrity |
| Risk Assessment | 6-9 | Specify objectives, identify risks, fraud risk |
| Control Activities | 10-12 | Policies, segregation of duties, IT controls |
| Information & Comm | 13-15 | Quality info, internal/external comm |
| Monitoring | 16-17 | Ongoing evaluations, deficiency comm |

For IT controls SalisAuto layers in COBIT 2019 (governance) and selected ITIL practices (operations). For our cloud reliance (Oracle, AWS, Google) we also invoke SOC 1 Type 2 reports from those providers as evidence of complementary user entity controls (CUECs).

```
+--------- SOX Framework Stack ---------+
|                                       |
|  COSO 2013   --> Entity & process     |
|  COBIT 2019  --> IT governance        |
|  ITIL v4     --> IT operations        |
|  SOC 1 Type2 --> Vendor inheritance   |
|                                       |
+---------------------------------------+
```

## 3. Significant Accounts and the Risk Assessment

The auditor scopes by "significant accounts" — those where a misstatement could materially affect the financials. For SalisAuto a likely scoping exercise:

| Account/Disclosure | Materiality | Risk | Process |
|---|---|---|---|
| Revenue – Service | High | Cut-off, completeness | Order-to-Cash |
| Revenue – Parts | High | Existence | Inventory + O2C |
| Inventory – Parts | High | Valuation, count | Inventory mgmt |
| PP&E – Workshop equip | Medium | Capitalization | Capex |
| AR | High | Allowance | O2C + Collections |
| AP | Medium | Cut-off | Procure-to-Pay |
| Cash | Medium | Existence | Treasury |
| Warranty Liability | High | Estimation | Service + Actuarial |
| Goodwill | Medium-High | Impairment | Annual test |
| Share-based comp | Medium | Valuation | HR + Finance |

Each account maps to one or more business processes; each process gets a flowchart, risks, and controls. Risk assessment is documented in a "Risk and Control Matrix" (RACM).

## 4. Entity-Level vs. Process-Level vs. IT General Controls

Three control layers:

```
+-------------------- Control Layers --------------------+
|                                                        |
|   Entity-Level Controls (ELC)                          |
|     - Board oversight, code of conduct, fraud program  |
|     - Whistleblower hotline, ethics training           |
|                                                        |
|   Process-Level Controls (PLC)                         |
|     - Three-way match, journal-entry review            |
|     - Inventory count reconciliation                   |
|                                                        |
|   IT General Controls (ITGC)                           |
|     - Access provisioning, change management,          |
|       backup/recovery, computer operations             |
|                                                        |
+--------------------------------------------------------+
```

ITGCs are foundational: if ITGCs fail, the auditor cannot rely on any system-generated reports (SGRs) or automated controls, blowing up the PLC test plan. ITGCs always get tested first.

## 5. The SalisAuto Control Set Draft

Initial RACM target: ~180-220 key controls. A representative selection:

| Ctrl ID | Process | Description | Type | Frequency |
|---|---|---|---|---|
| ELC-01 | Governance | Audit Committee meets quarterly with auditor | Manual | Q |
| ELC-07 | Ethics | Annual ethics training completion >=95% | Manual | A |
| O2C-04 | Revenue | Service work order signed by customer before invoice | Manual | Per txn |
| O2C-12 | Revenue | Auto-revenue cut-off at month-end (system) | Automated | M |
| INV-03 | Inventory | Cycle counts cover 100% of A-class items monthly | Manual | M |
| P2P-05 | Procurement | PO above SAR 500K requires CFO approval | Hybrid | Per txn |
| FR-08 | Close | All journal entries reviewed before posting | Manual | Per JE |
| FR-15 | Close | Account reconciliations completed within 5 BDs | Manual | M |
| ITGC-01 | Access | New user access approved by manager + IT | Manual | Per user |
| ITGC-04 | Access | Quarterly user access review by app owner | Manual | Q |
| ITGC-09 | Change | All prod changes have approved CR and test evidence | Manual | Per change |
| ITGC-15 | Operations | Daily backup completion alert reviewed | Hybrid | D |

For each control: description, owner, frequency, system, automation level, test population, sample size, evidence requirement.

## 6. Walkthroughs, Testing, and Deficiency Evaluation

The SOX year has a rhythm:

```
Q1: Risk assessment refresh, scoping
Q2: Walkthroughs (process narratives + test of design)
Q3: Test of operating effectiveness (interim)
Q4: Roll-forward testing + deficiency remediation
Year-end: Management 404(a) assertion + auditor 404(b) opinion
```

**Walkthrough**: walk one transaction from initiation to financial statement, asking "what could go wrong" at each step and which control mitigates. Auditor observes one walkthrough per significant process.

**Sample sizes** (typical for manual controls):

| Frequency | Sample Size |
|---|---|
| Multiple per day | 25-60 |
| Daily | 25-40 |
| Weekly | 5-15 |
| Monthly | 2-5 |
| Quarterly | 2 |
| Annual | 1 |

**Deficiency evaluation**: a control failure is a deficiency. Aggregated, deficiencies are rated as Deficiency, Significant Deficiency, or Material Weakness based on likelihood + magnitude of potential misstatement. Material Weakness triggers an adverse 404(b) opinion — the worst outcome short of restatement.

```
+----- Deficiency Severity -----+
| MW: reasonable possibility    |
|     of material misstatement  |
| SD: less severe but important |
| D : control gap, low risk     |
+-------------------------------+
```

## 7. Technology, Automation, and Continuous Controls Monitoring

A 200-control SOX program managed in spreadsheets is painful and error-prone. Recommended stack:

- **GRC platform**: AuditBoard, Workiva, or ServiceNow GRC — RACM, evidence, testing workflow.
- **Process mining**: Celonis or UiPath Process Mining — auto-detect SoD violations in SAP/Oracle.
- **Identity governance**: SailPoint or Saviynt — automate user access reviews, role mining.
- **Reconciliation automation**: BlackLine or FloQast — month-end recs with auto-match and exception routing.
- **Change-management**: integrate ServiceNow CR with Git for evidence linkage.

The goal is to push as many manual controls as possible to **automated** or **monitored automated** — these can be tested once if ITGCs are effective, slashing sample-size burden.

Continuous Controls Monitoring (CCM): scripts run nightly checking for control violations (e.g., a journal entry posted by a preparer without reviewer approval). Exceptions trigger Slack/email + ticket. CCM dramatically reduces year-end surprises.

## 8. Twenty-Four-Month Roadmap

```
Months 1-3:   Scoping, materiality, advisor selection
Months 4-9:   Process documentation, RACM draft
Months 10-12: Design assessment, deficiency remediation
Months 13-15: Pilot test of operating effectiveness
Months 16-18: Full year operating effectiveness testing
Months 19-21: Auditor pre-audit / dry run
Months 22-24: First 404(a) assertion / 404(b) opinion
```

## Three Use Cases

**Use Case A: Pre-IPO Readiness.** Underwriter requires a SOX gap assessment as part of due diligence. We provide our RACM, design-assessment report, and remediation plan — accelerating bookrunner sign-off by months.

**Use Case B: ITGC Failure Cascade.** Mid-year, an audit finds that quarterly user access reviews skipped two apps. ITGC failure cascades — auditor cannot rely on automated revenue cut-off. We re-perform manual testing at scale, document the issue, and remediate before year-end so it lands as a Significant Deficiency rather than Material Weakness.

**Use Case C: Whistleblower Hotline.** An anonymous tip alleges revenue manipulation in Q3. The 802/806 process kicks in: audit committee chair leads investigation, external counsel engaged, controls effectiveness re-tested for affected period. Pre-built hotline + procedures avoid disclosure failure.

## Related Topics

- `theme_11_audit_compliance_playbooks/01_nca_ecc_audit_prep.md`
- `theme_11_audit_compliance_playbooks/03_tisax_automotive_audit_prep.md`
- `theme_17_founder_executive/` (IPO readiness, board)
- `theme_10_risk_management/` (fraud risk)

## Sources

- Sarbanes-Oxley Act of 2002, Sections 302, 404, 802, 906
- COSO Internal Control – Integrated Framework (2013)
- PCAOB Auditing Standard AS 2201 (Audit of ICFR)
- SEC final rule on Internal Control over Financial Reporting
- Deloitte / EY / PwC SOX readiness guides (public)
- AuditBoard SOX management benchmarking 2025

## Audiences

- CFO and Controller (primary owners)
- General Counsel and Audit Committee Chair
- CIO (ITGC owner)
- Process owners (Revenue, Inventory, P2P)
- External auditor and SOX advisor
