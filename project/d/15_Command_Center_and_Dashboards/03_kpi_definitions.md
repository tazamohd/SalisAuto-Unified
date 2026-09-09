# KPI Definitions

| | |
|---|---|
| **Audience** | Founder, function leads, analytics, product; customer-facing staff explaining in-product KPIs |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_command_center_concept.md](01_command_center_concept.md), [02_dashboard_catalogue_by_role.md](02_dashboard_catalogue_by_role.md), [../24_Analytics_Data_and_Reports/03_product_analytics_and_experimentation.md](../24_Analytics_Data_and_Reports/03_product_analytics_and_experimentation.md) |

## Summary

This is the single definitions register for every KPI shown on a SALIS AUTO dashboard. Each entry gives the formula, the grain, the owner, and the target where one is set. A chart may not ship until its metric appears here. Definitions are grouped into the company north-star, strategic, product, engineering, customer, and financial metrics, plus the five in-product KPI categories customers see.

## North-star metric

| Metric | Definition | Grain | Owner |
|---|---|---|---|
| Weekly active garages issuing ZATCA-cleared invoices | Count of distinct tenants that issued at least one invoice returned with a ZATCA cryptographic stamp in the ISO week | Weekly | Founder |

Chosen because it combines active use (product success) with compliance value (the moat).

## Strategic metrics

| Metric | Definition | Target reference |
|---|---|---|
| Paying tenants | Tenants with an active paid subscription at period end | Financial plan: revenue $1.1M Y1 → $2.25M Y2 → $4.5M Y3 |
| ARR | Sum of active subscription MRR × 12 at period end | Growth target 25% per quarter |
| GRR | (Starting ARR − churned ARR − contraction) ÷ starting ARR, trailing 12 months | Logo retention ≥ 90% in new markets |
| NRR | (Starting ARR − churn − contraction + expansion) ÷ starting ARR | [to confirm] |
| CAC | Sales and marketing spend ÷ new paying tenants in period | Tracked by channel |
| LTV | Average gross-margin MRR × average tenant lifetime in months | Compared to CAC |
| CAC payback | CAC ÷ (average MRR × gross margin), months | [to confirm] |
| Activation rate | % of new tenants that reach the activation definition by day 14 and by day 30 | Tracked both horizons |
| NPS | % promoters (9 to 10) − % detractors (0 to 6) on the relationship survey | Program NPS targets: certification program > 60 |

Activation definition (product): tenant has created at least one job card, one customer, and issued one invoice.

## Product metrics

| Metric | Definition |
|---|---|
| Job cards per tenant per week | Job cards created ÷ active tenants |
| Invoices per tenant per week | Invoices issued ÷ active tenants |
| Customers per tenant | Distinct customer records with at least one vehicle |
| Customer-portal views per completed job | Portal or tracking-link opens ÷ jobs completed |
| Time from create to job completion | Median hours from job card created to status Completed |
| Multi-user tenant share | % of tenants with two or more active staff logins in the week |
| Feature adoption | % of active tenants using a feature at least once in 30 days |

Event conventions: verbs in past tense (`invoice_issued`, `job_card_created`); properties always include tenant_id, user_id, surface, version; no personal data in payloads.

## Engineering metrics

| Metric | Definition | Target |
|---|---|---|
| Availability | (Total minutes − downtime minutes) ÷ total minutes, announced maintenance excluded | 99.5% / 99.9% / 99.95% by tier |
| API latency | P50 and P95 per endpoint | Avg < 200 ms; SLA P95 < 500 ms |
| DB query latency | P99 | < 2 s (SLA) |
| Initial load | Time to interactive on dashboard | < 3 s |
| Error rate | 5xx responses ÷ total | Tracked per service |
| ZATCA clearance success rate | Stamped invoices ÷ submitted invoices | Tracked daily; feeds north-star |
| DORA | Deployment frequency, change failure rate, lead time, MTTR | Weekly SLO report |
| Sev-1 count | Incidents where a tenant cannot operate | 0 ideal, 2 per year tolerable |

## Customer metrics

| Metric | Definition | Target |
|---|---|---|
| CSAT (per ticket) | Average of 1-question post-close survey | > 4.5 / 5 |
| First-response SLA hit | % of tickets first answered within tier SLA | Premium ≥ 95%, Standard ≥ 92%, Basic ≥ 88% |
| First-contact resolution | % resolved without reassignment | ≥ 60% |
| Ticket density | Tickets per active tenant per month | Trend only |
| Health-score band | Distribution of tenants across green / amber / red | CS-defined bands |
| KB self-serve deflection | KB sessions that did not create a ticket ÷ KB sessions | ≥ 30% by year two |

Note: the support operations plan names tiers Starter / Growth / Pro+; this handbook uses the fact-sheet names Basic / Standard / Premium.

## Financial metrics

| Metric | Definition |
|---|---|
| MRR / ARR | As above |
| Gross margin | (Revenue − hosting, payment, messaging, support delivery costs) ÷ revenue |
| Burn and runway | Net monthly cash out; cash ÷ burn in months |
| Revenue mix | Subscription (70% Y1 → 60% Y3), transactions (20% → 30%), advertising (10%) |
| Break-even | Month in which cumulative contribution turns positive; plan says 18 to 24 months |

## In-product KPI framework (what customers see)

The reporting module groups customer-facing KPIs into five categories, each with target values a tenant can set.

| Category | Example KPIs |
|---|---|
| Adoption | User activation, feature usage |
| Operational | Jobs per day, throughput, technician utilisation |
| Satisfaction | CSAT, NPS, review scores |
| Financial | Revenue, margins, collection rate |
| Platform Health | Uptime, latency, error rate |

Predictive models surfaced alongside: revenue forecast (30 and 90 days), customer churn, parts demand with seasonality, capacity planning, and component-failure probability by vehicle model, shown with confidence intervals and prediction-accuracy tracking.

## Reference ROI figures

For a mid-size garage (5 bays, 10 technicians, 200 jobs per month) the reference case is cost SAR 3,000 per month (SAR 2,500 subscription), benefit SAR 20,200 per month, net SAR 17,200 per month, payback under one month, 708% annual ROI. Use these only as the documented reference case, not as a promise.

## Analytics-about-analytics KPIs

| KPI | Target |
|---|---|
| Time from feature ship to tracking live | < 1 day |
| Features with tracking at launch | 100% |
| Data-quality issues per quarter | < 5 |
| Median time from question to answer | < 5 business days |

## Open items

- Set NRR, CAC payback, and gross-margin targets `[to confirm]`.
- Confirm the activation definition with Product and CS before it drives the founder board.
- Reconcile tier names across support plan and SLA brief in customer-facing material.
