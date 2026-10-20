# SAMA Business Continuity Management Circular for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Central Bank (SAMA) Business Continuity Management Circular establishes mandatory BCM obligations on all licensed financial institutions in the Kingdom — banks, finance companies, insurance providers, payment service providers, and the auto finance subsidiaries that fund a significant share of Saudi dealership inventory and consumer auto loans. The Circular's significance to SalisAuto is indirect but material: as a Critical Third Party (CTP) to licensed financial institutions through finance integrations, auto-financing data exchanges, insurance claim workflows, and payment processing flows, SalisAuto inherits a substantial portion of the institution's BCM obligation through contractual flow-down and supervisory expectation. This document specifies the Circular's structure, the CTP designation mechanics, the recovery time objectives (RTOs) and recovery point objectives (RPOs) that flow to SalisAuto from upstream institutions, and the SLIS-GMS architecture, testing programme, and incident management posture required to satisfy SAMA-supervised customer expectations.

## Table of Contents

- [1. Regulatory Foundation and the BCM Architecture](#1-regulatory-foundation-and-the-bcm-architecture)
- [2. Critical Third Party Designation and Flow-Down Obligations](#2-critical-third-party-designation-and-flow-down-obligations)
- [3. Recovery Objectives, Test Programmes, and Evidence Standards](#3-recovery-objectives-test-programmes-and-evidence-standards)
- [4. SLIS-GMS Business Continuity Implementation](#4-slis-gms-business-continuity-implementation)
- [5. Incident Management and SAMA Reporting Cascade](#5-incident-management-and-sama-reporting-cascade)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Audit and Examination Posture](#7-audit-and-examination-posture)

## 1. Regulatory Foundation and the BCM Architecture

### 1.1 SAMA's Supervisory Authority

The Saudi Central Bank, established under the Saudi Central Bank Law (Royal Decree A/96 dated 11/5/1442H), is the prudential and conduct supervisor for banks, finance companies, insurance, payment service providers, and ancillary financial-sector activities. SAMA's supervisory authority encompasses the issuance of binding circulars on operational matters including cybersecurity, outsourcing, business continuity, and IT risk management.

### 1.2 The BCM Circular's Structure

The BCM Circular establishes principles and detailed requirements organised in domains: governance (board and senior management responsibilities for BCM), business impact analysis (identification of critical functions and supporting resources), recovery strategies (technical and operational arrangements for continuity), testing programme (the cycle and rigour of testing), incident management (the operational response to disruption), and supervisory reporting (the standing reporting obligation to SAMA and the event-driven reporting in the wake of material disruptions).

### 1.3 The Maturity Expectation

The Circular establishes a maturity expectation that institutions must demonstrate progress against. Institutions are expected to maintain a documented BCM Programme owned by an accountable executive (often the Chief Operating Officer or Chief Risk Officer), reviewed at least annually by the board, with continuous improvement informed by testing outcomes, internal audit findings, and real incident experience. SalisAuto, as a CTP, is expected to support its institution customers' demonstration of maturity through provided evidence and shared programme outputs.

### 1.4 The Cross-Reference Framework

The BCM Circular operates within a cross-reference framework. It cross-references the SAMA Cybersecurity Framework (where cyber-driven disruptions are concerned), the SAMA Outsourcing Regulations (where the institution depends on third parties for critical functions), the NCA NCSC (where national-level cyber incidents are concerned), and the National Risk Assessment (where the institution's BCM posture must reflect the recognised national risk environment). The cross-reference framework means a single institution incident may trigger reporting to multiple regulators simultaneously.

## 2. Critical Third Party Designation and Flow-Down Obligations

### 2.1 The CTP Concept

A Critical Third Party is a provider whose disruption would materially impair the institution's ability to deliver critical functions. The CTP designation triggers enhanced due-diligence, contractual flow-down, ongoing oversight, and explicit BCM expectations. SalisAuto's CTP designation arises through several touchpoints: bank-financed inventory funding workflows, consumer auto loan origination and servicing data feeds, insurance claim and accident-management workflows, and payment processing and reconciliation flows.

### 2.2 The Flow-Down Discipline

The institution flows down BCM obligations to the CTP through contractual provisions and an ongoing oversight programme. Typical flow-down provisions include: documented BCM programme commitment, defined RTO/RPO for the services consumed by the institution, testing participation obligation (including the institution's right to observe CTP tests), incident notification obligation with defined timeframes, the audit-and-examination right (including SAMA's right to examine the CTP through the institution), and the data sovereignty and access provisions.

### 2.3 The SalisAuto CTP Posture

SalisAuto maintains a CTP-grade BCM programme that supports flow-down. The programme includes: a documented BCM policy with executive sponsorship, a Business Impact Analysis identifying customer-critical services, defined RTOs (1-4 hours for customer-critical online services), defined RPOs (15 minutes for transactional data), a tested recovery architecture (multi-region active-passive with documented failover), a testing calendar (quarterly tabletop, semi-annual technical failover, annual full-DR), incident notification SLAs to customers, and the audit evidence package available on demand.

### 2.4 The Subcontractor Discipline

SalisAuto's own subcontractors (AWS, payment partners, identity providers, telecoms) inherit a cascaded portion of the BCM obligation. Subcontractor selection includes BCM due diligence, contractual flow-down of relevant provisions, ongoing oversight through service-review meetings, and the right to inspect subcontractor BCM evidence. This cascading discipline is necessary because an upstream institution's auditor will trace the dependency chain and demand visibility through the CTP into the CTP's critical suppliers.

| Tier | Provider | Service | RTO | RPO |
|---|---|---|---|---|
| 0 | Bank / Finance Co (customer) | Loan origination | 4 hours | 15 minutes |
| 1 | SalisAuto SLIS-GMS | Dealership platform | 1-4 hours | 15 minutes |
| 2 | AWS (compute, storage) | Cloud infrastructure | 1 hour | 5 minutes |
| 2 | Payment processor | Transaction routing | 30 minutes | 0 (synchronous) |
| 3 | DNS provider | Name resolution | 15 minutes | N/A |
| 3 | Identity provider | Authentication | 30 minutes | 1 minute |

## 3. Recovery Objectives, Test Programmes, and Evidence Standards

### 3.1 RTO and RPO Setting

Recovery time objective is the maximum tolerable interval between disruption and restoration. Recovery point objective is the maximum tolerable data loss measured backward from the disruption. The Circular requires these to be set per critical function based on impact analysis, agreed with the executive owner, communicated to dependent parties, and tested at the agreed rigour. RTOs and RPOs flow downstream to SalisAuto as customer-defined obligations that the platform's recovery architecture must satisfy.

### 3.2 The Testing Cycle

The testing cycle blends multiple test types. Tabletop exercises validate decision-making and communication paths without disrupting production; they are conducted quarterly with cross-functional participation. Technical failover tests validate the recovery architecture by actually failing over to standby capacity; they are conducted semi-annually with a controlled change window. Full disaster-recovery exercises validate the full recovery path including communications, customer notification, and operational handover; they are conducted annually.

### 3.3 Evidence Generation

Each test produces evidence: the test plan, the participant log, the observed timings (RTO/RPO actual versus committed), the issues identified, the remediation actions tracked to closure, and the executive summary. Evidence is retained for the supervisory record-retention period (typically 7 years) and is available to the institution customer's audit team on the documented schedule.

### 3.4 Continuous Improvement

Testing outcomes feed continuous improvement. Issues identified are tracked in a programme-level issue register, prioritised, assigned, and validated at closure. Patterns across multiple tests trigger architectural review — a repeatedly missed RTO indicates the recovery architecture is structurally inadequate, not just operationally weak. The continuous improvement loop is what distinguishes a mature BCM programme from a documentation exercise.

## 4. SLIS-GMS Business Continuity Implementation

### 4.1 The Multi-Region Architecture

SLIS-GMS runs primary capacity in the AWS Bahrain region with hot standby in AWS UAE region. The architecture is active-passive with documented failover procedure, automated failover for narrowly-scoped failure modes (single AZ failure within Bahrain), and operator-initiated failover for broader failure modes (Bahrain regional failure, controlled DR exercise). Data replication is synchronous within region (multi-AZ RDS, multi-AZ ElastiCache) and asynchronous cross-region (15-minute target RPO).

### 4.2 The Failover Decision Authority

The failover decision authority is documented. Routine within-region failover is automated and self-healing. Cross-region failover requires a documented decision by the on-call platform engineer plus a second authoriser (Head of Platform or VP Engineering). The decision is logged with timestamp, reasoning, and post-event review obligation. The discipline prevents both over-eager failover (which can prolong an incident when the primary is recovering) and under-eager failover (which can exceed customer-committed RTOs).

```
+--------------------------------------------------------------+
|              SLIS-GMS BCM Architecture Overview              |
+--------------------------------------------------------------+
|                                                              |
|  Primary: AWS Bahrain (me-south-1)                           |
|    +-- Multi-AZ RDS Postgres (sync)                          |
|    +-- Multi-AZ ElastiCache (sync)                           |
|    +-- ECS Fargate across 3 AZs                              |
|    +-- S3 with cross-region replication to UAE               |
|         |                                                    |
|         | (async 15-min replication)                         |
|         v                                                    |
|  Standby: AWS UAE (me-central-1)                             |
|    +-- Replica RDS Postgres (warm)                           |
|    +-- ElastiCache (cold)                                    |
|    +-- ECS Task Definitions deployed but scaled to 0         |
|    +-- S3 replica bucket                                     |
|                                                              |
|  Failover decision: documented authority matrix              |
|  RTO target: 1-4 hours by service tier                       |
|  RPO target: 15 minutes for transactional data               |
|                                                              |
+--------------------------------------------------------------+
```

### 4.3 The Critical Function Inventory

The Critical Function Inventory enumerates each SLIS-GMS service with its tier classification, RTO/RPO, dependencies, recovery procedure reference, and current test evidence date. The inventory is reviewed quarterly and is the primary artefact shared with institution customers in audit response. Each tier (T0 customer-facing critical, T1 customer-facing standard, T2 internal critical, T3 internal supporting) has defined RTO/RPO bands and approved recovery patterns.

### 4.4 The Operations Runbook Discipline

Recovery procedures are documented runbooks tested in exercises. Runbooks specify: the trigger condition, the decision authority, the technical steps with exact commands and configuration values, the validation checks, the rollback procedure, the customer-communication template, and the post-event review checklist. Runbook quality is validated through tabletop exercises where unfamiliar engineers attempt to execute the runbook — gaps surface immediately.

## 5. Incident Management and SAMA Reporting Cascade

### 5.1 The Incident Classification

Incidents are classified by impact: severity 1 (major customer-visible disruption), severity 2 (significant customer impact, manageable workaround), severity 3 (minor disruption, internal containment), severity 4 (operational issue, no customer impact). Classification drives response intensity, communication cadence, and the regulatory reporting obligation.

### 5.2 The Customer Notification Cascade

Customer notification is governed by contractual SLAs. Severity 1 incidents trigger notification within 30 minutes of detection. The notification specifies: the affected services, the observed impact, the current status (investigating / mitigating / resolved), the expected resolution timeframe, and the contact for escalation. Updates are issued at defined cadence (30 minutes during active investigation, hourly during mitigation, on closure with post-incident summary).

### 5.3 The Regulatory Cascade

Where an SLIS-GMS incident materially impacts a SAMA-regulated customer, that customer has its own regulatory reporting obligation. SAMA-regulated entities must notify SAMA of material operational incidents within defined windows (typically 4-24 hours depending on incident type). SalisAuto supports the customer's reporting through prompt, accurate, structured incident information. The platform never delays customer notification to manage reputational concerns — the customer's regulatory obligation takes precedence.

### 5.4 The Post-Incident Discipline

Post-incident reviews are mandatory for severity 1 and severity 2 incidents. The review covers: timeline reconstruction, root cause analysis, contributing factor identification, action items with owners and due dates, and lessons learned shared across the engineering organisation. The post-incident document is retained in the audit-evidence package and shared with affected customers as part of the standing oversight relationship.

| Severity | Detection-to-Notification | Update Cadence | Post-Incident Review |
|---|---|---|---|
| Sev 1 | 30 minutes | 30 minutes | Mandatory, formal |
| Sev 2 | 1 hour | 1 hour | Mandatory, formal |
| Sev 3 | 4 hours | Daily | Internal, brief |
| Sev 4 | 24 hours | Daily | Internal, optional |

## 6. Practical Use Cases

**Use Case 1 — Bank-Financed Inventory Funding CTP Audit.** A large Saudi bank that finances a dealership tenant's inventory commissions a CTP audit of SalisAuto. The audit team reviews the BCM programme documentation, the latest annual test evidence, the multi-region architecture diagrams, the subcontractor flow-down evidence, and the incident management history for the past 24 months. SalisAuto's CTP audit pack — pre-assembled and refreshed monthly — completes the audit in 4 weeks without disrupting platform engineering capacity.

**Use Case 2 — Cross-Region Failover During a Genuine Regional Event.** A regional incident in AWS Bahrain (multi-AZ networking event lasting 90 minutes) triggers the failover decision authority. The on-call platform engineer escalates to the VP Engineering, the cross-region failover is authorised, and the runbook is executed. RTO of 47 minutes is recorded against the 4-hour commitment. SAMA-regulated customers are notified within 22 minutes; the customer-side regulatory reports cascade through their own teams. Post-incident review identifies two runbook improvements and one architectural enhancement.

**Use Case 3 — Quarterly Tabletop Exercise with Customer Participation.** A SAMA-regulated finance company customer requests to observe SalisAuto's quarterly tabletop exercise. The customer's BCM lead joins as an observer. The exercise simulates a regional cyber incident with cascading impact across SLIS-GMS, the customer's finance origination flow, and the customer's payment processor. The exercise surfaces communication-path improvements and validates the documented decision authority. The customer reports the observation as evidence in their own SAMA examination.

## 7. Audit and Examination Posture

The audit-and-examination posture acknowledges that SAMA's supervisory authority over the institution may extend to examination of SalisAuto as a CTP. The platform maintains a documented examination procedure covering: examination request handling, customer notification of the examination request, evidence production from the standing audit pack, examination interview support, and post-examination action tracking.

The discipline of maintaining examination-ready evidence at all times — rather than rushing to assemble it on demand — is what distinguishes a mature CTP from a vendor that survives audits. The standing audit pack includes: BCM policy, BIA, architecture documentation, test plans and results, incident history, subcontractor inventory and oversight evidence, training records, and the issue register with closure evidence.

## Related Topics

- SAMA Cybersecurity Framework cross-references
- SAMA Outsourcing Regulations CTP overlay
- NCA NCSC national cyber incident protocol
- AWS shared responsibility model for BCM evidence
- Multi-region cloud architecture patterns
- Post-incident review discipline

## Sources

- SAMA Business Continuity Management Circular
- SAMA Cybersecurity Framework
- SAMA Outsourcing Regulations
- AWS Multi-Region Resilience documentation
- Business Continuity Institute Good Practice Guidelines
- ISO 22301 Business Continuity Management Standard

## Audiences

- SalisAuto Head of Platform, VP Engineering, COO
- Compliance and risk officers at SalisAuto
- BCM leads at SAMA-regulated customer institutions
- SalisAuto incident commanders and on-call engineers
- Internal audit team
- SAMA examination liaisons
