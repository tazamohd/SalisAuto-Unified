# Product Requirements Summary

| | |
|---|---|
| **Audience** | Product managers, engineering leads, QA, implementation consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_functional_requirements_by_module.md](02_functional_requirements_by_module.md) · [03_non_functional_requirements.md](03_non_functional_requirements.md) · [04_user_stories_and_acceptance_criteria.md](04_user_stories_and_acceptance_criteria.md) · `../../2/prd.md` · `../01_Strategy/` |

## Summary

This document condenses the SALIS AUTO Product Requirements Document (PMO, SA-REQ-PRD-001, approved 2026-09-01) and the platform fact sheet into a single reference: the problem, the solution scope, the personas, the core lifecycle, the compliance mandate, and the success metrics. It is the entry point before reading the module-level functional requirements.

## Problem and solution

**Problem.** Saudi automotive workshops run on paper job cards, WhatsApp coordination, disconnected accounting software and manual estimate approvals. More than half are non-compliant with ZATCA Phase 2 e-invoicing, exposing them to penalties starting at SAR 5,000 per non-compliant invoice. No incumbent combines native ZATCA compliance with workshop workflows, Arabic RTL and SAR halala-precision arithmetic.

**Solution.** A cloud-native, multi-tenant SaaS platform covering the complete vehicle service lifecycle (Check-In, Inspection, Estimate, Repair, Quality Check, Delivery), integrated with invoicing, accounting, CRM, inventory, HR, AI diagnostics and customer and supplier portals, with separation of duties, SAR approval ceilings and field-level redaction enforced by design.

**Key differentiators.**

| Differentiator | Requirement it creates |
|---|---|
| ZATCA-native | UBL 2.1 XML, TLV QR, SHA-256 hash chain, Fatoora API integration built in |
| Arabic-first | Full RTL, Saudi plate validation, +966 phone format, halala-precision money |
| AI-powered | Diagnostic chains, predictive maintenance scoring, smart scheduling, damage assessment, fraud detection |
| All-in-one multi-tenant | One subscription, tenant isolation by `garageId` with PostgreSQL row-level security |

## Scope

The platform fact sheet describes 156+ modules across 235 UI pages and 18 workflow-based navigation groups. The PRD organises the same scope into 13 functional domains:

| # | Domain | Core purpose |
|---|---|---|
| 1 | Workshop (Operations) | Six-stage job lifecycle, bays, scheduling, estimates, QC, delivery |
| 2 | Registry | Customers, vehicles, fleets, service history, Saudi validations |
| 3 | Finance | Invoicing, payments, receipts, refunds, ZATCA compliance |
| 4 | Accounting | Double-entry ledger, statements, AR/AP, reconciliation, budgets |
| 5 | CRM and Marketing | Leads, campaigns (email, SMS, WhatsApp), segmentation, loyalty, referrals |
| 6 | Administration | Tenant, branch, user, role matrix, settings, integrations, audit |
| 7 | Authentication | JWT sessions, MFA, SSO, OTP, lockout, password policy |
| 8 | AI Platform | Assistant, knowledge base, agents, scheduling, vision, fraud, voice |
| 9 | Parts and Inventory Network | Stock, reorder, SKUs, B2B marketplace, PO approval chains, transfers |
| 10 | Call Center | Queues, IVR, logging, dispositions, escalation, analytics |
| 11 | Reports and Analytics | Dashboards, custom report builder, scheduled delivery, bilingual export |
| 12 | Team and HR | Directory, scheduling, reviews, timesheets, payroll prep, leave, LMS |
| 13 | Portals | Customer app, supplier, procurement, technician, kiosk, super admin |

### Explicit exclusions (Phase 1)

- Offline-first native mobile (planned for v2.0.0; PWA companions exist today).
- Multi-currency (SAR only in Phase 1).
- Provisioning physical hardware (OBD dongles, printers, scanners); integration APIs are provided.
- Direct OEM dealer management system connections.
- Payroll disbursement (payroll data is prepared; bank transfers are external).

## Personas

The PRD models 14 roles in four persona groups; the production RBAC matrix extends this to 24 professional roles with 2,500+ permissions. The 14-role model below is the requirements baseline.

| Group | Roles | Scope | SAR approval ceiling |
|---|---|---|---|
| Decision-makers | Owner / CEO, Super Admin, Branch Manager | all / platform / branch | Unlimited, Unlimited, 50,000 |
| Workshop staff | Service Advisor, Technician, QC Inspector | branch / own / branch | 5,000, 0, 0 |
| Back office | Accountant, HR Manager, Procurement Agent, Storekeeper, Receptionist, Call Center Agent | all / all / all / branch / branch / all | 25,000, 15,000, 20,000, 10,000, 0, 0 |
| External | Customer, Supplier | self / external | 0, 0 |

## Core lifecycle and control points

```
Check-In -> Inspection -> Estimate -> Repair -> QC -> Delivery
```

| Stage | Primary role | Approval gate |
|---|---|---|
| Check-In | Receptionist / Advisor | None (intake) |
| Inspection | Technician | None (data capture) |
| Estimate | Service Advisor | Customer e-signature via SMS OTP |
| Repair | Technician | None (execution) |
| QC | QC Inspector | QC approval; repairing technician cannot self-approve |
| Delivery | Service Advisor | Customer sign-off |

Separation-of-duties pairs that must never be held by one user: raise PO / approve PO; create supplier / approve supplier payment; post journal / approve journal; perform repair / pass QC (all high risk); issue stock / adjust stock count and create employee / approve payroll run (medium risk).

## Compliance mandate

| Requirement | Specification |
|---|---|
| Invoice types | Standard tax invoice (B2B, real-time clearance), simplified tax invoice (B2C, near-real-time reporting), credit note, debit note |
| XML | UBL 2.1 per ZATCA specification |
| QR code | TLV tags 1 to 5: seller name, VAT number (15 digits), timestamp, total with VAT, VAT amount |
| Integrity | SHA-256 hash chain to previous invoice; X.509 digital signature; UUID per invoice |
| Retention | 7 years for invoices and supporting documents (fact sheet: 5-year archival minimum) |
| Certification path | Sandbox testing, compliance review, production onboarding, go-live verification |

## Success metrics

| Metric | Year 1 | Year 3 |
|---|---|---|
| Workshops onboarded | 50 | 300 |
| Monthly churn | under 5% | under 3% |
| NPS | above 40 | above 60 |
| Estimate approval time | from 48 hours to under 4 hours | |
| Invoice processing time | from 15 minutes to under 2 minutes | |
| Technician weekly throughput | +25% | |
| Bay utilisation | from ~60% to above 80% | |
| ZATCA invoice success rate | 100% | |
| Core workflow adoption | above 90% within 30 days | |
| Unit test coverage | 80% or higher | |

## Open items

- The PRD counts 13 domains, 14 roles and 191+ screens; the platform fact sheet counts 156+ modules, 24 roles and 235 pages. The PRD is a scoped requirements baseline; the fact sheet reflects the shipped platform. Both are cited with their source here.
- PRD ARR targets (SAR 1.2M Year 1, SAR 8.64M Year 3) differ from the USD revenue plan in `../01_Strategy/03_business_model_and_pricing.md` `[to confirm]`.
