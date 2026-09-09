# User Stories by Role

| | |
|---|---|
| **Audience** | Product managers, engineers, QA, trainers, UX researchers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_requirements_summary.md](01_product_requirements_summary.md) · [02_module_requirements_by_navigation_group.md](02_module_requirements_by_navigation_group.md) · [../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md](../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md) · [../11_Team_Training_and_Certification/03_onboarding_by_persona.md](../11_Team_Training_and_Certification/03_onboarding_by_persona.md) |

## Summary

This document records the story format, the estimation scale, representative stories per domain from the user-stories catalogue, and the persona scenario catalogue (SC-A, CS, M, SA, T, AC, PA, HR, R, CC, CP) used for training, QA acceptance, and onboarding. It closes with the canonical cross-role journey that touches six or more roles end to end.

## Story format and estimation

```
Story ID: [DOMAIN-NNN]
Epic: [Epic ID — title]
As a [role], I want to [action], so that [business value].
Acceptance criteria: Given / when / then checklist
Story points · Priority (Must / Should / Could) · Notes (Saudi and RTL considerations)
```

| Points | Benchmark |
|---|---|
| 1 | Trivial change, config, copy fix |
| 2 | Single component, no API change |
| 3 | One endpoint plus one screen |
| 5 | Multiple components, validation, i18n |
| 8 | Multi-screen, API and schema change, complex logic |
| 13 | Cross-domain integration, state machine, ZATCA work |
| 21 | Epic-sized; decompose before sprint planning |

Story domains: Authentication (AUTH), Workshop (WRK), Finance (FIN), Registry (REG), Parts and Inventory (INV), Portals (PTL), CRM and Marketing (CRM), AI Platform (AI), Team and HR (HR), Call Center (CC), Reports and Analytics (RPT).

## Representative stories by domain

| ID | Role | Story | Points | Priority |
|---|---|---|---|---|
| AUTH-001 | Service Advisor | Log in and land on my role dashboard | 3 | Must |
| AUTH-003 | Platform | Rotate refresh tokens with family-based theft detection | 5 | Must |
| WRK-002 | Branch Manager | Jobs follow Check-In → Inspection → Estimate → Repair → QC → Delivery with audited transitions and 422 on invalid moves | 13 | Must |
| WRK-005 | Service Advisor | Build an estimate with labour and parts in SAR (stored as halalas), 15% VAT shown separately, routing above my SAR 5,000 limit to the Branch Manager, sent to the customer by SMS, WhatsApp, or email | 8 | Must |
| FIN-003 | Accountant | Generate ZATCA Phase 2 UBL XML with cryptographic stamp and TLV QR | 13 | Must |
| REG-003 | Receptionist | Register a vehicle with Saudi plate validation and VIN decode | 5 | Must |
| INV-003 | Procurement Agent | Route purchase orders through an approval chain by SAR ceiling with separation of duties | 8 | Must |
| PTL-002 | Customer | Approve an estimate in the portal with e-signature via SMS OTP | 8 | Must |
| CRM-002 | Marketing | Build a bilingual campaign across SMS, WhatsApp, and email | 5 | Should |
| AI-002 | Technician | Hand OBD fault codes to the AI diagnostic flow | 8 | Should |
| HR-003 | HR Manager | Manage Saudi labour-law leave types with statutory defaults | 5 | Must |
| CC-002 | Call Center Agent | Work a ticket queue with SLA timers | 5 | Must |
| RPT-001 | Owner | See today's revenue, open job cards, technician load, and bay utilisation | 5 | Must |

## Persona scenario catalogue

Scenarios translate the role matrix into reproducible end-to-end flows for testing, training, and acceptance.

**Admin (SC-A).** SC-A01 Platform Setup (garage profile with CR number, branches, plan, payment gateway, SMS and email providers, feature flags). SC-A02 User and Role Management (review roles, create user, assign roles and branch access, optional 2FA). SC-A03 Subscription and Plan Management. SC-A04 Security and Audit Review, plus maintenance, integration, backup, and audit-log scenarios.

**Customer (CS).**

| ID | Scenario | Expected result |
|---|---|---|
| CS-001 | New customer registration at reception with vehicle add | Customer and vehicle in system |
| CS-002 | Online appointment booking | Confirmed, reminders set |
| CS-003 | Service status check | Current status displayed |
| CS-004 | Digital estimate approval | Approval recorded against profile |
| CS-005 | Online payment | Processed, loyalty points added |
| CS-006 | Service history review | History displayed with filters |
| CS-007 | Loyalty points redemption at checkout | Discount applied |
| CS-008 | Feedback submission | Sentiment analysed, follow-up triggered |

**Staff roles.**

| Prefix | Role | Scenario coverage |
|---|---|---|
| M | Manager | Daily oversight, scheduling, approvals, analytics |
| SA | Service Advisor | Intake, estimate creation, customer communication, invoicing handoff |
| T | Technician | Accept jobs, clock in and out, request parts, AR-guided repair, voice commands, QC submission |
| AC | Accountant | Invoice processing, payment recording, AR and AP, month-end close, VAT and ZATCA filing |
| PA | Purchase Agent | Task inbox, quotation request, PO creation, delivery confirmation, vendor payment scheduling |
| HR | HR Manager | Onboarding, leave approval, payroll run from time clock, Iqama tracking, performance review |
| R, CC | Receptionist, Call Center Agent | Phone booking, walk-in intake, customer search, confirmation |
| CP | Compliance Officer | ZATCA submission, audit response, regulatory reports |

First login for every user: Profile → Security → change password. Role-specific dashboards are pre-personalised.

## Canonical cross-role journey

1. **Service Advisor** creates an estimate from intake.
2. **Customer** approves digitally via portal or email.
3. **Service Manager** or AI Smart Assignment assigns a **Technician**.
4. **Purchase Agent** orders any missing parts.
5. **Technician** executes the job, capturing photos and video.
6. **QC Inspector** runs the inspection checklist (cannot be the repairing technician).
7. **Service Advisor** notifies the customer of readiness.
8. **Accountant** generates the invoice with 15% VAT and ZATCA QR.
9. **Customer** pays via portal or in person; loyalty points accrue.

The journey verifies real-time WebSocket updates, audit-log capture on every transition, branch-scoped visibility, and AI handoffs (smart assignment 94% accuracy, parts recommendations 96%).

## Story lifecycle

Backlog → Ready (Definition of Ready met, Arabic copy drafted) → In sprint → In review → Done (Definition of Done met) → Released with telemetry. Stories that fail their kill criterion after release are removed or reworked at the quarterly roadmap review.

## Open items

- Full story inventory per domain with point totals `[to confirm]` from the current backlog tool.
- Whether the AUTH-003 token-rotation story is still in scope given the session-based build.
