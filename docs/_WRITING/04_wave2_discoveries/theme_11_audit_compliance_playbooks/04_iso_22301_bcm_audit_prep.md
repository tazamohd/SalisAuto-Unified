# ISO 22301:2019 Business Continuity Management Audit Preparation Playbook

## Executive Summary

ISO 22301:2019 is the international standard for Business Continuity Management Systems (BCMS). It specifies the requirements to plan, establish, implement, operate, monitor, review, maintain, and continually improve a documented BCMS to protect against, reduce the likelihood of, prepare for, respond to, and recover from disruptive incidents. SalisAuto is targeting initial ISO 22301 certification by Q4 2026, alongside its ISO 27001 certification, leveraging the integrated management system approach. This playbook is the operational handbook for the BCMS programme: it walks through the ten clauses of the standard (4 through 10 being auditable), the business impact analysis (BIA) methodology, the risk assessment, the business continuity strategy, the procedures (response, recovery, restoration), the exercises evidence pack, the management review, and the integration with ISO 27001 Annex A control A.5.29 and the SAMA CSF Domain 5. The playbook ships with templates: BIA spreadsheet, BC strategy memo, BC plan structure, exercise after-action report, and management review agenda. The Compliance Officer can use this playbook to drive an end-to-end 22301 year — from January BIA refresh through May exercise programme through November management review through Q4 certification audit.

## Table of Contents

1. ISO 22301:2019 — Standard Overview
2. Scoping ISO 22301 for SalisAuto
3. The Auditable Clauses (4-10)
4. Business Impact Analysis (BIA)
5. Risk Assessment for BCM
6. Business Continuity Strategy
7. Business Continuity Procedures
8. Exercises and Testing Evidence
9. Performance Evaluation and Management Review
10. Control Mapping vs ISO 27001 / ECC / SAMA
11. Evidence Catalogue
12. Audit Lifecycle
13. Common Findings and Remediation Playbook
14. Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. ISO 22301:2019 — Standard Overview

### 1.1 Authoring and Authority

ISO 22301:2019 was published by the International Organization for Standardization, Technical Committee ISO/TC 292 (Security and resilience). The 2019 revision replaced the 2012 version with simplified language, alignment to the High-Level Structure (HLS) common to ISO management-system standards (27001, 9001, 14001), and reduced documentation burden. The standard is certifiable by accredited certification bodies under IAF MD 22 (the IAF Mandatory Document for ISO 22301 certification).

### 1.2 Structure

ISO 22301:2019 follows the HLS with ten clauses:

| Clause | Title | Auditable |
|--------|-------|-----------|
| 1 | Scope | Informational |
| 2 | Normative references | Informational |
| 3 | Terms and definitions | Informational |
| 4 | Context of the organisation | Yes |
| 5 | Leadership | Yes |
| 6 | Planning | Yes |
| 7 | Support | Yes |
| 8 | Operation | Yes (largest clause) |
| 9 | Performance evaluation | Yes |
| 10 | Improvement | Yes |

Clause 8 (Operation) contains the substantive BCMS requirements: BIA, risk assessment, strategy, procedures, exercises.

### 1.3 Relationship to ISO 27001

ISO 27001:2022 Annex A control A.5.29 ("Information security during disruption") and A.5.30 ("ICT readiness for business continuity") and A.8.14 ("Redundancy of information processing facilities") collectively cover the ISMS slice of BCM. ISO 22301 is the broader BCMS. SalisAuto operates an Integrated Management System where the BCMS satisfies both ISO 22301 and the BC-related Annex A controls of ISO 27001.

---

## 2. Scoping ISO 22301 for SalisAuto

### 2.1 Scope Statement

> "The Business Continuity Management System of SalisAuto Technologies LLC covers the design, hosting, and operation of the SLIS-GMS multi-tenant SaaS platform on AWS Middle East (Bahrain) and the supporting Riyadh head-office business functions of Engineering, Customer Success, and Finance, providing services to garage customers in the Kingdom of Saudi Arabia and selected GCC markets."

### 2.2 Boundaries

| Category | Status |
|----------|--------|
| SLIS-GMS production | In scope |
| AWS Bahrain region | In scope |
| Riyadh HQ | In scope |
| Engineering, CS, Finance | In scope |
| Marketing, Sales | Out of scope (not customer-disruption critical) |
| SalisAuto sister company | Out of scope |

### 2.3 Interested Parties (Clause 4.2)

| Party | Need |
|-------|------|
| Customers (tenant garages) | Service availability; data continuity |
| OEM partners | Integration uptime |
| Regulators (NCA) | Resilience reporting if Critical Systems classification triggered |
| Employees | Personal safety; continuity of role |
| Insurers | Reasonable BC posture for cyber insurance |
| Investors | Risk-managed growth |
| Banks (lending) | Resilience as covenant |

---

## 3. The Auditable Clauses (4-10)

### 3.1 Clause 4 — Context

Requires:

- 4.1 Understanding the organisation and its context (PESTLE / SWOT).
- 4.2 Understanding needs and expectations of interested parties.
- 4.3 Determining the scope of the BCMS.
- 4.4 BCMS established, documented, implemented, maintained.

### 3.2 Clause 5 — Leadership

Requires:

- 5.1 Top management leadership and commitment.
- 5.2 BCMS policy.
- 5.3 Roles, responsibilities, authorities (typically BC Manager + IRT/BCT).

### 3.3 Clause 6 — Planning

Requires:

- 6.1 Actions to address risks and opportunities to the BCMS itself.
- 6.2 BC objectives and planning to achieve them.
- 6.3 Planning of changes.

### 3.4 Clause 7 — Support

Requires:

- 7.1 Resources (people, infrastructure, environment).
- 7.2 Competence.
- 7.3 Awareness.
- 7.4 Communication.
- 7.5 Documented information.

### 3.5 Clause 8 — Operation

The substantive clause. Requires:

- 8.1 Operational planning and control.
- 8.2 Business Impact Analysis and risk assessment.
- 8.3 Business continuity strategies and solutions.
- 8.4 Business continuity plans and procedures.
- 8.5 Exercise programme.
- 8.6 Evaluation of BC documentation and capabilities.

### 3.6 Clause 9 — Performance Evaluation

Requires:

- 9.1 Monitoring, measurement, analysis, evaluation (KPIs).
- 9.2 Internal audit.
- 9.3 Management review.

### 3.7 Clause 10 — Improvement

Requires:

- 10.1 Nonconformity and corrective action.
- 10.2 Continual improvement.

---

## 4. Business Impact Analysis (BIA)

### 4.1 BIA Methodology

The BIA identifies critical activities, their dependencies, and the impacts of disruption over time. SalisAuto's BIA methodology:

1. **Identify activities** — list business processes (e.g., service appointment scheduling, invoice creation, payment capture, ZATCA submission, OEM integration, customer support).
2. **Determine Maximum Tolerable Period of Disruption (MTPD)** per activity.
3. **Determine Recovery Time Objective (RTO)** per activity — must be < MTPD.
4. **Determine Recovery Point Objective (RPO)** for each activity that uses data.
5. **Identify dependencies** — internal (systems, people), external (vendors, suppliers).
6. **Determine Minimum Business Continuity Objective (MBCO)** — minimum acceptable level during disruption.

### 4.2 BIA Results — Top 10 Activities

| Activity | MTPD | RTO | RPO | Criticality |
|----------|------|-----|-----|-------------|
| Service-bay scheduling | 4h | 2h | 15min | Tier 1 |
| Invoice creation (ZATCA) | 24h | 8h | 15min | Tier 1 |
| Payment capture | 8h | 4h | 15min | Tier 1 |
| OEM integration (DMS) | 24h | 12h | 1h | Tier 1 |
| Customer support portal | 12h | 6h | 15min | Tier 2 |
| Parts catalogue sync | 48h | 24h | 4h | Tier 2 |
| Reporting / analytics | 72h | 48h | 24h | Tier 3 |
| Marketing CMS | 1 wk | 5d | 24h | Tier 3 |
| Internal HR portal | 1 wk | 5d | 24h | Tier 3 |
| Internal finance ledger | 1 wk | 5d | 24h | Tier 3 |

### 4.3 Dependency Map

```
+----------------------------------------------------+
| TIER 1 ACTIVITY: SERVICE-BAY SCHEDULING            |
+----------------------------------------------------+
|                                                    |
|   SLIS-GMS App  --->  AWS RDS Primary              |
|        |                  |                        |
|        v                  v                        |
|   AWS ALB             AWS RDS Standby (Multi-AZ)   |
|        |                                           |
|        v                                           |
|   Cloudflare DNS                                   |
|        |                                           |
|        v                                           |
|   End user (garage)                                |
|                                                    |
|   Critical deps:                                   |
|   - AWS Bahrain region availability                |
|   - Cloudflare DNS                                 |
|   - Okta SSO                                       |
|   - Email/SMS for confirmations (SES, Twilio)      |
|                                                    |
+----------------------------------------------------+
```

---

## 5. Risk Assessment for BCM

### 5.1 Risk Identification

Tier-1 BCM risks SalisAuto tracks:

| Risk | Likelihood | Impact | Treatment |
|------|------------|--------|-----------|
| AWS Bahrain region full outage | Low | Very High | Cross-region DR (Frankfurt) |
| AWS AZ outage | Med | High | Multi-AZ deployment |
| Cyber incident (ransomware) | Med | Very High | EDR + backups + IR plan |
| Major data corruption | Low | High | PITR + tested restores |
| Riyadh office unavailable | Med | Med | Work-from-home capability |
| Key personnel unavailability | Med | Med | Cross-training + runbooks |
| Vendor failure (Cloudflare, Okta, Stripe) | Low | High | Fallback or vendor SLA |
| Hajj-season traffic spike | High | Med | Auto-scaling + load test |
| Regulatory outage (ZATCA portal) | Med | Med | Local queue + replay |
| Hostile-state cyber event | Low | Very High | Threat intel + NCA coordination |

### 5.2 Risk Treatment

Each risk maps to one or more BC strategies and treatments. Residual risk is approved at management review.

---

## 6. Business Continuity Strategy

### 6.1 Strategy Statement

SalisAuto's BC strategy is:

> "Maintain Tier-1 service availability for garage customers through multi-AZ deployment in AWS Bahrain (RTO < 4h), with cross-region failover to AWS Frankfurt for region-loss scenarios (RTO < 12h, RPO < 1h), supported by remote-work capability for all Riyadh-based personnel and pre-arranged emergency communications channels with customers, regulators, and OEM partners."

### 6.2 Strategy Options Evaluated

| Option | RTO | RPO | Cost | Selected |
|--------|-----|-----|------|----------|
| Multi-AZ only | 2h | 15min | Low | Baseline |
| + Cross-region warm standby | 12h | 1h | Medium | Phase 1 |
| + Cross-region hot standby | 1h | 5min | High | Phase 2 |
| Active-active multi-region | <30min | 0 | Very High | Future |

### 6.3 People Strategy

- Remote-work capability for 100% of head-office roles.
- Cross-training for Tier-1 SRE on-call coverage.
- Pre-arranged hot-site (co-working space in Riyadh) for command-team gathering.
- Communication tree maintained in BC plan.

---

## 7. Business Continuity Procedures

### 7.1 BC Plan Structure

```
BCP-001 SalisAuto Business Continuity Plan v4.2
1. Activation criteria and authority
2. Incident Response Team (IRT) and Business Continuity Team (BCT) roster
3. Communication tree (internal, customer, regulator, OEM, vendor)
4. Tier-1 activity playbooks:
   - Service scheduling restoration
   - Invoice + ZATCA restoration
   - Payment capture restoration
   - OEM integration restoration
5. Cross-region failover runbook
6. Office-loss procedures
7. Vendor-failure playbooks
8. Cyber-incident procedures (cross-reference IR plan)
9. Stand-down and recovery report procedures
10. Annexes:
   A. Contact lists
   B. System inventory
   C. Vendor escalation contacts
   D. Regulator contacts (NCA, ZATCA)
   E. Customer mass-communication templates
```

### 7.2 Activation Authority

Defined in Section 1: any one of CISO, CTO, or CEO may declare BC activation. The Compliance Officer is informed and convenes documentation.

### 7.3 Communication Tree

```
+--------------------------------------------------+
| ACTIVATION COMMUNICATION FLOW                    |
+--------------------------------------------------+
|                                                  |
|   Trigger Event Detected                         |
|        |                                         |
|        v                                         |
|   On-Call Engineer Pages BC Manager              |
|        |                                         |
|        v                                         |
|   BC Manager Convenes IRT (within 30 min)        |
|        |                                         |
|        +--> CISO  --> Notify NCA if cyber        |
|        +--> CTO   --> Engineering response       |
|        +--> COO   --> Customer Success comms     |
|        +--> CEO   --> Board + investor comms     |
|        +--> Legal --> Regulatory + insurer       |
|        |                                         |
|        v                                         |
|   Customer Mass-Comm Sent (within 60 min)        |
|        |                                         |
|        v                                         |
|   Hourly Internal Status Calls                   |
|        |                                         |
|        v                                         |
|   Stand-Down Decision + AAR                      |
|                                                  |
+--------------------------------------------------+
```

---

## 8. Exercises and Testing Evidence

### 8.1 Exercise Programme

ISO 22301 Clause 8.5 requires an exercise programme. SalisAuto runs:

| Exercise Type | Frequency | Last Conducted |
|----------------|-----------|----------------|
| Tabletop (cyber + outage) | Quarterly | 2026-03-21 |
| Communication tree test | Quarterly | 2026-03-15 |
| Backup restore test | Quarterly | 2026-04-12 |
| Multi-AZ failover test | Bi-annual | 2026-02-08 |
| Cross-region failover test | Annual | 2025-11-19 |
| Full BCP live exercise | Annual | 2025-12-05 |

### 8.2 Exercise Documentation

Each exercise produces a structured after-action report (AAR):

```
Exercise AAR Template
1. Exercise name, date, scenario
2. Participants and observers
3. Objectives
4. Scenario script (injects)
5. Timeline of actions (observed)
6. Performance vs objectives
7. Lessons learned (what went well, what didn't)
8. Action items (with owner, due date)
9. Sign-off (BC Manager, CISO, COO)
```

### 8.3 Exercise Findings Tracker

```
Exercise AAR-2026-Q1
Action items:
  AR-2026-Q1-EX-01: Update customer mass-comm template (Legal, due 2026-04-30) CLOSED
  AR-2026-Q1-EX-02: Add regulator notification step to runbook (CISO, due 2026-04-30) CLOSED
  AR-2026-Q1-EX-03: Cross-train second SRE for failover command (CTO, due 2026-06-30) OPEN
```

---

## 9. Performance Evaluation and Management Review

### 9.1 KPIs

| KPI | Target | Method |
|-----|--------|--------|
| Tier-1 RTO compliance | 100% of test events meet target | Test reports |
| Tier-1 RPO compliance | 100% | Backup verification |
| Exercise programme completion | 100% | Scheduled exercises |
| BC awareness training completion | >95% | LMS report |
| BCP currency (review within 12 months) | 100% | Doc control |
| Action item closure on time | >90% | Tracker |

### 9.2 Internal Audit

Annual internal audit by Compliance Officer:

- Sample BC plans for currency.
- Sample exercise AARs for completeness.
- Sample action items for closure.
- Interview control owners.

### 9.3 Management Review (Quarterly)

Standing agenda:

```
ISO 22301 Management Review — Quarterly
Duration: 60 minutes
Attendees: CEO (chair), CFO, CTO, CISO, COO, BC Manager, Compliance Officer

1. Actions from previous review (5 min)
2. KPI performance (10 min)
3. Exercise programme update (10 min)
4. Risk register / BIA changes (10 min)
5. Internal audit findings (5 min)
6. Resource needs (10 min)
7. Improvement decisions (10 min)
```

---

## 10. Control Mapping vs ISO 27001 / ECC / SAMA

| ISO 22301 Clause | ISO 27001 Annex A | NCA ECC | SAMA CSF | VDA ISA |
|------------------|-------------------|---------|----------|---------|
| 4.1 Context | Cl 4.1 | n/a | n/a | n/a |
| 5.2 Policy | A.5.1 | ECC-1-3 | 1.3 | 1.1.1 |
| 6.2 Objectives | Cl 6.2 | ECC-1-1-1 | 1.2 | n/a |
| 8.2 BIA | n/a | ECC-3-1 | 5.4 | 3.1.1 |
| 8.3 Strategy | A.5.29 | ECC-3-1 | 5.4 | n/a |
| 8.4 Procedures | A.5.30 | ECC-3-1 | 5.4 | n/a |
| 8.5 Exercises | n/a | ECC-3-1 | 5.4 | n/a |
| 9.1 Monitoring | Cl 9.1 | ECC-1-8 | 2.4 | n/a |
| 9.2 Internal audit | Cl 9.2 | ECC-1-8 | 2.4 | n/a |
| 9.3 Management review | Cl 9.3 | ECC-1-1 | 1.1 | n/a |

---

## 11. Evidence Catalogue

```
/ISO-22301-Evidence/
   /Cl-4-Context/
      PESTLE_Analysis.pdf
      Interested_Parties_Register.pdf
      Scope_Statement.pdf
   /Cl-5-Leadership/
      BCMS_Policy_v3.pdf
      BC_Roles_RACI.pdf
   /Cl-6-Planning/
      BC_Objectives_2026.pdf
   /Cl-7-Support/
      Awareness_Training_LMS.pdf
      Competence_Matrix.xlsx
   /Cl-8-Operation/
      /8-2-BIA/
         BIA_2026_v3.xlsx
         BIA_Methodology.pdf
      /8-2-Risk/
         BC_Risk_Register.xlsx
      /8-3-Strategy/
         BC_Strategy_Memo_v2.pdf
      /8-4-Procedures/
         BCP-001_v4.2.pdf
         Tier-1_Playbook_Pack.zip
      /8-5-Exercises/
         Exercise_Programme_2026.pdf
         AAR_Pack_2025-2026.zip
   /Cl-9-Performance/
      Internal_Audit_Report_2026.pdf
      Mgmt_Review_Minutes_4_quarters.zip
      KPI_Dashboard_Snapshot.pdf
   /Cl-10-Improvement/
      Action_Tracker.xlsx
```

---

## 12. Audit Lifecycle

Same staged certification model as ISO 27001 (the IMS approach lets the two run together):

- **Stage 1** — documentation review (2-3 days).
- **Stage 2** — implementation audit (4-6 days).
- **Surveillance Year 2 and 3** — 2-3 days each.
- **Recertification Year 4** — 4-5 days.

SalisAuto plan: combine ISO 27001 and ISO 22301 into integrated audit, same certification body (BSI), reducing total audit days by approximately 30% vs separate audits.

---

## 13. Common Findings and Remediation Playbook

### 13.1 Top Findings

| # | Finding | Frequency | Remediation |
|---|---------|-----------|-------------|
| F1 | BIA stale (>12 months) | High | Annual BIA refresh task in compliance calendar |
| F2 | RTO/RPO not validated in test | High | Quarterly test + log actuals vs target |
| F3 | Cross-region failover untested | High | Annual test with documented AAR |
| F4 | BC plan lacks regulator contact | Med | Add NCA, ZATCA, SAMA contact annex |
| F5 | Communication tree not tested | Med | Quarterly cascade drill |
| F6 | Exercise AAR action items overdue | Med | Monthly tracker review |
| F7 | Management review missed | Med | Calendar lock + CEO chair |
| F8 | Awareness training under 95% | Med | LMS reminder + HR escalation |
| F9 | Vendor BC posture not documented | Low | Add to vendor DDQ |
| F10 | Document version mismatch | Low | Doc control + quarterly check |

### 13.2 Remediation Playbook

1. **Acknowledge** within 5 working days.
2. **Root-cause** within 15 working days.
3. **Plan** within 20 working days.
4. **Implement** within 90 days.
5. **Verify** at next quarterly review.

---

## 14. Use Cases

### 14.1 AWS Bahrain Region Brownout

A 4-hour AWS Bahrain region brownout affects 20% of EC2 capacity. The BC Manager activates Multi-AZ failover; Tier-1 RTO met within 90 minutes. Customer comm sent at minute 35. Post-incident AAR identifies one improvement: pre-warm secondary capacity. Action item assigned to CTO, closed within 30 days. Used as evidence for ISO 22301 Clause 8.5 (exercise from real event).

### 14.2 Hajj Season Capacity Surge

In Dhul-Hijjah, daily appointment volume spikes 3.2x. The BC strategy mandates auto-scaling pre-warming starting 14 days prior. The Compliance Officer documents the seasonal BC procedure, runs a load test in week minus-30, and produces evidence for management review.

### 14.3 Cyber-Triggered BC Activation

A ransomware event encrypts a staging environment (production not affected). The CISO declares BC activation as a precaution, isolates staging, executes backup restore, and stands down within 8 hours. Joint IR + BCP runbook used. Evidence pack includes the AAR cross-referencing both ISO 22301 and ISO 27001 A.5.24, A.5.26.

---

## 15. Related Topics

- Playbook 1: NCA ECC audit prep — Domain 3 cross-walk.
- Playbook 2: SAMA CSF audit prep — Domain 5 cross-walk.
- Theme 11 (`02_iso_27001_audit_prep.md`) — integrated management system partner.
- Theme 12: DR/BCP technical reference.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 16. Sources

- ISO 22301:2019 Security and resilience — Business continuity management systems.
- ISO 22313:2020 Guidance on the use of ISO 22301.
- ISO 22317:2021 Business impact analysis guidance.
- ISO 22331:2018 Business continuity strategy guidance.
- IAF MD 22 ISO 22301 certification mandatory document.
- BSI guidance documents.

## 17. Audiences

- Compliance Officer (primary owner).
- BC Manager (BCMS owner).
- CISO (sponsor; cyber overlap).
- CTO (technical recovery owner).
- COO (operational owner).
- CEO (board sponsor).
- Certification body (recipient).
