# Pricing Strategy

| | |
|---|---|
| **Audience** | Founder, finance, sales, product, customer success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_financial_model.md](02_financial_model.md), [../02_Market_Research_and_Validation/03_competitive_validation.md](../02_Market_Research_and_Validation/03_competitive_validation.md), [../15_Profitability_and_Financial_Sustainability/01_unit_economics_and_margins.md](../15_Profitability_and_Financial_Sustainability/01_unit_economics_and_margins.md), <../../Lettered_Project_Structure/D Business Planning and Financials/> |

## Summary

This document records how SALIS AUTO prices, how pricing has evolved since launch, and how pricing changes are tested. The sources use two tier naming schemes and three different price points over time; this document lays them side by side so that sales, finance and product quote the same thing. It also restates the SLA commitments, secondary revenue, discount governance and the pricing-laboratory method.

## Pricing principles

1. Transparent, flat, published tiers in SAR; no hidden modules, no per-seat shock, a clear annual discount.
2. Honour existing customer pricing (legacy grandfathering by default).
3. Test on new customers; never A/B existing customers on price.
4. Document every pricing experiment; bigger changes need more evidence.
5. Pricing is not a metric; pricing power is.

## Tier evolution

| Period | Tiers | Notes |
|---|---|---|
| Launch (Q4 2023) | Basic SAR 600, Premium SAR 1,500, Enterprise case by case | Monthly billing, no annual commitment, to lower activation barrier |
| Within 12 months | Basic SAR 800, Premium SAR 2,000, Enterprise SAR 5,000 to 10,000 | Annual contracts became default for Premium and Enterprise |
| Commercial fact sheet (current) | Basic / Standard (called Premium in older docs) / Premium, plus bespoke Enterprise | Mid-size reference subscription SAR 2,500 a month |
| Planning-library model | Starter SAR 299 (2 to 4 bays), Growth SAR 599 (5 to 15 bays), Pro SAR 1,199 (16 to 40 bays), Chain custom, Enterprise custom (50+ bays or fleet) | Annual SAR 2,990 / 5,990 / 11,990; positioned between local ISVs and Tier A internationals |

The planning-library price points are the ones the competitor report and the unit-economics deep dive use; the fact-sheet and origin-story prices are what customers were actually quoted. Sources disagree, and the fact sheet is treated as authoritative for external material; the library figures should be labelled "planning model" wherever quoted.

## What each tier includes

| Tier | Typical customer | Included |
|---|---|---|
| Basic / Starter | Small independent, 2 to 4 bays | Job cards, invoicing, ZATCA Phase 2, customer portal |
| Standard / Growth | 5 to 15 bays | Parts inventory, purchase orders, staff roles, basic analytics |
| Premium / Pro | 16 to 40 bays | Multi-bay scheduling, technician KPIs, customer reminders, API access, advanced reporting, priority support |
| Chain | Multi-branch | Cross-branch consolidation, SSO, dedicated support |
| Enterprise | 50+ bays, fleet, franchise, insurance network | Insurance integration, fleet APIs, custom SLAs, IoT and digital-twin stack, white-label |

Sidebar navigation in the product is filtered by role and by minimum subscription plan, so tier boundaries are enforced in software rather than by contract alone.

## SLA and service credits

| Tier | Uptime | Service credit | Support response (planning library) |
|---|---|---|---|
| Basic | 99.5% | 5% | Business hours, 8 h |
| Standard | 99.9% | 10% | Business hours, 4 h |
| Premium | 99.95% | 15% | 7 days, 2 h |
| Chain / Enterprise | Bespoke | Bespoke | 30 min for Sev-1 |

Platform targets behind the SLA: initial load under 3 seconds, API under 200 ms average with a 95th percentile under 500 ms, 99.5%+ uptime baseline (99.7% achieved in the closure report).

## Secondary revenue

| Stream | Mechanism | Timing |
|---|---|---|
| Parts marketplace | ~3% commission on facilitated transaction value | Year 2+ |
| Payment processing | ~0.05% rebate on processed volume via Mada or partner | Year 1 |
| Insurance lead share | ~SAR 50 to 150 per converted lead | Year 2+ |
| Training and certification | SAR 99 to 999 per certification | Year 1 |
| Advertising and partner promotions | In-platform, surfaced in workflow (for example parts promotions inside a job card) | 10% of revenue every year in the commercial plan |
| Financial services | Working-capital and parts-financing fee share | Year 5+ |

## Discount governance

| Discount | Authority |
|---|---|
| Under 10% off list | Account executive |
| 10 to 20% | Founder approval |
| Over 20% | Founder plus finance, with board notice once a board exists |

All exceptions are logged and audited. Public pricing is reviewed annually; localised discounts and SPIFs need founder sign-off. Pilots were offered at SAR 199 a month (a discounted Starter) for 30 days in the planning model, credited back on annual signature.

## The pricing laboratory

Pricing changes are experiments with pre-set risk levels.

| Experiment type | Risk | Example |
|---|---|---|
| Tier-list copy | Low | Reorder features, rename tiers |
| Annual prepay incentive | Low | One month free becomes two |
| Discount discipline | Low | Maximum discount per tier |
| Cohort A/B on new sign-ups | Low | Random assignment during a 30-day window |
| New tier launch | Medium | A tier between Growth and Pro |
| New-customer-only price test | Medium | Higher list for new sign-ups |
| Geographic test | Medium | UAE list 20% above KSA |
| List-price increase | High | +10% on the entry tier |
| Module unbundling | High | Move a feature between tiers |

Method by type: cohort A/B tests run 30 days with random assignment via feature flag, a pre-computed sample size for 95% confidence on a 5% relative lift, pre-set stopping rules, and legacy pricing honoured for losers. Geographic and time-window quasi-experiments compare matched cohorts with confounders documented. Willingness-to-pay studies (Van Westendorp or Gabor-Granger) survey 200+ prospects. A new tier follows a playbook: six or more customer interviews, a WTP pre-test on 100+ prospects, a 30-day soft launch, a 90-day learning window, then public launch only if the evidence supports it.

Implementation discipline: pricing ships behind feature flags, tenant pricing is immutable after sign-up unless renegotiated, every assignment is audit-logged, legacy tenants get a self-serve upgrade path, and UAE (AED) and Bahrain (BHD) tiers are priced independently against local willingness to pay rather than converted.

## Open items

- Publish one canonical price list that maps Basic / Standard / Premium to the SAR price points in force today `[to confirm]`.
- Confirm whether the SAR 199 pilot price is still offered or has been replaced by the 14-day and 30-day trials used in the 90-day GTM plan.
