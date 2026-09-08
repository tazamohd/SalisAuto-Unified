# Scope, Objectives and Success Criteria

| | |
|---|---|
| **Audience** | Product management, engineering leads, QA, steering committee |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_project_charter.md](01_project_charter.md) · [03_execution_plan_summary.md](03_execution_plan_summary.md) · `../../2/prd.md` · `../../2/srs.md` · `../../2/user-stories.md` |

## Summary

This document turns the charter into testable boundaries: what is in and out of scope, the objectives the programme is accountable for, and the numeric thresholds that define success at business, operational and product level. Targets are taken from the PRD (SA-REQ-PRD-001) and the platform fact sheet; where the two differ, the discrepancy is noted rather than averaged.

## Functional scope

The platform is organised around the domains below. Each domain maps to one or more of the 18 workflow-based navigation groups in the main dashboard.

| # | Domain | What it covers |
|---|---|---|
| 1 | Workshop operations | Six-stage lifecycle (check-in, inspection, estimate, repair, quality check, delivery), job cards, bay assignment, technician scheduling, approval gates |
| 2 | Registry | Customer and vehicle master data with Saudi plate validation, +966 phones, national ID, service history, fleet, vehicle health, loyalty |
| 3 | Finance | Invoicing and payments with halala-precision arithmetic (integer halalas), receipts, refunds, ZATCA Phase 2 on every invoice |
| 4 | Accounting | Double-entry ledger, chart of accounts, trial balance, balance sheet, income statement, cash flow, AR/AP, bank reconciliation, budgets |
| 5 | CRM and marketing | Lead pipeline, campaigns (email, SMS, WhatsApp), segmentation, loyalty (Bronze, Silver, Gold), referrals |
| 6 | Administration | Tenant and branch setup, users, role matrix, integrations, audit log, ZATCA and VAT configuration |
| 7 | Authentication | Session-based login with Passport.js, MFA (TOTP/SMS), SSO, OTP, lockout, password policy |
| 8 | AI platform | Assistant and chatbot, knowledge base, smart scheduling, computer-vision damage assessment, fraud detection, predictive maintenance, voice |
| 9 | Parts and inventory network | Stock, reorder points, SKU tracking, B2B marketplace, purchase orders with approval chains, inter-branch transfer |
| 10 | Call centre | Queues, IVR, call logging, dispositions, escalation, queue analytics |
| 11 | Reports and analytics | Executive dashboards, operational reports, custom report builder, scheduled delivery, bilingual export |
| 12 | Team and HR | Directory, scheduling, reviews, timesheets, payroll preparation, leave, LMS, certifications, GOSI and Nitaqat tracking |
| 13 | Portals | Customer app (PWA), supplier, procurement, technician (desktop and mobile), kiosk check-in, VIP client, purchase agent, parts network, super admin |

Cross-cutting requirements: seven UI languages with Arabic RTL as primary, tenant isolation by `garageId` at storage, API, session and database layers, RBAC across 24 roles, audit trails, WCAG 2.1 AA target, Design System v14.0.0.

## Explicit exclusions (Phase 1)

| Excluded | Reason | Planned |
|---|---|---|
| Offline-first native iOS/Android | Web-responsive PWA first | Phase 2 (v2.0.0) |
| Multi-currency | SAR only in Phase 1 | Phase 2 |
| Hardware provisioning (OBD dongles, printers, scanners) | Integration APIs provided; devices are third-party | Ongoing |
| Direct OEM dealer-management (DMS) integration | Out of scope | See partnership docs |
| Payroll disbursement | Platform prepares payroll; bank transfer is external | Not planned |

## Objectives

1. **Compliance first.** Every invoice issued through the platform is ZATCA Phase 2 compliant (UBL 2.1 XML, TLV QR, hash chain, Fatoorah API), with 100% invoice success rate as the product metric.
2. **Operational lift for the workshop.** Deliver the per-workshop improvements in the table below on every paying tenant.
3. **Commercial traction.** Reach the Year 1 and Year 3 business targets while holding churn and payback within thresholds.
4. **Production quality.** Ship against the execution plan's Definition of Done: real persistence, server-side RBAC, tenant isolation, tested golden paths, responsive and RTL-certified screens.
5. **Arabic-first experience.** Full RTL, Hijri and Gregorian dates, Saudi formats, and 2,000+ translation keys maintained across all seven languages.

## Success criteria

### Business metrics (PRD 11.1)

| Metric | Year 1 | Year 3 |
|---|---|---|
| Annual recurring revenue | SAR 1,200,000 | SAR 8,640,000 |
| Workshops onboarded | 50 | 300 |
| Monthly ARPU | SAR 2,000 | SAR 2,400 |
| Monthly churn | < 5% | < 3% |
| Net Promoter Score | > 40 | > 60 |
| Payback period | 18 months | n/a |
| Three-year ROI | n/a | 350% |

The financial plan expresses the same trajectory in USD ($1.1M Y1 → $4.5M Y3, break-even 18 to 24 months). The SAR ARR figures above are the PRD's; the USD figures include transaction and advertising revenue streams. Both are kept as separate lenses.

### Operational metrics per workshop (PRD 11.2)

| Metric | Manual baseline | Target with SALIS AUTO |
|---|---|---|
| Estimate approval time | 48 hours | < 4 hours |
| Invoice processing time | 15 minutes | < 2 minutes |
| Job throughput per technician (weekly) | baseline | +25% |
| Parts procurement cycle time | baseline | -40% |
| Customer no-show rate | baseline | -30% |
| Bay utilisation | ~60% | > 80% |
| Mean time to repair | baseline | -20% |

### Product and engineering metrics (PRD 11.3, fact sheet)

| Metric | Target |
|---|---|
| Daily active users | 70% of licensed users |
| Core workflow adoption | > 90% within 30 days |
| Customer app adoption | > 50% of end customers |
| Initial page load | < 3 s (PRD: sub-2 s on 4G) |
| API response | < 200 ms average; P95 < 500 ms |
| Lighthouse performance | >= 80 |
| ZATCA invoice success rate | 100% |
| UAT pass rate | >= 85% |
| Unit test coverage | >= 80% |
| Uptime | 99.5% in first 90 days; tiered SLA 99.5% / 99.9% / 99.95% |

### Engineering process KPIs (development plan 04)

| KPI | Target |
|---|---|
| PR merge time P50 / P95 | < 24 h / < 72 h |
| CI green rate on main | > 95% |
| Sprint commitment hit rate | > 80% |
| Defect escape rate | < 5% |
| Sev-1 incidents per quarter | <= 1 |
| Deploy frequency post-GA | at least weekly |

## Acceptance and release gate

A release is blocked, regardless of score, by any of: a P0 or P1 defect, a critical golden-path failure, unauthorised tenant access, an unauthorised financial operation, financial or inventory corruption, an exposed production secret, broken authentication, a broken payment or invoice workflow, a broken critical mobile workflow, major data loss, a failed backup recovery, or a critical security vulnerability. The final certification report is generated from the screen registry and CI artefacts, never hand-written. See [03_execution_plan_summary.md](03_execution_plan_summary.md).

## Open items

- Confirm which revenue lens (PRD SAR ARR vs financial-plan USD) the board reports against.
- Baseline values for "baseline" rows in the operational table must be captured per tenant during onboarding.
- Decide whether the 24-role model or the PRD's 14-role rebuild model is the reference for RBAC acceptance tests.
