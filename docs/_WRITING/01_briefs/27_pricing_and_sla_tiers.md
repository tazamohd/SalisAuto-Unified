# Pricing and SLA Tiers

SALIS AUTO ships three subscription tiers — Basic, Standard, Premium (with Enterprise as a fourth bespoke layer) — anchored to three uptime SLAs of 99.5%, 99.9%, and 99.95% respectively. The price card pairs each tier with monthly downtime allowances (3.6 h / 43 min / 22 min), service-credit obligations (5% / 10% / 15% of monthly fee), and severity-graded support response times. Subscription revenue is the dominant stream (70% Year 1 → 60% Year 3), supplemented by transaction fees on parts marketplace + payment processing, in-platform advertising, and one-off setup/implementation services covering configuration, migration, and training.

## Key facts

- Three primary subscription tiers: Basic, Standard, Premium. A bespoke Enterprise layer covers franchise and multi-location accounts.
- SLA uptime guarantees: Basic 99.5%, Standard 99.9%, Premium 99.95%.
- Maximum monthly downtime allowance: Basic ~3.6 hours, Standard ~43 minutes, Premium ~22 minutes.
- Service credit on SLA breach: Basic 5% of monthly fee, Standard 10%, Premium 15%.
- Production SLA effective date: April 1, 2026 (SalisAuto Cloud Platform).
- Production-tier baseline uptime guarantee: 99.9% monthly availability (announced maintenance excluded).
- Uptime calculation: (Total Minutes − Downtime Minutes) / Total Minutes × 100%.
- Tier-graded support response times (production SLA): Basic P1 24 h / P2 48 h / P3-4 5 business days; Standard P1 8 h / P2 24 h / P3-4 3 business days; Premium P1 2 h / P2 8 h / P3-4 1 business day.
- Template-tier support response (sales/legal template): Severity 1 — Basic 2 h business hours, Standard 1 h 24/7, Premium 30 min 24/7; Severity 2 — Basic 8 h, Standard 4 h, Premium 2 h; Severity 3 — Basic 24 h, Standard 8 h, Premium 4 h.
- Performance metrics in SLA: API response 95p < 500 ms, DB query 99p < 2 s, sync latency max 5 s, CPU/memory/disk provisioned with 30% headroom.
- Incident classification: P1 critical = complete outage or critical functionality unavailable affecting all users (platform down, auth failure, DB unavailable).
- Subscription billing options: monthly or annual.
- Reference per-customer model: mid-size garage paying SAR 2,500/month subscription, SAR 30,000/year, SAR 17,200/mo net ROI = SAR 212,400/yr (708%), payback <1 month, 3-year ROI 2,288%.
- Setup fees structure: configuration & customization (per client), data migration from legacy systems, training (sessions/tutorials/support resources).
- Revenue breakdown evolves over 3 years: subscription 70%/65%/60%, transactions 20%/25%/30%, advertising 10%/10%/10%.
- Total 3-year revenue projection: $1.1M → $2.25M → $4.5M.
- Break-even: 18 months post-deployment; expected growth 25% per quarter.
- Loyalty influences pricing experience: Silver/Gold tier benefits include beta-feature early access; Gold adds dedicated support line, invite-only webinars, networking events.
- Implementation timelines used in sales: cloud-hosted mid-size garage 4–6 weeks; enterprise/franchise rollout 8–10 months.

## Tier-by-tier comparison

The three primary tiers map cleanly to garage size and operational complexity. **Basic** targets small-scale single-bay operators who need core features only and can tolerate up to 3.6 hours of monthly downtime; it earns a 5% service credit on breach and routes Critical (P1) tickets with a 24-hour business-hours SLA. **Standard** is the workhorse tier for mid-size garages running 200+ jobs per month — it adds advanced reporting, priority support, the full 99.9% production uptime guarantee with only 43 minutes of monthly downtime allowance, a 10% service credit, and 8-hour P1 / 24-hour P2 / 3-business-day P3 response times (with 24/7 coverage in the SLA template). **Premium** is the franchise-grade tier with 99.95% uptime (22 minutes of monthly downtime), 15% service credit, and 24/7 SLA-graded response (P1 2 hours, P2 8 hours, P3 1 business day). The template variant of Premium goes further: Severity 1 in 30 minutes 24/7, Severity 2 in 2 hours 24/7, Severity 3 in 4 hours 24/7. Enterprise/franchise accounts negotiate custom configurations, dedicated CSMs, quarterly account reviews, and bespoke white-label deployment terms layered on top of the Premium SLA.

## SLA contract terms

The production SLA effective April 1, 2026 commits the SalisAuto Cloud Platform to a 99.9% monthly uptime baseline. The contract specifies that "downtime" is the period during which the platform is inaccessible or non-functional for the majority of users; announced maintenance windows are excluded from the calculation. Performance metrics beyond uptime are: 95th-percentile API response time under 500 ms, 99th-percentile database query under 2 seconds, real-time cross-module sync with maximum 5-second latency, and CPU/memory/disk provisioning with 30% headroom over peak. Incident classification distinguishes P1 (complete outage, critical functionality unavailable, all users affected — example triggers: platform down, authentication failure, database unavailable) from P2/P3/P4 which escalate downward in user impact and business severity. The Pricing-Tier Matrix (sales/legal template) standardises service credits at 5%/10%/15% of monthly fees for SLA breaches in the Basic/Standard/Premium tiers respectively, providing a clean automated-credit mechanism.

## Pricing and revenue model

Revenue is structured around four streams. (1) **Subscription fees** are the dominant stream, decreasing from 70% of revenue in Year 1 to 60% in Year 3 as transaction volume grows; tiers are monthly or annual. (2) **Transaction fees** rise from 20% to 30% of revenue, capturing parts-marketplace fees, payment-processing fees, and supplier commissions. (3) **Advertising** stays steady at 10% across all years — targeted automotive ads and partner promotions surfaced at workflow-relevant moments. (4) **Add-Ons and one-off** — advanced analytics packages, white-label solutions, training packages, and integration partnerships. Cost structure has three buckets: setup (per-client configuration, secure data migration from legacy systems, structured training programs), operational (AWS hosting scaled to usage, maintenance/updates/security patches, customer support — heavier for Premium clients), and sales/marketing (acquisition campaigns, partnership management). The per-customer model for a mid-size garage running 200 jobs/month shows SAR 3,000/month total cost (SAR 2,500 subscription + SAR 200 amortised training + SAR 300 amortised IT setup) generating SAR 20,200/month in measurable benefits (labor efficiency 20%, no-show reduction 60%, parts upsell 20%, software consolidation, VAT compliance, inventory optimisation), netting SAR 17,200/month ROI, sub-1-month payback, and a 2,288% three-year cumulative ROI.

## Feature deltas and tier choice guidance

Feature differentiation across tiers follows the established SaaS pattern: Basic gives the core ERP — appointments, job cards, basic inventory, basic invoicing, and customer portal. Standard layers on advanced reporting (custom report builder, scheduled exports), priority support, full integration suite (Stripe + PayPal + Twilio + WhatsApp Business + Google Calendar/Gmail + OpenAI), and the full AI hub (chatbot, scheduling, predictive maintenance, parts recommender, sentiment analysis). Premium adds white-label theming (per-tenant logo/colors/typography/favicon, custom domains via CNAME, branded invoice PDFs), enhanced analytics with predictive modeling, computer vision QC, and the dedicated 24/7 SLA. Enterprise extends to multi-tenant franchise architecture, multi-currency/multi-language/multi-country globalization, OEM software subscription management, dedicated Customer Success Manager, quarterly account reviews, and bespoke integration partnerships. Loyalty-tier mechanics for the platform's own customer base (Silver/Gold/Platinum) further influence the effective experience — Gold-tier customers receive a dedicated support hotline regardless of subscription tier, and beta-feature access is unlocked at Silver+.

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

- `business/impact_and_governance.md` (sections 12.3 Production SLA and 12.4 SLA Template)
- `business/financials_and_gtm.md` (revenue model, three-tier subscription summary, per-customer ROI, cost structure)

## Audiences

- Sales engineers configuring tier proposals
- Customer Success Managers managing SLA obligations
- Legal/contract teams negotiating Enterprise terms
- Finance teams modelling revenue mix and service credits
