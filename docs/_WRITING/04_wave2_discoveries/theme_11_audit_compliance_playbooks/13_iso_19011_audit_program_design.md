# ISO 19011 Audit Program Design for SalisAuto

## Executive Summary

SalisAuto is in scope of, or actively pursuing, more than ten management-system standards: ISO 9001, 14001, 45001, 22301, 27001, 31000, IATF 16949, NCA ECC/CCC/OTCC, TISAX, and others. Running ten separate internal audit programs is wasteful and risks inconsistency. ISO 19011:2018 is the global guidance standard for auditing management systems and provides a unified methodology for an *integrated* audit program. This document designs SalisAuto's program: structure, auditor competence, program management, audit execution, reporting, and continuous improvement — usable as a master internal audit charter.

## Table of Contents

1. ISO 19011 in Context: Guidance, Not Certification
2. Principles of Auditing (ISO 19011 Clause 4)
3. Managing an Audit Program (Clause 5)
4. Conducting an Audit (Clause 6)
5. Auditor Competence and Evaluation (Clause 7)
6. Integration Across Standards: The SalisAuto Map
7. Tooling, Sampling, and Evidence
8. Use Cases, Roadmap, Sources, Audiences

## 1. ISO 19011 in Context: Guidance, Not Certification

Unlike ISO 9001 or 27001, **ISO 19011 is not certifiable**. It is "guidance for auditing management systems" — useful to internal auditors, second-party auditors (auditing suppliers), and the management of any auditing function. The 2018 revision broadened scope to apply to *any* management system standard (MSS), incorporated risk-based thinking, and clarified remote auditing.

For SalisAuto the practical use of 19011 is:

- A single set of audit principles applied uniformly across ISO 9001 (quality), 14001 (env), 45001 (OHS), 22301 (BCM), 27001 (infosec).
- A single auditor competence model and training pipeline.
- A single audit program calendar with consolidated visits.
- A single reporting taxonomy and CAPA system.

```
+----------- ISO 19011:2018 Structure -----------+
|                                                |
|  Clause 4: Principles                          |
|  Clause 5: Managing an audit program           |
|  Clause 6: Conducting an audit                 |
|  Clause 7: Competence and evaluation           |
|                                                |
|  Annex A: Guidance on audit methods            |
+------------------------------------------------+
```

## 2. Principles of Auditing (Clause 4)

ISO 19011 lists seven principles. Internalizing them is the first job of any auditor:

| Principle | Meaning at SalisAuto |
|---|---|
| Integrity | Auditor reports facts even when uncomfortable |
| Fair presentation | Reports reflect reality, including dissenting views |
| Due professional care | Sample sizes adequate, conclusions justified |
| Confidentiality | Audit evidence not weaponized internally |
| Independence | Auditor does not audit own work or own department |
| Evidence-based approach | Statements backed by records, observation, interview |
| Risk-based approach | Effort proportional to risk and significance |

These are baked into the auditor onboarding course and reaffirmed in every program review.

## 3. Managing an Audit Program (Clause 5)

The program is the top-level container. ISO 19011 lays out a PDCA cycle for it:

```
   +-------- AUDIT PROGRAM CYCLE --------+
   |                                     |
   |   Plan: objectives, scope, risks    |
   |     |                               |
   |     v                               |
   |   Do: schedule, conduct audits      |
   |     |                               |
   |     v                               |
   |   Check: monitor program performance|
   |     |                               |
   |     v                               |
   |   Act: improve program              |
   |                                     |
   +-------------------------------------+
```

Program objectives at SalisAuto:

1. Verify conformance to all applicable MSS and regulatory requirements.
2. Verify the effectiveness of the integrated management system (IMS) in achieving organizational objectives.
3. Identify improvement opportunities and reduce risk.
4. Prepare for external certification audits with zero major non-conformities.
5. Build internal audit competence and a culture of self-assessment.

Program scope: all SalisAuto and SLIS-GMS sites, all departments, all functions in scope of any held or pursued MSS.

Program risks (must be assessed and documented):

| Risk | Description | Mitigation |
|---|---|---|
| Inadequate competence | Auditor can't audit cloud security | Train + co-audit with subject matter expert |
| Conflict of interest | Auditor audits own team | Independence matrix enforced |
| Inadequate sample | Small sample misses material issue | Risk-based sampling |
| Audit fatigue | Auditees overloaded | Coordinated calendar |
| Confidentiality breach | Sensitive findings leak | Restricted distribution |

## 4. Conducting an Audit (Clause 6)

Six phases of a single audit:

```
1. Initiating  --> Audit lead assigned, contact made
2. Preparing   --> Document review, plan, checklist
3. Conducting  --> Opening mtg, evidence gather, closing
4. Reporting   --> Findings, conclusions, recommendations
5. Completing  --> Distribution, record retention
6. Follow-up   --> CAPA verification, closure
```

**Opening meeting** introduces team, confirms scope, communication channels, safety rules, and confidentiality. The closing meeting presents findings, allows clarification, and confirms CAPA timeline.

**Finding classification** is standardized across all our standards:

| Class | Definition | CAPA Window |
|---|---|---|
| Major NC | Absence or total failure of a required control | 30 days |
| Minor NC | Isolated lapse of an otherwise-functioning control | 60 days |
| OFI | Opportunity for improvement, not a non-conformity | Optional |
| Observation | Noted condition, may or may not require action | Optional |

A finding includes: clause/control reference, evidence, requirement, gap statement.

## 5. Auditor Competence and Evaluation (Clause 7)

Competence is the keystone. ISO 19011 specifies generic auditor competencies plus discipline-specific competencies.

**Generic competencies**:

- Behavioral: ethical, observant, diplomatic, tenacious, decisive
- Knowledge of: audit principles, MSS structure, business operations
- Skills: planning, evidence gathering, interviewing, reporting

**Discipline-specific** examples:

| Standard | Specific Knowledge Needed |
|---|---|
| ISO 9001 | Quality tools, process approach, customer focus |
| ISO 27001 | Cyber threats, cryptography, access controls |
| ISO 45001 | OHS hazards, KSA labor law, PPE |
| ISO 14001 | Environmental aspects, KSA env regs |
| ISO 22301 | BIA, RTO/RPO, exercises |

SalisAuto's auditor pipeline:

```
Trainee  -->  Provisional  -->  Auditor  -->  Lead Auditor
   |              |               |               |
Co-audit      2 audits       4+ audits     6+ as Lead
                                              + IRCA cert
```

Evaluation methods: peer review, auditee feedback survey, observation by lead, written exam, CPD log. Recertification annually.

## 6. Integration Across Standards: The SalisAuto Map

Integration means: one auditor visit covers multiple standards, one finding can be coded against multiple clauses, one CAPA can close multiple gaps. The mapping matrix:

| Process | 9001 | 14001 | 45001 | 27001 | 22301 |
|---|---|---|---|---|---|
| Document control | 7.5 | 7.5 | 7.5 | 7.5 | 7.5 |
| Risk assessment | 6.1 | 6.1 | 6.1 | 6.1 | 8.2 |
| Resource mgmt | 7.1 | 7.1 | 7.1 | 7.1 | 7.1 |
| Internal audit | 9.2 | 9.2 | 9.2 | 9.2 | 9.2 |
| Mgmt review | 9.3 | 9.3 | 9.3 | 9.3 | 9.3 |
| Operations | 8 | 8 | 8 | 8 | 8 |
| CAPA | 10 | 10 | 10 | 10 | 10 |

Annex SL (the High-Level Structure) makes integration tractable — all modern MSS share clauses 4-10 with the same numbering.

```
+----------- Annex SL Shared Structure -----------+
|                                                 |
|  4 Context of the org                           |
|  5 Leadership                                   |
|  6 Planning (risk, objectives)                  |
|  7 Support (resources, competence, comm, docs)  |
|  8 Operation                                    |
|  9 Performance evaluation                       |
|  10 Improvement                                 |
|                                                 |
+-------------------------------------------------+
```

## 7. Tooling, Sampling, and Evidence

**Tool**: a GRC platform (AuditBoard, MetricStream, or a lighter Jira-based workflow) hosts the program calendar, audit plans, checklists, findings, and CAPA. Findings auto-route to owners; overdue CAPA triggers escalation.

**Sampling**: risk-based. Tier 1 processes (revenue, safety, security) sampled at 25-40 records; Tier 2 at 10-20; Tier 3 at 5-10. Sampling rationale documented per audit.

**Evidence types**: documents, records, system logs, observation, interview. Triangulate at least two types before declaring a finding.

**Audit checklist template (excerpt)**:

```
Process: Customer Service Order Intake
Standard: ISO 9001 Clause 8.2.3
Risk Level: Tier 1
Sample: 25 service orders, last 90 days

Q1: Is customer requirement documented in CRM? [Y/N/NA]
Q2: Was order accepted only after capability check? [Y/N/NA]
Q3: Are deviations communicated to customer? [Y/N/NA]
Evidence: SO #s tested, screenshots, interview notes
Finding: NC / Minor / OFI / None
```

## 8. Use Cases

**Use Case A: Integrated Audit of Riyadh Workshop.** A 3-day audit covers 9001, 14001, 45001, and 22301 simultaneously, run by a 2-auditor team. Workshop manager hosts one set of meetings instead of four; findings issued under each applicable standard.

**Use Case B: Supplier Audit (Second-Party).** Using 19011 we audit a major parts supplier against our supplier code that consolidates ISO 9001 + IATF 16949 + our security expectations. One trip, integrated report.

**Use Case C: Auditor Competence Dispute.** An auditee challenges a finding by questioning auditor competence. We pull the auditor competence file: training records, CPD log, prior audit observations, evaluation forms — and the finding stands.

## Roadmap

```
Q1 2026: Adopt program charter, hire IA Lead
Q2 2026: Auditor pool build (8 trained, 2 lead)
Q3 2026: First integrated cycle across IMS
Q4 2026: External certification pre-assessment
2027:    Continuous program, supplier audits added
```

## Related Topics

- All audit-prep files in `theme_11_audit_compliance_playbooks/`
- `theme_10_risk_management/` (risk-based sampling)
- `theme_15_documentation_km/` (audit evidence taxonomy)

## Sources

- ISO 19011:2018 Guidelines for auditing management systems
- ISO/IEC Directives Part 1, Annex SL
- IRCA Auditor Certification Scheme guidance
- ASQ Quality Audit Handbook
- Internal SalisAuto IMS architecture doc

## Audiences

- Internal Audit Lead and IA team
- IMS Manager and process owners
- ExCo (sponsor of program)
- External certification body liaisons
- Supplier-quality lead (for 2nd-party audits)
