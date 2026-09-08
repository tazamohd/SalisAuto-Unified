# Financial Model

| | |
|---|---|
| **Audience** | Founder, finance lead, board, investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_business_plan.md](01_business_plan.md), [03_pricing_strategy.md](03_pricing_strategy.md), [../15_Profitability_and_Financial_Sustainability/01_unit_economics_and_margins.md](../15_Profitability_and_Financial_Sustainability/01_unit_economics_and_margins.md), <../../Lettered_Project_Structure/D Business Planning and Financials/> |

## Summary

This document describes the financial model SALIS AUTO runs the company on: its planning principles, the revenue build, cost of revenue, operating expenses, the resulting P&L, the cash plan, unit-economics targets and scenario cases. Two frames exist in the sources. The commercial plan is stated in USD with three tiers and is authoritative for external use. The planning library's SAR model is the internal scenario model with five tiers; its figures are labelled as such.

## Planning principles

1. Plan in SAR; do not assume exchange-rate stability even though SAR is pegged to USD.
2. Build a base case, a downside case and an upside case; run the company off the base case.
3. Conserve 12 months of operating cash at all times after the first round.
4. Unit economics (CAC, payback, LTV) trump top-line ARR.
5. Pricing power matters more than headcount growth.

## Revenue build

**Commercial plan (authoritative).**

| Year | Geography | Revenue | Subscription | Transaction | Advertising |
|---|---|---|---|---|---|
| 1 | Riyadh | $1.1M | $770K (70%) | $220K (20%) | $110K (10%) |
| 2 | Jeddah, Dammam, Khobar and other KSA | $2.25M | $1.46M (65%) | $562K (25%) | $225K (10%) |
| 3 | GCC: Dubai, Doha, Kuwait City, Muscat, Manama | $4.5M | $2.7M (60%) | $1.35M (30%) | $450K (10%) |

Growth target 25% per quarter; break-even at 18 months (range 18 to 24); cumulative ROI above 150% by end of Year 3. SaaS KPI targets: 90% annual retention, 70%+ subscription gross margin, 99.9% uptime, API under 500 ms, NPS 50+.

**Planning-library scenario (SAR).** ARR equals active tenants times MRR per tier times 12, with the tier mix shifting up over time.

| Year | Tenants | Blended MRR per tenant | ARR |
|---|---|---|---|
| 1 | 75 | ~SAR 600 | ~SAR 540K |
| 2 | 400 | ~SAR 750 | ~SAR 3.6M |
| 3 | 1,260 | ~SAR 1,000 | ~SAR 15M |

Assumed tier mix at year end: Starter 35% / 25% / 20%, Growth 50% / 50% / 45%, Pro 13% / 20% / 25%, Chain 2% / 4% / 8%, Enterprise 0% / 1% / 2%.

## Cost of revenue (planning-library scenario)

| Line | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Cloud and hosting | ~SAR 180K | ~SAR 600K | ~SAR 1.5M |
| Third-party (SMS, email, payments) | ~SAR 60K | ~SAR 250K | ~SAR 800K |
| Customer success and support | ~SAR 200K | ~SAR 800K | ~SAR 2.5M |
| ZATCA portal and certificate fees | ~SAR 30K | ~SAR 90K | ~SAR 250K |
| Total COGS | ~SAR 470K | ~SAR 1.74M | ~SAR 5.05M |
| Gross margin | ~13% | ~52% | ~66% |

Year 1 margin is deliberately low because pilots are under-priced; the Year 3 target is 75%.

## Operating expenses and P&L (planning-library scenario)

| Bucket | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Engineering and product | SAR 2.4M | SAR 4.5M | SAR 7.5M |
| Sales | SAR 0.6M | SAR 1.8M | SAR 3.5M |
| Marketing | SAR 0.8M | SAR 1.5M | SAR 2.4M |
| G&A | SAR 0.7M | SAR 1.2M | SAR 1.9M |
| Total OpEx | SAR 4.5M | SAR 9.0M | SAR 15.3M |

| P&L line | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Revenue | 0.54M | 3.6M | 15.0M |
| Gross profit | 0.07M | 1.86M | 9.95M |
| EBITDA | (4.43M) | (7.14M) | (5.35M) |

EBITDA-positive target in this scenario is mid Year 4 at ARR of ~SAR 30M+. The commercial plan reaches break-even earlier (18 to 24 months) because it assumes higher revenue per customer and the transaction and advertising streams; the closure report's 22% net margin in the first production year sits between the two.

## Cash plan and capital allocation

| Round | Planning-library target | Founder narrative (actual) |
|---|---|---|
| Pre-seed | SAR 1.5 to 2.0M, founder and friends and family, months 0 to 6 | — |
| Seed | SAR 12 to 18M by month 9 to 12 for ~24 months runway | $1.5M at $7M post-money, Q4 2023 |
| Series A | SAR 60 to 90M by month 27 to 30 | $8M at $40M post-money, Q3 2025 |

The two sets differ materially; the capital-strategy document in stage 07 explains which is the record of what happened and which is the planning target. Policies that hold in both: a 12-month cash buffer after seed; sales and marketing investment allowed while LTV/CAC exceeds 4; engineering spend tied to the roadmap; hiring at most one role ahead of need; cash in interest-bearing accounts at Saudi-licensed banks; no speculative FX positions, with hedging only when cloud spend exceeds 10% of OpEx and volatility crosses a threshold.

## Unit-economics targets

| Metric | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Blended CAC | < SAR 1,500 | < SAR 2,500 | < SAR 3,500 |
| Blended LTV | > SAR 9,000 | > SAR 18,000 | > SAR 35,000 |
| LTV / CAC | > 6 | > 7 | > 10 |
| Payback | < 9 months | < 10 months | < 12 months |
| Gross revenue retention | > 90% | > 92% | > 94% |
| Net revenue retention | > 100% | > 110% | > 115% |

The closure report recorded CAC of $180 against a $200 projection and CLTV of $2,300 against $2,000.

## Scenarios

- **Base case.** The tenant trajectory above.
- **Downside.** 50% of base-case tenants, 80% of ACV (more discounting), 110% of OpEx; Series A raised six months later.
- **Upside.** 150% of base-case tenants by Year 2 driven by referral and the parts marketplace, 110% ACV as the Pro tier outperforms.

## Tax, compliance and reporting

VAT at 15% with monthly returns submitted by the 25th; Zakat filed annually through an external advisor; withholding tax on cross-border payments; transfer pricing only once a multi-entity structure exists. The founder receives a weekly cash dashboard on Mondays; the monthly P&L closes within 10 business days; investor updates go monthly after seed; an annual audit by a Saudi-licensed firm begins in Year 2.

## Open items

- Publish a single reconciled model that maps the USD commercial plan onto the SAR tier model `[to confirm]`.
- Confirm whether the pre-seed round in the planning library was raised or replaced by the 2023 seed `[to confirm]`.
