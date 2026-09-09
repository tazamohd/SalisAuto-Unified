# Weekly and Monthly Reporting

| | |
|---|---|
| **Audience** | Founder, function leads, finance, operations, board and investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_kpi_framework.md](01_kpi_framework.md), [../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md](../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md), [../09_Operations_and_Infrastructure_Setup/01_operations_plan.md](../09_Operations_and_Infrastructure_Setup/01_operations_plan.md), <../../Lettered_Project_Structure/M Performance and Optimization/> |

## Summary

This document lays out the reporting rhythm at SALIS AUTO: what is reported, to whom, when, and in what format, from the daily stand-up to the annual report. It draws on the operations plan, the financial plan, the governance manual, the OKR framework, the analytics plans and the compliance calendar, and closes with the reporting engine that customers use inside the product.

## The reporting calendar

| Cadence | Report or forum | Audience | Owner |
|---|---|---|---|
| Daily | Async stand-up; ZATCA reconciliation report; cash position | Teams; finance | Each team; finance |
| Weekly (Monday) | Cash dashboard | Founder | Finance |
| Weekly | Sales pipeline review and forecast (Friday submission) | Founder and sales | Sales Ops |
| Weekly | Customer health review | CS and Product | Head of CS |
| Weekly | Engineering review; product readout | Tech Lead, PM | Tech Lead |
| Weekly | Operations stand-up; 12-week rolling cash forecast; AR ageing | Head of Operations; finance | Operations; finance |
| Weekly | Key-result updates | All owners | KR owners |
| Monthly | Business review | Founder and leads | Founder |
| Monthly | P&L closed within 10 business days; cash and financial review; forecast-versus-actual variance | Founder and finance | Finance |
| Monthly | Investor update (last business day) | Investors | Founder |
| Monthly | Funnel deep dive; cancellation-pattern analysis; ZATCA clearance-rate review; Nitaqat tier check; NPS snapshot | Product, CS, tech lead, HR | Function leads |
| Quarterly | Board pack (quarter end + 5 business days); board meeting | Board | Operations and founder |
| Quarterly | Business review (quarter end + 10 business days); OKR scoring and retro | Founder and leads | Founder |
| Quarterly | Retention deep dive; churn themes to Product; liquidity stress test; competitor, risk, scenario and moat refreshes | Leads | Function owners |
| Annually | Founder's letter (January); annual report (February); annual strategic insights review; annual audit from Year 2 | Investors, staff, regulators, customers | Founder, finance |

## The weekly cash dashboard

Sent to the founder every Monday: cash on hand, weekly inflows and outflows, the 12-week rolling forecast, runway in months against the 12-month buffer policy, and variance against the prior forecast (target accuracy within 5%).

## The monthly business review

Inputs: closed P&L, the KPI dashboard against the framework in the previous document, pipeline coverage and forecast accuracy, customer health-band distribution, churn reasons for the month, engineering reliability (availability, Sev-1s, DORA keys), hiring against plan and Saudization tier. Output: decisions, owners, and any OKR adjustments.

## The monthly investor update

Sent on the last business day after seed (quarterly before seed). Structure mirrors the board pack in miniature: headline metrics (MRR, tenants, retention, cash and runway), wins, misses stated plainly, asks. The principle is to over-communicate in bad months.

## The quarterly board pack

Delivered five business days before the meeting: founder letter (one to two pages); KPI deep dive; financials (P&L, balance sheet, cash flow, runway); product and engineering update; GTM update; people update; risk-register update; open asks; appendix. The annual churn deep dive and the annual capital-plan review are attached to the relevant quarter's pack.

## Dashboards per audience

| Audience | Dashboard content |
|---|---|
| Founder | North-star metric, MRR and ARR, retention, cash, hiring, OKR progress |
| Product | Activation funnel, feature-usage cohorts, experiments in flight |
| Engineering | Per-service SLOs, error budgets, latency percentiles, DORA keys |
| Sales | Pipeline by stage, forecast bands, quota attainment |
| Marketing | Channel spend, MQLs, CAC and payback by channel, attribution |
| Customer Success | Health bands, onboarding milestones, renewals due, NPS |
| Operations | ZATCA clearance, DSO, vendor cycle time, Saudization tier |

Dashboards are visible internally by default; company OKRs appear in every all-hands.

## The in-product reporting engine

Customers run their own reporting on the same platform. The Advanced Reporting System offers 11 report categories across Financial, Operations, Customer and Compliance domains; a custom report builder over customers, job cards, invoices and inventory with filters, grouping, aggregation (sum, average, count) and four chart types; four pre-built templates (Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review); scheduled delivery in PDF, Excel or CSV by an hourly scheduler with daily, weekly, monthly and quarterly cron examples; Saudi VAT reports (VAT collected and remitted, ZATCA submission summary, TRN transaction log); and compliance reports for environmental, quality and safety. Reports are tenant-scoped with an optional public flag, and predictive analytics cover revenue (30 and 90 day), parts demand, churn, capacity and component failure.

## Reporting discipline

- Every report names its metric definitions and sources; numbers cite sources.
- Misses are stated first; explanations follow.
- A report that does not change a decision is retired at the next quarterly review.
- Regulatory reports follow the compliance calendar (stage 05) and are owned by finance, tech lead or HR as listed there.

## Open items

- Confirm the BI tool in use for internal dashboards (Metabase, Looker Studio or Lightdash are named as options) `[to confirm]`.
- Confirm whether investor updates moved from quarterly to monthly after the 2023 seed as the plan prescribes.
