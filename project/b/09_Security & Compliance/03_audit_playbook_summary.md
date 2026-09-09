# Audit Playbook Summary

| | |
|---|---|
| **Audience** | Compliance officer, Tech Lead, Finance, anyone preparing an evidence pack |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_security_controls.md](./01_security_controls.md), [02_saudi_compliance_matrix.md](./02_saudi_compliance_matrix.md), `../13_Project Closure & Lessons Learned/` |

## Summary

SALIS AUTO faces several audits that share one control set: the annual ZATCA review, ISO 27001 (Year 2 target), ISO 9001, PCI DSS scope confirmation, SOC 2, PDPL and GDPR reviews for multi-country tenants, and a steady flow of customer security questionnaires. This document condenses the per-standard playbooks into one summary: the audit lifecycle, the unified control framework, the ZATCA evidence pack, and the maturity model used to track readiness. The full playbooks live in the wave-1 audit and compliance theme.

## Why one framework, many audits

Each standard has its own vocabulary and evidence format. PCI wants quarterly scans; SOC 2 wants a year-long observation window; ZATCA wants sandbox proof before live cutover; ISO 27001 wants a Statement of Applicability; PDPL and GDPR want records of processing and impact assessments. Writing a separate program per standard produces silos and contradictory wording. The approach instead is a single control library, numbered CTRL-001 through CTRL-247, in which each control maps to ISO 27001 Annex A, PCI DSS requirements, SOC 2 trust criteria, GDPR and PDPL articles, and common questionnaire questions. Evidence collected once serves every audit.

## The audit lifecycle

| Phase | Activity | Output |
|---|---|---|
| 1. Planning | Confirm scope, auditor, dates, evidence owners | Audit charter and RACI |
| 2. Evidence collection | Pull artefacts from systems; fill gaps | Evidence pack with item cards |
| 3. Fieldwork | Auditor interviews, walkthroughs, sample tests | Findings log |
| 4. Reporting | Draft report, management response | Final report |
| 5. Remediation | Fix findings within agreed dates | Closed findings with proof |
| 6. Continuous monitoring | Automated evidence, dashboards, recurring reviews | Next cycle starts warm |

## Audit-prep maturity model

| Level | Description |
|---|---|
| 1 Reactive | Audits trigger panic; evidence assembled by hand each time |
| 2 Repeatable | Evidence checklist exists; same people, same scramble |
| 3 Defined | Per-standard playbooks, named owners, calendar |
| 4 Managed | Evidence collected continuously; dashboards show gaps |
| 5 Optimised | Auditors are guests; evidence is a by-product of operations |

Target: level 3 by the first ISO 27001 stage 1 audit, level 4 by certification.

## Standards and where SALIS AUTO stands

| Standard | Purpose | Status | Next milestone |
|---|---|---|---|
| ZATCA annual review | Prove Phase 1 and Phase 2 e-invoicing correctness | Live; evidence pack maintained | Annual external attestation |
| ISO 27001 | Information security management | Year 1 controls without certification | Gap assessment mid Year 2; stage 1 end Year 2; stage 2 Year 3 Q1 (an earlier governance package targeted Q2 2026 `[to confirm]`) |
| ISO 9001 | Quality management | Playbook prepared | Decide whether to pursue |
| PCI DSS | Card data | Scope minimised via tokenising partners | Quarterly scan only if scope grows |
| SOC 2 Type II | Trust services for enterprise buyers | Playbook prepared | Initiated in Year 4 per decade roadmap |
| PDPL | Saudi personal data | Controls live | Annual review; subject-request KPI under 30 days |
| GDPR | EU tenants in multi-country expansion | Playbook prepared | Activate with first EU-resident data subjects |
| Customer questionnaires | Bank, insurer, enterprise reviews | Answer library maintained | Refresh quarterly |

## ZATCA evidence pack

The ZATCA playbook is designed to be executed in a five-day sprint by a compliance officer with TRN access.

1. **Architecture evidence.** Component map of the invoice generation system, the signer, the certificate (CSID) lifecycle, and the clearance and reporting paths.
2. **Phase 1 evidence.** Sample simplified invoices with decoded QR TLV fields (seller name, VAT number, timestamp, total, VAT amount).
3. **Phase 2 evidence.** Sample UBL 2.1 XML, signature verification output, clearance responses for standard invoices, reporting receipts for simplified invoices.
4. **Sample-invoice harness.** Reproducible generation of 14 invoice scenarios (standard, simplified, credit note, debit note, mixed rates, zero-rated, partial payment, and so on) with expected outputs.
5. **Control narratives.** One per control, for example schema validation (CTRL-091) and cryptographic signing (CTRL-092), each with the test performed and the result.
6. **Portal walkthrough.** Screenshots of the Fatoora and developer portals showing onboarding, sandbox testing, and production status.
7. **Sandbox checklist.** Every scenario cleared in the sandbox before any live cutover.
8. **Common findings and remediation.** The eight most frequent findings and the fix pattern for each.
9. **Audit-day checklist.** Who attends, which systems are open, which reports are printed.
10. **Continuous monitoring.** Daily reconciliation, monthly clearance success review, certificate expiry alerts.

## Evidence item card

Every artefact in any evidence pack carries the same header so it can be reused across audits.

| Field | Example |
|---|---|
| Control id | CTRL-092 |
| Standards mapped | ISO 27001 A.10, PCI 3.x, SOC 2 CC6, ZATCA Phase 2 |
| Evidence type | System export, screenshot, policy, log extract |
| Owner | Tech Lead |
| Collected on | Date |
| Period covered | Date range |
| Storage location | Evidence repository path |
| Retention | 10 years for ZATCA items |

## Roles

| Role | Responsibility |
|---|---|
| Compliance officer | Owns the calendar, the evidence repository, and auditor liaison |
| Tech Lead | Technical controls, penetration test, security evidence |
| Finance | VAT, Zakat, invoice reconciliation evidence |
| Founder | Signs risk acceptances and management responses |
| External advisor | Annual ZATCA attestation, Zakat filing |

## Customer security questionnaire practice

- Maintain a bilingual answer library keyed to control ids.
- Never paste raw configuration or secrets into a questionnaire; describe the control and offer a walkthrough.
- Flag any answer that depends on a target-state control as "planned" with a date.
- Log every questionnaire so trends feed the roadmap.

## Open items

- Confirm the ISO 27001 timeline (project plan says Year 3 Q1 certification; governance package said Q2 2026).
- Confirm whether the CTRL numbering is loaded into a tool or still a spreadsheet.
- Confirm the evidence repository location and access controls.
- Decide whether ISO 9001 is pursued or parked.
