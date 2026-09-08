# Pricing Plans Explained

| | |
|---|---|
| **Audience** | Garage owners and managers, finance staff, sales and customer-success teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_billing_invoicing_and_payments_for_tenants.md`, `03_roi_calculator_guide.md`, `../01_Introduction & Overview/03_key_concepts_and_glossary.md`, `../../2/sales-playbook.md` |

## Summary

SALIS AUTO is sold as a subscription in three published tiers, Basic, Standard, and Premium, with a bespoke Enterprise layer for franchise and multi-location accounts. Each tier pairs a feature set with an uptime guarantee, a service-credit obligation, and support response times. This article explains what each tier includes, what the service levels mean in practice, how billing works, and how to pick the right tier for a garage.

## The tiers at a glance

| | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Ideal customer | Small single-bay or single-site operator | Mid-size garage running 200+ jobs per month | Franchise-grade or high-volume operator | Franchise networks, multi-country, OEM and fleet accounts |
| Uptime SLA | 99.5% | 99.9% | 99.95% | Negotiated on top of Premium |
| Maximum monthly downtime | About 3.6 hours | About 43 minutes | About 22 minutes | Per contract |
| Service credit on breach | 5% of monthly fee | 10% | 15% | Per contract |
| Billing | Monthly or annual | Monthly or annual | Monthly or annual | Contract |

Older documents call the middle tier "Premium" and the top tier "Enterprise"; the current naming above is authoritative. In-app plan codes are STARTER, PRO, and ENTERPRISE, and the executive one-pager quotes a Starter / Growth / Pro / Chain / Enterprise ladder; the mapping between these labels is noted under Open items.

## What each tier unlocks

**Basic** delivers the core ERP: appointments, job cards, basic inventory, basic invoicing with 15% VAT, and the customer portal.

**Standard** adds:

- Advanced reporting: custom report builder and scheduled exports.
- Priority support.
- The full integration suite: Stripe, PayPal, Twilio, WhatsApp Business, Google Calendar and Gmail, OpenAI.
- The full AI hub: chatbot, scheduling, predictive maintenance, parts recommender, sentiment analysis.

**Premium** adds:

- White-label theming per tenant: logo, colours, typography, favicon, custom domain via CNAME, branded invoice PDFs.
- Enhanced analytics with predictive modelling.
- Computer-vision quality control.
- The dedicated 24/7 SLA-graded support described below.

**Enterprise** extends Premium with multi-tenant franchise architecture, multi-currency and multi-country globalisation, OEM software subscription management, a dedicated Customer Success Manager, quarterly account reviews, and bespoke integration partnerships.

Inside the product, plan gating hides whole navigation groups until the plan unlocks them (for example Emerging Technologies at the PRO code level, Enterprise & Franchise at ENTERPRISE). Feature flags can switch individual features within a plan.

## Service levels in practice

Uptime is calculated as total minutes minus downtime minutes, divided by total minutes. Downtime means the platform is inaccessible or non-functional for the majority of users; announced maintenance windows are excluded. The production SLA, effective 1 April 2026, commits to a 99.9% monthly baseline for the cloud platform and adds performance metrics: 95th-percentile API response under 500 ms, 99th-percentile database query under 2 seconds, cross-module sync within 5 seconds, and infrastructure provisioned with 30% headroom over peak.

Support response targets by severity (production SLA):

| Priority | Basic | Standard | Premium |
|---|---|---|---|
| P1 critical (outage, authentication failure, database unavailable) | 24 hours | 8 hours | 2 hours |
| P2 | 48 hours | 24 hours | 8 hours |
| P3 and P4 | 5 business days | 3 business days | 1 business day |

The sales and legal template quotes tighter figures (Severity 1: Basic 2 hours in business hours, Standard 1 hour 24/7, Premium 30 minutes 24/7). Where the two differ, the signed contract governs.

## One-off and recurring charges

| Charge | What it covers |
|---|---|
| Subscription | The tier fee, monthly or annual |
| Configuration and customisation | Per-client setup of garages, branches, roles, templates, and integrations |
| Data migration | Secure transfer of customers, vehicles, history, and parts from legacy systems |
| Training | Sessions, tutorials, and support resources; role-based tracks are described in `../Learning & Certification/` |
| Add-ons | Advanced analytics packages, white-label solutions, training packages, integration partnerships |

Transaction fees on the parts marketplace and payment processing, and in-platform advertising, are separate revenue streams for SALIS AUTO and are not part of the subscription fee.

## Choosing a tier: a short procedure

1. Count monthly jobs. Under 200 jobs per month usually fits Basic or Standard; over 200 points to Standard or above.
2. List the integrations you rely on today (SMS, WhatsApp, card gateway, calendar). If any are essential, you need Standard or above.
3. Decide whether your brand must appear on invoices, portal, and domain. If yes, Premium.
4. Count locations. Two or more branches, or any franchise structure, means Premium or Enterprise.
5. Check your tolerance for downtime. If 3.6 hours a month is unacceptable, do not choose Basic.
6. Ask sales for the current price card and confirm the SLA schedule that will be attached to your contract.

## Loyalty tiers and how they interact with support

SALIS AUTO's own customer loyalty programme runs Bronze, Silver, and Gold (Platinum appears in customer-experience documents). Silver and Gold customers get early access to beta features; Gold adds a dedicated support line, invite-only webinars, and networking events, regardless of subscription tier.

## Implementation timelines

| Scenario | Duration |
|---|---|
| Cloud-hosted mid-size garage | 4 to 6 weeks: about 1 week setup, 1 to 2 weeks data migration, 1 to 2 weeks training, 1 week monitored go-live |
| Enterprise or franchise rollout | 8 to 10 months across planning, development, migration, configuration and testing, training, pilot, and go-live |

## Open items

- List prices per tier are held by sales and not reproduced here; the executive one-pager quotes SAR 299 / 599 / 1,199 per month for its Starter / Growth / Pro ladder, which does not map one-to-one onto Basic / Standard / Premium `[to confirm]`.
- Confirm whether the tighter template response times or the production SLA times apply to new contracts signed after April 2026 `[to confirm]`.
