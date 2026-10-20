# 08 — Operations Plan

## 1. Operating model

A small operations function exists from day 1 to keep the rest of the company billable and compliant: revenue operations, customer operations, vendor and finance operations, and IT / internal tooling. As the company grows the function specializes — but in Y1 it is a single Head of Operations + 1 generalist.

## 2. Operational pillars

1. **Revenue Operations.** CRM, billing, contracting, renewals, churn signals.
2. **Customer Operations.** Onboarding, support routing, training, customer health.
3. **Finance Operations.** AR / AP, payroll relay, tax, ZATCA, expense control.
4. **People Operations.** Hiring pipeline ops, onboarding, equipment, access.
5. **IT / Internal Tooling.** Internal SaaS stack, Single-Sign-On, security baseline.
6. **Vendor & Procurement.** Cloud, hosting, SMS, payment partners, agencies.

## 3. Revenue operations

- CRM is the source of truth for pipeline, accounts, and contacts.
- Billing system is the source of truth for invoices, payments, and MRR.
- Monthly close: invoice run on the 1st, dunning on the 5th, AR review on the 7th.
- Renewal alerts at T-90, T-60, T-30, T-7 days.
- Churn loss-codes captured at every cancellation; analysed monthly.

## 4. Customer operations

- Onboarding playbook (plan 14 has detail) executed by Customer Success.
- Tier-based support SLAs:
  - Starter: business hours, response within 8 h
  - Growth: business hours, response within 4 h
  - Pro: 7-day, response within 2 h
  - Chain / Enterprise: bespoke SLA, response within 30 min for Sev-1
- Support stack: Intercom or HubSpot Service Hub, WhatsApp Business, email, phone fallback.
- Tier-1 covers >= 80% of inbound; tier-2 (Customer Success); tier-3 (Engineering).
- Voice of customer: every ticket tagged; weekly themes reviewed by Product.

## 5. Finance operations

- AR: automated invoice run; failed payments trigger 3-step dunning.
- AP: vendor invoices captured in expense system; weekly approval queue.
- ZATCA: B2B invoices cleared real-time, B2C reported within 24 h; daily reconciliation report reviewed.
- VAT: monthly returns prepared by external accountant; submitted by 25th of month.
- Zakat: annual filing with external advisor.
- Bank reconciliation: weekly.
- Cash report: weekly to Founder; monthly to investors when applicable.

## 6. People operations

- Hiring funnel run from ATS (Greenhouse / Lever or Workable).
- Offers + contracts via DocuSign (or local equivalent for KSA labour law compliance).
- Onboarding kit: laptop, accounts, training plan.
- Off-boarding: access revocation checklist, equipment return, exit interview.
- Performance: lightweight quarterly 1:1 reviews; annual formal review.

## 7. IT / internal tooling

- SSO via Microsoft 365 or Google Workspace
- Endpoint MDM (Intune or Jamf for any macOS)
- Internal apps: CRM, billing, support, project tracker, design tool, repo, CI, monitoring, analytics
- Access reviews: quarterly
- Backups: every cloud account verified to have automated backups

## 8. Vendor & procurement

- Vendor master list maintained in a single sheet (later, a small internal app).
- For each vendor: contact, SLA, contract end, certificate of compliance (PDPL, ISO).
- Procurement decisions > SAR 50K require Founder sign-off; > SAR 250K require board notice once a board exists.
- Annual vendor review: cost, performance, alternatives.

## 9. Operating cadences

| Cadence | Forum | Participants |
|---|---|---|
| Daily | Async standup | Each team |
| Weekly | Sales pipeline | Founder + sales |
| Weekly | Customer health | Customer Success + Product |
| Weekly | Engineering review | Tech Lead + PM |
| Weekly | Operations stand-up | Head of Ops + functions |
| Monthly | Business review | Founder + leads |
| Monthly | Cash + financial review | Founder + Finance |
| Quarterly | Strategy review | All leads |
| Quarterly | Compliance review | Tech Lead + Founder |
| Quarterly | Customer roundtable | Customer Success + Founder |
| Annually | Strategic plan refresh | Founder + leads |

## 10. Capacity planning

Operations capacity scales with active tenants, not headcount only:
- 1 Customer Success FTE per ~100 active tenants in Y1 (target ratio improves to 1:200 by Y3)
- 1 Tier-1 support FTE per ~300 active tenants
- Finance scales with invoice volume, not tenant count

## 11. Operating KPIs

| KPI | Target |
|---|---|
| Time-to-onboard (paid -> activated) | < 14 days |
| Support first-response (Starter) | < 8 h |
| Support first-response (Pro) | < 2 h |
| First-contact resolution rate | >= 60% |
| Renewal rate (logo) | >= 90% Y1 |
| Net revenue retention | >= 100% Y2+ |
| Days sales outstanding | < 35 |
| ZATCA clearance success rate | >= 99.5% |
| Vendor invoice cycle time | < 7 days |

## 12. Operational risks (summary; full register in plan 11)

- Single point of failure on Founder approvals
- Saudi labour-law changes affecting employment cost
- Payment partner downtime
- Cloud provider regional outage
- Loss of ZATCA portal access (cert revocation, network)
- Vendor PDPL non-compliance discovered post-hoc

## 13. Business continuity plan (summary)

- Runbooks for: ZATCA failure, payment failure, hosting failure, data-restore drill
- Quarterly DR drill (one runbook executed end-to-end)
- 12 months of operational cash reserve maintained (target)
- Founder succession + decision-delegation policy documented
