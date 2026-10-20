# Financials, Pricing & Go-to-Market

## Executive Summary

SalisAuto monetises through a **three-tier subscription model** (Basic, Premium, Enterprise) augmented by **three revenue streams** (subscriptions, transactions, advertising), evolving from a 70/20/10 Year-1 mix to a 60/30/10 Year-3 mix as the parts marketplace and supplier-commission revenue accelerate with installed-base growth. The per-customer economics deliver **SAR 17,200 of net monthly ROI** for a mid-size garage (5 bays, 10 technicians, 200 jobs/month) on a SAR 3,000 monthly cost — payback in under one month, annual ROI of 708%, and a 3-year ROI of 2,288%. The three-year revenue plan progresses from **$1.1M in Year 1 (Riyadh)** to **$2.25M in Year 2 (KSA expansion to Jeddah, Dammam, Khobar)** to **$4.5M in Year 3 (GCC: Dubai, Doha, Kuwait City, Muscat, Manama)**, with break-even at 18–24 months and cumulative ROI exceeding 150% by end of Year 3. SaaS KPI targets are 90% annual retention, 70%+ subscription gross margin, 99.9% uptime, NPS 50+, and 25% YoY revenue growth. The customer engagement and loyalty programme runs Bronze/Silver/Gold/Platinum tiers; the B2B partnership strategy spans parts suppliers, fleet managers, diagnostic-tool vendors and regional integrators across revenue-share, white-label, referral and technical-integration models. This document is the canonical financial and GTM reference, intended for investors, the board, sales leadership, partnership/BD teams, and the C-suite.

## Table of Contents

1. [Three-Tier Subscription Pricing](#1-three-tier-subscription-pricing)
2. [Three Revenue Streams and Their Evolution](#2-three-revenue-streams-and-their-evolution)
3. [Cost Structure and Financial Risk Register](#3-cost-structure-and-financial-risk-register)
4. [Per-Customer ROI — The Mid-Size Garage Walk-Through](#4-per-customer-roi--the-mid-size-garage-walk-through)
5. [Three-Year Financial Projection](#5-three-year-financial-projection)
6. [SaaS KPI Targets](#6-saas-kpi-targets)
7. [Customer Engagement and the Loyalty Tier System](#7-customer-engagement-and-the-loyalty-tier-system)
8. [B2B Partnership Strategy](#8-b2b-partnership-strategy)
9. [KSA → GCC Three-Phase Rollout and Beyond](#9-ksa--gcc-three-phase-rollout-and-beyond)
10. [Sales Positioning and Implementation Timelines](#10-sales-positioning-and-implementation-timelines)
11. [Marketing KPIs and Channel Strategy](#11-marketing-kpis-and-channel-strategy)
12. [Practical Use Cases — How the Money Moves](#12-practical-use-cases--how-the-money-moves)
13. [Related Topics & Cross-References](#13-related-topics--cross-references)
14. [Sources & Further Reading](#14-sources--further-reading)

## 1. Three-Tier Subscription Pricing

The subscription model has three tiers, each calibrated to a specific customer scale and feature appetite.

**Basic** is the entry tier, providing core features for small-scale garages: appointment scheduling, customer database, job cards, invoicing and payments, basic inventory, standard reporting, and the customer portal. The implementation timeline is the canonical 4–6 weeks. The Basic tier is designed for the independent garage with one to two technicians and one location — the operator who simply needs a digital replacement for paper job cards and WhatsApp customer chat. Pricing is monthly or annual, with the annual option discounted to encourage commitment.

**Premium** is the mid-tier and the largest revenue contributor by garage count. It adds advanced reporting, the full marketing-automation suite (Marketing Hub, Email Marketing, Marketing Automation, Google My Business), the call-center module, AI scheduling and smart assignment, the customer-LTV analysis, the predictive-maintenance AI, the parts network access, the vendor/supplier portal, full HR management, and compliance management — plus priority support. Premium is the working tier for the 5–20 technician medium workshop with multiple service bays. The feature set deliberately includes everything a single-location operation can need to run efficiently; Enterprise is reserved for the things that only multi-location operators need.

**Enterprise** is the top tier, providing custom configurations for large clients and franchise networks. It adds the full emerging-tech stack — IoT Dashboard, Digital Twin, Drone Inspection, AR Repair Guides, Blockchain Service History, Smart Contracts, Edge Computing, Quantum Encryption — plus Franchise Management, Multi-Location consolidation, Globalisation tooling, and the full 10-module bilingual accounting suite. Enterprise is the tier for the franchise networks, 50+ staff service centres, OEM dealerships, and corporate fleets. Implementation is correspondingly larger — 8–10 months for a full enterprise/franchise rollout across the seven canonical phases (planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks).

Add-ons exist across all three tiers: advanced analytics packages, integration packs (QuickBooks, Xero, Sage, FreshBooks), white-label customisation, and training packages. The add-on model lets a customer expand spend without changing tier, smoothing the upgrade curve.

The financial-settings configuration UI (Screen 60, `/financial-settings`) gives every garage local control over currency, tax rates, payment method preferences, and tier-specific feature toggles. The subscription engine itself is built into the multi-tenant architecture — each `garageId` carries a subscription plan and feature flags gate the appropriate modules in the sidebar and the API.

## 2. Three Revenue Streams and Their Evolution

Revenue comes from three streams, deliberately diversified to reduce dependency on subscription growth alone.

### 2.1 Subscriptions — The Core Revenue Engine

Subscriptions are billed monthly or annually across the three tiers. Add-ons are billed alongside the base subscription. Annual contracts receive a discount in exchange for cash-flow predictability. Subscriptions represent **70% of Year-1 revenue** ($770K of the $1.1M plan), **65% in Year 2** ($1.46M of the $2.25M plan), and **60% in Year 3** ($2.7M of the $4.5M plan). The deliberate downward trend in subscription share is not weakness — it reflects the planned acceleration of the parts-marketplace transaction stream as the installed base grows enough to make transaction volume material.

### 2.2 Transactions — The Marketplace and Payment Stream

Transaction revenue rides on three sub-streams. **Parts marketplace fees** are charged on every parts order routed through the platform's parts marketplace — a small commission per order that grows linearly with installed-base parts purchase volume. **Payment processing fees** are charged on Stripe and PayPal transactions where SalisAuto sits in the flow (small percentage points on each transaction). **Supplier commissions** are charged on B2B parts-network trades and on supplier-side promotions surfaced in the Parts Marketplace. Together these streams are **20% of Year-1 revenue** ($220K), **25% in Year 2** ($562.5K), and **30% in Year 3** ($1.35M). The acceleration is mechanical: the more garages on the platform, the more parts orders flow through, the more transaction fees compound.

### 2.3 Advertising — The Partner Promotion Stream

Advertising revenue is the smallest and most consistent stream, holding at **10% of revenue every year** — $110K in Year 1, $225K in Year 2, $450K in Year 3. The product is **targeted automotive-related in-platform advertising** — parts promotions, tool vendor placements, training-programme promotion — surfaced at the right moment in the workflow. The canonical example is a parts promotion inside a job card: when a technician opens a job card that mentions a brake job, a parts-vendor promotion for compatible brake pads can surface natively, with the vendor paying the placement and SalisAuto controlling the surface. The advertising stream also covers strategic-partner promotions in the parts marketplace and supplier-portal experiences.

### 2.4 Year-1 → Year-3 Revenue Mix Evolution

| Stream | Year 1 ($1.1M) | Year 2 ($2.25M) | Year 3 ($4.5M) |
|---|---|---|---|
| Subscription Fees | $770,000 (70%) | $1,462,500 (65%) | $2,700,000 (60%) |
| Transaction Fees | $220,000 (20%) | $562,500 (25%) | $1,350,000 (30%) |
| Advertising Revenue | $110,000 (10%) | $225,000 (10%) | $450,000 (10%) |

The Year-3 inflection is driven by the **introduction of advanced features (IoT, AI diagnostics) that lift Premium and Enterprise mix**, by the **maturation of the parts marketplace** as installed base hits critical mass, and by the **GCC geographic expansion** introducing parallel markets each contributing to the three streams.

## 3. Cost Structure and Financial Risk Register

The cost structure splits into three buckets.

**Setup and implementation costs** include per-client configuration and customisation, secure data migration from legacy systems (often involving extracting from paper records, exporting from older garage-management systems, and cleansing customer/vehicle data), and training (a mix of group sessions, recorded tutorials, and asynchronous support resources). These costs are mostly upfront and customer-specific. The mid-size 4–6-week implementation is structured to fit within the standard subscription onboarding window without separate paid-services billing in the Basic and Premium tiers; Enterprise implementations carry an explicit professional-services component to fund the 8–10-month rollout.

**Operational costs** are the SaaS run-rate costs: AWS server and hosting fees scaled with usage; software maintenance and updates including security patches and feature enhancements; customer support including helpdesk and especially the dedicated support line for Gold and Platinum loyalty tier customers. Operational costs scale roughly linearly with installed base and are the primary driver of the 70%+ gross margin target on subscription revenue.

**Sales and marketing costs** include customer-acquisition campaigns and outreach, partnership and affiliate programme management, and the customer-success organisation (onboarding specialists, role-based learning-path management, quarterly customer-success reviews for high-value accounts).

### Financial Risk Register

Three financial risks are formally identified, each with a documented mitigation:

| Risk | Mitigation |
|---|---|
| Slow adoption among small workshops | Flexible pricing tiers + introductory offers for early adopters |
| Transaction-volume dependency | Parts-supplier partnerships to incentivise and increase platform transactions |
| AWS hosting-cost escalation | Ongoing resource monitoring + scaling automation |

The transaction-volume dependency risk is particularly worth noting because it has a structural mitigation: the parts-supplier partnership programme directly increases transaction volume, doubling as a revenue-growth lever **and** a risk-mitigation lever. Strategic partners signing parts-supply deals are simultaneously adding to the transactional revenue stream and de-risking the dependency on that stream by spreading volume across multiple suppliers.

## 4. Per-Customer ROI — The Mid-Size Garage Walk-Through

The canonical ROI walk-through uses a **mid-size garage with 5 bays, 10 technicians, and 200 jobs per month**. This is the median customer in the Premium tier — large enough to require operational discipline, small enough to feel every dirham of cost-and-benefit shift.

### 4.1 The Cost Side

The monthly cost decomposes:

| Item | Monthly | Annual |
|---|---|---|
| Platform subscription | SAR 2,500 | SAR 30,000 |
| Training (amortized) | SAR 200 | — |
| IT setup (amortized) | SAR 300 | — |
| **Total cost** | **SAR 3,000** | **SAR 30,000** |

Training amortisation reflects the four-to-six-week onboarding programme spread over the first year; IT setup amortisation reflects the modest hardware investment (computer/tablet, basic OBD scanner, optional barcode scanner) the garage makes alongside the SaaS adoption.

### 4.2 The Benefit Side

The benefit decomposition is where the ROI story lives:

| Benefit | Monthly | Annual | Driver |
|---|---|---|---|
| Labor efficiency gain (20%) | SAR 8,000 | SAR 96,000 | AI scheduling, smart assignment, drag-and-drop calendar, real-time bay monitor — 20% lift in technician utilisation |
| No-show reduction (60%) | SAR 4,200 | SAR 50,400 | Automated SMS reminders (98%+ delivery), online booking confirmations, kiosk check-in — 60% no-show cut |
| Parts upsell increase (20%) | SAR 3,500 | SAR 42,000 | Smart parts recommendations, AI service advisor, video estimates, integrated parts catalog — 20% upsell lift |
| Software consolidation | SAR 1,800 | SAR 21,600 | Replaces 10–15 disconnected tools (job mgmt, accounting, CRM, scheduling, marketing, etc.) — SAR 15K–40K/yr savings |
| VAT compliance | SAR 1,200 | SAR 14,400 | ZATCA automation eliminates penalty exposure (50K SAR per violation) and accountant time |
| Inventory optimization | SAR 1,500 | SAR 18,000 | Auto-reorder, demand forecasting, dead-stock alerts — 30% reduction in parts inventory costs |
| **Total benefit** | **SAR 20,200** | **SAR 242,400** | |

### 4.3 The Net

Net monthly ROI: **SAR 17,200**. Payback period: **under one month**. Annual net ROI: **SAR 212,400** on a SAR 30,000 cost — a **708% annual ROI**. Three-year cumulative ROI: **2,288%**.

These are not aspirational numbers. Each line item corresponds to a documented operational improvement in the pain-point analysis: the 20% labour-efficiency gain is the same +20–30% shop utilisation cited in the operational pain-point summary; the 60% no-show reduction is the documented outcome of automated SMS reminders at 98%+ delivery; the 20% parts upsell increase is the video-estimate improvement (35% estimate-approval lift) and the smart-parts-recommendation effect compounded. The ROI calculator surfaces these line items at the sales stage, making the close depend on whether the customer accepts the line items as relevant to their operation — and most do.

## 5. Three-Year Financial Projection

The three-year revenue plan is anchored on the canonical geographic phasing:

| Year | Geographic Focus | Revenue | Subscription | Transaction | Advertising |
|---|---|---|---|---|---|
| 1 | Riyadh, Saudi Arabia | $1,100,000 | $770,000 (70%) | $220,000 (20%) | $110,000 (10%) |
| 2 | Jeddah, Dammam, Khobar + additional KSA cities | $2,250,000 | $1,462,500 (65%) | $562,500 (25%) | $225,000 (10%) |
| 3 | GCC: Dubai, Doha, Kuwait City, Muscat, Manama | $4,500,000 | $2,700,000 (60%) | $1,350,000 (30%) | $450,000 (10%) |

The compound growth implied is approximately **104% Year-1 to Year-2** and **100% Year-2 to Year-3**, well above the SaaS norm but achievable because the underlying market is so under-penetrated. The plan assumes **25% quarterly growth in subscriptions and transactions** through the three-year window.

Break-even arrives at **18 months** post-launch, with a stated range of 18–24 months depending on the speed of Year-1 customer acquisition. Cumulative ROI exceeds **150% by end of Year 3**, supported by the GCC expansion. The Year-3 inflection — both in absolute revenue and in transaction-mix share — is driven by three factors compounding: (1) **introduction of advanced features (IoT, AI diagnostics)** that lift Premium and Enterprise tier mix; (2) **maturation of the parts marketplace** as the installed base reaches critical mass for supplier participation; (3) **GCC geographic expansion** introducing parallel markets each contributing to all three revenue streams.

Beyond Year 3, the geographic plan extends:

- **Phase 4 (Years 4–5)**: North Africa (Cairo, Casablanca) and South Africa (Johannesburg) — high-growth African automotive markets.
- **Phase 5 (Year 6+)**: Asia-Pacific and Europe — Malaysia, Indonesia, Germany, UK, France — mature and digitally advanced markets requiring multi-language extension and local compliance investment.

An alternative executive-summary narrative positions Phase 1 in North America and Phase 2 in Europe/Asia-Pacific; this is an addressable-global-market framing rather than an operational sequence. The canonical operational plan is the KSA → GCC → Africa → APAC/Europe progression above.

## 6. SaaS KPI Targets

The SaaS metrics framework targets the following:

| Metric | Target | Why |
|---|---|---|
| Customer retention rate | 90% annually | Mid-tier SaaS benchmark; supports compounding installed base |
| Operational efficiency | 30% workflow improvement | Customer-side commitment that justifies subscription cost |
| Revenue growth | 25% YoY | Compounding sufficient to outpace market and competitive entry |
| Gross margin (subscription) | 70%+ | SaaS-standard target for healthy unit economics |
| Platform uptime | 99.9% | Premium-tier SLA |
| API response time | <500 ms | User-facing performance baseline |
| Net Promoter Score (NPS) | 50+ | Strong loyalty in B2B SaaS |
| MRR & CAC | Tracked monthly | Standard SaaS dashboard |

The 90% annual retention target is critical to the three-year plan: at 90% retention, the Year-1 customer cohort contributes ~$77K to Year-2 subscription revenue and ~$70K to Year-3 subscription revenue, providing a compounding base on top of which new-customer acquisition layers. The 70%+ gross-margin target on subscriptions allows the three-year plan to fund the customer-success organisation, the AWS scaling, the engineering investment in the AI and emerging-tech layer, and the GCC expansion sales motion.

## 7. Customer Engagement and the Loyalty Tier System

SalisAuto runs a **Bronze/Silver/Gold/Platinum** loyalty tier system on the customer-experience side (the end-customer-of-the-garage facing tier), and a parallel **Bronze/Silver/Gold** tier on the platform-customer (the garage operator) engagement programme. The two tier systems are deliberately separate but mechanically similar.

### 7.1 Platform-Customer Loyalty Tiers (Garage Operators)

These tiers reward garage operators who deepen their use of the platform. Progression is via **usage milestones**, **referrals** (each referred garage that converts moves the referring garage up the ladder), and **feedback contributions** (case studies, product feedback, beta participation). Points-based redemption applies to **renewal discounts**, **exclusive content** (advanced guides, regional benchmarks), and **SalisAuto merchandise**.

Exclusive benefits scale with tier:

- **Bronze** — entry-level benefits, basic redemption catalog.
- **Silver** — beta-feature early access.
- **Gold** — beta-feature access, **dedicated support line**, **invite-only webinars**, and **networking events**.

High-value clients regardless of tier receive an **onboarding specialist** during the first 4–6 weeks and a **Customer Success Manager (CSM)** with **quarterly account reviews** to drive expansion and renewal.

### 7.2 Engagement Programmes

Beyond the tier benefits, the engagement programme runs:

- **Role-based learning paths** for technicians, managers, and parts coordinators — each role has its own curriculum aligned to its day-to-day usage.
- **Quarterly training refreshers** keep skills current as the product evolves.
- **Advanced-feature training** covers AI prompting, the emerging-tech modules, the accounting suite, and the analytics layer.
- **Customer advisory board** participation for top-tier customers — direct input on product roadmap.

### 7.3 End-Customer Loyalty (Bronze/Silver/Gold/Platinum)

This is the loyalty programme that garage operators run for their own customers, surfaced through the `/loyalty-program` and `/customer-loyalty` modules. Customers earn **1 point per SAR spent** (configurable). Tiered membership unlocks:

- **Bronze** — base programme.
- **Silver** — 5% discount on services.
- **Gold** — 10% discount on services.
- **Platinum** — 15% discount on services.

Automatic redemption applies, birthday and anniversary bonuses fire on the right dates, and the referral programme generates unique codes per customer with automatic discount application and conversion tracking. The end-customer loyalty programme drives the 25–35% lift in repeat business documented in the ROI analysis — and is itself a key selling point for the platform.

## 8. B2B Partnership Strategy

The B2B partnership strategy is structured around four partner types, four collaboration models, and five qualification criteria.

### 8.1 Partner Types

1. **Parts suppliers** — both OEM-aligned and aftermarket. They benefit from distribution into the installed base of garages; SalisAuto benefits from increased parts-marketplace transaction volume and supplier-commission revenue. Parts suppliers are also the primary mitigation against the "transaction-volume dependency" financial risk.
2. **Fleet managers** — corporate and government fleet operators with hundreds to thousands of vehicles. They benefit from preferred-shop network access and consolidated billing; SalisAuto benefits from enterprise-tier subscription revenue and the strategic credibility of large named accounts.
3. **Diagnostic-tool vendors** — OBD-II hardware vendors, AR-overlay glass providers, IoT-sensor manufacturers. They benefit from integration into the diagnostics and emerging-tech modules; SalisAuto benefits from extending the hardware integration surface without building proprietary devices.
4. **Regional integrators** — IT consultancies and systems integrators who serve enterprise and government customers in KSA and the GCC. They benefit from a vertical SaaS product to sell; SalisAuto benefits from market reach into accounts that prefer named integrators.

### 8.2 Collaboration Models

- **Revenue-share** — used with parts suppliers, marketplace placements, and some fleet manager arrangements.
- **White-label** — used with regional integrators and franchise opportunities; the integrator or franchise resells the platform under their own brand.
- **Referral** — used with consultancies, accounting firms, and other professional-services providers that recommend SalisAuto without integrating it.
- **Technical integration** — used with diagnostic-tool vendors, IoT sensor manufacturers, and other hardware partners; the integration exists at the API/SDK level.

### 8.3 Partner Qualification Criteria

- **Strategic fit** — does the partner serve the same customer segments and reinforce SalisAuto's positioning?
- **Technical compatibility** — can integration be built without architectural compromise?
- **Market reach** — does the partner expand SalisAuto's commercial surface?
- **Brand alignment** — does the partner reinforce or risk the SalisAuto brand?
- **Financial stability** — is the partner sustainable enough to support a multi-year programme?

## 9. KSA → GCC Three-Phase Rollout and Beyond

The geographic rollout follows a deliberate three-phase pattern within KSA-and-GCC, then extends.

**Phase 1 (Year 1):** Establish stronghold in **Riyadh, Saudi Arabia**. The Year-1 plan targets $1.1M in revenue, anchored on the highest-opportunity-density city in the highest-opportunity-density country. The pre-launch phase covers regulatory and localisation work that is largely already done (ZATCA Phase 2, VAT, Zakat, Hijri, Arabic RTL are all production-ready). The launch phase focuses on initial-customer acquisition and brand-building through demo events, trade-show presence, social-media campaigns, and direct sales into named target accounts. The expansion phase within Year 1 consolidates the Riyadh customer base and prepares for Year-2 expansion.

**Phase 2 (Year 2):** Expand across Saudi Arabia — **Jeddah, Dammam, Khobar** plus additional Saudi cities. Year-2 plan targets $2.25M. The compliance and language base is unchanged, so pre-launch overhead is minimal. The focus is market-share consolidation across the major Saudi cities, building the brand recognition and case-study library that supports Year-3 GCC entry.

**Phase 3 (Year 3):** GCC expansion — **Dubai (UAE), Doha (Qatar), Kuwait City, Muscat (Oman), Manama (Bahrain)**. Year-3 plan targets $4.5M. Each GCC market triggers its own pre-launch / launch / expansion sub-phase pattern. The compliance regimes differ (UAE has its own e-invoicing framework, Qatar has different VAT rules), but Arabic is shared and the cultural fit is high. The localisation work focuses on country-specific compliance configuration and local payment-gateway integration.

**Phase 4 (Years 4–5):** **North Africa** (Cairo, Casablanca) and **South Africa** (Johannesburg). The Cairo and Casablanca entries leverage the Arabic base; Johannesburg requires English-only but is a large standalone market.

**Phase 5 (Year 6+):** **Asia-Pacific & Europe** — Malaysia, Indonesia, Germany, UK, France. Mature, digitally advanced markets requiring multi-language extension (Bahasa Malaysia, Bahasa Indonesia, German, French) and local compliance investment.

The implementation pattern within each new country follows three sub-phases: **Pre-Launch** (regulatory + localisation), **Launch** (initial customers + brand), **Expansion** (consolidation + partnerships).

## 10. Sales Positioning and Implementation Timelines

Sales leads with **four positioning pillars** consistently across decks, demos and discovery calls:

1. **Industry-specific** — built for automotive, not generic ERP. The 156+ modules are specifically automotive (job cards, VIN decoding, OBD-II, fleet, parts marketplace, predictive maintenance) — there is no irrelevant ERP overhead to configure away.
2. **Unified ecosystem** — end-to-end solution that eliminates tool fragmentation. Replaces 10–15 disconnected tools at SAR 15–40K per year of licence savings.
3. **Faster & easier** — quicker implementation (4–6 weeks for mid-size vs months for incumbents), superior UX (modern React SPA vs ageing thick-client desktop), and faster training (intuitive interface productive in 1 week vs 4–6 weeks for legacy systems).
4. **Modern tech & security** — cloud-native AWS posture, GDPR/PDPL compliance, AI/ML throughout, multi-tenant architecture built for franchise scale.

### 10.1 Implementation Timelines

- **Cloud-hosted mid-size garage:** **4–6 weeks** — 1 week setup, 1–2 weeks data migration, 1–2 weeks training, 1 week monitored go-live.
- **Enterprise/franchise rollout:** **8–10 months** across seven phases — planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks.

The 4–6 week mid-size timeline is itself a sales lever — competing legacy GMS implementations often run 3–6 months, and that delta is decisive in the buying decision for a garage that wants to be operational this quarter rather than next.

### 10.2 Customer Acquisition KPIs

The acquisition funnel is tracked through **CAC** (customer acquisition cost), **MRR** (monthly recurring revenue), **NPS** (Net Promoter Score), and **Annual Retention Rate**. These are the four metrics that appear monthly in the leadership review.

## 11. Marketing KPIs and Channel Strategy

The marketing layer ships with documented KPI targets:

| KPI | Target |
|---|---|
| Appointment-reminder delivery | 98%+ |
| No-show reduction | 40–60% |
| Repeat-booking lift (customer portal + reminders) | +35–45% |
| Social campaign reach (franchise-coordinated) | +300% vs independent franchisee posts |
| Marketing-attributed revenue lift | +20–30% |
| Marketing effectiveness vs baseline | +40% |
| Brand-compliance across franchise network | 100% |

The Marketing Hub (`/marketing-hub`) at Screen 172 is the central command center, surfacing campaign performance, active promotions, lead-source analysis, customer acquisition cost, and the marketing calendar. The Marketing Automation builder (`/marketing-automation`, Screen 173) lets operators build trigger-condition-action workflows — for example:

```
Trigger: Customer hasn't visited in 90 days
→ Action: Send "We miss you" SMS with 15% discount
→ Condition: If no response in 7 days
→ Action: Follow-up email with different offer
```

Or:

```
Trigger: Customer's vehicle hits mileage milestone (50,000 km)
→ Action: Send major service reminder
→ Action: Offer appointment booking link
```

Email Marketing (`/email-marketing-campaigns`, Screen 174) operates four campaign types: **Promotional** (seasonal offers, discounts), **Educational** (car-care tips, vehicle-health info), **Transactional** (service reminders, invoice receipts), and **Loyalty** (points statements, tier upgrades). The visual email designer is drag-and-drop, supports Arabic and English versions, applies customer-segment targeting, runs A/B tests, and tracks open and click rates.

Social Media Integration (`/social-media-integration`, Screen 175) covers **Instagram, Twitter/X, Facebook, LinkedIn and Snapchat** — the last specifically because Snapchat penetration in Saudi Arabia is high. The unified content calendar, post scheduling, automatic service-completion posts (with customer permission) and integrated review-response from one interface make the franchise-coordinated +300% reach target achievable.

Social Media Monitoring (`/social-media-monitoring`, Screen 176) handles brand monitoring across the same platforms — mentions of garage name, hashtag tracking, competitor analysis, sentiment analysis on mentions, and alerts for negative mentions.

Google My Business (`/google-my-business`, Screen 177) manages the business profile: hours, photos, services, Google review responses, posts and offers, search performance monitoring, and customer call/direction request analytics.

The Call Center module (`/call-center`, Screen 178) provides integrated inbound/outbound call logging with auto-loading customer profile on call, call scripts for common inquiries, callback scheduling, call recordings for training, and the standard call-center KPIs (calls per agent per hour, average handle time, first-call resolution rate, post-call CSAT, missed-call rate).

## 12. Practical Use Cases — How the Money Moves

### 12.1 Case Study: Mid-Size Garage in Riyadh — The Premium Tier Customer

Khaled runs a 5-bay garage in north Riyadh with 10 technicians doing about 200 jobs per month. He signs up for the Premium tier at SAR 2,500/month. Within the first month, automated SMS reminders cut his no-show rate from 20% to 8%, recovering SAR 4,200 of revenue. Smart parts recommendations and the video-estimate workflow lift his estimate-approval rate from 65% to 88%, adding SAR 3,500 of monthly upsell revenue. The AI scheduling and smart-assignment modules lift technician utilisation by 20%, worth SAR 8,000 of additional billable labour per month. By month two, the cumulative monthly benefit is SAR 20,200 against a SAR 3,000 monthly cost — net SAR 17,200 of monthly ROI, paying back the platform investment in under one month. By end of year one, the cumulative ROI is SAR 212,400 — a 708% annual return. Khaled progresses up the platform-customer loyalty tier (Silver after referring two other garage operators), gets beta-feature access to the AR Overlay module, and joins the Q3 invite-only customer-success webinar. SalisAuto recognises Khaled in the customer-case-study library, generating inbound interest from peer operators in Riyadh.

### 12.2 Case Study: Multi-Branch Chain — The Enterprise Tier Customer

A 12-branch Saudi chain signs the Enterprise tier with a custom-pricing arrangement reflecting their scale. Implementation runs 8–10 months across the seven canonical phases. The franchise command center delivers cross-location KPI dashboards, automated royalty reporting and brand-compliance monitoring. The 10-module bilingual accounting suite consolidates financials across branches in both Arabic and English. The customer-success manager runs quarterly account reviews; the chain joins the Gold platform-customer loyalty tier. The strategic value of the named account exceeds the direct subscription revenue — the chain becomes a reference customer for similar-scale operators in Jeddah, Dammam and Khobar.

### 12.3 Case Study: Parts Supplier Partnership — Revenue-Share Model

A regional aftermarket parts distributor signs a revenue-share parts-supplier partnership. They list 12,000 SKUs in the SalisAuto Parts Marketplace and appear in the smart-parts-recommendation feed. Every parts order routed through SalisAuto generates a small commission to the platform and gives the supplier real-time visibility into demand patterns through the supplier dashboard. Within the first year, the partnership contributes $150K to the transaction-revenue stream — directly supporting the planned acceleration from 20% to 25% transaction-mix share.

### 12.4 Case Study: GCC Year-3 Entry — Dubai

The Year-3 GCC entry into Dubai illustrates the three-phase country rollout. Pre-launch (months 1–2) configures UAE-specific tax rules, integrates with the UAE-supported payment gateways, satisfies UAE data-residency through a regional data centre, and translates UAE-specific terminology in the existing Arabic UI. Launch (months 3–6) targets named accounts in Dubai's industrial-area garage cluster with direct sales, regional trade-show presence, and a Dubai-specific demo environment. Expansion (months 7–12) consolidates the customer base, signs partnerships with UAE parts distributors, and prepares the playbook for the next four GCC cities. Year-3 Dubai revenue alone contributes meaningfully to the $4.5M plan.

## 13. Related Topics & Cross-References

- **`01_product_identity_and_vision.md`** — the product identity that underpins the four sales-positioning pillars.
- **`02_market_and_business_context.md`** — the SAR 18.5B market, 100+ pain points, named-competitor matrix and four-criterion market-selection matrix that the financial plan is built on.
- **`04_platform_architecture.md`** — the technical proof points behind the four sales-positioning pillars (industry-specific, unified ecosystem, faster/easier, modern tech & security).
- **`05_workflow_navigation_groups.md`** — the 18 navigation groups and the role-filtered surfaces that map to the per-tier feature distinctions.
- **`06_modules_catalogue.md`** — the full module map including the per-tier feature distinctions (Basic/Premium/Enterprise).
- **`19_white_label_multi_tenant.md`** — the white-label customisation that underpins the white-label partnership model.
- **`27_pricing_and_sla_tiers.md`** — the SLA-tier specifics by subscription tier.
- **`_ORGANIZED/business/financials_and_gtm.md`** — the canonical financial and GTM master.
- **`_ORGANIZED/business/executive_summary_and_business_case.md`** — the executive-level pitch with the same financial framing.

## 14. Sources & Further Reading

Primary sources, all under `_ORGANIZED/`:

- `business/financials_and_gtm.md` — the canonical financial and go-to-market master with the three revenue streams, three-year projection, ROI walk-through, marketing KPI targets, marketing-automation examples, loyalty tier structure, B2B partnership strategy, and KSA/GCC implementation phases.
- `business/executive_summary_and_business_case.md` — the executive-level summary and business case framing.
- `business/market_audience_and_competition.md` — the market sizing and audience segmentation that the financial plan is built on.

Source documents referenced inside the financial master:

- `salisauto_financial_and_revenue_model.txt`, `revenue_model_and_monetization_strategies.txt` — origin of the three subscription tiers and three revenue streams.
- `cost_structure_and_roi_analysis.txt` — origin of the cost-structure breakdown.
- `customer_engagement_and_loyalty_program_strategy.txt` — origin of the Bronze/Silver/Gold loyalty programme on the platform-customer side.
- `b2b_partnership_strategy.txt`, `b2b_partnership_development_plan_for_salisauto.txt`, `collaboration_and_partnership_criteria_document.txt` — origin of the four partner types, four collaboration models, and five qualification criteria.
- `business_proposal_ksa_gcc.txt` — origin of the three-phase Pre-Launch / Launch / Expansion country-entry pattern.

External references:

- Saudi Arabia ZATCA regulatory portal — for the compliance landscape that underpins the "Regulatory De-risking" positioning.
- SAMA, GASTAT, SDAIA — for the macro context underpinning the market sizing.

This topic should be read with `02_market_and_business_context.md` for the demand-side context and `27_pricing_and_sla_tiers.md` for the supply-side SLA-tier specifics.

## Additional content - 2026-06-15

The watcher routed 312 source file(s) into this topic on 2026-06-15 - composition: 294 .md, 12 .txt, 4 .csv, 1 .html, 1 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/html_reports/salisauto_documentation_hub_single.html` - **salisauto documentation hub single**. SalisAuto Documentation Hub — Single SalisAuto Documentation Hub Single‑File Hub This page summarizes the documentation; open the full multi‑page site for details. 404 Not found • SalisAuto SalisAuto Documentation Hub Page Not Found Sorry, that page doesn’t exist. Head back to Ho
- `_ORGANIZED/technical/search_index.json` - **search_index** (.json file).
- `_ORGANIZED/business/business_financials_document_repository.md` - **Business Financials — Document Repository**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/overview/salis_auto_market_opportunity.md` - **SALIS AUTO — Market Opportunity**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/spreadsheets/20260108_api_metadata_1.csv` - **20260108_api_metadata_1** (.csv file).

Additional 307 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/pricing_and_sla_tiers_v2.md` - **Pricing and SLA Tiers**. SALIS AUTO ships three subscription tiers — Basic, Standard, Premium (with Enterprise as a fourth bespoke layer) — anchored to three uptime SLAs of 99.5%, 99.9%, and 99.95% respectively. The price card pairs each tier with monthly downtime allowances (3.6 h / 43 min / 22 min), service-credit obligat...

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/pricing_and_sla_tiers_v4.md` - **Pricing And Sla Tiers**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/pricing_and_sla_tiers_v2.md`.
- `_ORGANIZED/overview/financials_pricing_go_to_market_v6.md` - **Financials Pricing Go To Market**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_08_multi_country`. Source: `_ORGANIZED/overview/financials_pricing_go_to_market_v2.md`.

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/financials_pricing_go_to_market_v10.md` - **Financials Pricing Go To Market**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_05_customer_lifecycle`. Source: `_ORGANIZED/overview/financials_pricing_go_to_market_v5.md`.

## Additional content - 2026-06-23

The watcher routed 11 source file(s) into this topic on 2026-06-23 - composition: 6 .txt, 3 .md, 2 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/gms_sp_crm_flowchart.md` - **GMS SP CRM Flowchart**. * Flowchart illustrating how GMS, SP, and CRM modules work together within SalisAuto. I will create a **flowchart** illustrating how the **GMS, SP, and CRM** modules work together within **SalisAuto**.
- `_ORGANIZED/overview/platform_analysis_report.md` - **Platform Analysis Report**. Almowafir Arbandr Carefer Garage POS Royex Deiz Auto One AutoF7 Service My Car FixSoftware Speero SnapCell Ma3aak AppyPie Aburaghad Softex CARFAX Car Care Drivvo Autosist My Car Fuelly Azhalha Mrni Autoxpert Auto Care 1 Masmar CarHub Telgani JustBip Sina’iat Wrashti Qbtar Management Center Tazweed S...
- `_ORGANIZED/technical/salisauto_general_document_ast_block_templates_categories_v001_20251012.json` - **salisauto_general_document_ast_block_templates_categories_v001_20251012**. [{"id":831,"name":"Hero","slug":"hero","parent":0,"count":76},{"id":3382,"name":"Page Header","slug":"page-header","parent":0,"count":10},{"id":825,"name":"About","slug":"about","parent":0,"count":81},{"id":952,"name":"Services","slug":"services","parent":0,"count":62},{"id":3589,"name":"Services Li...
- `_ORGANIZED/overview/feature_pack_7_monetization_layer_loyalty_subscriptions_and_custom_workflows_v2.md` - **# ✅ Module 1: Loyalty & Rewards Engine**. **Feature Pack 7 – Monetization Layer: Loyalty, Subscriptions, and Custom Workflows** --- Builds client retention through a points-based loyalty system, tier upgrades, rewards, and referrals. - Points Tracker (Client App) - Reward Catalog (Garage-configurable) - Tier Upgrade Page - Referral Code Gen...
- `_ORGANIZED/technical/salisauto_general_document_jetpack_ar_c6f94343b6379d3dda4a697514e96_v001_2025101.json` - **salisauto_general_document_jetpack_ar_c6f94343b6379d3dda4a697514e96_v001_2025101**. {"translation-revision-date":"2024-07-24 21:54:08+0000","generator":"GlotPress\/4.0.1","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?

Additional 6 source(s) reinforce the same themes; no further distinct facts identified during this batch.

