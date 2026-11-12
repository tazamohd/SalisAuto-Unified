# How to Read the KPI Dashboard

| | |
|---|---|
| **Audience** | Investors, board members, and advisers receiving the monthly update |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_section_starter_template.md`, `../../SalisAuto Knowledge Base/04_Investor & Shareholder Documentation/02_kpi_and_metrics_glossary.md`, `../../SalisAuto Knowledge Base/04_Investor & Shareholder Documentation/01_company_overview_for_investors.md` |

## Summary

This is a worked example of a short Investor & Shareholder article. Each monthly investor update opens with a KPI dashboard: a page of tiles and a variance table. This article explains how the page is laid out, what each tile means, how to read actual against plan, and which questions to ask when a number moves. Definitions and formulas live in the KPI glossary; this article is about interpretation.

## Layout of the page

| Area | What it shows |
|---|---|
| Header | Reporting month, reporting currency, date the page was generated, and the version of the plan the variances are measured against |
| Tile row 1: Revenue | MRR, ARR, revenue mix (subscription, transaction, advertising), quarter-over-quarter growth |
| Tile row 2: Customers | Active tenants, new tenants, churned tenants, three-month retention, net revenue retention |
| Tile row 3: Efficiency | CAC, LTV, LTV to CAC, CAC payback, gross margin |
| Tile row 4: Health | Uptime, P95 API latency, CSAT, NPS, support first response |
| Variance table | Each metric with Actual, Plan, Variance, and a one-line commentary |
| Footnotes | Currency conversions, one-off items, restatements |

Every tile carries a small label: **A** for actual, **P** for plan, **T** for target. A tile without a label should be queried.

## Reading a tile

1. **Check the label.** An actual is a measured value for the reporting month. A plan value comes from the financial plan or the executive trajectory. A target is an aspiration (for example NPS above 50) with no date attached unless stated.
2. **Check the currency.** Revenue tiles are in SAR on the executive view and in USD in the financial plan; the header states which is used. Do not compare a SAR tile with a USD plan figure without the footnote conversion.
3. **Check the period.** MRR is a month-end snapshot; ARR is MRR times twelve; growth is quarter over quarter; retention is measured on the cohort from twelve months ago (NRR) or ninety days ago (three-month retention).
4. **Read the variance as actual minus plan**, shown as a number and a percentage. Green is favourable, red unfavourable; for cost metrics such as CAC, a negative variance is favourable.

## The questions worth asking

| When you see | Ask |
|---|---|
| MRR up but tenants flat | Is the growth from upgrades (healthy NRR) or from price changes? |
| Tenants up but MRR flat | Are new tenants landing on the entry tier? What is the upgrade path? |
| CAC rising | Which channel drove it? Reseller, accountant referral, or paid acquisition? |
| Gross margin below the year-three target of about 66% | Is hosting scaling with usage, or is support cost concentrated in Premium accounts? |
| Uptime below the tier commitment | Were service credits issued, and are they on the next month's revenue line? |
| CSAT high, NPS low | Are we resolving tickets but not delighting? Look at the certification and adoption tiles. |
| Feature adoption below 70% | Has role-based training been run at the affected tenants? |

## Reference points

Use these when judging whether a number is where it should be. All are plan or target values from the company overview and glossary, not actuals for any given month.

| Metric | Reference |
|---|---|
| Three-month retention | Target 85%; launch actual 90% |
| Net revenue retention | Plan 100% Y1, 110% Y2, 115% Y3 |
| Uptime | 99.5% / 99.9% / 99.95% by tier; launch actual 99.7% |
| CSAT | Target 85% or more; launch actual 88% |
| Support first response | Target under 4 hours; launch actual 3.5 hours |
| LTV to CAC | About 20× by year three |
| CAC payback | About 3 months by year three |

## A worked reading

Suppose the Customers row shows tenants up and three-month retention at 90% (Actual), while the Efficiency row shows CAC above plan. Read it in this order:

1. Retention at 90% beats the 85% target, so the product is holding the customers it wins; this is not a churn problem.
2. CAC above plan with tenants rising means acquisition is working but costing more per tenant; the commentary column should name the channel.
3. Check LTV to CAC before reacting. If LTV rose in step (for example through upgrades lifting NRR), the ratio may be unchanged and the higher CAC is simply buying a better customer.
4. Ask for the trailing six-month view of CAC by channel at the next board meeting rather than treating one month as a trend.

## What the dashboard does not tell you

- Cash position and runway are in the finance section of the update, not on the KPI page.
- Pipeline and named prospects are never on the dashboard; they are discussed in the board meeting.
- A single month's variance is not a trend. The update includes a trailing six-month view for the revenue and retention tiles; use that before drawing conclusions.

## Open items

- Confirm a single reporting currency for the dashboard header `[to confirm]`.
- Confirm whether the dashboard is generated from the product analytics platform or compiled manually `[to confirm]`.
