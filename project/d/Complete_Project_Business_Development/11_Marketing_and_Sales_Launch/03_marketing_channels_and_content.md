# Marketing Channels and Content

| | |
|---|---|
| **Audience** | Marketing lead, content, demand generation, marketing operations, founder |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_launch_plan_first_90_days.md](01_launch_plan_first_90_days.md), [../06_Branding_and_Identity_Development/02_brand_voice_and_messaging.md](../06_Branding_and_Identity_Development/02_brand_voice_and_messaging.md), [../12_Customer_Acquisition_and_Retention/01_acquisition_funnel.md](../12_Customer_Acquisition_and_Retention/01_acquisition_funnel.md), <../../Lettered_Project_Structure/K Sales and Marketing/> |

## Summary

This document describes the marketing engine behind SALIS AUTO's launch: segment prioritisation, the channel mix and budgets, the Arabic-first content and SEO programme, events and partnerships, and the marketing-operations stack that makes every riyal traceable. It draws on the marketing plan (August 2026), the post-launch growth plan, the acquisition-funnel playbook and the marketing-operations playbook.

## Market framing used in marketing

The marketing plan positions the Saudi aftermarket at USD 5.7B (2025) growing to USD 8.1B by 2031, with roughly 85,000 service providers of which about 88% have no meaningful digital operations management and a serviceable core of 10,000 to 20,000 shops. ZATCA Phase 2 waves (turnover above SAR 750K by 31 March 2026, above SAR 375K by 30 June 2026, penalties SAR 5,000 to 50,000) are the non-optional adoption event the campaign aligns with.

## Segment prioritisation

| Segment | Size signal | Urgency | Tier |
|---|---|---|---|
| Independent garage owner (1 location, 3 to 15 staff) | Largest by count | High (ZATCA, cash flow) | Standard / Pro |
| Multi-branch operator (2 to 10 locations) | Smaller, fast-growing | High (visibility, control) | Pro / Enterprise |
| Fleet manager (corporate or government) | Institutional buyer | Medium (TCO, compliance) | Enterprise |
| Franchise network HQ | Rare, highest LTV | Medium to long cycle | Enterprise |

## Channel mix

The acquisition-funnel playbook sets a 2026 channel budget and expected returns.

| Channel | Annual budget (SAR) | Target pipeline (SAR ARR) | Target CAC (SAR) | Payback (months) |
|---|---|---|---|---|
| Google Ads, Arabic | 1,800,000 | 9,400,000 | 7,800 | 9 |
| Google Ads, English | 720,000 | 3,600,000 | 9,200 | 11 |
| LinkedIn paid and outbound | 1,200,000 | 6,800,000 | 12,400 | 14 |
| Events (3 major, 6 regional) | 1,500,000 | 5,200,000 | 14,100 | 16 |
| Partnerships (dealer, distributor) | 600,000 | 3,200,000 | 5,200 | 7 |
| Content and organic SEO | 540,000 | 4,800,000 | 3,800 | 5 |
| Referral programme | 280,000 | 5,600,000 | 2,400 | 3 |
| Total | 6,640,000 | 38,600,000 | 8,900 blended | 10.8 |

Google Ads is the largest lever at 38% of pipeline, split by language, intent stage and persona (high-intent GMS and job-card terms; problem terms such as ZATCA Phase 2, inventory loss and foreman turnover). Paid social for the launch itself weights Snapchat 60%, Instagram 25%, LinkedIn 15%. These CAC figures come from the enterprise-weighted funnel playbook; the unit-economics deep dive targets a blended CAC of about SAR 1,800 by Year 3 for the SMB-heavy mix, so the two should be quoted with their segment context.

## Content and SEO

Editorial pillars: ZATCA and compliance education; garage operations 101; staff training; customer-facing collateral; product updates. Arabic is drafted first.

| Target (by month 24) | Value |
|---|---|
| Long-form Arabic articles | 100 |
| Organic top-3 rankings on target Arabic queries | 25 queries |
| YouTube | 100 short videos and 24 long-form |
| Newsletter | 5,000 subscribers at 35%+ open rate |

Flagship assets: the ZATCA Readiness Checklist lead magnet; the three-minute Arabic invoice tutorial; the Excel-versus-platform comparison; Arabic case studies led by one metric; the ROI calculator for a mid-size garage (SAR 17,200 net a month); video scenarios by persona.

## Events, community and partnerships

- **Events.** Automechanika Riyadh, Riyadh Motor Show, the Saudi Auto-Aftermarket Show, LEAP, Monsha'at SME forums, regional roadshows; a 75-attendee owner roundtable at GA.
- **Community.** Own Arabic LinkedIn, Arabic YouTube and WhatsApp owner groups within 12 months; a quarterly "customer of the quarter" feature.
- **Partnerships.** Trusted-accountant programme (20 certified accountants by month 18, 50 by month 24, about 1.5 referrals per accountant per quarter); reseller pilot (5 by month 18, 15 by month 24, 15 to 20% margin); parts distributors with preferred-supplier badges; accounting and VAT consultants; industry associations and vocational colleges.
- **Referral.** Both sides credited; opt-in leaderboard; referral-sourced pipeline target 25% by month 18 and 35% by month 24 at under SAR 250 per referral lead.

## Marketing operations

Principles: every dollar tracked to a dashboard; UTM discipline is non-negotiable; one source of truth for marketing data; privacy-first measurement under PDPL; campaigns ship with their tracking or they do not ship.

| Function | Tool |
|---|---|
| Web analytics | PostHog, self-hosted in-Kingdom |
| CRM (shared with sales) | HubSpot, Salesforce or Pipedrive |
| Email and automation | Bilingual email platform; Customer.io or HubSpot |
| Webinar | Zoom Webinars with recording |
| SEO | Ahrefs or SimilarWeb |
| Site and landing pages | Headless CMS plus an in-house Next.js site |
| Social scheduling | Buffer, Hootsuite or native |
| Ad platforms | LinkedIn, Google, X, Snapchat, Meta |
| Reverse ETL | Hightouch or Census |

UTM convention: source (channel), medium (paid, organic, social, email, referral), campaign (year-quarter-name), content (variant), term (keyword). Attribution is reported first-touch, last-touch and multi-touch from warehouse-side models. Campaign lifecycle: brief, plan, build, launch, monitor, retrospective within 14 days, archive. Every brief states goal, audience, channels, budget, tracking plan, KPIs and owner.

## Marketing KPIs

98%+ appointment-reminder delivery; 40 to 60% no-show reduction; 35 to 45% repeat-booking lift; 300% franchise-coordinated social reach; 20 to 30% marketing-attributed revenue lift; 100% brand compliance across franchise networks; plus MQL volume against the SDR quota ladder and channel-level CAC and payback against the table above.

## Open items

- Reconcile the funnel playbook's blended CAC (SAR 8,900) with the unit-economics target (SAR 1,800) by segment before either is used in a board deck `[to confirm]`.
- Confirm the email and CRM platforms actually chosen.
