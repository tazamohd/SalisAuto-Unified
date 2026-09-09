# Key Metrics Dashboard Definition

| | |
|---|---|
| **Audience** | Founder, function leads, finance, product analytics; anyone building or reading the company dashboard |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_board_deck_outline.md](02_board_deck_outline.md) · [../02_Project Management & Strategy/03_weekly_business_review_template.md](../02_Project%20Management%20%26%20Strategy/03_weekly_business_review_template.md) · [../03_Business & Financial Documentation/01_unit_economics.md](../03_Business%20%26%20Financial%20Documentation/01_unit_economics.md) |

## Summary
This document defines every metric on the company dashboard: name, definition, formula, source, cadence, owner and target. It draws targets from the unit-economics deep dive, the OKR framework, the support operations manual, the treasury plan and the SLA brief. A metric that is not defined here does not go on a board slide.

## Design principles

1. One definition per metric, used everywhere (weekly review, board pack, investor update, annual report).
2. Every metric has an owner who can explain a movement within a day.
3. Targets come from the plans; actuals come from systems, not spreadsheets, wherever possible.
4. Sample-data screens in the product are never a source; use Reports, Advanced Reports, Business Intelligence, the billing system and the support desk.
5. Red, amber and green thresholds are written down, not judged on the day.

## Growth metrics

| Metric | Definition | Source | Cadence | Owner | Target |
|---|---|---|---|---|---|
| Paying tenants | Garages or branches with an active, paid subscription at period end | Billing system | Weekly | GTM | Per quarterly key result |
| ARR | Sum of active annualised subscription value at period end | Billing system | Monthly | Finance | Per plan year |
| Blended ARPU | ARR divided by paying tenants | Derived | Monthly | Finance | SAR 7,200 (Y1) rising to SAR 12,000 (Y3) annual |
| New tenants by channel | Tenants won in the period tagged by acquisition channel | CRM | Weekly | GTM | Referral 25%, organic 20%, content 15%, outbound 15%, paid 10%, reseller 10%, accountant 5% by Y3 |
| CAC (blended and by channel) | Sales plus marketing plus channel cost divided by new tenants | Finance plus CRM | Monthly | GTM | About SAR 1,800 blended by Y3 |
| Pipeline coverage | Weighted pipeline for next quarter divided by target | CRM | Weekly | GTM | At or above 3x |
| Trial-to-paid conversion | Trials converting within the window divided by trials started | Product analytics | Weekly | Product | Baseline `[to confirm]` |

## Retention and expansion

| Metric | Definition | Source | Cadence | Owner | Target |
|---|---|---|---|---|---|
| Logo retention | Tenants active at start of period still active at end | Billing system | Monthly | CS | At or above 90% annual |
| Net revenue retention | ARR at period end from tenants present at start, divided by their ARR at start | Billing system | Monthly | CS | 100% Y1, 110% Y2, 115% Y3, 125%+ Y5 |
| Activation | Tenants completing the activation checklist by day 14 and day 30 | Product analytics | Weekly | CS | Rising per cohort |
| Cohort retention | Tenants retained at months 3, 6, 12, 24 by sign-up month | Billing plus analytics | Monthly | CS | Each cohort better than the last |
| NPS | Promoters minus detractors on the rolling survey | Survey tool | Monthly | CS | At or above 30 in Y1 |
| Churn reasons | Distribution of loss reasons for cancelled tenants | CRM | Monthly | CS | Pricing-related churn under 2% |

## Unit economics

| Metric | Formula | Owner | Target |
|---|---|---|---|
| Gross margin | (Revenue minus COGS) divided by revenue; COGS includes hosting, third-party messaging and payments, ZATCA certificate, CS and Tier-1 allocations, data licensing | Finance | 13% Y1, 52% Y2, 66% Y3, 75% Y5 |
| Payback (months) | CAC divided by (monthly ARPU times gross margin) | Finance | Under 12 by Y2; about 2.7 by Y3 |
| LTV | Annual ARPU times gross margin times tenure in years | Finance | About SAR 35,600 by Y3 |
| LTV to CAC | LTV divided by CAC | Finance | About 20x by Y3 |

## Product and platform health

| Metric | Definition | Source | Owner | Target |
|---|---|---|---|---|
| Uptime | (Total minutes minus downtime) divided by total minutes, announced maintenance excluded | Uptime Kuma | Engineering | 99.5% / 99.9% / 99.95% by tier |
| API latency | Average and 95th percentile response time | Request logs | Engineering | Under 200 ms average; P95 under 500 ms |
| Initial load | Time to interactive on the dashboard | Front-end monitoring | Engineering | Under 3 seconds |
| Sev-1 incidents | Complete outage or critical functionality unavailable for all users | Incident log | Engineering | At most 2 per year |
| ZATCA clearance success | Cleared or reported submissions divided by attempted | Compliance dashboard | Compliance | At or above 99.5% |
| Defect-escape rate | Customer-reported defects divided by defects found in the period | Issue tracker | Engineering | Under 5% |
| Security findings open | Unremediated findings by severity, including unauthenticated endpoints | Security register | Engineering | 0 critical |

## Support

| Metric | Definition | Owner | Target |
|---|---|---|---|
| First-response SLA attainment | Tickets answered within the tier SLA divided by tickets | Support | At or above 95% |
| SLA breaches | Tickets past hard breach | Support | 0; each breach triggers apology and credit |
| Self-serve deflection | Sessions resolved by knowledge base without a ticket | Support | Above 30% by Y2 |
| CSAT | Post-ticket satisfaction | Support | Tracked weekly |
| Tier-1 resolution | Tickets closed at Tier 1 | Support | 80% |

## Finance and people

| Metric | Definition | Owner | Target |
|---|---|---|---|
| Cash buffer | Cash divided by monthly base-case OpEx | Finance | At or above 12 months |
| Forecast accuracy | Weekly cash forecast versus actual | Finance | Within plus or minus 5% |
| DSO | Receivables divided by daily revenue | Finance | Under 35 days |
| Headcount versus plan | Filled roles divided by planned roles | People | On-time hires |
| Nitaqat tier | Saudization band | People | Green |
| Engagement | Annual survey score | People | At or above 7.5 / 10 |

## Thresholds

| Status | Rule |
|---|---|
| Green | At or better than target |
| Amber | Within 10% of target, or trending the wrong way for two periods |
| Red | Worse than 10% off target, or any SLA breach, Sev-1, or security critical |

## Governance

- Definitions change only through a decision-log entry; the dashboard shows the definition version.
- Product analytics events feeding activation and conversion follow the product-analytics framework (plan 66).
- The dashboard is visible company-wide except for compensation and cap-table figures.

## Open items
- Set the trial-to-paid baseline once instrumentation reports it.
- Confirm the billing system is the system of record for ARR and tenant counts (the platform console Billing tab shows live subscriptions).
