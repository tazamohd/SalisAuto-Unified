# Unit Economics and ROI

| | |
|---|---|
| **Audience** | Founder, finance, investors, sales (for ROI conversations) |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_financial_model_summary.md](01_financial_model_summary.md) · [02_pricing_and_revenue_streams.md](02_pricing_and_revenue_streams.md) · `/c/docs/_WRITING/_PROJECT_PLANS/71_unit_economics_deep_dive.md` · `../4-Market and Competitive Analysis_/03_positioning_and_differentiation.md` |

## Summary

This document has two halves. The first is the company's unit economics: how CAC, payback, gross margin, LTV, NRR and capital efficiency are defined and where they are expected to land year by year. The second is the customer's ROI: the reference model for a mid-size garage that sales uses to justify the subscription. Both come from the unit economics deep dive (plan 71) and the financials and pricing briefs.

## The unit

The unit is a paying tenant (a garage or a chain branch). All metrics are computed per tenant unless stated.

## Customer acquisition cost

| Channel (Year 3 target) | CAC (SAR) | Volume share |
|---|---|---|
| Owner referral | 250 | 25% |
| Organic search | 800 | 20% |
| Content and nurture | 1,200 | 15% |
| Paid social and search | 2,500 | 10% |
| SDR outbound | 3,500 | 15% |
| Channel reseller | 4,000 | 10% |
| Trusted accountant | 1,500 | 5% |
| Blended | about 1,800 | 100% |

CAC trajectory: SAR 1,500 (Y1, founder-led), 2,200 (Y2, sales hires and paid tests), 1,800 (Y3, referral and organic compounding), 1,200 (Y5, brand maturity). Plan 09 sets ceilings of under SAR 1,500 / 2,500 / 3,500 for Y1 / Y2 / Y3.

## Payback

Payback in months equals CAC divided by (monthly ARPU times gross margin).

| Year | CAC | ARPU per month | Gross margin | Payback |
|---|---|---|---|---|
| Y1 | 1,500 | 600 | 13% | about 19 months (acceptable while sub-scale) |
| Y2 | 2,200 | 750 | 52% | about 5.7 months |
| Y3 | 1,800 | 1,000 | 66% | about 2.7 months |
| Y5 | 1,200 | 1,500 | 75% | about 1.1 months |

Plan 09 targets are under 9 / 10 / 12 months for Y1 / Y2 / Y3; the marketing kit targets under 6 months.

## Gross margin

Per-tenant marginal cost stack at Year 3: hosting SAR 8, third-party SAR 4, ZATCA SAR 2, customer success allocation SAR 25, tier-1 support SAR 12, data licensing SAR 3, total about SAR 54 per tenant per month against blended ARPU of SAR 1,000, giving about 94.6% marginal contribution. Company-level gross margin is lower (13% / 52% / 66% / 75% for Y1 / Y2 / Y3 / Y5) because it carries scaling overhead, customer success above the allocation and regulatory costs.

## Lifetime value

LTV equals annual revenue per tenant times gross margin times tenure in years. Tenure is driven by the ZATCA-archive switching cost: median 4.5 years at Y3, 6 at Y5, 8+ at Y10.

| Year | ARR per tenant | Gross margin | Tenure | LTV | LTV to CAC |
|---|---|---|---|---|---|
| Y1 | 7,200 | 13% | 3.0 | about SAR 2,800 | 1.9 |
| Y2 | 9,000 | 52% | 3.5 | about SAR 16,400 | 7.5 |
| Y3 | 12,000 | 66% | 4.5 | about SAR 35,600 | 19.8 |
| Y5 | 18,000 | 75% | 6.0 | about SAR 81,000 | 67.5 |

Plan 09 floors: LTV above SAR 9,000 / 18,000 / 35,000 and LTV to CAC above 6 / 7 / 10 for Y1 / Y2 / Y3.

## Retention and expansion

| Metric | Y1 | Y2 | Y3 | Y5 |
|---|---|---|---|---|
| Gross revenue retention | above 90% | above 92% | above 94% | |
| Net revenue retention | 100% | 110% | 115% | 125%+ |

NRR components: renewals, tier upgrades, branch additions, module add-ons (marketplace, insurance), financial-services attach from Y3. NRR above 110% is the best-in-class threshold for vertical SaaS. Cohorts are tracked by signup month, activation at day 14 and 30, retention at months 3, 6, 12 and 24, ARR expansion, and loss reasons.

## Sensitivity and capital efficiency

- A 10% ARPU miss is about a 15% LTV miss; a one-year tenure miss about 25%; a 25% CAC overrun doubles payback; a 10-point gross-margin miss about 15% LTV.
- Burn multiple (net new ARR per SAR of burn): about 0.4x (Y1), 0.8x (Y2), 1.3x (Y3), 2.0x (Y5).
- Rule of 40 (growth plus EBITDA margin): growth-dominant through Y3, about 85 at Y5, about 55 at Y7.
- Cash lags ARR because Growth-and-above tenants pay annually; the cash forecast accounts for billing mix, settlement timing, renewal seasonality and prepay discounts.

## Customer ROI reference model

Mid-size garage: 5 bays, 10 technicians, 200 jobs per month.

| Monthly cost | SAR |
|---|---|
| Subscription | 2,500 |
| Amortised training | 200 |
| Amortised IT setup | 300 |
| Total | 3,000 |

| Monthly benefit | Basis | SAR |
|---|---|---|
| Labour efficiency | 20% gain | 8,000 |
| No-show reduction | 60% fewer | 4,200 |
| Parts upsell | +20% | 3,500 |
| Software consolidation | Replaced tools | 1,800 |
| VAT compliance savings | | 1,200 |
| Inventory optimisation | | 1,500 |
| Total | | 20,200 |

Net SAR 17,200 per month; payback under one month; annualised SAR 30,000 cost against SAR 242,400 benefit, SAR 212,400 net (708% annual ROI); three-year cumulative ROI 2,288%.

How sales uses it: replace each benefit line with the customer's own baseline (jobs per month, no-show rate, parts attach, current tool spend) captured during discovery; the ROI calculator lead magnet automates this. Never quote the reference figures as a guarantee.

## Operational outcome benchmarks

From the PRD and market brief: estimate approval 48 hours to under 4 hours; invoice processing 15 minutes to under 2; technician throughput +25%; procurement cycle -40%; no-shows -30%; bay utilisation 60% to 80%+; revenue uplift 15 to 25%; admin time -40 to -60%; the closure report recorded 20% fleet downtime reduction from predictive maintenance.

## Open items

- Confirm which ARPU the reference ROI should use once the public price list is fixed (SAR 2,500 vs the plan 09 tier points).
- Publish the ROI calculator with editable baselines.
- Validate the cohort-improvement hypothesis within 18 months as the plan requires.
