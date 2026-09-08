# Unit Economics

| | |
|---|---|
| **Audience** | Founder, finance, investors, board; sales leaders setting discount policy |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_pricing_and_packaging.md](02_pricing_and_packaging.md) · [03_treasury_tax_and_zakat_notes.md](03_treasury_tax_and_zakat_notes.md) · [../Executive_Pack/03_key_metrics_dashboard_definition.md](../Executive_Pack/03_key_metrics_dashboard_definition.md) |

## Summary
This document defines how SALIS AUTO calculates the metrics investors use to judge vertical SaaS: revenue per tenant, customer acquisition cost, payback, gross margin, lifetime value and net revenue retention. It restates the unit-economics deep dive (plan 71) and the ROI reference case from the pricing brief. Formulas and assumptions are stated so that every deck, board pack and pricing discussion uses the same math.

## The unit

The unit is one paying tenant: a garage, or one branch of a chain. All metrics below are per tenant unless stated otherwise. Chains are modelled as a head-office premium plus per-branch units.

## Revenue per tenant

The internal planning model in plan 71 uses five price points; the customer-facing price card uses three tiers plus Enterprise (see the pricing document). The planning model is reproduced here because the unit-economics trajectory is built on it.

| Planning tier | Monthly | Annual | Fit |
|---|---|---|---|
| Starter | SAR 299 | SAR 3,588 | Single bay, basic |
| Growth | SAR 599 | SAR 7,188 | 5 to 15 bays, parts inventory |
| Pro | SAR 1,199 | SAR 14,388 | 16 to 40 bays, API access |
| Chain | Custom | About SAR 25,000 average | Per branch plus head-office premium |
| Enterprise | Custom | About SAR 60,000 average | Fleet, multi-region |

Blended annual revenue per tenant is planned to rise from SAR 7,200 (Year 1, mostly Starter and Growth) to SAR 9,000 (Year 2), SAR 12,000 (Year 3, chains adding) and SAR 18,000 (Year 5, financial-services attach).

Secondary revenue from Year 2: parts-marketplace commission of about 3% of facilitated transaction value; insurance lead share of SAR 50 to 150 per converted lead; payment-processing rebate of about 0.05% of processed volume; training fees of SAR 99 to 999 per certification.

## Customer acquisition cost

CAC includes sales salaries, commission and tooling; marketing campaigns, content, events and paid media; and channel costs (reseller margin, partner referral fees).

| Channel | CAC (SAR) | Volume share target (Year 3) |
|---|---|---|
| Owner referral | 250 | 25% |
| Organic search | 800 | 20% |
| Content and nurture | 1,200 | 15% |
| Trusted accountant | 1,500 | 5% |
| Paid social and search | 2,500 | 10% |
| SDR outbound | 3,500 | 15% |
| Channel reseller | 4,000 | 10% |
| **Blended** | **About 1,800** | 100% |

CAC trajectory: SAR 1,500 in Year 1 (founder-led, low volume), SAR 2,200 in Year 2 (sales hires and paid tests), SAR 1,800 in Year 3 (referral and organic compound), SAR 1,200 by Year 5.

## Payback

Formula: payback in months = CAC ÷ (monthly ARPU × gross margin).

| Year | CAC | Monthly ARPU | Gross margin | Payback |
|---|---|---|---|---|
| Y1 | 1,500 | 600 | 13% | About 19 months |
| Y2 | 2,200 | 750 | 52% | About 5.7 months |
| Y3 | 1,800 | 1,000 | 66% | About 2.7 months |
| Y5 | 1,200 | 1,500 | 75% | About 1.1 months |

Sub-12-month payback from Year 2 is within best-in-class vertical SaaS.

## Gross margin

Year-3 target cost stack per tenant per month: hosting and infrastructure SAR 8, third-party SMS/payments/email SAR 4, ZATCA certificate and portal SAR 2, customer-success allocation SAR 25, Tier-1 support allocation SAR 12, OEM/VIN data licensing SAR 3. Total about SAR 54 against blended ARPU of SAR 1,000, which is a per-tenant contribution margin above 90%. The company-level gross margin (13% Year 1, 52% Year 2, 66% Year 3, 75% Year 5) is lower because it carries scaling overhead, customer success above the per-tenant allocation and regulatory overhead. Quote the company-level figure externally.

## Lifetime value

Formula: LTV = annual revenue per tenant × gross margin × tenure in years. Tenure is driven by the ZATCA-archive switching cost: 3.0 years in Year 1, 4.5 years by Year 3, 6 years by Year 5.

| Year | ARR per tenant | GM | Tenure | LTV | LTV / CAC |
|---|---|---|---|---|---|
| Y1 | 7,200 | 13% | 3.0 | About SAR 2,800 | 1.9 |
| Y2 | 9,000 | 52% | 3.5 | About SAR 16,400 | 7.5 |
| Y3 | 12,000 | 66% | 4.5 | About SAR 35,600 | 19.8 |
| Y5 | 18,000 | 75% | 6.0 | About SAR 81,000 | 67.5 |

## Net revenue retention

NRR combines renewals, tier upgrades, branch additions, module add-ons and financial-services attach. Targets: 100% in Year 1, 110% in Year 2, 115% in Year 3, 125% or more by Year 5. NRR above 110% is the threshold the plan treats as best-in-class.

## The customer-side ROI case

The sales reference case, used in demos and the pricing brief, shows why tenure is long:

| Item | Value |
|---|---|
| Garage profile | Mid-size, 5 bays, 10 technicians, 200 jobs a month |
| Monthly cost | SAR 3,000 (of which SAR 2,500 subscription) |
| Monthly benefit | SAR 20,200 |
| Net monthly gain | SAR 17,200 |
| Payback | Under 1 month |
| Annual ROI | 708% (SAR 212,400 a year); 3-year ROI 2,288% |

## Sensitivities

- A 10% ARPU miss is roughly a 15% LTV miss.
- A one-year tenure miss is roughly a 25% LTV miss.
- A 25% CAC blowout doubles payback.
- A 10-point gross-margin miss is roughly a 15% LTV miss.

Each is monitored weekly in the business review. Cash lags ARR because Growth-and-above tenants are billed annually while Starter is billed monthly; the treasury notes cover the resulting cash forecast.

## Cohort tracking

Track by sign-up month: activation by day 14 and day 30; retention at months 3, 6, 12 and 24; ARR expansion at months 6, 12 and 24; loss-reason distribution. The working hypothesis is that each cohort retains better than the previous one as product, activation playbook and brand mature; the plan sets an 18-month window to validate it.

## Open items
- Confirm whether externally quoted tier prices follow the planning model (Starter/Growth/Pro) or the commercial card (Basic/Standard/Premium); the numbers differ.
- Replace planned CAC and NRR figures with actuals once the product-analytics pipeline reports cohorts.
