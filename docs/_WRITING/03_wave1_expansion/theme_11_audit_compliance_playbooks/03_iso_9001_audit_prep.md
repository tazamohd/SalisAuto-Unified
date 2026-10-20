# ISO 9001:2015 Audit Preparation Playbook

## Executive Summary

ISO 9001:2015 is the international standard for Quality Management Systems (QMS) and is SalisAuto's most mature certification (first issued 2023, surveillance audits in 2024 and 2025, recertification audit due 2026). The standard is process-based and customer-focused: it requires a documented QMS, evidence of process control, customer-feedback monitoring, corrective action, supplier evaluation, and continuous improvement. SalisAuto's QMS centres on the SaaS development and customer-success lifecycle: requirements management, software design control, release management, customer onboarding, support, training, and the customer-feedback engine (CSAT 4.6/5 over 12 months, NPS +62, customer retention 96%). This playbook walks through QMS document control under Clause 7.5, the seven QMS principles, the PDCA model, customer-feedback evidence sources, the corrective-action tracker, process maps for the eight core SalisAuto processes, calibration records (for the few measurement instruments in scope — performance test tools), and the supplier-evaluation programme (AWS, Stripe, Twilio, et al.). A compliance officer can execute the annual surveillance audit in 3 days with this playbook and ship a recertification-ready evidence pack in a 2-week sprint.

## Table of Contents

1. ISO 9001:2015 at a Glance
2. The 7 QMS Principles
3. SalisAuto's QMS Scope
4. Document Control (Clause 7.5)
5. The 8 Core Processes & Process Maps
6. Customer-Feedback Evidence
7. Corrective & Preventive Action
8. Supplier Evaluation
9. Calibration Records
10. Internal Audit & Management Review
11. Surveillance & Recertification Cycle
12. Common Findings & Remediation
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. ISO 9001:2015 at a Glance

### 1.1 Structure

The standard has 10 clauses; clauses 4–10 are requirements:

- Clause 4 — Context of the organisation.
- Clause 5 — Leadership.
- Clause 6 — Planning.
- Clause 7 — Support.
- Clause 8 — Operation.
- Clause 9 — Performance evaluation.
- Clause 10 — Improvement.

The 2015 revision introduced High-Level Structure (HLS), risk-based thinking, and removed the requirement for a "quality manual" as a standalone document.

### 1.2 Why ISO 9001 for SaaS

Customers — especially enterprise and government — increasingly require ISO 9001 from software vendors as evidence of disciplined process. For SalisAuto's KSA enterprise pipeline, ISO 9001 is table-stakes.

---

## 2. The 7 QMS Principles

| # | Principle | SalisAuto Practice |
|---|-----------|---------------------|
| 1 | Customer focus | NPS, CSAT, voice of customer programme |
| 2 | Leadership | CEO quarterly QMS review |
| 3 | Engagement of people | All-hands quality moments; training |
| 4 | Process approach | 8 documented core processes |
| 5 | Improvement | Quarterly improvement workshop |
| 6 | Evidence-based decision making | KPI dashboard; data-led roadmap |
| 7 | Relationship management | Supplier scorecards; customer ABM |

---

## 3. SalisAuto's QMS Scope

### 3.1 Scope Statement

> "The design, development, deployment, support and continuous improvement of the SalisAuto SLIS-GMS software-as-a-service platform for automotive service centres, including all customer-facing processes from onboarding through support, training and renewal, delivered from Riyadh head-office with infrastructure on AWS Middle East (Bahrain)."

### 3.2 Exclusions

Clause 8.3 (Design and development of products and services) — applicable. Clause 7.1.5.2 (Measurement traceability) — applicable to a small set of performance-testing tools.

### 3.3 Interested Parties

Customers (tenants), end-users (mechanics, advisors), partners (resellers), regulators (ZATCA), employees, suppliers, investors.

---

## 4. Document Control (Clause 7.5)

### 4.1 Documented Information

ISO 9001:2015 requires "documented information" (replacing "documents" and "records" of 2008). Two categories:

- **Information to be maintained** — policies, procedures, work instructions. Updated when needed.
- **Information to be retained** — records of activities. Cannot be edited after the fact.

### 4.2 Document Hierarchy

```
Tier 1: QMS Manual (1 document) — overview, scope, process landscape
Tier 2: Policies (12 documents) — top-level rules
Tier 3: Procedures (38 documents) — how a process works
Tier 4: Work instructions (~150 documents) — step-by-step
Tier 5: Records (templates + filled-in instances) — evidence
```

### 4.3 Document Control Procedure (DCP-001)

- All documents in Confluence under `/wiki/qms/`.
- Each document has metadata: ID, version, owner, approver, review date.
- Changes require PR-style approval workflow.
- Obsolete versions archived but retained 7 years.
- Read access role-based.
- Annual review of all documents.

### 4.4 Records Retention

| Record type | Retention | Storage |
|-------------|-----------|---------|
| Customer-feedback records | 5 years | CRM + S3 |
| Internal audit records | 5 years | Confluence |
| Management review minutes | 7 years | Confluence |
| Corrective action records | 5 years | JIRA |
| Training records | 7 years | LMS |
| Supplier evaluation | 5 years | Spreadsheet + Confluence |
| Calibration records | 5 years | Confluence |

---

## 5. The 8 Core Processes & Process Maps

### 5.1 Process Landscape

```
Customer-facing processes:
  P1 — Sales & contracting
  P2 — Customer onboarding
  P3 — Customer support
  P4 — Customer training

Product processes:
  P5 — Software requirements & design
  P6 — Software development & release
  P7 — Software operations (run)

Enabling processes:
  P8 — Supplier management
```

### 5.2 Process Map Template

Each process has a one-page process map with: inputs, activities, outputs, owner, KPIs, risks, controls, references.

### 5.3 P5 — Software Requirements & Design (Example)

```
Process: P5 — Software Requirements & Design
Owner: Head of Product
Inputs: Customer requests, market signals, regulatory changes, NPS feedback
Activities:
  1. Triage in product board.
  2. Prioritise via RICE scoring.
  3. Write product brief.
  4. Design review with engineering.
  5. Approval gate: PM + Eng Lead + CISO (for security-impacting changes).
  6. Specification published.
Outputs: Approved specification, design assets, accept criteria.
KPIs:
  - Time from request to triage decision: target ≤ 5 working days
  - Specification quality score: ≥ 80% (rubric)
Risks: Scope creep, missed regulatory implication.
Controls: Approval gate, regulatory checklist in template.
References: PROC-05 Product process, WI-05a RICE scoring, WI-05b Specification template.
```

### 5.4 P3 — Customer Support (Example)

```
Process: P3 — Customer Support
Owner: Head of Customer Success
Inputs: Customer tickets (Intercom), phone calls, in-app questions
Activities:
  1. Triage by L1 within 1 hour (business hours).
  2. Resolve or escalate to L2/L3.
  3. Close with customer confirmation.
  4. CSAT survey sent on close.
Outputs: Resolved tickets, CSAT data, knowledge-base updates.
KPIs:
  - First response time: target ≤ 1 hour
  - Resolution time: target ≤ 24 hours (P1) / 5 days (P3)
  - CSAT: target ≥ 4.5/5
  - Self-service rate: target ≥ 40%
Risks: Long queue, missed escalation, knowledge stale.
Controls: SLA dashboards, escalation matrix, weekly KB review.
References: PROC-03, WI-03a Triage matrix, WI-03b Escalation script.
```

---

## 6. Customer-Feedback Evidence

### 6.1 Voice-of-Customer Programme

Multiple channels feed the VoC programme:

- **CSAT** — post-ticket survey, 5-point scale. 12-month rolling: **4.6/5**.
- **NPS** — quarterly survey to admin users. 12-month rolling: **+62**.
- **In-app feedback widget** — fed into product board.
- **Customer Advisory Board** — quarterly meeting, 8 tenant representatives.
- **Win/loss analysis** — for sales lost; quarterly trend.
- **Support ticket themes** — monthly summary.
- **Churn interview** — every churned tenant interviewed.

### 6.2 CSAT Evidence

For audit, the compliance officer provides:

- CSAT trend chart (12 months).
- Sample of 30 random CSAT responses with verbatims.
- Action log linking low-CSAT responses to remediation.
- Comparison vs target.

### 6.3 NPS Evidence

- NPS distribution (promoters, passives, detractors).
- Quarterly NPS report with verbatims.
- Promoter advocacy programme outputs.
- Detractor recovery interview log.

### 6.4 Customer Complaints

Defined as: any customer expression of dissatisfaction. Tracked in CRM with category, severity, owner, target close. SLA: acknowledge within 4h, resolve within 5 working days. Trends reviewed quarterly.

---

## 7. Corrective & Preventive Action

### 7.1 CAPA Workflow

```
1. Identify NC or potential NC (from audit, complaint, incident, metric).
2. Log in CAPA tracker (JIRA project QMS-CAPA).
3. Classify: Correction (immediate fix) vs Corrective Action (root-cause fix) vs
   Preventive Action (proactive).
4. Assign owner and due date.
5. Root-cause analysis (5 Whys or Fishbone).
6. Implement.
7. Verify effectiveness after defined wait period.
8. Close with evidence.
```

### 7.2 CAPA Effectiveness

A CAPA is not closed until effectiveness is verified. For corrective actions tied to a metric, effectiveness = sustained metric improvement for 30–90 days.

### 7.3 CAPA Sample Record

```
CAPA ID: CAPA-2026-027
Source: Customer complaint #INC-2025-1142
Statement: Three customers reported that invoice attachment to email failed
           silently when attachment > 10 MB.
Correction: Hot-fix released 2026-04-02 chunking large attachments.
Root cause: Mail relay limit not surfaced to UI.
Corrective action: Standardise UI error surfacing for all integrations.
Effectiveness target: Zero similar tickets for 90 days.
Owner: Head of Engineering | Due: 2026-06-01 | Verified: 2026-07-15
```

---

## 8. Supplier Evaluation

### 8.1 Supplier Categorisation

| Tier | Criteria | Examples | Evaluation |
|------|----------|----------|-----------|
| Critical | Service outage = customer impact | AWS, Stripe, Twilio, Postmark | Quarterly |
| Important | Significant impact possible | Snyk, Datadog, Okta | Annual |
| Standard | Minor impact | Office365, Slack | Annual lite |
| Commodity | Replaceable | Stationery | None |

### 8.2 Scorecard

Critical suppliers scored quarterly on:

- Uptime vs SLA.
- Incident frequency.
- Support responsiveness.
- Roadmap alignment.
- Security posture (cert renewal, breach disclosures).

### 8.3 Onboarding New Supplier

Procurement gate requires:

- Vendor risk assessment (security questionnaire).
- Legal review of T&Cs (data processing addendum if PII).
- Approval by department head + procurement.
- Onboarding into supplier register.

### 8.4 Sample Supplier Score (AWS Q1 2026)

```
Supplier: AWS Middle East (Bahrain)
Period: 2026-Q1
Uptime: 99.998% (SLA 99.99%) — GREEN
Incidents: 1 P3, 0 P2/P1 — GREEN
Support: 24/7 Business support, MTTR 2h — GREEN
Security: SOC 2, ISO 27001 active — GREEN
Cost variance: +3% — GREEN
Overall: A
```

---

## 9. Calibration Records

### 9.1 In-Scope Instruments

SalisAuto has minimal physical instruments. In-scope items under Clause 7.1.5.2:

- Performance test load generators — calibrated against synthetic baseline annually.
- Synthetic transaction monitoring probes — calibrated quarterly against known good responses.

### 9.2 Calibration Record Template

```
Instrument ID: INST-LG-001
Type: k6 load generator cluster
Last calibration: 2026-02-14
Method: Replay synthetic transaction set "Std-V1" against staging.
Pass criteria: Throughput within ±2% of baseline; latency within ±5%.
Result: PASS (throughput +0.4%, latency -1.2%)
Next due: 2027-02-14
Calibrated by: Senior SRE
Evidence: /qms/calibration/INST-LG-001-2026-02-14.pdf
```

---

## 10. Internal Audit & Management Review

### 10.1 Internal Audit Programme

Annual programme covering all 10 ISO clauses and all 8 processes. Audits scheduled to peak before the surveillance audit so findings are remediated in time.

### 10.2 Management Review (Quarterly)

Standing agenda:

- Customer feedback (CSAT, NPS, complaints).
- Process performance (KPI dashboard).
- NC and CAPA status.
- Internal audit results.
- Risk register changes.
- Supplier scorecards.
- Resource needs.
- Improvement actions.

---

## 11. Surveillance & Recertification Cycle

- Year 1 — Initial certification (Stage 1 + Stage 2).
- Year 2 — Surveillance 1.
- Year 3 — Surveillance 2.
- Year 4 — Recertification.

SalisAuto is heading into Year 4 (recertification) in 2026.

---

## 12. Common Findings & Remediation

| # | Finding | Remediation |
|---|---------|------------|
| F1 | Document version out of date | Annual review reminder |
| F2 | CSAT not analysed for trends | Quarterly trend report |
| F3 | CAPA effectiveness not verified | Reopen until verified |
| F4 | Supplier scorecard skipped | Calendar lock + escalation |
| F5 | Risk register not refreshed | Quarterly risk workshop |
| F6 | Customer complaint not logged | Mandatory log on close |
| F7 | Training records incomplete | LMS auto-reminder |
| F8 | Process map outdated | Annual process owner review |

---

## 13. Use Cases

### 13.1 Recertification Audit

The certification body arrives June 2026 for a 4-day recertification. The compliance officer hosts the kickoff, walks through the QMS manual, then guides the auditor through process owners. 2 minor NCs, 3 observations. All closed within 60 days.

### 13.2 Customer Asks for ISO 9001 Cert

The compliance officer pulls the certificate PDF from the evidence repository and includes the scope statement.

### 13.3 NPS Drops Quarter-Over-Quarter

NPS drops from +62 to +51. The compliance officer flags as potential systemic NC; product team runs verbatim analysis; CAPA opened to address top theme (training depth). Effectiveness verified next NPS cycle.

### 13.4 Supplier Loses Certification

A critical supplier loses its ISO 27001 certification mid-year. The compliance officer triggers supplier-risk re-evaluation, notifies executive, evaluates alternatives, sets timeline for decision.

### 13.5 Internal Audit Finds Document Drift

Internal audit finds 12 documents past review date. The compliance officer logs as NC, owners review and approve, control added: automated reminder 60 days before review-due.

---

## 14. Related Topics

- Theme 11 overview.
- Theme 14: Process Excellence.
- Theme 15: Documentation KM.
- `_TOPIC_FULL/24_testing_and_qa.md`.

## 15. Sources

- ISO 9001:2015 standard.
- ISO 9000:2015 (fundamentals & vocabulary).
- ISO 9004:2018 (guidance on QMS for sustained success).
- BSI ISO 9001:2015 guidance.
- `_TOPIC_FULL/24_testing_and_qa.md`.

## 16. Audiences

- Compliance officer.
- QMS lead.
- Process owners.
- Internal auditor.
- Certification body.
