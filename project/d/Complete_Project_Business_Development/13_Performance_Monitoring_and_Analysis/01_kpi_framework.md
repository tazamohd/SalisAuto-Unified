# KPI Framework

| | |
|---|---|
| **Audience** | Founder, function leads, analysts, board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_weekly_and_monthly_reporting.md](02_weekly_and_monthly_reporting.md), [03_product_and_operations_analytics.md](03_product_and_operations_analytics.md), [../03_Strategic_Planning/02_okrs_and_milestones.md](../03_Strategic_Planning/02_okrs_and_milestones.md), <../../Lettered_Project_Structure/M Performance and Optimization/> |

## Summary

This document sets out the metrics SALIS AUTO runs on, from one north-star metric to the function-level indicators each team owns. It restates the analytics principles, names the audience and decision each metric serves, and places recorded actuals beside targets where the sources provide them. OKRs (stage 03) are cut from this framework each quarter.

## Principles

1. Define the metric before the chart.
2. Telemetry is a first-class engineering deliverable, not an afterthought.
3. Self-serve over heroics: analysts unblock teams rather than become bottlenecks.
4. Privacy and PDPL govern every event captured.
5. Measure outcomes, not vanity.

## Audiences and decisions

| Audience | Decisions enabled | Primary surface |
|---|---|---|
| Founder | Strategy, fundraising, hiring | Weekly KPI dashboard |
| Product | Roadmap prioritisation, keep or kill | Feature-usage cohorts |
| Engineering | Reliability, performance | Service SLOs and error budgets |
| Sales | Pipeline coverage, conversion | CRM dashboards |
| Marketing | Channel ROI, content performance | Attribution reports |
| Customer Success | Health, activation, expansion | Account health dashboard |
| Customer (tenant owner) | Run the garage | In-product reporting |

## North-star metric

**Weekly active garages issuing ZATCA-cleared invoices.** It captures product success (active use) and compliance value (the moat) in one number. Input metrics: tenant activation, weekly invoices per tenant, retention, expansion.

## Strategic metrics

| Metric | Target | Recorded |
|---|---|---|
| Paying tenants | 75 / 400 / 1,260 by Years 1 to 3 (planning library) | 200 by March 2026 |
| ARR / MRR | $1.1M to $4.5M revenue plan; SAR 540K to 15M ARR scenario | $100K to $120K MRR; $1.2 to 1.44M ARR |
| Net and gross revenue retention | NRR 100% / 110% / 115%; GRR 90% / 92% / 94% | 90% three-month retention |
| CAC, LTV, payback | CAC under SAR 1,500 to 3,500; LTV/CAC above 6 to 10; payback under 9 to 12 months | CAC $180, CLTV $2,300 (closure report) |
| Activation rate | Paid to activated under 14 days | — |
| NPS | 30 at month 12; 40 by Year 2; 50+ long term | +62 (lifecycle theme) |

## Product metrics

Job cards per tenant per week; invoices per tenant per week; customers per tenant; customer-portal views per completed job; time from job creation to completion; share of multi-user tenants; feature adoption (75% in the first three months against a 70% target); AI Service Advisor acceptance (73% against 60%); chatbot self-resolution (41%).

## Engineering metrics

Availability per service (99.7% against 99.5%); P50 and P95 latency per endpoint (API under 200 ms average, 95th percentile under 500 ms); error rate; ZATCA clearance success (at least 99.5%); the DORA four keys (deployment frequency, lead time, change failure rate, MTTR); Sev-1 count; TypeScript error count (zero).

## Customer metrics

CSAT (88% against 85%) and NPS; first-response time (3.5 h against 4 h) and resolution time; ticket density per tenant; first-contact resolution (at least 60%); health-score band distribution; Day-30, Day-60 and Day-90 onboarding criteria.

## Financial metrics

Revenue and mix by stream (subscription, transaction, advertising); gross margin (13% / 52% / 66% scenario path; 70 to 72% subscription margin recorded); burn multiple (target at most 3; 2.4 to 3.0 recorded); cash buffer (at least 12 months of OpEx); days sales outstanding (under 35); weekly cash-forecast accuracy (within 5%); late tax filings (zero).

## Operations metrics

Time to onboard; support first response by tier; renewal rate; vendor invoice cycle time (under 7 days); ZATCA clearance success; Saudization tier; ICV score.

## The in-product KPI framework

The reporting engine customers use tracks five categories with target values: Adoption, Operational, Satisfaction, Financial and Platform Health. The process-excellence programme adds a standard tree of 38 service KPIs for garages, with five core indicators measured monthly at maturity level 3: first-time fix, comeback rate, bay utilisation, average repair-order value and customer satisfaction.

## How a KPI enters the framework

1. Name the decision it enables and the audience that makes it.
2. Define the metric, its baseline, its target and its owner before building a chart.
3. Add the telemetry events to the tracking plan (stage 13, analytics document) and confirm they fire in staging.
4. Place it on the dashboard for its audience and in the relevant weekly, monthly or quarterly report.
5. Review it at the quarterly business review; retire it if it no longer drives a decision.

## Open items

- Publish current values for activation rate, NRR and GRR; the sources give targets and partial actuals only `[to confirm]`.
- Align the closure report's USD CAC and CLTV with the SAR unit-economics model so they can appear on one dashboard.
