# Pricing And Sla Tiers

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/pricing_and_sla_tiers_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SALIS AUTO ships three subscription tiers plus a bespoke Enterprise layer, each anchored to an explicit uptime Service Level Agreement: Basic at 99.5% (allowing ~3.6 hours of monthly downtime), Standard at 99.9% (~43 minutes), and Premium at 99.95% (~22 minutes). Service credits scale with the tier — 5%, 10%, and 15% of the monthly subscription fee respectively — and are issued automatically on a verified SLA breach. The Production SLA effective April 1, 2026 commits the entire SalisAuto Cloud Platform to a 99.9% monthly baseline, regardless of the customer's tier, with announced maintenance windows excluded from the uptime calculation. Support response times are graded by tier and severity: Premium delivers Severity 1 in 30 minutes 24/7 against Basic's 24-hour business-hours commitment. The revenue model is four-streamed (subscriptions, transaction fees, advertising, and add-ons), with subscriptions dominating at 70% of revenue in Year 1 and tapering to 60% by Year 3 as transaction volume grows. The per-customer financial model for a mid-size garage running 200 jobs/month nets SAR 17,200/month in measurable ROI — sub-1-month payback and a 2,288% three-year cumulative return. This 

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[Service Level Agreement Mechanics](#2-service-level-agreement-mechanics) 3. [Feature Comparison Matrix](#3-feature-comparison-matrix) 4. [Revenue Model and Pricing Mechanics](#4-revenue-model-and-pricing-mechanics) 5. [Setup Fees and One-Off Services](#5-setup-fees-and-one-off-services) 6.

## 2. Source-document key facts

[SLA Breach Remediation and Service Credits](#6-sla-breach-remediation-and-service-credits) 7. [Enterprise Customisation and Multi-Tenant Pricing](#7-enterprise-customisation-and-multi-tenant-pricing) 8. [Tier Selection Guidance and ROI Modelling](#8-tier-selection-guidance-and-roi-modelling) --- The SalisAuto tier hierarchy is engineered to map cleanly to operational complexity. Three primary tiers cover the spectrum from single-bay independent shops to franchise-grade multi-location chains, with Enterprise as a fourth bespoke layer for customers whose requirements exceed the Premium tier.

## 3. Technical surface area

**Target audience.** Small-scale single-bay operators running fewer than 100 jobs per month; independent garages that need the core ERP without advanced reporting or white-label theming; new SaaS adopters migrating off paper or off-the-shelf bookkeeping software. Basic is also the default tier surfaced to customers during the 30-day free trial. **What 99.5% uptime means.** 99.5% monthly availability allows up to 3.6 hours of monthly downtime, or approximately 43.8 hours per year, before the SLA is breached. In practical terms, a Basic customer can experience a single outage of up to half a working day per month, or several shorter outages totalling the same window, without triggering service credits.

## 4. Operational workflows

**Service credit on breach.** 5% of the monthly subscription fee, applied automatically to the next billing cycle on a verified SLA breach. **Support response times (production SLA).** Critical incidents (P1) — 24 hours. High-severity (P2) — 48 hours. Medium and low (P3/P4) — 5 business days.

## 5. Compliance and audit posture

Support is delivered during business hours (Sunday through Thursday in KSA), via email and the in-platform support ticket system. **Features included.** Core ERP modules: customer management, vehicle registry, appointments and scheduling, job cards with the five-state lifecycle, basic inventory with manual reorder, basic invoicing with Saudi VAT 15% and ZATCA QR codes, customer portal with the nine `/client/*` sub-routes, kiosk check-in, WhatsApp Business reminders, SMS campaigns, dashboard with real-time KPIs, mobile-responsive interface. Basic excludes the custom report builder, AI features, white-label theming, and the 24/7 SLA — these are tier-locked above Basic. **Target audience.** Mid-size garages running 100–500 jobs per month; multi-bay operations with two to five technicians; shops with existing customer databases requiring migration; operations needing scheduled reports and advanced analytics.

## 6. Risk and exposure analysis

Standard is the modal tier — most paying customers land here. **What 99.9% uptime means.** 99.9% monthly availability allows up to 43 minutes of monthly downtime (more precisely 43.8 minutes), or approximately 8.76 hours per year. A Standard customer expects platform availability during every business hour with at most one short interruption per month. **Service credit on breach.** 10% of the monthly subscription fee.

## 7. Stakeholder map

**Support response times.** Production SLA — P1 in 8 hours, P2 in 24 hours, P3/P4 in 3 business days. The SLA Template (used in sales/legal documents) goes further: Severity 1 in 1 hour 24/7, Severity 2 in 4 hours 24/7, Severity 3 in 8 hours 24/7. The 24/7 commitment is a meaningful operational lift over Basic and is one of the primary upgrade motivators. **Features included.** Everything in Basic, plus: advanced reporting with the custom report builder (data source + filters + columns + group-by + aggregations + chart type), scheduled exports via cron-style email delivery in PDF/Excel/CSV to multiple recipients; priority support routing; full integration suite (Stripe + PayPal for payments; Twilio for SMS; WhatsApp Business; Google Calendar + Gmail; OpenAI for AI features; TecDoc for parts catalogue; NHTSA for VIN decode); the full AI Hub including the chatbot, AI Scheduling Engine with skill-match scoring, predictive maintenance, smart parts recommender, sentiment analysis on customer feedback, AI diagnostics, and AI job-cost estimation; the full Saudi Compliance package including ZATCA Phase 2 e-invoicing, GOSI/EOS/vacation calculator, Hijri calendar, Saudi Compliance Dashboard; the BullMQ Workflow Engine and Event Bus; the Command Center; the Customer Portal and Technician Mobile Portal; Quality Control with photo upload and computer-vision QC; multi-supplier price comparison in the parts marketplace.

## 8. Implementation checklist

**Target audience.** Franchise-grade multi-location chains running 500+ jobs per month; high-value fleet customers requiring the predictive-maintenance feature; brands requiring white-label theming for customer-facing surfaces; customers with regulatory or contractual SLAs that flow through to SalisAuto. **What 99.95% uptime means.** 99.95% monthly availability allows up to 22 minutes of monthly downtime (more precisely 21.9 minutes), or approximately 4.38 hours per year. A Premium customer can effectively assume the platform is always available within business hours. **Service credit on breach.** 15% of the monthly subscription fee.

## 9. KPIs and observability

**Support response times.** Production SLA — P1 in 2 hours, P2 in 8 hours, P3/P4 in 1 business day. The SLA Template (used in sales/legal documents) goes further: Severity 1 in 30 minutes 24/7, Severity 2 in 2 hours 24/7, Severity 3 in 4 hours 24/7. Premium customers receive a named Customer Success Manager (CSM) and quarterly account reviews. **Features included.** Everything in Standard, plus: full white-label theming with per-tenant logo, brand colours, typography, and favicon overrides; custom domains via CNAME (e.g., `garage.example.sa`); branded invoice PDFs; enhanced analytics with predictive modelling and regional benchmarks; computer vision QC for automated visual inspection; the dedicated 24/7 SLA-graded response; named CSM with quarterly business reviews; deeper SLA reporting in the admin dashboard.

## 10. Roadmap and open questions

**Target audience.** Multi-country franchise operators; chains spanning more than 10 branches; partners requiring deep custom integration; OEM partnership accounts; government or quasi-government customers with bespoke procurement requirements. **What Enterprise adds beyond Premium.** Multi-tenant franchise architecture with cross-tenant analytics; multi-currency, multi-language, multi-country globalisation (the Globalization Layer); OEM software subscription management for resellers; a dedicated CSM with direct executive-team escalation paths; bespoke integration partnerships; custom contractual SLA terms layered on top of the Premium baseline; dedicated infrastructure or single-tenant isolation options for accounts requiring it. **Pricing.** Enterprise is contracted bespoke — no published price card. Pricing is structured around (1) a base platform fee tied to user counts and branch counts, (2) per-branch fees, (3) per-integration fees for custom integration work, (4) optional dedicated-CSM and dedicated-infrastructure surcharges, and (5) usage-tied transaction fees for the parts marketplace.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Pricing And Sla Tiers surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Pricing And Sla Tiers module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Pricing And Sla Tiers architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Pricing And Sla Tiers` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/pricing_and_sla_tiers_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
