# Financials Pricing Go To Market

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_05_customer_lifecycle`. Source: `_ORGANIZED/overview/financials_pricing_go_to_market_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 05 Customer Lifecycle angle in depth._

## Executive summary

SalisAuto monetises through a **three-tier subscription model** (Basic, Premium, Enterprise) augmented by **three revenue streams** (subscriptions, transactions, advertising), evolving from a 70/20/10 Year-1 mix to a 60/30/10 Year-3 mix as the parts marketplace and supplier-commission revenue accelerate with installed-base growth. The per-customer economics deliver **SAR 17,200 of net monthly ROI** for a mid-size garage (5 bays, 10 technicians, 200 jobs/month) on a SAR 3,000 monthly cost — payback in under one month, annual ROI of 708%, and a 3-year ROI of 2,288%. The three-year revenue plan progresses from **$1.1M in Year 1 (Riyadh)** to **$2.25M in Year 2 (KSA expansion to Jeddah, Dammam, Khobar)** to **$4.5M in Year 3 (GCC: Dubai, Doha, Kuwait City, Muscat, Manama)**, with break-even at 18–24 months and cumulative ROI exceeding 150% by end of Year 3. SaaS KPI targets are 90% annual retention, 70%+ subscription gross margin, 99.9% uptime, NPS 50+, and 25% YoY revenue growth. The customer engagement and loyalty programme runs Bronze/Silver/Gold/Platinum tiers; the B2B partnership strategy spans parts suppliers, fleet managers, diagnostic-tool vendors and regional integrators acros

## 1. Theme 05 Customer Lifecycle - regulatory and policy context

[Cost Structure and Financial Risk Register](#3-cost-structure-and-financial-risk-register) 4. [Per-Customer ROI — The Mid-Size Garage Walk-Through](#4-per-customer-roi--the-mid-size-garage-walk-through) 5. [Three-Year Financial Projection](#5-three-year-financial-projection) 6. [SaaS KPI Targets](#6-saas-kpi-targets) 7.

## 2. Source-document key facts

[Customer Engagement and the Loyalty Tier System](#7-customer-engagement-and-the-loyalty-tier-system) 8. [B2B Partnership Strategy](#8-b2b-partnership-strategy) 9. [KSA → GCC Three-Phase Rollout and Beyond](#9-ksa--gcc-three-phase-rollout-and-beyond) 10. [Sales Positioning and Implementation Timelines](#10-sales-positioning-and-implementation-timelines) 11.

## 3. Technical surface area

[Marketing KPIs and Channel Strategy](#11-marketing-kpis-and-channel-strategy) 12. [Practical Use Cases — How the Money Moves](#12-practical-use-cases--how-the-money-moves) 13. [Related Topics & Cross-References](#13-related-topics--cross-references) 14. [Sources & Further Reading](#14-sources--further-reading) The subscription model has three tiers, each calibrated to a specific customer scale and feature appetite.

## 4. Operational workflows

**Basic** is the entry tier, providing core features for small-scale garages: appointment scheduling, customer database, job cards, invoicing and payments, basic inventory, standard reporting, and the customer portal. The implementation timeline is the canonical 4–6 weeks. The Basic tier is designed for the independent garage with one to two technicians and one location — the operator who simply needs a digital replacement for paper job cards and WhatsApp customer chat. Pricing is monthly or annual, with the annual option discounted to encourage commitment.

## 5. Compliance and audit posture

**Premium** is the mid-tier and the largest revenue contributor by garage count. It adds advanced reporting, the full marketing-automation suite (Marketing Hub, Email Marketing, Marketing Automation, Google My Business), the call-center module, AI scheduling and smart assignment, the customer-LTV analysis, the predictive-maintenance AI, the parts network access, the vendor/supplier portal, full HR management, and compliance management — plus priority support. Premium is the working tier for the 5–20 technician medium workshop with multiple service bays. The feature set deliberately includes everything a single-location operation can need to run efficiently; Enterprise is reserved for the things that only multi-location operators need.

## 6. Risk and exposure analysis

**Enterprise** is the top tier, providing custom configurations for large clients and franchise networks. It adds the full emerging-tech stack — IoT Dashboard, Digital Twin, Drone Inspection, AR Repair Guides, Blockchain Service History, Smart Contracts, Edge Computing, Quantum Encryption — plus Franchise Management, Multi-Location consolidation, Globalisation tooling, and the full 10-module bilingual accounting suite. Enterprise is the tier for the franchise networks, 50+ staff service centres, OEM dealerships, and corporate fleets. Implementation is correspondingly larger — 8–10 months for a full enterprise/franchise rollout across the seven canonical phases (planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks).

## 7. Stakeholder map

Add-ons exist across all three tiers: advanced analytics packages, integration packs (QuickBooks, Xero, Sage, FreshBooks), white-label customisation, and training packages. The add-on model lets a customer expand spend without changing tier, smoothing the upgrade curve. The financial-settings configuration UI (Screen 60, `/financial-settings`) gives every garage local control over currency, tax rates, payment method preferences, and tier-specific feature toggles. The subscription engine itself is built into the multi-tenant architecture — each `garageId` carries a subscription plan and feature flags gate the appropriate modules in the sidebar and the API.

## 8. Implementation checklist

Revenue comes from three streams, deliberately diversified to reduce dependency on subscription growth alone. Subscriptions are billed monthly or annually across the three tiers. Add-ons are billed alongside the base subscription. Annual contracts receive a discount in exchange for cash-flow predictability.

## 9. KPIs and observability

Subscriptions represent **70% of Year-1 revenue** ($770K of the $1.1M plan), **65% in Year 2** ($1.46M of the $2.25M plan), and **60% in Year 3** ($2.7M of the $4.5M plan). The deliberate downward trend in subscription share is not weakness — it reflects the planned acceleration of the parts-marketplace transaction stream as the installed base grows enough to make transaction volume material. Transaction revenue rides on three sub-streams. **Parts marketplace fees** are charged on every parts order routed through the platform's parts marketplace — a small commission per order that grows linearly with installed-base parts purchase volume.

## 10. Roadmap and open questions

**Payment processing fees** are charged on Stripe and PayPal transactions where SalisAuto sits in the flow (small percentage points on each transaction). **Supplier commissions** are charged on B2B parts-network trades and on supplier-side promotions surfaced in the Parts Marketplace. Together these streams are **20% of Year-1 revenue** ($220K), **25% in Year 2** ($562.5K), and **30% in Year 3** ($1.35M). The acceleration is mechanical: the more garages on the platform, the more parts orders flow through, the more transaction fees compound.

## Practical use cases

1. **Theme 05 Customer Lifecycle compliance review** - Use this expansion to brief auditors and regulators on the Financials Pricing Go To Market surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Financials Pricing Go To Market module's Theme 05 Customer Lifecycle angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Financials Pricing Go To Market architecture from a Theme 05 Customer Lifecycle lens.

## Related topics

- Brief and full-topic counterparts for `Financials Pricing Go To Market` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_05_customer_lifecycle`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_05_customer_lifecycle/`.

## Sources

- `_ORGANIZED/overview/financials_pricing_go_to_market_v3.md`

## Audiences

- Compliance officers and theme 05 customer lifecycle subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
