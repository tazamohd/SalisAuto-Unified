# Pricing And Sla Tiers

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/pricing_and_sla_tiers_v5.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/pricing_and_sla_tiers_v3.md`. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._ SALIS AUTO ships three subscription tiers plus a bespoke Enterprise layer, each anchored to an explicit uptime Service Level Agreement: Basic at 99.5% (allowing ~3.6 hours of monthly downtime), Standard at 99.9% (~43 minutes), and Premium at 99.95% (~22 minutes). Service credits scale with the tier — 5%, 10%, and 15% of the monthly subscription fee respectively — and are issued automatically on a verified SLA breach. The Production SLA effective April 1, 2026 commits the entire SalisAuto Cloud Platform to a 99.9% monthly baseline, regardless of the customer's tier, with announced maintenance windows excluded from the uptime calculation. Support response times are graded by tier and severity: Premium delivers Severity 1 in 30 minutes 24/7 against Basic'

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/pricing_and_sla_tiers_v5.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

The revenue model is four-streamed (subscriptions, transaction fees, advertising, and add-ons), with subscriptions dominating at 70% of revenue in Year 1 and tapering to 60% by Year 3 as transaction volume grows. The per-customer financial model for a mid-size garage running 200 jobs/month nets SAR 17,200/month in measurable ROI — sub-1-month payback and a 2,288% three-year cumulative return. This [Service Level Agreement Mechanics](#2-service-level-agreement-mechanics) 3. [Feature Comparison Matrix](#3-feature-comparison-matrix) 4.

## Connection to the parent theme

[Revenue Model and Pricing Mechanics](#4-revenue-model-and-pricing-mechanics) 5. [Setup Fees and One-Off Services](#5-setup-fees-and-one-off-services) 6. [SLA Breach Remediation and Service Credits](#6-sla-breach-remediation-and-service-credits) 7. [Enterprise Customisation and Multi-Tenant Pricing](#7-enterprise-customisation-and-multi-tenant-pricing) 8.

## Differences from existing wave-1 expansions

[Tier Selection Guidance and ROI Modelling](#8-tier-selection-guidance-and-roi-modelling) --- The SalisAuto tier hierarchy is engineered to map cleanly to operational complexity. Three primary tiers cover the spectrum from single-bay independent shops to franchise-grade multi-location chains, with Enterprise as a fourth bespoke layer for customers whose requirements exceed the Premium tier. **Target audience.** Small-scale single-bay operators running fewer than 100 jobs per month; independent garages that need the core ERP without advanced reporting or white-label theming; new SaaS adopters migrating off paper or off-the-shelf bookkeeping software. Basic is also the default tier surfaced to customers during the 30-day free trial.

## Open questions raised

**What 99.5% uptime means.** 99.5% monthly availability allows up to 3.6 hours of monthly downtime, or approximately 43.8 hours per year, before the SLA is breached. In practical terms, a Basic customer can experience a single outage of up to half a working day per month, or several shorter outages totalling the same window, without triggering service credits. **Service credit on breach.** 5% of the monthly subscription fee, applied automatically to the next billing cycle on a verified SLA breach. **Support response times (production SLA).** Critical incidents (P1) — 24 hours.

## Recommended next steps

High-severity (P2) — 48 hours. Medium and low (P3/P4) — 5 business days. Support is delivered during business hours (Sunday through Thursday in KSA), via email and the in-platform support ticket system. **Features included.** Core ERP modules: customer management, vehicle registry, appointments and scheduling, job cards with the five-state lifecycle, basic inventory with manual reorder, basic invoicing with Saudi VAT 15% and ZATCA QR codes, customer portal with the nine `/client/*` sub-routes, kiosk check-in, WhatsApp Business reminders, SMS campaigns, dashboard with real-time KPIs, mobile-responsive interface.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/pricing_and_sla_tiers_v5.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
