# Pricing and Revenue Streams

| | |
|---|---|
| **Audience** | Founder, finance, sales, marketing, partner managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_financial_model_summary.md](01_financial_model_summary.md) · [03_unit_economics_and_roi.md](03_unit_economics_and_roi.md) · `/c/docs/_WRITING/01_briefs/27_pricing_and_sla_tiers.md` · `/c/docs/_WRITING/_PROJECT_PLANS/85_pricing_packaging_laboratory.md` |

## Summary

This document defines the subscription tiers and their SLAs, the four revenue streams, discount governance and the method for testing pricing changes. The sources record several tier-naming and price-point variants from different stages of the project; the fact-sheet naming (Basic, Standard, Premium plus Enterprise) and its SLA ladder are treated as canonical, and the other variants are listed so the discrepancy is visible.

## Subscription tiers and SLA ladder

| Tier | Target | Uptime SLA | Monthly downtime allowance | Service credit on breach | P1 / P2 / P3-4 response (production SLA) |
|---|---|---|---|---|---|
| Basic | Small single-bay operators, core features | 99.5% | about 3.6 hours | 5% of monthly fee | 24 h / 48 h / 5 business days |
| Standard (called Premium in older documents) | Mid-size garages, 200+ jobs per month; advanced reporting, priority support | 99.9% | about 43 minutes | 10% | 8 h / 24 h / 3 business days |
| Premium | Franchise-grade; 24/7 SLA-graded support | 99.95% | about 22 minutes | 15% | 2 h / 8 h / 1 business day |
| Enterprise | Bespoke for franchises and multi-location accounts; dedicated CSM, quarterly reviews, white-label terms | Negotiated on top of Premium | | | |

The sales and legal template variant states faster severity targets (Severity 1: Basic 2 h business hours, Standard 1 h 24/7, Premium 30 min 24/7; Severity 2: 8 h / 4 h / 2 h; Severity 3: 24 h / 8 h / 4 h). Production SLA effective date: 1 April 2026, with a 99.9% monthly baseline, announced maintenance excluded, uptime computed as (total minutes minus downtime minutes) divided by total minutes. Performance commitments: API 95th percentile under 500 ms, database queries 99th percentile under 2 s, sync latency at most 5 s, 30% infrastructure headroom.

### Feature deltas

Basic gives the core ERP: appointments, job cards, estimate to invoice, ZATCA e-invoicing, basic inventory, customer portal, SMS, standard reports. Standard adds full accounting, HR and payroll with GOSI and Saudization tracking, CRM and loyalty, AI scheduling, BI dashboards, multi-branch inventory and the technician mobile app. Premium and Enterprise add the franchise command centre, royalty reporting, white-label, B2B parts network access, fleet module, API and integrations, dedicated onboarding, custom roles, AI chatbot with custom knowledge base and emerging-tech modules.

## Price points on record

| Source | Tier names and prices |
|---|---|
| Marketing kit (August 2026) | Starter / Pro / Enterprise; no prices published until commercial pricing is locked |
| Competitive analysis (SA-MKT-003, 2026-08-31) | Starter SAR 999 per month; range SAR 999 to 2,499+ per branch |
| Financial plan 09 and unit economics 71 | Starter SAR 299, Growth SAR 599, Pro SAR 1,199 per month; Chain about SAR 25,000 per year; Enterprise about SAR 60,000 per year |
| Competitor intelligence (2026-06-12) | Proposed 299 / 599 / 1,199 |
| ROI reference (briefs 03, 27) | Mid-size garage subscription SAR 2,500 per month |

The approved competitive analysis is the most recent PMO document and is used for sales conversations; the plan 09 points drive the operating model. The public price list is `[to confirm]`. Billing is monthly or annual, with annual preferred for LTV and churn; per-location add-on pricing for multi-branch; free 14-day trial on the two lower tiers.

## Revenue streams

| Stream | Content | Year 1 | Year 2 | Year 3 |
|---|---|---|---|---|
| Subscription | Tier fees, monthly or annual, plus add-ons (advanced analytics, integrations, white-label, training packages) | 70% | 65% | 60% |
| Transaction | Parts marketplace commission (about 3% of facilitated value; supplier-side take-rates 5% / 4% / 3% by tier), payment-processing rebate (about 0.05% of volume), supplier commissions | 20% | 25% | 30% |
| Advertising | Targeted automotive ads and partner promotions surfaced at workflow-relevant moments (for example parts promotions inside a job card) | 10% | 10% | 10% |
| One-off and secondary | Setup and implementation (configuration, data migration, training); training fees SAR 99 to 999 per certification; insurance lead share about SAR 50 to 150 per converted lead; Year 5+ working-capital and parts-financing fee share | in subscription line | | |

Blended ARR per tenant trajectory (plan 71): SAR 7,200 (Y1), 9,000 (Y2), 12,000 (Y3), 18,000 (Y5), 30,000+ (Y10) as chains, financial services and marketplace attach.

## Cost structure

Setup (per-client configuration, secure legacy data migration, structured training), operational (hosting scaled to usage, maintenance and security patches, customer support weighted to Premium clients), and sales and marketing (acquisition campaigns, partnerships, affiliates).

## Discount governance

| Discount | Authority |
|---|---|
| Under 10% off list | Account executive |
| 10 to 20% | Founder approval |
| Over 20% | Founder plus finance, with board acknowledgement once a board exists |

All exceptions are logged and audited. Localised discounts and SPIFs need founder sign-off. Public pricing is reviewed annually against the competitor intelligence report, unit-economics implications and customer feedback themes.

## Pricing laboratory (plan 85)

Principles: honour existing customer pricing (grandfathering by default, sunset only after years with over 12 months' notice); test on new customers only; document every experiment; bigger changes need more evidence.

| Experiment type | Risk | Method |
|---|---|---|
| Tier-list copy, annual prepay incentive, discount discipline, cohort A/B | Low | 30-day signup window, random assignment by feature flag, pre-computed sample size for 95% confidence on a 5% lift, pre-set stopping rules |
| New tier launch, new-customer-only price, geographic test (for example UAE list 20% above KSA) | Medium | Six or more customer interviews, willingness-to-pay study on 100+ prospects, 30-day soft launch, 90-day learning window |
| List-price increase, module unbundling | High | Van Westendorp or Gabor-Granger study on 200+ prospects, validated against conversion data |

Currency tests: AED and BHD tiers are priced independently by market willingness to pay, not converted from SAR.

## Open items

- Publish the single authoritative price list and retire the conflicting figures.
- Confirm whether public tier names will be Basic / Standard / Premium or Starter / Pro / Enterprise.
- Confirm parts-marketplace take-rates against signed supplier agreements.
