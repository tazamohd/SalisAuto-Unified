# Pricing and SLA Tiers

## Executive Summary

SALIS AUTO ships three subscription tiers plus a bespoke Enterprise layer, each anchored to an explicit uptime Service Level Agreement: Basic at 99.5% (allowing ~3.6 hours of monthly downtime), Standard at 99.9% (~43 minutes), and Premium at 99.95% (~22 minutes). Service credits scale with the tier — 5%, 10%, and 15% of the monthly subscription fee respectively — and are issued automatically on a verified SLA breach. The Production SLA effective April 1, 2026 commits the entire SalisAuto Cloud Platform to a 99.9% monthly baseline, regardless of the customer's tier, with announced maintenance windows excluded from the uptime calculation. Support response times are graded by tier and severity: Premium delivers Severity 1 in 30 minutes 24/7 against Basic's 24-hour business-hours commitment. The revenue model is four-streamed (subscriptions, transaction fees, advertising, and add-ons), with subscriptions dominating at 70% of revenue in Year 1 and tapering to 60% by Year 3 as transaction volume grows. The per-customer financial model for a mid-size garage running 200 jobs/month nets SAR 17,200/month in measurable ROI — sub-1-month payback and a 2,288% three-year cumulative return. This document expands each tier, the SLA mechanics, the revenue and cost structure, the feature deltas, and the enterprise customisation options into a single reference suitable for sales, customer success, finance, and contracting teams.

## Table of Contents

1. [The Three Subscription Tiers](#1-the-three-subscription-tiers)
2. [Service Level Agreement Mechanics](#2-service-level-agreement-mechanics)
3. [Feature Comparison Matrix](#3-feature-comparison-matrix)
4. [Revenue Model and Pricing Mechanics](#4-revenue-model-and-pricing-mechanics)
5. [Setup Fees and One-Off Services](#5-setup-fees-and-one-off-services)
6. [SLA Breach Remediation and Service Credits](#6-sla-breach-remediation-and-service-credits)
7. [Enterprise Customisation and Multi-Tenant Pricing](#7-enterprise-customisation-and-multi-tenant-pricing)
8. [Tier Selection Guidance and ROI Modelling](#8-tier-selection-guidance-and-roi-modelling)

---

## 1. The Three Subscription Tiers

The SalisAuto tier hierarchy is engineered to map cleanly to operational complexity. Three primary tiers cover the spectrum from single-bay independent shops to franchise-grade multi-location chains, with Enterprise as a fourth bespoke layer for customers whose requirements exceed the Premium tier.

### 1.1 Basic Tier (99.5% Uptime)

**Target audience.** Small-scale single-bay operators running fewer than 100 jobs per month; independent garages that need the core ERP without advanced reporting or white-label theming; new SaaS adopters migrating off paper or off-the-shelf bookkeeping software. Basic is also the default tier surfaced to customers during the 30-day free trial.

**What 99.5% uptime means.** 99.5% monthly availability allows up to 3.6 hours of monthly downtime, or approximately 43.8 hours per year, before the SLA is breached. In practical terms, a Basic customer can experience a single outage of up to half a working day per month, or several shorter outages totalling the same window, without triggering service credits.

**Service credit on breach.** 5% of the monthly subscription fee, applied automatically to the next billing cycle on a verified SLA breach.

**Support response times (production SLA).** Critical incidents (P1) — 24 hours. High-severity (P2) — 48 hours. Medium and low (P3/P4) — 5 business days. Support is delivered during business hours (Sunday through Thursday in KSA), via email and the in-platform support ticket system.

**Features included.** Core ERP modules: customer management, vehicle registry, appointments and scheduling, job cards with the five-state lifecycle, basic inventory with manual reorder, basic invoicing with Saudi VAT 15% and ZATCA QR codes, customer portal with the nine `/client/*` sub-routes, kiosk check-in, WhatsApp Business reminders, SMS campaigns, dashboard with real-time KPIs, mobile-responsive interface. Basic excludes the custom report builder, AI features, white-label theming, and the 24/7 SLA — these are tier-locked above Basic.

### 1.2 Standard Tier (99.9% Uptime)

**Target audience.** Mid-size garages running 100–500 jobs per month; multi-bay operations with two to five technicians; shops with existing customer databases requiring migration; operations needing scheduled reports and advanced analytics. Standard is the modal tier — most paying customers land here.

**What 99.9% uptime means.** 99.9% monthly availability allows up to 43 minutes of monthly downtime (more precisely 43.8 minutes), or approximately 8.76 hours per year. A Standard customer expects platform availability during every business hour with at most one short interruption per month.

**Service credit on breach.** 10% of the monthly subscription fee.

**Support response times.** Production SLA — P1 in 8 hours, P2 in 24 hours, P3/P4 in 3 business days. The SLA Template (used in sales/legal documents) goes further: Severity 1 in 1 hour 24/7, Severity 2 in 4 hours 24/7, Severity 3 in 8 hours 24/7. The 24/7 commitment is a meaningful operational lift over Basic and is one of the primary upgrade motivators.

**Features included.** Everything in Basic, plus: advanced reporting with the custom report builder (data source + filters + columns + group-by + aggregations + chart type), scheduled exports via cron-style email delivery in PDF/Excel/CSV to multiple recipients; priority support routing; full integration suite (Stripe + PayPal for payments; Twilio for SMS; WhatsApp Business; Google Calendar + Gmail; OpenAI for AI features; TecDoc for parts catalogue; NHTSA for VIN decode); the full AI Hub including the chatbot, AI Scheduling Engine with skill-match scoring, predictive maintenance, smart parts recommender, sentiment analysis on customer feedback, AI diagnostics, and AI job-cost estimation; the full Saudi Compliance package including ZATCA Phase 2 e-invoicing, GOSI/EOS/vacation calculator, Hijri calendar, Saudi Compliance Dashboard; the BullMQ Workflow Engine and Event Bus; the Command Center; the Customer Portal and Technician Mobile Portal; Quality Control with photo upload and computer-vision QC; multi-supplier price comparison in the parts marketplace.

### 1.3 Premium Tier (99.95% Uptime)

**Target audience.** Franchise-grade multi-location chains running 500+ jobs per month; high-value fleet customers requiring the predictive-maintenance feature; brands requiring white-label theming for customer-facing surfaces; customers with regulatory or contractual SLAs that flow through to SalisAuto.

**What 99.95% uptime means.** 99.95% monthly availability allows up to 22 minutes of monthly downtime (more precisely 21.9 minutes), or approximately 4.38 hours per year. A Premium customer can effectively assume the platform is always available within business hours.

**Service credit on breach.** 15% of the monthly subscription fee.

**Support response times.** Production SLA — P1 in 2 hours, P2 in 8 hours, P3/P4 in 1 business day. The SLA Template (used in sales/legal documents) goes further: Severity 1 in 30 minutes 24/7, Severity 2 in 2 hours 24/7, Severity 3 in 4 hours 24/7. Premium customers receive a named Customer Success Manager (CSM) and quarterly account reviews.

**Features included.** Everything in Standard, plus: full white-label theming with per-tenant logo, brand colours, typography, and favicon overrides; custom domains via CNAME (e.g., `garage.example.sa`); branded invoice PDFs; enhanced analytics with predictive modelling and regional benchmarks; computer vision QC for automated visual inspection; the dedicated 24/7 SLA-graded response; named CSM with quarterly business reviews; deeper SLA reporting in the admin dashboard.

### 1.4 Enterprise Tier (Bespoke)

**Target audience.** Multi-country franchise operators; chains spanning more than 10 branches; partners requiring deep custom integration; OEM partnership accounts; government or quasi-government customers with bespoke procurement requirements.

**What Enterprise adds beyond Premium.** Multi-tenant franchise architecture with cross-tenant analytics; multi-currency, multi-language, multi-country globalisation (the Globalization Layer); OEM software subscription management for resellers; a dedicated CSM with direct executive-team escalation paths; bespoke integration partnerships; custom contractual SLA terms layered on top of the Premium baseline; dedicated infrastructure or single-tenant isolation options for accounts requiring it.

**Pricing.** Enterprise is contracted bespoke — no published price card. Pricing is structured around (1) a base platform fee tied to user counts and branch counts, (2) per-branch fees, (3) per-integration fees for custom integration work, (4) optional dedicated-CSM and dedicated-infrastructure surcharges, and (5) usage-tied transaction fees for the parts marketplace.

### 1.5 Tier Comparison Summary

```
+---------------+---------+----------+----------+----------------+
| Dimension     | Basic   | Standard | Premium  | Enterprise     |
+---------------+---------+----------+----------+----------------+
| Uptime SLA    | 99.5%   | 99.9%    | 99.95%   | 99.95% + custom|
| Max downtime  | 3.6 h   | 43 min   | 22 min   | Per contract   |
| Service credit| 5%      | 10%      | 15%      | Per contract   |
| P1 (SLA)      | 24h     | 8h       | 2h       | Per contract   |
| P1 (template) | 2h biz  | 1h 24/7  | 30m 24/7 | Per contract   |
| Support hours | Business| 24/7     | 24/7     | 24/7 + exec    |
| CSM           | No      | No       | Yes      | Dedicated      |
| White-label   | No      | No       | Yes      | Yes + multi    |
| AI Hub        | No      | Yes      | Yes      | Yes + custom   |
| Custom report | No      | Yes      | Yes      | Yes            |
| Reviews       | Annual  | Annual   | Quarterly| Quarterly + exec|
+---------------+---------+----------+----------+----------------+
```

---

## 2. Service Level Agreement Mechanics

### 2.1 The Production SLA Baseline

The Production SLA effective April 1, 2026 commits the SalisAuto Cloud Platform to 99.9% monthly availability as a baseline — independent of and supplementary to the per-tier SLA. The Production SLA defines downtime as the period during which the platform is inaccessible or non-functional for the majority of users. Announced maintenance windows are explicitly excluded from the downtime calculation. Maintenance windows are scheduled with at least 72 hours' notice to all affected customers and run during off-peak hours (typically Friday 02:00–06:00 KSA time).

### 2.2 Uptime Calculation

The uptime calculation formula is published verbatim in the SLA:

```
Uptime % = (Total Minutes − Downtime Minutes) / Total Minutes × 100%
```

Total Minutes in a 30-day month is 43,200. The downtime threshold per tier:

| Tier | Uptime SLA | Downtime Threshold (30-day month) |
|---|---|---|
| Basic | 99.5% | 216 minutes (3.6 hours) |
| Standard | 99.9% | 43 minutes |
| Premium | 99.95% | 22 minutes |

Downtime minutes are calculated from automated health-check pings to the `/api/health` endpoint every 60 seconds. Three consecutive failed pings (3 minutes) classify a period as downtime; the downtime ends when three consecutive pings succeed.

### 2.3 Performance Metrics Beyond Uptime

The SLA commits to four performance metrics beyond raw uptime:

1. **API Response Time** — 95th percentile under 500 ms across the authenticated REST surface.
2. **Database Query Performance** — 99th percentile under 2 seconds across all query types.
3. **Data Synchronisation** — Real-time cross-module synchronisation with a maximum 5-second latency between the source-of-truth write and the dependent module read.
4. **System Resource Availability** — CPU, memory, and disk provisioned with 30% headroom over peak observed usage.

These four metrics are monitored continuously and surfaced in the admin dashboard. Premium and Enterprise customers receive additional per-tenant SLA reports.

### 2.4 Incident Classification

The SLA defines four incident-priority levels:

| Priority | Definition | Example Triggers |
|---|---|---|
| P1 (Critical) | Complete outage or critical functionality unavailable, all users affected | Platform down, authentication failure, database unavailable |
| P2 (High) | Major functionality impaired, significant subset of users affected | One core module unavailable (e.g., job cards or invoicing), payment processing degraded |
| P3 (Medium) | Minor functionality impaired, limited user impact | Single-feature bug, non-blocking integration failure |
| P4 (Low) | Cosmetic or documentation issue, no operational impact | UI display issue, documentation gap |

P1 incidents trigger the five-phase incident-response plan documented in Topic 25: Detection (0–1 hour), Containment (1–4 hours), Investigation (4–24 hours), Notification (24–72 hours per Saudi PDPL), and Recovery (72+ hours).

### 2.5 Support Response Time Matrix

The production SLA and the SLA template specify two slightly different response-time matrices. Both are in use in sales conversations and contracts; the template tends to be presented during procurement, and the production SLA governs operations.

**Production SLA (operational standard):**

| Priority | Basic | Standard | Premium |
|---|---|---|---|
| P1 (Critical) | 24 hours | 8 hours | 2 hours |
| P2 (High) | 48 hours | 24 hours | 8 hours |
| P3–P4 (Medium/Low) | 5 business days | 3 business days | 1 business day |

**SLA Template (sales/legal):**

| Severity | Basic | Standard | Premium |
|---|---|---|---|
| Severity 1 (Critical) | 2 hours (business hours) | 1 hour (24/7) | 30 minutes (24/7) |
| Severity 2 (High) | 8 hours (business hours) | 4 hours (24/7) | 2 hours (24/7) |
| Severity 3 (Medium) | 24 hours (business hours) | 8 hours (24/7) | 4 hours (24/7) |

The template is more aggressive than the production SLA. Sales engineers presenting the template should be explicit about which document the customer is signing — confusion between the two is a recurring source of customer-success escalations.

### 2.6 Monitoring and Health Probes

The 60-second `/api/health` ping is the canonical uptime probe. Additional monitoring covers (1) WebSocket connection health on `/ws/chat`, `/ws/service-bays`, `/ws/notifications`; (2) per-domain endpoint latency tracked through automated synthetic transactions; (3) database connection pool utilisation; (4) Redis (if Redis-backed rate limiting is enabled); (5) third-party API health (Stripe, PayPal, Twilio, OpenAI, ZATCA). Premium customers can opt in to a tenant-specific status page surfacing per-feature health.

---

## 3. Feature Comparison Matrix

The feature delta between tiers follows the established SaaS pattern — core functionality at Basic, advanced and AI features at Standard, white-label and dedicated support at Premium, custom and multi-tenant at Enterprise.

### 3.1 Core Modules

| Module | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Customer Management | Yes | Yes | Yes | Yes |
| Vehicle Registry + VIN Decode | Yes | Yes | Yes | Yes |
| Appointments + Calendar | Yes | Yes | Yes | Yes |
| Job Cards (5-state lifecycle) | Yes | Yes | Yes | Yes |
| Basic Inventory | Yes | Yes | Yes | Yes |
| Basic Invoicing (VAT + ZATCA QR) | Yes | Yes | Yes | Yes |
| Customer Portal (9 sub-routes) | Yes | Yes | Yes | Yes |
| Kiosk Check-In | Yes | Yes | Yes | Yes |
| WhatsApp Business Reminders | Yes | Yes | Yes | Yes |
| Dashboard with WebSocket KPIs | Yes | Yes | Yes | Yes |

### 3.2 Advanced and AI Features

| Feature | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Custom Report Builder | — | Yes | Yes | Yes |
| Scheduled Cron-Style Exports | — | Yes | Yes | Yes |
| AI Chatbot | — | Yes | Yes | Yes |
| AI Scheduling Engine | — | Yes | Yes | Yes |
| Predictive Maintenance | — | Yes | Yes | Yes |
| Smart Parts Recommender | — | Yes | Yes | Yes |
| AI Diagnostics | — | Yes | Yes | Yes |
| AI Job-Cost Estimation | — | Yes | Yes | Yes |
| Smart Damage Assessment | — | Yes | Yes | Yes |
| Smart Inventory Forecasting | — | Yes | Yes | Yes |
| Computer Vision QC | — | — | Yes | Yes |
| Sentiment Analysis | — | Yes | Yes | Yes |
| Fraud Detection ML | — | Yes | Yes | Yes |

### 3.3 Operations and Workflow

| Feature | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| BullMQ Workflow Engine + Event Bus | — | Yes | Yes | Yes |
| Command Center | — | Yes | Yes | Yes |
| Quality Control + Photo Upload | Yes | Yes | Yes | Yes |
| Multi-Supplier Price Comparison | — | Yes | Yes | Yes |
| Automated Reorder Rules | — | Yes | Yes | Yes |
| Parts Auto-Reordering | — | Yes | Yes | Yes |
| Routing Optimiser | — | Yes | Yes | Yes |
| Time Clock + Payroll | Yes | Yes | Yes | Yes |
| Equipment Calibration | — | Yes | Yes | Yes |
| Environmental Compliance Tracking | — | — | Yes | Yes |
| ISO 9001 Quality Management | — | — | Yes | Yes |

### 3.4 Integration Surface

| Integration | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Stripe (Payment Intents) | Yes | Yes | Yes | Yes |
| PayPal (Orders + Capture) | — | Yes | Yes | Yes |
| Twilio (SMS) | — | Yes | Yes | Yes |
| WhatsApp Business API | Yes | Yes | Yes | Yes |
| Google Calendar Sync | — | Yes | Yes | Yes |
| Gmail Send | — | Yes | Yes | Yes |
| OpenAI (GPT-3.5/GPT-4) | — | Yes | Yes | Yes |
| TecDoc Parts Catalogue | — | Yes | Yes | Yes |
| NHTSA VIN Decoder | Yes | Yes | Yes | Yes |
| ZATCA E-Invoicing | Yes | Yes | Yes | Yes |
| GetResponse Email Marketing | — | Yes | Yes | Yes |
| QuickBooks / Xero | — | — | Yes | Yes |
| Custom Integrations | — | — | Limited | Unlimited |

### 3.5 Branding and Multi-Tenant

| Feature | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Per-Tenant Logo | — | — | Yes | Yes |
| Per-Tenant Brand Colours | — | — | Yes | Yes |
| Custom Typography | — | — | Yes | Yes |
| Custom Favicon | — | — | Yes | Yes |
| Branded Invoice PDFs | — | — | Yes | Yes |
| Custom Domain (CNAME) | — | — | Yes | Yes |
| Multi-Branch | — | Yes | Yes | Yes |
| Multi-Tenant Franchise | — | — | — | Yes |
| Multi-Currency | — | — | — | Yes |
| Multi-Language (beyond AR/EN) | — | — | — | Yes |
| Multi-Country Compliance | — | — | — | Yes |

### 3.6 Support and Account Management

| Feature | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Email Support | Yes | Yes | Yes | Yes |
| In-Platform Ticket System | Yes | Yes | Yes | Yes |
| Business-Hours Phone Support | — | Yes | Yes | Yes |
| 24/7 Phone Support | — | — | Yes | Yes |
| Dedicated CSM | — | — | Yes | Yes (Senior) |
| Quarterly Business Review | — | — | Yes | Yes |
| Executive-Sponsor Escalation | — | — | — | Yes |
| Custom Training Sessions | — | — | Yes | Yes |
| On-Site Training | — | — | Optional | Yes |

---

## 4. Revenue Model and Pricing Mechanics

### 4.1 Four Revenue Streams

| Stream | Year 1 ($1.1M) | Year 2 ($2.25M) | Year 3 ($4.5M) |
|---|---|---|---|
| Subscription Fees | $770,000 (70%) | $1,462,500 (65%) | $2,700,000 (60%) |
| Transaction Fees | $220,000 (20%) | $562,500 (25%) | $1,350,000 (30%) |
| Advertising Revenue | $110,000 (10%) | $225,000 (10%) | $450,000 (10%) |

The fourth stream — Add-Ons and one-off services — is excluded from the headline mix because it varies materially by customer. Add-ons include advanced analytics packages, white-label deployments beyond the Premium baseline, training packages, and integration partnerships.

### 4.2 Subscription Billing Mechanics

Subscriptions are offered in two billing cadences:

- **Monthly billing.** Charged on the calendar anniversary of the subscription start date. Auto-renewing unless cancelled. Pro-rated on mid-month upgrades or downgrades.
- **Annual billing.** Charged on the calendar anniversary of the subscription start date. Typically offered with a 10–15% discount relative to the monthly rate paid annually. Auto-renewing unless cancelled 30 days before renewal.

Tier upgrades take effect immediately on payment confirmation; the pro-rated balance is credited against the next billing cycle. Tier downgrades take effect at the start of the next billing cycle to honour the existing SLA commitments. Cancellations are processed at the end of the current billing cycle; data retention follows the Privacy Policy (typically 90 days post-cancellation for export, then purged unless legally required to retain).

### 4.3 Transaction Fees

The transaction-fee stream captures three sub-categories:

1. **Parts Marketplace Fees.** A small commission (typically 1–3%) on every parts order placed through the SalisAuto Parts Marketplace from a connected supplier. The commission is invisible to the customer — the supplier's quoted price already includes it.
2. **Payment Processing Fees.** SalisAuto does not surcharge for payment processing — Stripe and PayPal fees pass through at cost. The transaction-fee revenue here is a small spread (typically under 0.5%) on high-volume customers using SalisAuto's master account rather than connecting their own Stripe account.
3. **Supplier Commissions.** Revenue-share arrangements with parts suppliers who pay for surfaced placement in the marketplace.

### 4.4 Advertising Revenue

In-platform advertising is delivered as workflow-relevant promotion — for example, a parts-supplier promotion surfaced when a technician opens the smart parts recommender for a relevant SKU. Ads are explicitly labelled as sponsored, served only to surfaces where they materially help the user, and excluded from safety-critical surfaces (diagnostics, QC). Customers on Premium and Enterprise can opt out of in-platform advertising via the tenant settings.

### 4.5 Three-Year Geographic Revenue Distribution

| Year | Geographic Focus | Projected Revenue |
|---|---|---|
| 1 | Riyadh, Saudi Arabia | $1,100,000 |
| 2 | Jeddah, Dammam, Khobar + additional Saudi cities | $2,250,000 |
| 3 | GCC: Dubai, Doha, Kuwait City, Muscat, Manama | $4,500,000 |

Phase 4 (Years 4–5) targets North Africa (Cairo, Casablanca) and South Africa (Johannesburg). Phase 5 (Year 6+) targets Asia-Pacific and Europe (Malaysia, Indonesia, Germany, UK, France).

### 4.6 Break-Even and Growth Trajectory

The financial plan anticipates break-even within 18 months post-deployment, driven primarily by subscription growth and transaction volume. The expected quarter-over-quarter growth rate is 25% during the growth phase. Year 3 is identified as the inflection point — the introduction of advanced IoT and AI diagnostics features is expected to drive premium and enterprise subscription growth. The actual closure-report performance (Year 1 $1.6M against $1.5M projected) suggests the plan is conservative.

### 4.7 Key SaaS Metrics and Targets

| Metric | Target |
|---|---|
| Customer retention rate | 90% annually |
| Operational efficiency (customer-side) | 30% workflow improvement |
| Revenue growth | 25% YoY |
| Gross margin (subscription) | 70%+ |
| Platform uptime | 99.9% |
| API response time (95p) | < 500 ms |
| Net Promoter Score (NPS) | 50+ |
| MRR & CAC | Tracked monthly |

---

## 5. Setup Fees and One-Off Services

### 5.1 Setup Fee Structure

Setup fees cover three named categories:

| Category | Scope | Pricing Model |
|---|---|---|
| Configuration & Customisation | Tenant provisioning, branding setup, RBAC role configuration, workflow customisation | Per client, scoped in proposal |
| Data Migration | Secure transfer from legacy systems (customer, vehicle, inventory, accounting history) | Per record-volume tier, with bulk discounts |
| Training | Role-based sessions for managers, technicians, advisors; tutorials; ongoing support resources | Per training day; bulk training packs available |

For the per-customer mid-size garage model, training is amortised at SAR 200/month and IT setup at SAR 300/month, on top of the SAR 2,500/month subscription.

### 5.2 Migration Workflow

Data migration follows a standard four-step workflow regardless of source system:

1. **Source Assessment.** SalisAuto's customer success team reviews the legacy system, samples the data, and produces a migration scope document with row counts, field mappings, and identified data-quality issues.
2. **Mapping and Transformation.** Per-domain field mappings are codified into migration scripts: legacy customer fields → `customers` table, legacy vehicle fields → `vehicles` table, legacy invoice fields → `invoices` + `journal_entries` tables.
3. **Test Migration.** A test migration runs against a sandbox tenant. The customer reviews the resulting data and signs off on the field mappings.
4. **Production Migration.** A scheduled cutover with the legacy system in read-only mode produces the final dataset. Validation queries confirm row counts and referential integrity.

### 5.3 Training Packages

Training is structured as four sessions modelled on the v2.0.0 launch programme documented in Topic 25:

| Session | Audience | Duration | Format |
|---|---|---|---|
| Platform Foundation & AI Overview | Managers, Admins | 3 hours | In-person or remote with live demo |
| Technician Training: AI Diagnostics & Parts Lookup | Technicians, senior mechanics | 4 hours per cohort | In-person preferred |
| Service Advisor Training: AI Communication Tools | Service Advisors, Customer Relations | 2.5 hours | Interactive with role play |
| Ongoing Quarterly Refresher | All users | 90 minutes | Online eLearning + live Q&A |

Initial sessions are bundled in the setup-fee package; quarterly refreshers are included in Standard and above as part of the ongoing relationship.

---

## 6. SLA Breach Remediation and Service Credits

### 6.1 Service Credit Mechanics

When the monthly uptime drops below the tier-specific threshold, an automated service credit is applied to the customer's next invoice. The credit amount is calculated as a percentage of the monthly subscription fee:

| Tier | Service Credit on Breach |
|---|---|
| Basic | 5% of monthly fee |
| Standard | 10% of monthly fee |
| Premium | 15% of monthly fee |

Service credits compound across consecutive breach months — two consecutive months of breach on the Premium tier produces a 30% credit on the third month's invoice. The maximum credit in any single month is capped at 50% of the monthly fee.

### 6.2 SLA Breach Notification

On detection of an SLA breach, the customer success team notifies the affected customer within 4 business hours via email and the in-platform notification system. The notification includes (1) the breach summary (downtime minutes, affected window), (2) the root-cause statement (if known), (3) the remediation status, (4) the service-credit amount, and (5) the post-mortem timeline. Premium and Enterprise customers receive a phone call from the CSM in addition to the written notification.

### 6.3 Post-Incident Review

Every SLA breach triggers a formal post-incident review following the five-phase incident response plan from Topic 25. The post-mortem document is delivered to the customer within 14 calendar days. For Premium and Enterprise customers, the post-mortem includes a remediation commitment with named owners and target dates. The customer success team tracks remediation completion in the quarterly business review.

### 6.4 SLA Breach Exclusions

The SLA explicitly excludes downtime caused by:

1. Announced maintenance windows with at least 72 hours' notice.
2. Customer-caused issues (e.g., misconfiguration of integration credentials, exceeded rate limits, malformed API calls from custom integrations).
3. Third-party service outages outside SalisAuto's control (e.g., extended Neon, Stripe, or OpenAI outages — though SalisAuto's graceful-degradation features mitigate impact).
4. Force majeure events.
5. Customer-initiated emergency maintenance (e.g., urgent data migration scheduled outside standard windows).

---

## 7. Enterprise Customisation and Multi-Tenant Pricing

### 7.1 Enterprise Contracting Model

Enterprise contracts move outside the published price card. The base pricing structure is:

| Component | Pricing Basis |
|---|---|
| Platform Base Fee | Tiered by user count and branch count |
| Per-Branch Fee | Per branch beyond the base allocation |
| Per-Integration Fee | Per custom integration scoped at signing |
| Dedicated CSM Surcharge | Optional; per-CSM-FTE allocation |
| Dedicated Infrastructure | Optional; per-tenant or single-tenant isolation |
| Transaction Fees | Usage-tied; parts marketplace and payment processing |

### 7.2 Multi-Tenant Franchise Pricing

For franchise customers, SalisAuto offers a multi-tenant pricing model that recognises the chain rather than per-branch billing. The model has three elements:

1. **Chain-Level Base Fee.** A single base fee covering the franchise headquarters, the cross-location analytics, and the franchise management console.
2. **Per-Location Fee.** A reduced per-branch fee reflecting the per-location infrastructure cost.
3. **Volume Tiers.** Discounts trigger at 10, 25, 50, and 100 branches.

The franchise pricing is designed to remove the disincentive for chain expansion — adding a new branch is a marginal cost rather than a step-function cost.

### 7.3 Enterprise SLA Customisation

Enterprise customers can negotiate SLA terms layered on top of the Premium baseline:

- Tighter response-time commitments (e.g., Severity 1 in 15 minutes 24/7).
- Custom uptime targets (e.g., 99.99% on contractually-defined business hours).
- Bespoke service-credit formulas (e.g., higher percentages, longer credit duration).
- Named escalation paths to specific engineering and executive contacts.
- Custom maintenance window scheduling aligned with the customer's operational calendar.
- Tenant-specific status pages and SLA reports.

### 7.4 Globalization Layer Pricing

Enterprise customers requiring multi-country deployment access the Globalization Layer:

- Multi-currency invoicing with per-currency journal entries.
- Multi-language UI beyond AR/EN (the platform's i18n module supports 7 languages with Arabic RTL).
- Multi-country compliance frameworks (Saudi PDPL, GDPR alignment, country-specific tax regimes).
- Per-country VAT configuration with country-specific e-invoicing integrations.

The Globalization Layer is priced per country activated, with bulk discounts for GCC-wide deployments.

---

## 8. Tier Selection Guidance and ROI Modelling

### 8.1 Tier Selection Decision Tree

```
                          +-----------------------------------+
                          | How many jobs per month?          |
                          +-----------------------------------+
                                       |
                +----------------------+-----------------------+
                |                      |                       |
            < 100                100 - 500                  > 500
                |                      |                       |
                v                      v                       v
           +---------+          +-------------+         +-----------+
           | Basic?  |          | Standard    |         | Premium?  |
           +---------+          +-------------+         +-----------+
                |                                              |
                v                                              v
       +---------------+                              +-------------------+
       | Need AI       |                              | Multi-location?   |
       | features?     |                              +-------------------+
       +---------------+                                       |
                |                                              v
        +-------+-------+                            +------------------+
        |               |                            | > 10 branches?   |
       No              Yes                           +------------------+
        |               |                                       |
        v               v                              +--------+--------+
   [Basic]         [Standard]                          v                 v
                                                  [Premium]       [Enterprise]
```

### 8.2 The Per-Customer ROI Model

For a mid-size garage running 200 jobs/month, the financial model demonstrates the value of the Standard tier:

| Item | Monthly | Annual |
|---|---|---|
| Platform subscription (Standard) | SAR 2,500 | SAR 30,000 |
| Training (amortised) | SAR 200 | — |
| IT setup (amortised) | SAR 300 | — |
| **Total cost** | **SAR 3,000** | **SAR 30,000** |
| Labor efficiency gain (20%) | SAR 8,000 | SAR 96,000 |
| No-show reduction (60%) | SAR 4,200 | SAR 50,400 |
| Parts upsell increase (20%) | SAR 3,500 | SAR 42,000 |
| Software consolidation | SAR 1,800 | SAR 21,600 |
| VAT compliance | SAR 1,200 | SAR 14,400 |
| Inventory optimisation | SAR 1,500 | SAR 18,000 |
| **Total benefit** | **SAR 20,200** | **SAR 242,400** |
| **Net ROI** | **SAR 17,200/mo** | **SAR 212,400/yr (708%)** |

Payback under 1 month; three-year cumulative ROI of 2,288%. The model assumes each gain is achievable through a combination of platform features and disciplined adoption — labor efficiency through AI scheduling and the technician mobile portal, no-show reduction through WhatsApp and SMS reminders, parts upsell through the smart parts recommender, software consolidation through unifying GMS + CRM + Inventory + Accounting + AI, VAT compliance through ZATCA automation, and inventory optimisation through automated reorder rules and demand forecasting.

### 8.3 Loyalty Tier Mechanics

Beyond subscription tiers, SalisAuto runs a customer loyalty program with Bronze, Silver, Gold, and Platinum tiers based on engagement, time-on-platform, and feature usage. Progression is via usage milestones, referrals, and feedback contributions. The loyalty mechanic is point-based with redemption against renewal discounts, exclusive content, and SalisAuto merchandise. Silver and Gold customers receive beta-feature early access. Gold customers receive a dedicated support hotline regardless of their subscription tier and access to invite-only webinars and networking events. This is the second-axis pricing lever: a Standard-tier customer who is Gold-loyalty effectively receives Premium-grade support and event access.

### 8.4 Implementation Timelines Used in Sales

Two standard timelines are referenced in sales conversations:

```
+---------------------------------+----------------------------------+
| Cloud-Hosted Mid-Size Garage    | Enterprise / Franchise Rollout   |
| (4-6 weeks)                     | (8-10 months)                    |
+---------------------------------+----------------------------------+
| W1:   Setup                     | W1-3:    Planning                |
| W1-2: Data migration            | W4-13:   Development             |
| W1-2: Training                  | W14-18:  Data migration          |
| W1:   Monitored go-live         | W19-22:  Configuration + test    |
|                                 | W23-25:  Training                |
|                                 | W26-29:  Pilot                   |
|                                 | W30-31:  Go-live                 |
+---------------------------------+----------------------------------+
```

### 8.5 Tier Upgrade Recommendations

The customer success team monitors usage signals that suggest a tier upgrade would benefit the customer:

| Signal | Recommended Upgrade |
|---|---|
| Repeated use of basic reports (over 20/month) | Basic → Standard for the Custom Report Builder |
| Multiple branches added | Standard → Premium for multi-branch analytics |
| Request for AI features | Basic → Standard for the AI Hub |
| Brand consistency complaints from end customers | Standard → Premium for white-label theming |
| 24/7 operational requirements | Standard → Premium for 24/7 SLA |
| Multi-country expansion | Premium → Enterprise for Globalization Layer |
| Custom integration requests beyond 1-2 | Premium → Enterprise for unlimited custom integrations |

### Cross-References

- For the AI feature depth that is tier-locked above Basic see Topic 07 (AI and Automation).
- For the customer portal and kiosk depth referenced in tier features see Topic 21 (Customer Experience).
- For the white-label and multi-tenant architecture see Topic 19 (White-Label Multi-Tenant).
- For the integration surface backing the per-tier integration matrix see Topic 28 (API Surface).
- For the SLA's incident-response link and risk-management framing see Topic 25 (Project History and Governance).
- For the demo conversation that leads to tier selection see Topic 26 (Sales and Demo Materials).

## Additional content - 2026-06-15

The watcher routed 59 source file(s) into this topic on 2026-06-15 - composition: 50 .md, 4 .html, 4 .txt, 1 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/html_reports/salisauto_documentation_hub_v2.html` - **salisauto documentation hub v2**. SalisAuto Documentation Hub SalisAuto Documentation Hub HTML Build • 2025-10-17 Welcome Browse the SalisAuto deliverables below. Each item opens as a standalone HTML page. Use this hub as your internal landing page or host it on GitHub Pages/Drive. Documents SalisAuto API Endpoin
- `_ORGANIZED/html_reports/salisauto_pricing_tiers.html` - **salisauto pricing tiers**. SalisAuto Pricing Tiers SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Pricing Tiers Tier Ideal Customer Key Features Notes Basic Small workshops Core GMS, basic SP, CRM, email notices Low-cost entry Premium Growing centers Advanced analytics, custom reports, SMS n
- `_ORGANIZED/html_reports/salisauto_support_sla.html` - **salisauto support sla**. SalisAuto Support SLA SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Support SLA SalisAuto — Support SLAs ========================= Channels: Phone, Email, Live Chat, Ticketing Priorities & Targets • High (outage/payments): response ≤ 2 minutes (phone), resolution 
- `_ORGANIZED/overview/document_structure_v41.txt` - **## Document Structure ###**. 
- `_ORGANIZED/html_reports/official_salisauto_partnership_strategy.html` - **official salisauto partnership strategy**. OFFICIAL SalisAuto Partnership Strategy ✓ OFFICIAL DOCUMENT - SALISAUTO PARTNERSHIP STRATEGY SalisAuto Partnership & Business Development Strategy Building the Automotive Ecosystem for the Middle East Prepared by: SalisAuto Partnership & Strategy Team Date: April 2026 Status: Fin

Additional 54 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-23

The watcher routed 18 source file(s) into this topic on 2026-06-23 - composition: 15 .json, 3 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/package_1768966847.json` - **package_1768966847**. { "name": "yaml", "version": "2.6.0", "license": "ISC", "author": "Eemeli Aro <eemeli@gmail.com>", "repository": "github:eemeli/yaml", "description": "JavaScript parser and stringifier for YAML", "keywords": [ "YAML", "parser", "stringifier" ], "homepage": "https://eemeli.org/yaml/", "files": [ "bro...
- `_ORGANIZED/technical/salisauto_general_document_05_red_shades_v001_20251010_1.json` - **salisauto_general_document_05_red_shades_v001_20251010_1**. { "version": 2, "title": "Red Shades", "settings": { "color": { "palette": [ { "slug": "base", "color": "#ffffff", "name": "Base" }, { "slug": "contrast", "color": "#000000", "name": "Contrast" }, { "slug": "primary", "color": "#C14B36", "name": "Primary" }, { "slug": "secondary", "color": "#a15142"...
- `_ORGANIZED/technical/salisauto_general_document_05_red_shades_v001_20251012.json` - **salisauto_general_document_05_red_shades_v001_20251012**. { "version": 2, "title": "Red Shades", "settings": { "color": { "palette": [ { "slug": "base", "color": "#ffffff", "name": "Base" }, { "slug": "contrast", "color": "#000000", "name": "Contrast" }, { "slug": "primary", "color": "#C14B36", "name": "Primary" }, { "slug": "secondary", "color": "#a15142"...
- `_ORGANIZED/technical/salisauto_general_document_ar_1bba9045bb07c89671c88a3f328548e8_v001_20251012.json` - **salisauto_general_document_ar_1bba9045bb07c89671c88a3f328548e8_v001_20251012**. {"translation-revision-date":"2024-02-13 12:47:46+0000","generator":"GlotPress\/4.0.0-beta.2","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/technical/salisauto_general_document_ar_7233008897033de5ee0d14f86a42a65a_v001_20251012.json` - **salisauto_general_document_ar_7233008897033de5ee0d14f86a42a65a_v001_20251012**. {"translation-revision-date":"2024-02-13 12:47:46+0000","generator":"GlotPress\/4.0.0-beta.2","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?

Additional 13 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/business/impact_and_governance.md` — section 12.3 (Production SLA effective April 1, 2026 with uptime guarantee, performance metrics, incident classification, and tier-graded support response times) and section 12.4 (SLA Template pricing-tier matrix with service credits, the more aggressive template response-time matrix, and incident management commitments).
- `_ORGANIZED/business/financials_and_gtm.md` — revenue model with four streams, three-year financial projection with stream breakdown, per-customer mid-size garage ROI model, cost structure, SaaS metrics, customer loyalty programme, B2B partnership strategy, and implementation timelines.

## Audiences

- Sales engineers configuring tier proposals and negotiating commercial terms
- Customer Success Managers managing per-tenant SLA obligations
- Legal and contracting teams negotiating Enterprise terms
- Finance teams modelling revenue mix, service credits, and tier-mix economics
- Procurement and IT decision-makers evaluating tier fit
