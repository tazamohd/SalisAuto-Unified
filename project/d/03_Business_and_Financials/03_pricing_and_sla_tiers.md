# Pricing and SLA Tiers

| | |
|---|---|
| **Audience** | Sales, customer success, legal, finance, support |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_business_model.md](01_business_model.md) · [02_financial_plan_and_projections.md](02_financial_plan_and_projections.md) · [../04_Investor_and_Legal_Documents/03_legal_agreements_overview.md](../04_Investor_and_Legal_Documents/03_legal_agreements_overview.md) · [../10_Customer_Support_and_Experience/01_support_model_and_tiers.md](../10_Customer_Support_and_Experience/01_support_model_and_tiers.md) |

## Summary

This document is the canonical price card and service-level reference. It defines the three subscription tiers plus the Enterprise layer, the uptime guarantees and service credits attached to each, support response targets by severity, feature deltas between tiers, and the governance rules for discounts and pricing experiments.

## Tier structure

| Tier | Target customer | Uptime SLA | Monthly downtime allowance | Service credit on breach |
|---|---|---|---|---|
| Basic | Small single-bay operators needing core features | 99.5% | ~3.6 hours | 5% of monthly fee |
| Standard | Mid-size garages running 200+ jobs per month | 99.9% | ~43 minutes | 10% of monthly fee |
| Premium | Franchise-grade, multi-location, white-label | 99.95% | ~22 minutes | 15% of monthly fee |
| Enterprise | Bespoke for franchise networks, fleets, OEM, insurance | Negotiated on top of Premium | Negotiated | Negotiated |

Older documents call the middle tier "Premium" and the top tier "Enterprise"; the current card uses Basic / Standard / Premium with Enterprise as a bespoke layer. Internal planning documents also use Starter / Growth / Pro / Chain names. This document is canonical.

Billing is monthly or annual. Reference subscription for a mid-size garage: SAR 2,500 per month (SAR 30,000 per year).

## Feature deltas

| Capability | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Appointments, job cards, basic inventory, basic invoicing, customer portal | Yes | Yes | Yes | Yes |
| Advanced reporting (custom report builder, scheduled exports) | | Yes | Yes | Yes |
| Priority support | | Yes | Yes | Yes |
| Full integration suite (payments, SMS, WhatsApp Business, calendar and email, AI provider) | | Yes | Yes | Yes |
| Full AI hub (chatbot, scheduling, predictive maintenance, parts recommender, sentiment) | | Yes | Yes | Yes |
| White-label theming, custom domains, branded invoice PDFs | | | Yes | Yes |
| Enhanced analytics with predictive modelling, computer-vision QC | | | Yes | Yes |
| 24/7 SLA-graded support | | | Yes | Yes |
| Multi-tenant franchise architecture, multi-currency and multi-country | | | | Yes |
| OEM software subscription management | | | | Yes |
| Dedicated Customer Success Manager, quarterly account reviews | | | | Yes |
| Bespoke integration partnerships | | | | Yes |

The training orientation describes plan gating in the shipped product as STARTER, PRO, and ENTERPRISE, where PRO unlocks the Emerging Technologies group and ENTERPRISE unlocks Enterprise and Franchise features. Map these to Standard, Premium, and Enterprise respectively `[to confirm]`.

## Production SLA terms

- Effective date of the production SLA: 1 April 2026.
- Baseline monthly availability: 99.9% (announced maintenance excluded).
- Uptime formula: (total minutes − downtime minutes) / total minutes × 100.
- Downtime: the platform is inaccessible or non-functional for the majority of users.
- Performance commitments: API 95th percentile under 500 ms; database query 99th percentile under 2 s; cross-module sync latency at most 5 s; CPU, memory, and disk provisioned with 30% headroom over peak.

## Support response times

Two response schedules exist: the production SLA schedule and the sales/legal template schedule. Sales must quote the schedule attached to the contract in use.

**Production SLA schedule**

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| P1 (complete outage, critical function unavailable for all users) | 24 h | 8 h | 2 h |
| P2 | 48 h | 24 h | 8 h |
| P3 and P4 | 5 business days | 3 business days | 1 business day |

**Sales/legal template schedule**

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| Severity 1 | 2 h (business hours) | 1 h (24/7) | 30 min (24/7) |
| Severity 2 | 8 h | 4 h | 2 h |
| Severity 3 | 24 h | 8 h | 4 h |

P1 examples: platform down, authentication failure, database unavailable.

## Incident classification

| Level | Definition |
|---|---|
| P1 | Complete outage or critical functionality unavailable affecting all users |
| P2 | Major workflow broken; workaround exists |
| P3 | Minor issue or edge case |
| P4 | Cosmetic or feature request |

## Discount and pricing governance

- Discounts under 10% of list: account executive authority.
- Discounts of 10 to 20%: founder approval.
- Contract discounts above 10% and any localised discounts or SPIFs: founder sign-off.
- Public pricing reviewed annually against competitors, unit economics, and customer feedback.
- Existing customers are always grandfathered; legacy plans are sunset only after years, with more than 12 months' notice.

## Pricing experimentation rules

| Experiment type | Risk | Method |
|---|---|---|
| Tier-list copy, annual prepay incentive, discount discipline | Low | 30-day new-signup cohort A/B via feature flag; pre-computed sample size; pre-set stopping rules |
| New tier launch, new-customer-only price test, geographic test | Medium | Six or more customer interviews, willingness-to-pay study on 100+ prospects, 30-day soft launch, 90-day learning window |
| List-price increase, module unbundling | High | Evidence bar highest; never A/B existing customers on price |

Willingness-to-pay studies use Van Westendorp or Gabor-Granger instruments on 200+ prospects. Every pricing experiment is documented.

## Loyalty interaction

Customer loyalty tiers (Bronze, Silver, Gold, with Platinum in CX surfaces) modify the experience regardless of subscription tier: Silver and above receive beta access; Gold receives a dedicated support hotline, invite-only webinars, and networking events.

## Open items

- Publish list prices per tier in SAR on the public price card `[to confirm]`.
- Decide which response schedule (production SLA or template) governs by default in new contracts.
- Confirm mapping between shipped plan codes (STARTER / PRO / ENTERPRISE) and the commercial tiers.
