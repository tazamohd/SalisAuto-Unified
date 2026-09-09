# User Stories and Acceptance Criteria

| | |
|---|---|
| **Audience** | Product owners, scrum teams, QA, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_functional_requirements_by_module.md](02_functional_requirements_by_module.md) · `../../2/user-stories.md` · `../07_Study_Guide/` |

## Summary

This document sets the story format and estimation scale used across SALIS AUTO, gives representative stories per domain with acceptance criteria, and maps the scenario catalogue (admin, customer and role-specific scenario IDs) that QA and training reuse as acceptance tests. Stories here are exemplars; the full backlog lives in the PMO user-stories document (SA-AGI-002, 2026-08-30) and the sprint tool.

## Story format and estimation

```
Story ID: [DOMAIN-NNN]
Epic: [Epic ID and title]
As a [role], I want to [action], so that [business value].
Acceptance criteria: Given / When / Then checklist
Story points: 1, 2, 3, 5, 8, 13, 21
Priority: Must / Should / Could
Notes: Saudi-specific rules, RTL considerations, technical notes
```

| Points | Benchmark |
|---|---|
| 1 | Trivial: config or copy fix |
| 2 | Single component, no API change |
| 3 | One endpoint plus one screen |
| 5 | Multiple components, validation, i18n |
| 8 | Multi-screen, API and schema change, complex logic |
| 13 | Cross-domain, state machine or ZATCA work |
| 21 | Epic-sized; decompose before sprint planning |

Definition of ready: story has a role from the role matrix, testable criteria in both languages where UI is involved, an estimate, and dependencies identified.

## Representative stories

### AUTH-001 User login (5 points, Must)

As a Service Advisor, I want to log in with my +966 phone number and password so that I can access the system securely.

- Given valid credentials, when I submit, then I receive a session and land on my role dashboard.
- Given an invalid phone format, when I submit, then the form shows a validation error in the current language.
- Given wrong credentials, when I submit, then I see a generic error that does not reveal which field failed, and the attempt is logged.
- Given the login page, when I toggle language, then labels, placeholders and errors switch between English and Arabic with correct RTL layout.

### WRK-002 Job lifecycle state machine (13 points, Must)

As a Branch Manager, I want job cards to move through defined states so that no work is invoiced before quality check.

- Given a job in Repair, when the technician marks it complete, then it moves to QC Check and the assigned QC inspector is notified.
- Given a job in QC Check, when the repairing technician tries to pass QC, then the action is refused and the SOD rejection is audited.
- Given any transition, when it succeeds, then an audit entry and a `job_status` WebSocket event are produced.

### WRK-005 Estimate builder (8 points, Must)

As a Service Advisor, I want to build an estimate with labour and parts lines so that the customer can approve before work starts.

- Given lines in halalas, when I add VAT, then 15% is applied and totals match to the halala.
- Given a complete estimate, when I send it, then the customer receives an SMS OTP link and the estimate is Pending Approval.

### FIN-003 ZATCA Phase 2 XML builder (13 points, Must)

As an Accountant, I want every invoice to produce compliant UBL 2.1 XML so that clearance never fails.

- Given a B2B invoice, when it is issued, then the XML contains seller and buyer VAT numbers, the SHA-256 hash of the previous invoice, and a valid signature.
- Given a simplified B2C invoice, when it is issued, then the printed QR decodes to the 5 TLV tags.
- Given a clearance failure, when the API responds, then the invoice is held and the error is shown in Arabic and English.

### REG-003 Vehicle registration with Saudi plates (5 points, Must)

- Given an Arabic or Latin plate in a valid Saudi format, when I save, then the vehicle is stored with the plate normalised and unique within the tenant.
- Given a VIN, when I decode it, then make, model and year are pre-filled.

### INV-003 Purchase order approval chain (8 points, Must)

- Given a PO above the requester's SAR ceiling, when it is submitted, then it routes to a role whose ceiling covers it.
- Given the same user raised the PO, when they try to approve it, then the action is refused (SOD).

### PTL-002 Customer estimate approval with e-signature (8 points, Must)

- Given an approval link, when the customer enters the OTP and signs, then the approval is recorded against the customer profile with timestamp and IP.
- Given a declined estimate, when the customer declines, then the advisor is notified and the job returns to Estimate.

### HR-003 Leave management (5 points, Should)

- Given a leave type, when an employee requests it, then balances follow Saudi labour law (annual 21 to 30 days, sick up to 120 days, emergency 5 days).
- Given a request, when the HR Manager approves it, then the schedule and payroll preparation reflect it.

### CC-002 Ticket queue with SLA (5 points, Should)

- Given an inbound call, when it is logged, then it is assigned to a queue with an SLA timer and escalates on breach.

### RPT-001 Owner dashboard (5 points, Must)

- Given the Owner role, when the dashboard loads, then revenue, bay utilisation, open jobs and pending approvals appear across all branches within 2 seconds.

## Scenario catalogue used for acceptance

| Prefix | Persona | Examples |
|---|---|---|
| SC-A | Admin | A01 platform setup, A02 user and role management, A03 subscription, A04 security audit |
| CS | Customer | 001 registration, 002 online booking, 003 status check, 004 digital estimate approval, 005 online payment, 006 history, 007 loyalty redemption, 008 feedback |
| M | Manager | KPI review, approvals, staffing |
| SA | Service Advisor | Intake, estimate, customer communication |
| T | Technician | Accept job, clock in and out, request parts, QC submission |
| AC | Accountant | Invoice processing, payment recording, month-end close, VAT and ZATCA filing |
| PA | Purchase Agent | Task inbox, quotation request, PO, delivery confirmation, vendor payment |
| HR | HR Manager | Onboarding, leave approval, payroll run, Iqama tracking, reviews |
| R and CC | Receptionist, Call Center | Phone booking, walk-in intake, customer search |
| CP | Compliance Officer | ZATCA submission, audit response, regulatory reports |

### Cross-role end-to-end scenario

The canonical acceptance test chains at least six roles: Service Advisor creates the estimate, Customer approves digitally, Smart Assignment or the manager assigns a Technician, Purchase Agent orders missing parts, Technician executes with photos, QC Inspector passes the checklist, Advisor notifies the customer, Accountant issues the invoice with VAT and ZATCA QR, Customer pays and loyalty points accrue. Passing this scenario verifies role permissions, portal scoping, real-time updates, audit capture and the job card lifecycle in one run.

## Open items

- Scenario IDs beyond those listed (M-, SA-, T- numbering) are held in the archived scenario catalogue; confirm the current numbering before referencing in test plans `[to confirm]`.
- Stories reference the 14-role PRD model; map to the 24 production roles when writing sprint tickets.
