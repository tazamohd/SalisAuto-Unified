# Pricing And Sla Tiers

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/pricing_and_sla_tiers_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO ships three subscription tiers — Basic, Standard, Premium (with Enterprise as a fourth bespoke layer) — anchored to three uptime SLAs of 99.5%, 99.9%, and 99.95% respectively. The price card pairs each tier with monthly downtime allowances (3.6 h / 43 min / 22 min), service-credit obligations (5% / 10% / 15% of monthly fee), and severity-graded support response times. Subscription revenue is the dominant stream (70% Year 1 → 60% Year 3), supplemented by transaction fees on parts marketplace + payment processing, in-platform advertising, and one-off setup/implementation services covering configuration, migration, and training. - Three primary subscription tiers: Basic, Standard, Premium. A bespoke Enterprise layer covers franchise and multi-location accounts. - SLA uptime guarantees: Basic 99.5%, Standard 99.9%, Premium 99.95%.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/pricing_and_sla_tiers_v2.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Maximum monthly downtime allowance: Basic ~3.6 hours, Standard ~43 minutes, Premium ~22 minutes. - Service credit on SLA breach: Basic 5% of monthly fee, Standard 10%, Premium 15%. - Production SLA effective date: April 1, 2026 (SalisAuto Cloud Platform). - Production-tier baseline uptime guarantee: 99.9% monthly availability (announced maintenance excluded).

## Connection to the parent theme

- Uptime calculation: (Total Minutes − Downtime Minutes) / Total Minutes × 100%. - Tier-graded support response times (production SLA): Basic P1 24 h / P2 48 h / P3-4 5 business days; Standard P1 8 h / P2 24 h / P3-4 3 business days; Premium P1 2 h / P2 8 h / P3-4 1 business day. - Template-tier support response (sales/legal template): Severity 1 — Basic 2 h business hours, Standard 1 h 24/7, Premium 30 min 24/7; Severity 2 — Basic 8 h, Standard 4 h, Premium 2 h; Severity 3 — Basic 24 h, Standard 8 h, Premium 4 h. - Performance metrics in SLA: API response 95p < 500 ms, DB query 99p < 2 s, sync latency max 5 s, CPU/memory/disk provisioned with 30% headroom.

## Differences from existing wave-1 expansions

- Incident classification: P1 critical = complete outage or critical functionality unavailable affecting all users (platform down, auth failure, DB unavailable). - Subscription billing options: monthly or annual. - Reference per-customer model: mid-size garage paying SAR 2,500/month subscription, SAR 30,000/year, SAR 17,200/mo net ROI = SAR 212,400/yr (708%), payback <1 month, 3-year ROI 2,288%. - Setup fees structure: configuration & customization (per client), data migration from legacy systems, training (sessions/tutorials/support resources).

## Open questions raised

- Revenue breakdown evolves over 3 years: subscription 70%/65%/60%, transactions 20%/25%/30%, advertising 10%/10%/10%. - Total 3-year revenue projection: $1.1M → $2.25M → $4.5M. - Break-even: 18 months post-deployment; expected growth 25% per quarter. - Loyalty influences pricing experience: Silver/Gold tier benefits include beta-feature early access; Gold adds dedicated support line, invite-only webinars, networking events.

## Recommended next steps

- Implementation timelines used in sales: cloud-hosted mid-size garage 4–6 weeks; enterprise/franchise rollout 8–10 months. The three primary tiers map cleanly to garage size and operational complexity. **Basic** targets small-scale single-bay operators who need core features only and can tolerate up to 3.6 hours of monthly downtime; it earns a 5% service credit on breach and routes Critical (P1) tickets with a 24-hour business-hours SLA. **Standard** is the workhorse tier for mid-size garages running 200+ jobs per month — it adds advanced reporting, priority support, the full 99.9% production uptime guarantee with only 43 minutes of monthly downtime allowance, a 10% service credit, and 8-hour P1 / 24-hour P2 / 3-business-day P3 response times (with 24/7 coverage in the SLA template).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/pricing_and_sla_tiers_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
