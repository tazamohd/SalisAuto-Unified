# KPI and Metrics Glossary

| | |
|---|---|
| **Audience** | Investors, board members, finance staff, anyone preparing or reading an investor update |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_company_overview_for_investors.md`, `../03_Business & Financial Documentation/03_roi_calculator_guide.md`, `../02_Project Management & Strategy/01_how_we_plan_and_ship.md` |

## Summary

Every KPI that appears in a SALIS AUTO investor update, board pack, or data-room model is defined here once, with its formula, its current target where one exists, and a note on whether the last reported value is an actual or a plan figure. Use this glossary to read the company overview and monthly updates without ambiguity. Targets are grouped by the question they answer.

## Revenue and growth

| Metric | Definition and formula | Target or reference |
|---|---|---|
| **MRR** (monthly recurring revenue) | Sum of all active subscription fees normalised to one month. Excludes one-off setup, training, and transaction fees. | Launch target $100K; closure report actual $120K |
| **ARR** (annual recurring revenue) | MRR × 12, reported in SAR in the executive trajectory. | Y1 SAR 0.54M, Y2 3.6M, Y3 15M (plan) |
| **Total revenue** | Subscription + transaction + advertising revenue for the period. | $1.1M Y1, $2.25M Y2, $4.5M Y3 (financial plan) |
| **Revenue mix** | Share of total revenue by stream. | Subscription 70% → 60%, transactions 20% → 30%, advertising 10% flat |
| **Quarterly growth** | (Revenue this quarter − last quarter) ÷ last quarter. | 25% per quarter (plan) |
| **Tenants** | Count of garages with an active paid subscription at period end. | 75 Y1, 400 Y2, 1,320 Y3 (plan) |
| **Break-even** | First month in which cumulative net cash flow turns positive. | 18 to 24 months post-deployment |

## Retention and expansion

| Metric | Definition and formula | Target or reference |
|---|---|---|
| **Gross revenue retention** | Revenue retained from the cohort of tenants active twelve months ago, excluding expansion. | Above 90% annual retention (SaaS KPI target) |
| **NRR** (net revenue retention) | Revenue from last year's cohort today, including upgrades and add-ons, minus churn and downgrades, ÷ that cohort's revenue a year ago. | 100% Y1, 110% Y2, 115% Y3, 120% Y5 |
| **Logo churn** | Tenants lost in the period ÷ tenants at the start. | Implied by 90% retention |
| **Three-month retention** | Share of new tenants still active 90 days after go-live. | Target 85%; closure actual 90% |
| **Feature adoption** | Share of tenants using a defined set of core features within 90 days. | Target 70%; closure actual 75% |

## Unit economics

| Metric | Definition and formula | Target or reference |
|---|---|---|
| **CAC** (customer acquisition cost) | Total sales and marketing spend in the period ÷ new tenants won. | Y3 target about SAR 1,800; closure report $180 vs $200 projected |
| **LTV** (lifetime value) | Average monthly gross profit per tenant × expected lifetime in months. | Y3 target about SAR 36,000; closure report $2,300 vs $2,000 projected |
| **LTV / CAC** | LTV ÷ CAC. | About 20× by Y3 |
| **CAC payback** | CAC ÷ monthly gross profit per tenant. | About 3 months by Y3 |
| **Gross margin** | (Revenue − cost of revenue) ÷ revenue. | About 66% blended by Y3; 70%+ on subscription |
| **Net profit margin** | Net profit ÷ revenue. | Target 20%; closure actual 22% |
| **Customer ROI** | Customer's net monthly benefit ÷ monthly cost, from the reference model. | 708% annual for a mid-size garage |

Note the currency difference: the closure report quotes CAC and LTV in USD, the executive one-pager in SAR. Do not compare them without converting.

## Customer and product health

| Metric | Definition and formula | Target or reference |
|---|---|---|
| **CSAT** | Share of post-interaction survey responses rating 4 or 5 on a 5-point scale. | Target 85% or more; closure actual 88% |
| **NPS** | Percentage of promoters (9 to 10) minus detractors (0 to 6) on the "would you recommend" question. | 50+ (SaaS KPI target); certification programme NPS above 60 |
| **Support first response** | Median time from ticket creation to first human reply. | Under 4 hours; closure actual 3.5 hours |
| **Uptime** | (Total minutes − downtime minutes) ÷ total minutes, announced maintenance excluded. | 99.5% / 99.9% / 99.95% by tier; closure actual 99.7% |
| **API latency** | 95th-percentile response time across public endpoints. | Under 500 ms (SLA); under 200 ms average (engineering target) |
| **Certified users** | Share of tenants with at least one certified user. | 70% or more by Y2 |

## Operating and engineering

| Metric | Definition and formula | Target or reference |
|---|---|---|
| **Headcount** | Full-time employees at period end. | 17 Y1, 35 Y2, 70 Y3 (plan) |
| **Saudization (Nitaqat) band** | Employer classification by share of Saudi nationals. | Green by Y1; Platinum aspiration by Y3 |
| **Female participation** | Share of female employees. | Above 25% by Y2 |
| **Sev-1 incidents** | Count of complete-outage incidents per quarter. | One or fewer |
| **Defect escape rate** | Post-release bugs ÷ total bugs found. | Below 5% |
| **Deploy frequency** | Production deployments per week after general availability. | At least weekly |

## Marketing effectiveness

| Metric | Definition | Reference |
|---|---|---|
| **Reminder delivery rate** | Appointment reminders delivered ÷ sent. | 98%+ |
| **No-show reduction** | Change in missed appointments after reminders are enabled. | 40 to 60% |
| **Repeat-booking lift** | Change in repeat bookings from lifecycle campaigns. | +35 to 45% |
| **Marketing-attributed revenue lift** | Revenue attributed to campaigns ÷ baseline. | +20 to 30% |
| **Brand compliance** | Share of franchise assets conforming to brand guidelines. | 100% |

## Reading an update: actual versus plan

1. **Actuals** are figures from the closure report or the live analytics platform and are labelled with the reporting month.
2. **Plan** figures come from the financial plan, the executive trajectory, or the unit-economics plan and are labelled Y1, Y2, Y3, or Mn.
3. Where an update shows both, the variance is reported as actual minus plan and as a percentage.
4. Currency is stated on every number; USD figures come from the financial plan and closure report, SAR figures from the executive one-pager and pricing documents.

## Open items

- Confirm a single reporting currency for future investor updates `[to confirm]`.
- The closure-report CAC and LTV ($180, $2,300) and the Y3 targets (SAR 1,800, SAR 36,000) imply different customer profiles; reconcile in the next unit-economics review `[to confirm]`.
