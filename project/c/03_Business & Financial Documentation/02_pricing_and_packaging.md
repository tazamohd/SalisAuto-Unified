# Pricing and Packaging

| | |
|---|---|
| **Audience** | Sales, customer success, finance, product; anyone quoting a price or approving a discount |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_unit_economics.md](01_unit_economics.md) · [../Help Center & Support/02_support_tiers_and_sla.md](../Help%20Center%20%26%20Support/02_support_tiers_and_sla.md) · [../Admin & Maintenance/01_platform_admin_guide.md](../Admin%20%26%20Maintenance/01_platform_admin_guide.md) |

## Summary
This document states the customer-facing price card, the SLA that comes with each tier, the revenue model behind it, and the rules for changing prices without damaging trust. It reconciles three naming systems found in the sources: the commercial tiers (Basic / Standard / Premium / Enterprise), the in-app plan labels (STARTER / PRO / ENTERPRISE) and the internal planning model (Starter / Growth / Pro / Chain / Enterprise). Sales quotes the commercial tiers; engineering gates features on the in-app labels.

## The commercial tiers

| Tier | Target garage | Uptime SLA | Max monthly downtime | Service credit on breach |
|---|---|---|---|---|
| Basic | Small single-bay operators needing core features | 99.5% | About 3.6 hours | 5% of monthly fee |
| Standard | Mid-size garages running 200+ jobs a month; adds advanced reporting and priority support | 99.9% | About 43 minutes | 10% |
| Premium | Franchise-grade; 24/7 SLA-graded response | 99.95% | About 22 minutes | 15% |
| Enterprise | Franchise and multi-location; bespoke configuration, dedicated CSM, quarterly account reviews, white-label terms | Negotiated on top of Premium | Negotiated | Negotiated |

Older documents call the middle tier "Premium" and the top tier "Enterprise"; the current card uses Basic / Standard / Premium with Enterprise as the bespoke fourth layer. Billing is monthly or annual. Uptime is calculated as (total minutes minus downtime minutes) ÷ total minutes, with announced maintenance excluded. The production SLA for the cloud platform took effect on 1 April 2026 with a 99.9% monthly baseline.

## Support response by tier

Two variants exist in the sources: the production SLA and the sales/legal template. Quote the one that matches the contract being signed.

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| P1 (production SLA) | 24 h | 8 h | 2 h |
| P2 (production SLA) | 48 h | 24 h | 8 h |
| P3 to P4 (production SLA) | 5 business days | 3 business days | 1 business day |
| Severity 1 (template) | 2 h business hours | 1 h, 24/7 | 30 min, 24/7 |
| Severity 2 (template) | 8 h | 4 h | 2 h |
| Severity 3 (template) | 24 h | 8 h | 4 h |

P1 means a complete outage or critical functionality unavailable for all users (platform down, authentication failure, database unavailable). Performance commitments inside the SLA: API 95th percentile under 500 ms, database query 99th percentile under 2 seconds, cross-module sync within 5 seconds, and 30% capacity headroom.

## What the in-app plans unlock

Inside the product, a garage is on STARTER, PRO or ENTERPRISE. The user manual documents these gates:

| Feature area | Minimum plan |
|---|---|
| Core operations, customers, vehicles, inventory, invoicing | STARTER |
| Emerging Technologies navigation group | PRO |
| AI predictions and demand forecasting | PRO |
| Enterprise & Franchise navigation group | ENTERPRISE |
| AI repair guide, OBD diagnostics, smart contracts | ENTERPRISE |

STARTER is the entry tier that a cancelled plan reverts to. A garage ADMIN or MANAGER changes plan from the Subscription page; a platform administrator can force a plan change from the platform console, which bypasses checkout and therefore needs a refund or proration decision. Mapping the three in-app labels to the four commercial tiers is `[to confirm with product]`; the working assumption is Basic → STARTER, Standard and Premium → PRO, Enterprise → ENTERPRISE.

## Revenue model

| Stream | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Subscription | 70% | 65% | 60% |
| Transactions (parts marketplace, payment processing) | 20% | 25% | 30% |
| Advertising (in-platform) | 10% | 10% | 10% |

One-off setup and implementation services (configuration, data migration, training) sit outside the recurring mix. Three-year revenue projection: $1.1M → $2.25M → $4.5M; break-even 18 months after deployment; growth target 25% per quarter.

## Loyalty and pricing experience

Loyalty tiers (Bronze, Silver, Gold; Platinum appears in customer-experience docs) shape the commercial relationship rather than the list price: Silver and Gold receive early access to beta features; Gold adds a dedicated support line, invite-only webinars and networking events. The customer academy is free for paying customers on every tier.

## Discount governance

| Discount off list | Approval |
|---|---|
| Under 10% | Account executive |
| 10% to 20% | Founder |
| 20% and above | Founder plus Finance, with board notice once a board exists |

Every exception is logged and audited. The pricing laboratory targets fewer than 20% of deals carrying an exception above 10%.

## Changing prices safely

The pricing laboratory (plan 85) sets the rules for experiments:

1. Existing customers are always grandfathered; never A/B test existing customers on price.
2. Test on new customers only, with a 30-day sign-up window, random assignment through feature flags, pre-computed sample size and pre-set stopping rules.
3. Bigger changes need more evidence: tier-list copy and annual-prepay incentives are low risk; new tiers are medium risk; list-price increases and module unbundling are high risk.
4. A new tier needs six or more customer interviews, a willingness-to-pay study on 100+ prospects, a 30-day cohort test and a 90-day learning window before public launch.
5. Legacy plans are sunset only after years, with more than 12 months' notice.
6. UAE and Bahrain prices are set from local willingness-to-pay, not currency conversion.

Ethical floors: no price discrimination on protected categories, no anchor-and-discount tricks, no surprise fees after sign-up, no hidden auto-upgrades.

## Pricing KPIs

| KPI | Target |
|---|---|
| Pricing experiments per year | 4 to 8 |
| Experiments that ship rather than revert | 50% to 70% |
| Legacy-honour breaches | 0 |
| Average ARPU lift year on year | Above 10% |
| Pricing-related churn | Under 2% |
| NPS impact of a pricing change | Within plus or minus 5 points |

## Open items
- Publish the definitive mapping between commercial tiers and in-app plan labels.
- Decide whether the planning-model price points (SAR 299 / 599 / 1,199) are public list prices or internal assumptions.
- Confirm which support-response variant (production SLA or template) is the default in new contracts.
