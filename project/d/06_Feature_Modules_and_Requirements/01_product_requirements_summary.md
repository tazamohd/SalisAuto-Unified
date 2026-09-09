# Product Requirements Summary

| | |
|---|---|
| **Audience** | Product managers, engineers, QA, customer success, implementation consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_module_requirements_by_navigation_group.md](02_module_requirements_by_navigation_group.md) · [03_user_stories_by_role.md](03_user_stories_by_role.md) · [../05_Product_Architecture_and_Design/01_system_architecture.md](../05_Product_Architecture_and_Design/01_system_architecture.md) · [../07_Quality_Assurance_and_Testing/01_qa_strategy.md](../07_Quality_Assurance_and_Testing/01_qa_strategy.md) |

## Summary

This document condenses the Product Requirements Document and the Software Requirements Specification into one reference: the 13 feature domains, the workshop lifecycle that anchors the product, the persona and RBAC model, the ZATCA requirements, non-functional requirements, success metrics, and release roadmap. Where the PRD and the shipped product differ (for example role counts), the difference is noted.

## Product scope in 13 domains

| Domain | Scope |
|---|---|
| Workshop (operations) | Check-in through delivery, job cards, inspections, estimates, bays, QC |
| Registry | Customers and vehicles with Saudi validations (plates, VIN, phone) |
| Finance | Estimates, invoices, payments, refunds, VAT, ZATCA e-invoicing |
| Accounting | Chart of accounts, journals, ledger, statements, AR and AP, cost centres, budgets |
| CRM and marketing | Campaigns, loyalty, referrals, reviews, feedback, communications |
| Administration | Tenant setup, branches, roles, feature flags, integrations, backup |
| Authentication | Login, sessions or tokens, 2FA, lockout, password policy |
| AI platform | Chatbots, service advisor, diagnostics, fraud, forecasting, vision |
| Parts and inventory network | Stock, suppliers, purchase orders with approval chains, marketplace |
| Call centre | Ticket queues with SLA, phone booking, customer search |
| Reports and analytics | Owner dashboards, custom reports, scheduled exports, BI |
| Team and HR | Profiles, leave, attendance, payroll, Saudi labour-law rules |
| Portals | Customer, VIP client, technician, supplier, purchase agent, kiosk |

## The workshop lifecycle

```
Check-In → Inspection → Estimate → Repair → QC → Delivery
```

| Stage | Primary role | Key actions | Gate |
|---|---|---|---|
| Check-In | Receptionist or Service Advisor | Customer lookup, vehicle info, service selection, photo upload | None |
| Inspection | Technician | Multi-section checklist, findings, photo grid | None |
| Estimate | Service Advisor | Labour and parts line items in SAR, 15% VAT, send to customer | Customer approval via e-signature (SMS OTP) |
| Repair | Technician | Execute authorised work, log time, request parts | None |
| QC | QC Inspector | Pass or fail checklist | QC approval; the repairing technician cannot pass their own work |
| Delivery | Service Advisor | Delivery checklist, customer signature | Customer sign-off |

Invalid transitions (for example Check-In directly to Repair) return a 422 with the allowed transitions. Every transition is written to the audit log with timestamp, user, and previous state. Separation-of-duties pairs with high risk: perform repair and pass QC; post and approve a journal entry. Medium risk: issue stock and adjust stock count.

## Personas and RBAC

The PRD defines 14 roles in four persona groups with scope and SAR approval ceilings; the shipped product exposes 24 professional roles, and the training orientation lists a six-role core (Platform Admin, Admin, Manager, Advisor, Technician, Accountant). The handbook treats 24 as canonical and the PRD set as the requirements baseline.

| Persona group | Roles (PRD) | Scope | Approval ceiling (SAR) |
|---|---|---|---|
| Decision-makers | Owner / CEO, Super Admin, Branch Manager | All, platform, branch | Unlimited, unlimited, 50,000 |
| Workshop staff | Service Advisor, Technician, QC Inspector | Branch, own, branch | 5,000, 0, 0 |
| Back office | Accountant, HR Manager, Procurement Agent, Storekeeper, Receptionist, Call Center Agent | All or branch | 25,000, 15,000, 20,000, 10,000, 0, 0 |
| External | Customer, Supplier | Self, external | 0 |

Authorisation is triple-layered: navigation (sidebar hiding), screen (module gating), and API (permission middleware). Client and server read the same matrix. The shipped RBAC catalogue spans 38 permission categories, 141+ resources, 18 actions, and 2,500+ permissions with per-user overrides that can expire.

## ZATCA requirements

- B2B tax invoices cleared through the Fatoora portal; B2C simplified invoices reported within 24 hours.
- UBL 2.1 XML conforming to the ZATCA specification; cryptographic stamp via tenant certificate.
- TLV QR code (seller name, 15-digit VAT number, ISO 8601 timestamp, total with VAT, VAT amount) encoded as Base64 on every invoice.
- Sequential invoice numbering, Arabic and English seller details, Gregorian and Hijri dates, buyer TRN for B2B.
- Certificate enrolment at tenant onboarding with renewal alerts; queue and retry on portal outage; manual override with mandatory justification.
- Signed XML retained 10 years.

## Non-functional requirements (SRS)

| Area | Target |
|---|---|
| API latency | Single read < 100 ms; list < 150 ms; write < 200 ms; state transition < 200 ms (maximums 200 / 300 / 500 / 500 ms) |
| Page load | LCP < 2 s (max 3 s); navigation < 500 ms; TTI on 4G < 3 s |
| Bundle | Initial JS < 200 KB gzipped (max 350 KB) |
| Concurrency | 100 concurrent users on the business tier; 3 to 5× write volume at the 8 to 10 am peak |
| Availability | Platform 99.9%; database 99.95% |
| Recovery | RPO < 1 hour; RTO < 4 hours |
| Security | Argon2id hashing (or bcrypt in the current build), OWASP Top 10 controls, TLS 1.3, AES-256 at rest, append-only audit, field-level redaction, lockout after 8 failures for 300 s, per-route rate limits |
| Scalability | Stateless horizontal scaling, tenant isolation with RLS, connection pooling, pagination ceiling 200 rows, export ceiling 50,000 rows, idempotency keys |
| Usability | Task completion > 95%, NPS > 40, 860 px dual layout |
| Accessibility | WCAG 2.1 AA across all screens |

The SRS specifies JWT access and refresh tokens; the shipped build uses PostgreSQL-backed sessions. Both are recorded; see the architecture document.

## Success metrics

| Metric | Year 1 | Year 3 |
|---|---|---|
| Workshops onboarded (PRD) | 50 | 300 |
| Monthly churn | < 5% | < 3% |
| NPS | > 40 | > 60 |
| Estimate approval time | < 4 h (from 48 h) | |
| Invoice processing | < 2 min (from 15 min) | |
| Bay utilisation | > 80% (from ~60%) | |
| DAU | 70% of licensed users | |
| Core-workflow adoption | > 90% within 30 days | |
| ZATCA invoice success | 100% | |
| Unit test coverage | ≥ 80% | |

PRD ARR targets (SAR 1.2M and SAR 8.64M) are a requirements-era baseline and differ from the published financial plan in section 03.

## Release roadmap (PRD)

Pre-launch alphas 0.1 to 0.6 build foundation, workshop, registry, finance, accounting, and parts; betas 0.7 to 0.9 add CRM, AI, call centre, HR, portals, ZATCA production certification, and hardening; 1.0.0 is the production release in week 52. Post-launch: patches as needed, minor releases monthly, major releases quarterly; 2.0.0 targets native mobile, offline mode, and multi-currency.

## Open items

- Reconcile the 14-role PRD matrix with the 24-role shipped catalogue in a single RBAC reference `[to confirm]`.
- Decide whether the JWT architecture in the SRS is a planned migration or superseded.
