# ISO 31000 Risk Management Audit Preparation Playbook

## Executive Summary

ISO 31000:2018 is the global guidance standard for enterprise risk management. Unlike ISO 9001, ISO 14001, or ISO 27001 it is **not certifiable** — there is no third-party certificate to display. Nevertheless ISO 31000 is the de-facto reference framework that ISO 27001 (clause 6.1), ISO 22301 (clause 8.2.2), ISO 14001 (clause 6.1), and ISO 45001 (clause 6.1) all defer to when describing "risk-based thinking." For SalisAuto's SLIS-GMS platform, ISO 31000 provides the integrating spine that prevents seven different management-system risk registers from drifting apart and that lets a single CRO present coherent risk reporting to the Board, OEM customers, SAMA-regulated BNPL partners, and SAR-regulated investors. This playbook treats ISO 31000 as if it were certifiable — building an internal-audit programme, evidence pack, maturity model, and management-review cadence that survives external scrutiny by ISO 27001 lead auditors, SAMA inspectors, NCA assessors, and the SalisAuto Audit Committee. The deep integration with ISO 27001 receives a dedicated section, including the SoA-to-risk-register mapping that ECC and SAMA CSF inspectors routinely request.

## Table of Contents

1. ISO 31000:2018 — Standard Overview
2. Principles, Framework, Process
3. Scoping ERM for SalisAuto
4. Risk Methodology (Identification → Treatment)
5. Integration with ISO 27001 and the Wider IMS
6. Evidence Catalogue
7. Internal Audit, Maturity, and Common Findings
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. ISO 31000:2018 — Standard Overview

### 1.1 Authoring and Status

ISO 31000:2018 was published by ISO Technical Committee 262 in February 2018, superseding the 2009 first edition. It is a **guidance** standard (not requirements) — written in "should" language rather than "shall." This means there is no certification scheme, no Stage 1 / Stage 2 audit, no certificate. Conformity is self-declared and demonstrated through evidence. Companion documents include IEC 31010:2019 (risk-assessment techniques — 41 methods catalogued) and the ISO Guide 73 vocabulary.

### 1.2 Standard at a Glance

ISO 31000 is structured around three pillars:

| Pillar | Clauses | Focus |
|--------|---------|-------|
| Principles | Clause 4 | 8 principles that make risk management effective |
| Framework | Clause 5 | Leadership, integration, design, implementation, evaluation, improvement |
| Process | Clause 6 | Communication, scope/context/criteria, assessment, treatment, monitoring, recording |

### 1.3 The Eight Principles

1. Integrated — risk management is part of all activities.
2. Structured and comprehensive.
3. Customised to context.
4. Inclusive — stakeholders engaged.
5. Dynamic — anticipating, detecting, responding.
6. Best available information — data quality matters.
7. Human and cultural factors.
8. Continual improvement.

### 1.4 Why SalisAuto Cares

Three drivers:

1. **IMS integration.** SalisAuto runs five management-system risk processes (cyber under ISO 27001, BC under ISO 22301, OH&S under ISO 45001, environment under ISO 14001, quality under ISO 9001). ISO 31000 is the only standard that unifies them.
2. **Board reporting.** The SalisAuto Board's Audit and Risk Committee demands a consolidated Top-10 risk register; ISO 31000 supplies the methodology.
3. **Regulator expectations.** SAMA's Operational Risk Management Framework (2022) and NCA's ECC-1-1-5 control both require an ERM programme aligned to ISO 31000 or equivalent.

---

## 2. Principles, Framework, Process

### 2.1 The Process Loop

```
+----------------------+     +-------------------------+
| Communication and    |     | Monitoring and Review   |
| Consultation         |     |                         |
+----------+-----------+     +------------+------------+
           |                              |
           v                              v
+----------------------------------------------+
|  Scope, Context, Criteria (Cl. 6.3)          |
+----------------------+-----------------------+
                       |
                       v
+----------------------------------------------+
|  Risk Assessment (Cl. 6.4)                   |
|  - Identification 6.4.2                      |
|  - Analysis 6.4.3                            |
|  - Evaluation 6.4.4                          |
+----------------------+-----------------------+
                       |
                       v
+----------------------------------------------+
|  Risk Treatment (Cl. 6.5)                    |
+----------------------+-----------------------+
                       |
                       v
+----------------------------------------------+
|  Recording and Reporting (Cl. 6.6)           |
+----------------------------------------------+
```

### 2.2 Framework (Clause 5)

The framework is the management-system wrapper: leadership and commitment (5.2), integration (5.3), design (5.4 — including understanding the organisation and its context), implementation (5.5), evaluation (5.6), improvement (5.7). SalisAuto's Chief Risk Officer (CRO), appointed Jan 2025, owns the framework.

### 2.3 Risk Appetite and Tolerance

ISO 31000 does not prescribe an appetite statement but expects "risk criteria" (clause 6.3.4). SalisAuto's Board approved a 1-page Risk Appetite Statement in March 2026 covering: cyber loss tolerance (SAR 5m single event), customer-data breach (zero tolerance for >10,000 records), service availability (>99.9% monthly), regulatory fines (zero tolerance), ESG/OHS fatalities (zero tolerance).

---

## 3. Scoping ERM for SalisAuto

### 3.1 Scope Statement

> "The ISO 31000-aligned Enterprise Risk Management programme applies to all SalisAuto Technologies LLC entities, the SLIS-GMS platform, all customer engagements, all subsidiaries, joint ventures (Dubai expansion vehicle), and material outsourced providers. The CRO is accountable; risk owners are appointed at the executive level."

### 3.2 Risk Universe

SalisAuto's risk universe is organised into 10 top-level categories:

| Category | Examples | Primary MS |
|----------|----------|-----------|
| Strategic | OEM channel concentration, EV transition speed | ERM |
| Financial | FX, liquidity, AR concentration | ERM/Finance |
| Cyber | Data breach, ransomware, supply chain | ISO 27001 |
| Operational | SaaS outage, KPI failure | ISO 22301 |
| Regulatory | ZATCA, NCA, SAMA, PDPL, EU AI Act | Legal/Compliance |
| Product/Quality | SLIS-GMS defects, model drift | ISO 9001 |
| OH&S | Workshop incidents, fleet | ISO 45001 |
| Environmental | Energy, e-waste, water | ISO 14001 |
| Reputational | Social media, customer escalation | Comms |
| Geopolitical | KSA-Iran, sanctions, oil price | Strategy |

### 3.3 Risk Owners

Each top-level category is assigned to a single C-level or VP. The CRO consolidates. The Board's Audit and Risk Committee reviews quarterly.

---

## 4. Risk Methodology

### 4.1 Identification

Sources: brainstorming workshops (twice yearly), interviews, prior-incident database, regulator horizon scans, OEM customer questionnaires, threat intelligence (cyber), business-impact analysis (BC), hazard register (OHS), aspects/impacts register (env), Lean Six Sigma issue log (quality).

### 4.2 Analysis — Methods from IEC 31010

SalisAuto adopts a tiered approach:

| Tier | Method | Use Case |
|------|--------|----------|
| Tier 1 | 5x5 likelihood-severity matrix | Default for operational risks |
| Tier 2 | Bow-tie | Top-10 strategic risks |
| Tier 3 | FMEA | Product/quality risks |
| Tier 3 | Monte Carlo (CVaR) | Financial/cyber loss quant |
| Tier 3 | Scenario analysis | Strategic, geopolitical |
| Tier 3 | HAZOP | Industrial/EMS hardware |
| Tier 3 | STRIDE / DREAD | Cyber threat modelling |

### 4.3 5x5 Matrix Calibration

```
Severity ↑
 5 |  M  H  H  C  C
 4 |  M  M  H  H  C
 3 |  L  M  M  H  H
 2 |  L  L  M  M  H
 1 |  L  L  L  M  M
   +-------------------> Likelihood
       1  2  3  4  5

L = Low, M = Medium, H = High, C = Critical
```

Severity bands are anchored monetarily (SAR < 100k = 1; SAR > 10m = 5) and contextually (no injury = 1; fatality = 5).

### 4.4 Evaluation

Risks are compared against the Risk Appetite Statement. Risks above appetite trigger mandatory treatment plans; risks below appetite are accepted with documented rationale.

### 4.5 Treatment

Four classical options: avoid, transfer (insurance, contract), mitigate (controls), accept (formal sign-off). Treatment plans are tracked in the same tool as the register (SalisAuto uses Vanta + ServiceNow GRC).

### 4.6 Monitoring and Review

KRIs are defined per top-10 risk. Examples: % failed phishing simulations, days since last security patch SLA breach, AR > 90 days as % of total, top-3 customer concentration. Monthly KRI review; quarterly full-register review; annual deep refresh.

---

## 5. Integration with ISO 27001

### 5.1 Why This Matters

ISO 27001:2022 clause 6.1 requires a risk-assessment methodology. ISO 31000 is the methodology of choice. ISO 27001 auditors will frequently sample the ISO 31000 risk register, the methodology document, and the link from risk register entries to the Statement of Applicability and Risk Treatment Plan.

### 5.2 ISO 27001 Risk Process Pinned to ISO 31000

| ISO 27001 Clause | ISO 31000 Equivalent | SalisAuto Artefact |
|------------------|---------------------|--------------------|
| 6.1.1 Actions to address risks/opportunities | Cl. 5 Framework | Risk Mgmt Policy |
| 6.1.2 Information security risk assessment | Cl. 6.4 | InfoSec Risk Register |
| 6.1.2.c Risk identification | 6.4.2 | Asset-Threat workshop |
| 6.1.2.d Risk analysis | 6.4.3 | 5x5 matrix + CVaR for top-5 |
| 6.1.2.e Risk evaluation | 6.4.4 | Compare to appetite |
| 6.1.3 Information security risk treatment | 6.5 | RTP + SoA |
| 9.3 Mgmt review | 5.6 + 6.6 | Quarterly review |
| Annex A | Catalogue | 93 controls in 4 themes |

### 5.3 Risk Register → SoA Linkage

Every InfoSec risk register entry references one or more Annex A controls. The SoA, in turn, justifies inclusion/exclusion. Auditors test the linkage in both directions. SalisAuto's GRC tool enforces it at data-entry time.

### 5.4 Quantification for Cyber Risk

SalisAuto pilots FAIR (Factor Analysis of Information Risk) for the top-5 cyber risks. Each risk produces a Loss Exceedance Curve. The Board sees expected annual loss and 95th-percentile loss. This satisfies SAMA's quantification expectation and elevates SalisAuto above peer ISO 27001 risk practice.

### 5.5 Threat Modelling Cadence

Annual STRIDE workshops per major SLIS-GMS service. Outputs flow into the InfoSec risk register; new controls flow into the SoA.

---

## 6. Evidence Catalogue

| Evidence ID | Description | Location | Owner |
|-------------|-------------|----------|-------|
| ERM-001 | Risk Management Policy | SharePoint /Risk | CRO |
| ERM-002 | Risk Appetite Statement (Board-signed) | SharePoint | CRO |
| ERM-003 | Risk Methodology document | SharePoint | CRO |
| ERM-004 | Top-10 enterprise risk register | GRC Tool | CRO |
| ERM-005 | InfoSec risk register | GRC Tool | CISO |
| ERM-006 | BCM risk register | GRC Tool | BCM Mgr |
| ERM-007 | OHS hazard register | GRC Tool | OH&S Mgr |
| ERM-008 | Environmental aspects register | GRC Tool | Env Mgr |
| ERM-009 | Quality risk register (FMEA) | GRC Tool | Quality Mgr |
| ERM-010 | KRI dashboards | GRC Tool | CRO |
| ERM-011 | Risk Committee minutes (quarterly) | Exec | Company Secretary |
| ERM-012 | Risk workshop facilitation notes | SharePoint | CRO |
| ERM-013 | Bow-tie diagrams (top 10) | SharePoint | CRO |
| ERM-014 | Monte Carlo / FAIR outputs | SharePoint | CISO |
| ERM-015 | RTP — InfoSec | GRC Tool | CISO |
| ERM-016 | SoA — InfoSec | GRC Tool | CISO |
| ERM-017 | Internal audit reports — ERM | Audit | Internal Audit |
| ERM-018 | Maturity self-assessment | SharePoint | CRO |
| ERM-019 | Board Risk Committee terms of reference | Board | Co. Sec |
| ERM-020 | Incident / loss event database | GRC Tool | CRO |

---

## 7. Internal Audit, Maturity, Common Findings

### 7.1 Annual Cycle

```
Jan         Apr         Jul         Oct         Dec
 |           |           |           |           |
 v           v           v           v           v
[Top-10    [Methodology  [KRI       [Annual     [Year-end
 register   internal     review &    refresh     report to
 refresh]   audit]       Board]      workshop]   Board]
```

### 7.2 Maturity Model (RIMS RMM-aligned)

| Level | Description |
|-------|-------------|
| 1 — Ad hoc | Risks identified reactively |
| 2 — Initial | Methodology documented; partial coverage |
| 3 — Repeatable | Full coverage; KRIs tracked |
| 4 — Managed | Quantified; appetite enforced |
| 5 — Leadership | Embedded in strategy and decisions |

SalisAuto self-assessment Q1 2026: Level 3 overall, Level 2 in Environmental and Strategic categories.

### 7.3 Common Findings at Peers

1. **Risk register not aligned to appetite.** Risks scored but never compared.
2. **Treatment plans without owners or deadlines.**
3. **No closure mechanism.** Once-treated risks linger.
4. **InfoSec register orphaned from ERM register.**
5. **KRIs measured but never breached** (poor threshold calibration).
6. **No quantification for top risks.**
7. **Workshops attended only by middle managers.**

---

## 8. Use Cases

### Use Case 1 — Cyber Risk Quantification for the Board

CISO presents the top-5 cyber risks using FAIR loss-exceedance curves. The Board sees that the SLIS-GMS data-breach risk has an expected annual loss of SAR 1.8m but a 95th-percentile loss of SAR 14m — above appetite. Board approves SAR 3m treatment plan covering tokenisation rollout, DLP, cyber-insurance increase to SAR 20m. Treatment owner: CISO. Closure target: Dec 2026. ISO 27001 auditor in Q1 2027 traces register → RTP → SoA → control implementation evidence and accepts.

### Use Case 2 — Integrated Management Review

The COO runs a single quarterly Management Review covering all five MS standards. ISO 31000's process supplies the agenda. The CRO presents the consolidated Top-10. Each MS lead presents their domain register. Cross-domain risks (e.g., supply-chain risk spans cyber, BC, OHS, environment) are addressed once. The integrated approach reduces management overhead by an estimated 40% versus running five separate reviews.

### Use Case 3 — SAMA Inspector Risk-Methodology Sample

A SAMA inspector arrives for the BNPL operational-risk review. He requests: risk methodology, risk register, KRI dashboard, recent loss events, treatment-plan progress, Board minutes. SalisAuto produces all 6 from the GRC tool within 90 minutes. The inspector notes the FAIR-based quantification and the explicit link to appetite as "mature practice." No findings raised; programme cited in inspector closing report.

---

## 9. Related Topics

- ISO 27001 (Playbook 01 alignment)
- ISO 22301 BCM (Playbook 04)
- ISO 14001 environment (Playbook 05)
- ISO 45001 OHS (Playbook 06)
- IEC 31010 risk-assessment techniques
- FAIR (Factor Analysis of Information Risk)
- COSO ERM 2017
- SAMA Operational Risk Management Framework
- Board Audit and Risk Committee charter
- GRC tooling (Vanta, ServiceNow GRC, OneTrust)

---

## 10. Sources

- ISO 31000:2018 — Risk management — Guidelines
- ISO Guide 73:2009 — Risk management vocabulary
- IEC 31010:2019 — Risk assessment techniques
- ISO/IEC 27001:2022, clause 6.1
- ISO 22301:2019, clause 8.2.2
- ISO 14001:2015, clause 6.1
- ISO 45001:2018, clause 6.1
- SAMA Operational Risk Management Framework, 2022
- NCA ECC-1:2018, control 1-1-5
- FAIR Institute — Open FAIR standard
- RIMS Risk Maturity Model
- COSO Enterprise Risk Management — Integrating with Strategy and Performance, 2017

---

## 11. Audiences

- SalisAuto Chief Risk Officer
- SalisAuto Board Audit and Risk Committee
- CISO
- CFO
- COO
- Heads of MS functions (BCM, OHS, Env, Quality)
- Internal Audit
- External certification bodies (for the ISO 27001/22301/14001/45001 audits where ISO 31000 alignment is sampled)
- SAMA inspectors
- NCA assessors
