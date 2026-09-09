# Operations Plan

| | |
|---|---|
| **Audience** | Head of Operations, finance, customer success, founder |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_cloud_infrastructure_and_devops.md](02_cloud_infrastructure_and_devops.md), [03_office_facilities_and_it.md](03_office_facilities_and_it.md), [../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md](../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md), <../../Lettered_Project_Structure/I Operations and Infrastructure/> |

## Summary

This document restates the SALIS AUTO operations plan: a small operations function that exists from day one to keep the rest of the company billable and compliant. It covers the six operational pillars, the rules for revenue, customer, finance and people operations, vendor management, the operating cadences, how capacity scales with tenants, and the operating KPIs.

## Operating model

In Year 1 operations is a single Head of Operations plus one generalist (a RevOps generalist and a finance generalist join at months 10 and 11). As the company grows the function specialises. Six pillars:

1. **Revenue operations.** CRM, billing, contracting, renewals, churn signals.
2. **Customer operations.** Onboarding, support routing, training, customer health.
3. **Finance operations.** Receivables and payables, payroll relay, tax, ZATCA, expense control.
4. **People operations.** Hiring pipeline, onboarding, equipment, access.
5. **IT and internal tooling.** Internal SaaS stack, single sign-on, security baseline.
6. **Vendor and procurement.** Cloud, hosting, SMS, payment partners, agencies.

## Revenue operations

- The CRM is the source of truth for pipeline, accounts and contacts; the billing system is the source of truth for invoices, payments and MRR.
- Monthly close: invoice run on the 1st, dunning on the 5th, receivables review on the 7th.
- Renewal alerts at 90, 60, 30 and 7 days before term end.
- A churn loss-code is captured at every cancellation and analysed monthly.

## Customer operations

Customer Success executes the onboarding playbook (stage 12). Support is tiered by plan:

| Tier (planning library) | Coverage | First response |
|---|---|---|
| Starter | Business hours | Within 8 h |
| Growth | Business hours | Within 4 h |
| Pro | Seven days | Within 2 h |
| Chain / Enterprise | Bespoke SLA | Within 30 min for Sev-1 |

Support stack: a helpdesk tool, WhatsApp Business, email and phone fallback. Tier 1 handles at least 80% of inbound; Tier 2 is Customer Success; Tier 3 is engineering. Every ticket is tagged and weekly themes go to Product. The closure report recorded 3.5-hour average first response against a 4-hour target.

## Finance operations

- Receivables: automated invoice run; failed payments trigger three-step dunning.
- Payables: vendor invoices captured in the expense system with a weekly approval queue.
- ZATCA: B2B invoices cleared in real time, B2C reported within 24 hours; the daily reconciliation report is reviewed.
- VAT: monthly returns prepared by the external accountant and submitted by the 25th.
- Zakat: annual filing with an external advisor.
- Bank reconciliation weekly; cash report weekly to the founder and monthly to investors.

## People operations

Hiring runs from an applicant-tracking system; offers and contracts through an e-signature tool that satisfies KSA labour law; an onboarding kit of laptop, accounts and training plan; an offboarding checklist covering access revocation within an hour, equipment return within seven days and an exit interview; lightweight quarterly reviews and an annual formal review.

## Vendor and procurement

A single vendor master list (later a small internal app) records contact, SLA, contract end and compliance certificates (PDPL, ISO). Procurement above SAR 50K needs founder sign-off; above SAR 250K needs board notice once a board exists. An annual vendor review (April) covers cost, performance and alternatives; quarterly vendor performance reviews sit on the compliance calendar.

## Operating cadences

| Cadence | Forum | Participants |
|---|---|---|
| Daily | Async stand-up | Each team |
| Weekly | Sales pipeline | Founder and sales |
| Weekly | Customer health | Customer Success and Product |
| Weekly | Engineering review | Tech Lead and PM |
| Weekly | Operations stand-up | Head of Operations and functions |
| Monthly | Business review | Founder and leads |
| Monthly | Cash and financial review | Founder and finance |
| Quarterly | Strategy review | All leads |
| Quarterly | Compliance review | Tech Lead and founder |
| Quarterly | Customer roundtable | Customer Success and founder |
| Annually | Strategic plan refresh | Founder and leads |

## Capacity planning

Operations capacity scales with active tenants, not just headcount: one Customer Success FTE per ~100 active tenants in Year 1 improving to 1:200 by Year 3; one Tier-1 support FTE per ~300 active tenants; finance scales with invoice volume. The onboarding playbook adds track ratios: one onboarding PM per 40 SMB customers on the scaled track and per 12 on the standard track.

## Operating KPIs

| KPI | Target |
|---|---|
| Time to onboard (paid to activated) | Under 14 days |
| Support first response (entry tier / top tier) | Under 8 h / under 2 h |
| First-contact resolution | At least 60% |
| Logo renewal rate | At least 90% in Year 1 |
| Net revenue retention | At least 100% from Year 2 |
| Days sales outstanding | Under 35 |
| ZATCA clearance success rate | At least 99.5% |
| Vendor invoice cycle time | Under 7 days |

## Operational risks

Single point of failure on founder approvals; Saudi labour-law changes affecting employment cost; payment-partner downtime. The full register is maintained under the risk plan and refreshed quarterly.

## Open items

- Confirm which helpdesk, billing and finance tools were finally chosen from the options listed in the plans `[to confirm]`.
- Confirm the current Customer Success to tenant ratio at 200 customers and 70 staff.
