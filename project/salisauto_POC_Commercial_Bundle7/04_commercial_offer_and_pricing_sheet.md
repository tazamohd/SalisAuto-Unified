# Commercial Offer and Pricing Sheet

| | |
|---|---|
| **Audience** | Account executives, sales engineers configuring tier proposals, finance modelling revenue mix, legal negotiating enterprise terms |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_poc_proposal_template.md`, `02_pilot_agreement_outline.md`, `03_poc_success_criteria_and_scorecard.md`, `../salisauto_Partner_Enablement_Bundle19/02_reseller_enablement_kit.md` |

## Summary

This sheet consolidates what a salesperson may put in front of a prospect after a successful pilot: the subscription tiers and what each includes, the SLA and service-credit commitments per tier, the per-customer ROI model, the discount and exception rules, and an offer-letter skeleton. Prices that are not fixed in the source library are marked to confirm; do not invent a price card.

## 1. Tier naming (read this first)

The product fact sheet and the pricing brief use **Basic / Standard / Premium** plus a bespoke **Enterprise** layer. Older documents call the middle tier "Premium" and the top tier "Enterprise". The numbered project plans (sales, launch, pricing lab) use **Starter / Growth / Pro / Chain / Enterprise**, and the application's plan gating uses STARTER, PRO, and ENTERPRISE. This sheet uses Basic / Standard / Premium / Enterprise; when a plan document says Starter read Basic, Growth read Standard, Pro read Premium. The discrepancy should be resolved in the pricing lab before customer-facing price cards are printed.

## 2. Tier comparison

| | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Ideal customer | Small single-site workshop | Mid-size garage, 200+ jobs per month | Franchise-grade, multi-location | Chains, fleets, OEM networks, public sector |
| Core ERP (appointments, job cards, inventory, invoicing, customer portal) | Yes | Yes | Yes | Yes |
| ZATCA Phase 2 e-invoicing, 15% VAT, Hijri calendar, Arabic RTL | Yes | Yes | Yes | Yes |
| Advanced reporting (custom report builder, scheduled exports) | No | Yes | Yes | Yes |
| Full integration suite (Stripe, PayPal, Twilio SMS and WhatsApp, Google Calendar and Gmail, OpenAI) | Limited | Yes | Yes | Yes |
| AI hub (chatbot, scheduling, predictive maintenance, parts recommender, sentiment) | No | Yes | Yes | Yes |
| White-label theming, custom domain, branded invoice PDFs | No | No | Yes | Yes |
| Computer-vision QC, predictive analytics | No | No | Yes | Yes |
| Multi-tenant franchise architecture, multi-currency, multi-country | No | No | No | Yes |
| Dedicated Customer Success Manager, quarterly account reviews | No | No | No | Yes |
| Public API access (per API strategy: included from the Pro tier upward) | No | No | Yes | Yes |
| Support | Standard | Priority | 24/7 SLA-graded | Bespoke |
| Billing | Monthly or annual | Monthly or annual | Monthly or annual | Annual default, multi-year available |

Sales motion: self-serve signup with card for Basic; sales-assisted for Standard and above; Enterprise and Chain quoted.

## 3. SLA and service credits per tier

| | Basic | Standard | Premium |
|---|---|---|---|
| Monthly uptime guarantee | 99.5% | 99.9% | 99.95% |
| Maximum monthly downtime | about 3.6 hours | about 43 minutes | about 22 minutes |
| Service credit on breach | 5% of monthly fee | 10% | 15% |
| P1 response (production SLA) | 24 hours | 8 hours | 2 hours |
| P2 response | 48 hours | 24 hours | 8 hours |
| P3 and P4 response | 5 business days | 3 business days | 1 business day |

Notes: the sales and legal SLA template carries faster response times (Severity 1 in 2 hours business hours for Basic, 1 hour 24/7 for Standard, 30 minutes 24/7 for Premium); the production SLA table above is the conservative set and should be used in offers unless legal approves the template variant. Uptime is calculated as (total minutes minus downtime minutes) divided by total minutes; announced maintenance is excluded. Performance commitments: 95th percentile API response under 500 ms, 99th percentile database query under 2 seconds, sync latency at most 5 seconds. Enterprise accounts negotiate on top of the Premium SLA. The production SLA has been effective since 1 April 2026.

## 4. Price points

| Item | Figure in sources | Status |
|---|---|---|
| Reference mid-size subscription (5 bays, 10 technicians, 200 jobs per month) | SAR 2,500 per month, SAR 30,000 per year | Documented reference |
| Pilot fee | SAR 199 per month, discounted entry tier, 30 days (sales plan) or first 3 months (launch plan) | Discrepancy; `[to confirm]` |
| Basic list price | not in sources | `[to confirm]` |
| Standard list price | not in sources | `[to confirm]` |
| Premium list price | not in sources | `[to confirm]` |
| Enterprise | Custom per scope: per branch, per vehicle, or per job; implementation fees apply | Policy |
| Setup and implementation | Configuration and customisation, data migration, training; priced per client | Policy |
| Add-ons | Advanced analytics, integration packs, white-label, training packages | Priced per order form `[to confirm]` |
| Academy | Free for paying customers on all tiers | Policy |

Revenue streams for finance context: subscriptions (70% of revenue in Year 1 falling to 60% in Year 3), transactions such as parts-marketplace and payment-processing fees (20% rising to 30%), advertising (10%).

## 5. ROI model for the offer

Use the prospect's baselines from the scorecard; the reference case below is the documented mid-size garage.

| Line | Monthly SAR |
|---|---|
| Subscription | 2,500 |
| Training (amortised) | 200 |
| IT setup (amortised) | 300 |
| **Total cost** | **3,000** |
| Labour efficiency gain (20%) | 8,000 |
| No-show reduction (60%) | 4,200 |
| Parts upsell (+20%) | 3,500 |
| Software consolidation | 1,800 |
| VAT compliance savings | 1,200 |
| Inventory optimisation | 1,500 |
| **Total benefit** | **20,200** |
| **Net monthly** | **17,200** |

Annualised: SAR 30,000 cost against SAR 242,400 benefit, net SAR 212,400, 708% annual ROI, payback under one month, 2,288% over three years. Present it as conservative, base, and aggressive scenarios by scaling each benefit line with the prospect's own bay count and job volume.

## 6. Discount and exception governance

| Rule | Detail |
|---|---|
| List price changes | Decided by the CEO; leads recommend |
| Exceptions over 10% | CEO approval; recorded on the order form |
| Exceptions up to 10% | Per the pricing exception matrix (sales enablement asset) `[to confirm thresholds]` |
| Annual prepay | Preferred; pilot fee credited against the first annual invoice |
| Multi-year (Enterprise) | Discount available; annual term is the default |
| Beta or early-adopter offers | Historically 50% off the entry tier during beta; not for general use |
| Reseller deals | Reseller margin applies instead of a customer discount; see the partner bundle |
| Reference or case-study consent | Never traded for price; captured under separate consent |

Never quote a service credit above 15%, an uptime figure above 99.95%, or a liability cap above the contract value without legal sign-off.

## 7. Offer letter skeleton

```
Subject: SALIS AUTO subscription offer for {{Prospect}} — valid until {{date}}

1. Outcome of the pilot: {{2 sentences quoting the scorecard}}
2. Recommended tier: {{Standard / Premium}} for {{N}} users, {{N}} branch(es)
3. Price: SAR {{amount}} per month, billed {{annually}}; pilot fee of SAR {{amount}} credited
4. Included: implementation ({{weeks}}), data migration, role training, Customer Success handoff within 7 days
5. Service levels: {{tier}} SLA — {{uptime}}% uptime, {{credit}}% service credit, P1 response {{hours}}
6. Term: 12 months from {{date}}; renewal review at T-90
7. Next steps: sign order form and MSA (DPA and SLA attached); kickoff within 7 days of signature
```

## 8. Implementation commitments to state in the offer

| Customer type | Timeline | Phases |
|---|---|---|
| Mid-size SaaS | 4 to 6 weeks | 1 week setup, 1 to 2 weeks migration, 1 to 2 weeks training, 1 week monitored go-live |
| Enterprise or franchise | 8 to 10 months | Planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks |

## Open items

- List prices for Basic, Standard, and Premium `[to confirm from the pricing lab]`.
- Tier naming alignment between the fact sheet (Basic / Standard / Premium) and the project plans (Starter / Growth / Pro) `[to confirm]`.
- Pilot fee amount and credit rule `[to confirm]`.
- Which SLA response table (production vs template) legal wants used in offers `[to confirm]`.
