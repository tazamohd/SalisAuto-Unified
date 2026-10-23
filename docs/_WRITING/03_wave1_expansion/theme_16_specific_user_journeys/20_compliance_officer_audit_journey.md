# Compliance Officer Through the Annual Audit Cycle

## Executive Summary

A SalisAuto Compliance Officer (CO) — at a fleet customer, a national chain, or a regulated industry user (Aramco contractor, healthcare logistics) — works through a recurring annual cycle: planning, evidence collection, internal audit, external audit, remediation and reporting. They are accountable to their executive team and to regulators. They look to SLIS-GMS to make this cycle calmer: auditable records, controlled access, clean reports, defensible exception handling. This document maps the SalisAuto Compliance Officer's annual journey: scope and frameworks (PDPL, ISO 27001, ISO 9001, ZATCA, Aramco SAP), planning, daily / monthly / quarterly evidence collection, the audit itself, findings and remediation, and the SLIS-GMS features that support each step.

## Table of Contents

1. The Compliance Officer Persona and Frameworks
2. Annual Cycle Overview
3. Planning Quarter
4. Evidence Collection Through the Year
5. The Audit Itself
6. Remediation and Closure
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Compliance Officer Persona and Frameworks

### Persona

- Background: legal, accounting, or risk; certifications such as CISA, CIA, ISO LA, IRCA.
- Reports to: General Counsel, CFO, or COO depending on org.
- Team: small (1-3 people); leverages external auditors and tooling.
- Pain: pulling evidence from across many systems; uncertain whether controls are operating effectively; managing the human element.

### Frameworks SalisAuto customers typically need

| Framework | What it covers | Why customer needs |
|---|---|---|
| KSA PDPL | Personal data protection | Statutory |
| ZATCA e-invoicing phase-2 | Tax invoicing | Statutory |
| MoMRA workshop license | Operating license | Statutory |
| Aramco SAP / contractor codes | Aramco vendor compliance | Contractual |
| ISO 9001 | Quality management | Customer demand |
| ISO 14001 | Environmental management | Customer demand |
| ISO 27001 | Information security | Customer demand, market |
| ISO 45001 | Occupational health & safety | Statutory + customer |

Each framework has specific evidence types. The CO's job is to organise the evidence and demonstrate the controls.

## 2. Annual Cycle Overview

A typical annual cycle:

```
   Q1 (Jan-Mar)   -- Planning, scope, schedule
   Q2 (Apr-Jun)   -- Evidence collection ramp
   Q3 (Jul-Sep)   -- Internal audit, gap remediation
   Q4 (Oct-Dec)   -- External audit, findings, close
   Repeat
```

Within each quarter, monthly and weekly tasks. The cycle is calendar-driven; SLIS-GMS Compliance module provides a calendar with auto-generated tasks.

## 3. Planning Quarter

### Scope and risk assessment

- Identify in-scope frameworks (statutory + voluntary).
- Identify in-scope systems (SLIS-GMS, integrations, third parties).
- Update the risk register.
- Map controls to frameworks (one control may serve multiple frameworks).
- Identify control owners by name.

### Internal audit plan

- Frequency of testing per control (continuous vs sample).
- Sample sizes for representative controls.
- Internal audit team or external co-source.
- Calendar for audit fieldwork.

### Resourcing

- CO + team + control owners' time.
- External auditor engagement letters renewed.
- Budget approved.

### SLIS-GMS support

- Compliance module shows scope of frameworks selected, controls mapped, owners assigned.
- Calendar of evidence-collection tasks auto-generated.
- Risk register live.

```
   +----------- Compliance Calendar (Q1) ---------+
   |  Jan: Scope review (CO)                      |
   |       Risk register update (CO)              |
   |  Feb: Control owner confirmations            |
   |       Audit committee approval               |
   |  Mar: Internal audit plan finalised          |
   |       External engagement letter signed      |
   +----------------------------------------------+
```

## 4. Evidence Collection Through the Year

### Daily / continuous

- SLIS-GMS audit log captures every record-modifying action.
- Access logs (badge events, system logins).
- Andon events and resolutions.
- RTO-level quality events.
- Customer interactions and consents.
- Telemetry retention.

### Monthly

- Access review (who has elevated permissions; are they still required).
- Customer-data subject-rights requests counted.
- Training completion percentages.
- Incident log (security and operational).
- Vendor risk reviews.

### Quarterly

- Control sampling: pick N RTOs, walk through end-to-end.
- Backup verification (a restore actually performed).
- DR exercise (table-top or full).
- Penetration test or vulnerability scan.
- KPI report to audit committee.

### Annual

- Privacy impact assessments updated.
- BCP/DR plans reviewed.
- Vendor list reviewed.
- Statutory filings completed.

### Evidence repository

A controlled location in SLIS-GMS Compliance module:

- Tagged by framework, control, period.
- Versioned and immutable once submitted.
- Access logged.
- Retention policy applied.

The CO doesn't email evidence around; they link to it.

## 5. The Audit Itself

### External audit

- Engagement letter agreed in Q1.
- Walkthrough meeting Q3.
- Fieldwork Q3-Q4 (typically 2-4 weeks on-site or remote).
- Draft report Q4.
- Management response.
- Final report.

### Walkthrough

The auditor wants:

- Process narratives (how does this work?).
- Control owners interviewed.
- Sample documents.
- Evidence of monitoring.

### Sampling

- The auditor selects samples from a defined period.
- SLIS-GMS supplies records by filter (e.g., "all closed RTOs in February 2026" or "all PDPL DSR requests in 2025").
- For each sample, the audit looks at evidence of control operation.

### Live testing

- Some controls are tested live. For example, the auditor asks for a new user to be created and asks who approves and how.
- Live testing is recorded with timestamps.

### Common findings

| Finding | Cause | Remediation |
|---|---|---|
| Inconsistent access review | No reminder; manual process | Auto-trigger quarterly task |
| Missing PIA on new processing | Process didn't include privacy step | Add gate to product launch checklist |
| Backup tested but restore not verified | Habit | Schedule actual restore tests |
| Old user accounts retained | No offboarding workflow | Tie HR exit to account disable |

### Daily standup during audit

- 15 minutes; CO + control owners.
- What did the auditor look at yesterday?
- What's open today?
- Any concerns to escalate?

```
   Audit Cadence
   Mon  09:00  Standup
   Mon  10:00  Auditor walkthroughs scheduled
   ...
   Fri  16:00  End-of-week review with auditor
```

## 6. Remediation and Closure

### Findings classification

- High: must fix in 30-60 days.
- Medium: 90 days.
- Low: 180 days.
- Observation: noted, not formal.

### Remediation plan

- Each finding has an owner, due date, evidence-of-closure plan.
- SLIS-GMS Compliance module tracks open findings; weekly status visible to executive.
- Closure requires evidence; CO approves; closes the finding.

### Re-audit

- High findings get a verification visit (sample re-test).
- Medium and low findings verified in next annual cycle.

### Report and communications

- Final audit report to audit committee.
- Statutory reports filed (ZATCA, PDPL where applicable).
- Customer-facing summary if needed (for B2B customers asking for evidence).
- Internal town-hall mention of audit outcome (transparency).

### Continuous improvement

- Lessons-learned workshop after audit.
- One or two structural improvements committed for next year.
- The control framework itself updated.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — National fleet operator PDPL audit.** The operator's CO uses SLIS-GMS Compliance module to demonstrate: lawful basis recorded per customer, data minimisation in workflows, retention policies enforced, DSR (Data Subject Rights) requests resolved within statutory window. External auditor finds 2 medium findings (one access-review cadence, one vendor-list completeness); both closed in 90 days. PDPL certification maintained.

**Use case 2 — ISO 9001 surveillance audit at a 12-workshop chain.** The CO arrives with the binder pre-loaded: NCRs from the past year, CAPAs, management-review minutes, training records, calibration logs. SLIS-GMS provides each as a generated PDF. Audit completes in 3 days vs 5 historically. Certificate renewed.

**Use case 3 — Aramco contractor compliance.** The customer is a SalisAuto-using workshop with Aramco contracts. The Aramco audit requires the SAP code. The CO presents: technician certifications, safety incidents and resolutions, PTW (permit-to-work) discipline, sub-contractor management. SalisAuto evidence flows directly; the audit finds no major issues; contract renewed.

### Related topics

- `theme_13_hardware_infrastructure/20_security_systems_physical.md` — Physical control evidence.
- `theme_14_process_excellence/16_andon_visual_management.md` — Andon evidence.
- `theme_14_process_excellence/18_standard_work_documentation.md` — SOPs as control evidence.
- `theme_15_documentation_km/20_glossary_expansion_management.md` — Regulator-aligned vocabulary.

### Sources

- KSA PDPL Implementing Regulations.
- ZATCA e-invoicing Phase-2 Resolution.
- ISO 9001:2015, ISO 27001:2022, ISO 45001:2018.
- Aramco SAP General Contracting Procedure.
- IIA International Professional Practices Framework.

### Audiences

- Compliance officers and internal auditors
- General Counsel and CFO offices
- IT security
- Operations leadership
- Quality and HSE leads
