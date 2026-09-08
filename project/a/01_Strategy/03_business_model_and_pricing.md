# Business Model and Pricing

| | |
|---|---|
| **Audience** | Leadership, finance, sales, procurement-facing staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_market_and_competitive_landscape.md](02_market_and_competitive_landscape.md) · [04_three_year_strategic_roadmap.md](04_three_year_strategic_roadmap.md) · `../../f/4-Business and Financial Planning Documents_/` |

## Summary

This document describes how SALIS AUTO makes money: the subscription tiers and their SLAs, the secondary revenue streams, the per-customer ROI model used in sales, and the three-year revenue plan. It is the reference for anyone quoting prices, service credits or ROI figures.

## Revenue streams

| Stream | What it is | Share Y1 | Share Y3 |
|---|---|---|---|
| Subscriptions | Tiered SaaS fees, billed monthly or annually, plus add-ons (advanced analytics, integrations, white-label, training packages) | 70% | 60% |
| Transactions | Parts marketplace commission, payment-processing fees, supplier commissions | 20% | 30% |
| Advertising | Targeted in-platform automotive ads and partner promotions surfaced at workflow-relevant moments (for example a parts promotion inside a job card) | 10% | 10% |
| Setup and services | One-off configuration and customisation, legacy data migration, training | Not separately forecast | Not separately forecast |

The subscription share declines by design as the installed base grows and marketplace and payment volumes accelerate.

## Subscription tiers

Three primary tiers plus a bespoke Enterprise layer. Older documents call the middle tier "Premium" and the top tier "Enterprise"; the current price card is Basic / Standard / Premium with Enterprise as the negotiated fourth layer.

| Tier | Target customer | Feature scope |
|---|---|---|
| **Basic** | Small single-site operators | Core ERP: appointments, job cards, basic inventory, basic invoicing, customer portal |
| **Standard** | Mid-size garages running 200+ jobs per month | Adds advanced reporting (custom report builder, scheduled exports), priority support, full integration suite (payments, Twilio, WhatsApp Business, Google Calendar/Gmail, OpenAI), full AI hub |
| **Premium** | Franchise-grade and multi-location operators | Adds white-label theming (logo, colours, typography, favicon, custom domain via CNAME, branded invoice PDFs), predictive analytics, computer-vision QC, dedicated 24/7 SLA |
| **Enterprise** | Franchises, public sector, large fleets | Multi-tenant franchise architecture, multi-currency and multi-country, OEM software subscription management, dedicated Customer Success Manager, quarterly account reviews, bespoke integrations |

### SLA and service credits

| Tier | Uptime | Max monthly downtime | Service credit on breach |
|---|---|---|---|
| Basic | 99.5% | ~3.6 hours | 5% of monthly fee |
| Standard | 99.9% | ~43 minutes | 10% of monthly fee |
| Premium | 99.95% | ~22 minutes | 15% of monthly fee |

Uptime is calculated as (total minutes minus downtime minutes) / total minutes, with announced maintenance excluded. The production SLA for the SalisAuto Cloud Platform is effective 1 April 2026 with a 99.9% monthly baseline.

### Support response times (production SLA)

| Priority | Basic | Standard | Premium |
|---|---|---|---|
| P1 critical (platform down, auth failure, DB unavailable) | 24 h | 8 h | 2 h |
| P2 | 48 h | 24 h | 8 h |
| P3 and P4 | 5 business days | 3 business days | 1 business day |

The sales and legal template version is tighter (Severity 1: 2 h / 1 h 24/7 / 30 min 24/7). Quote the production SLA figures unless a contract explicitly adopts the template.

Performance commitments inside the SLA: API 95th percentile under 500 ms, database query 99th percentile under 2 s, cross-module sync latency at most 5 s, infrastructure provisioned with 30% headroom over peak.

## Per-customer ROI model

Reference customer: mid-size garage, 5 bays, 10 technicians, 200 jobs per month.

| Item | Monthly SAR |
|---|---|
| Subscription | 2,500 |
| Amortised training | 200 |
| Amortised IT setup | 300 |
| **Total cost** | **3,000** |

| Benefit | Assumption | Monthly SAR |
|---|---|---|
| Labour efficiency | 20% gain | 8,000 |
| No-show reduction | 60% fewer | 4,200 |
| Parts upsell | +20% | 3,500 |
| Software consolidation | Replaces 10 to 15 tools | 1,800 |
| VAT compliance savings | Automated ZATCA filing | 1,200 |
| Inventory optimisation | Lower stock holding | 1,500 |
| **Total benefit** | | **20,200** |

Net: SAR 17,200 per month, payback under one month, SAR 212,400 net per year (708% annual ROI), 2,288% cumulative over three years.

## Three-year revenue plan

| Year | Geography | Revenue | Subscription | Transaction | Advertising |
|---|---|---|---|---|---|
| 1 | Riyadh | USD 1.1M | USD 770K (70%) | USD 220K (20%) | USD 110K (10%) |
| 2 | Jeddah, Dammam, Khobar and other KSA cities | USD 2.25M | USD 1.46M (65%) | USD 562K (25%) | USD 225K (10%) |
| 3 | GCC: Dubai, Doha, Kuwait City, Muscat, Manama | USD 4.5M | USD 2.7M (60%) | USD 1.35M (30%) | USD 450K (10%) |

- Break-even: 18 months (range 18 to 24).
- Growth target: 25% per quarter across subscriptions and transactions.
- Cumulative ROI target: above 150% by end of Year 3.
- Conservative alternative scenario in the budget analysis: USD 800K, 1.35M, 2M with break-even at end of Year 2 and cumulative ROI of 50% / 110% / 160%.

### SaaS KPI targets

| KPI | Target |
|---|---|
| Annual retention | 90% |
| Gross margin on subscription | 70%+ |
| Uptime | 99.9% |
| API response | under 500 ms |
| NPS | 50+ |
| Revenue growth | 25% year on year |
| Customer lifetime value | USD 10,000 per customer by Year 3 |

## Cost structure and financial risks

| Bucket | Contents |
|---|---|
| Setup and implementation | Configuration and customisation, secure legacy migration, training |
| Operational | Cloud hosting scaled with usage, maintenance and updates, customer support (heavier for Premium) |
| Sales and marketing | Campaigns, partnerships, affiliates |

| Risk | Mitigation |
|---|---|
| Slow adoption by small workshops | Flexible tiers, early-adopter offers |
| Dependence on transaction volume | Parts-supplier partnerships |
| Cloud cost escalation | Resource monitoring, scaling automation, monthly budget reviews |
| New entrants or downturn | Flexible pricing, continuous innovation |

## Implementation timelines used in quotes

| Engagement | Duration | Phases |
|---|---|---|
| Mid-size SaaS | 4 to 6 weeks | 1 week setup, 1 to 2 weeks data migration, 1 to 2 weeks training, 1 week monitored go-live |
| Enterprise or franchise | 8 to 10 months | Planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks |

## Open items

- Published SAR list prices per tier are not in the sources; the ROI model assumes SAR 2,500 per month for a mid-size garage, and the PMO competitive analysis quotes SAR 999 to 2,499+ per branch `[to confirm]`.
- The internal plan library models a five-tier Starter-to-Enterprise ladder with SAR-denominated ARR; the three-tier model above is canonical.
