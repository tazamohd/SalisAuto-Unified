# Business Model and Revenue Streams

| | |
|---|---|
| **Audience** | CEO and CFO, sales leadership, finance, partnership and business development |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_financial_projections.md`, `03_roi_case_for_a_mid_size_garage.md`, `../04_Business Plans/01_business_plan_2026.md` |

## Summary

SALIS AUTO sells a tiered SaaS subscription backed by uptime SLAs, and layers transaction fees, advertising, and one-off services on top. Subscription is the dominant stream and is engineered to fall from 70% to 60% of revenue over three years as marketplace and payment volumes grow. This document records the tiers, the streams, the cost structure, and the partner models that make up the business.

## Subscription tiers and SLAs

Three primary tiers, plus a bespoke Enterprise layer for franchise and multi-location accounts. Subscriptions are billed monthly or annually.

| | Basic | Standard | Premium | Enterprise |
|---|---|---|---|---|
| Target | Small single-bay operators needing core features | Mid-size garages running 200+ jobs a month | Franchise-grade operations | Multi-location franchises and enterprise |
| Uptime SLA | 99.5% | 99.9% | 99.95% | Negotiated on top of Premium |
| Monthly downtime allowance | about 3.6 hours | about 43 minutes | about 22 minutes | Custom |
| Service credit on breach | 5% of monthly fee | 10% | 15% | Custom |
| P1 response (production SLA) | 24 h | 8 h | 2 h | Dedicated CSM |
| P2 response | 48 h | 24 h | 8 h | Custom |
| P3 and P4 response | 5 business days | 3 business days | 1 business day | Custom |
| Feature scope | Appointments, job cards, basic inventory, basic invoicing, customer portal | plus advanced reporting, priority support, full integration suite, full AI hub | plus white-label theming, custom domains, predictive analytics, computer-vision QC, 24/7 SLA | plus multi-tenant franchise architecture, multi-currency and multi-country, OEM software subscriptions, quarterly account reviews |

The sales and legal SLA template uses faster severity targets (Premium Severity 1 in 30 minutes 24/7, Standard in 1 hour 24/7, Basic in 2 business hours). The production SLA, effective 1 April 2026, is the contractual baseline at 99.9% monthly availability with announced maintenance excluded. Performance commitments in the SLA: API 95th percentile under 500 ms, database 99th percentile under 2 s, sync latency at most 5 s, 30% infrastructure headroom.

Other tier naming in circulation: an earlier brief calls the middle tier Premium and the top tier Enterprise; the strategic plan proposes Starter (SAR 299), Growth (SAR 599), Pro (SAR 1,199), Chain, and Enterprise; the 2026 business plan proposes Starter (SAR 999), Professional (SAR 2,499), and Enterprise; the product itself uses codes STARTER, PRO, and ENTERPRISE. The fact-sheet names above are used throughout this documentation set.

## The four revenue streams

| Stream | What it is | Year 1 | Year 2 | Year 3 |
|---|---|---|---|---|
| Subscription | Tiered monthly or annual fees | 70% | 65% | 60% |
| Transaction | Parts marketplace commission per order, payment-processing fees, supplier commissions | 20% | 25% | 30% |
| Advertising | Targeted automotive ads and partner promotions surfaced at workflow-relevant moments (for example a parts promotion inside a job card) | 10% | 10% | 10% |
| Add-ons and one-off | Advanced analytics packages, white-label, training packages, integration partnerships, setup and implementation | Included in the above |

The 2026 business plan gives a more granular list of secondary revenue with target margins: implementation fee SAR 2,000 to 15,000 (60%), training SAR 500 per session (70%), API overages SAR 0.01 per call (90%), data migration SAR 3,000 to 10,000 (50%), custom integration SAR 5,000 to 25,000 (55%), parts marketplace 2% of GMV (95%), premium support SAR 500 per month (65%).

## Setup and implementation services

| Service | Content |
|---|---|
| Configuration and customisation | Per-client setup of garages, branches, roles, templates, tax settings |
| Data migration | Secure migration from legacy systems, spreadsheets, or paper |
| Training | Sessions, tutorials, and support resources by role |

Implementation timelines used in sales: 4 to 6 weeks for a cloud-hosted mid-size garage (1 week setup, 1 to 2 weeks migration, 1 to 2 weeks training, 1 week monitored go-live); 8 to 10 months for an enterprise or franchise rollout across seven phases (planning 3 weeks, development 10 weeks, migration 5 weeks, configuration and testing 4 weeks, training 3 weeks, pilot 4 weeks, go-live 2 weeks).

## Cost structure

| Bucket | Contents |
|---|---|
| Setup | Per-client configuration, data migration, structured training |
| Operational | Cloud hosting scaled with usage, maintenance and security patches, customer support (heavier for Premium) |
| Sales and marketing | Acquisition campaigns, partnership management, affiliates |

The strategic plan's cost-of-revenue assumptions at scale: cloud about SAR 8 per garage per month, support about SAR 25 per garage per month, payment processing as pass-through, gross margin target 75% by the end of Year 2.

## Partner models

Partner types: parts suppliers, fleet managers, diagnostic-tool vendors, and regional integrators. Collaboration models: revenue share, white-label, referral, and technical integration. Qualification criteria: strategic fit, technical compatibility, market reach, brand alignment, financial stability. Parts suppliers are also the main mitigation for transaction-volume risk.

## Customer loyalty and its effect on pricing

The platform's own customer base runs a Bronze, Silver, Gold ladder (Platinum on the customer-experience side). Progression comes from usage milestones, referrals, and feedback contributions. Silver and above get early access to beta features; Gold adds a dedicated support line, invite-only webinars, and networking events regardless of subscription tier. High-value accounts receive an onboarding specialist and a Customer Success Manager with quarterly reviews.

## Financial risks and mitigations

| Risk | Mitigation |
|---|---|
| Slow adoption by small workshops | Flexible tiers and early-adopter offers |
| Dependence on transaction volume | Parts-supplier partnerships |
| Cloud cost escalation | Resource monitoring and scaling automation |
| Competitive entry or downturn | Flexible pricing and continuous innovation |

## Open items

- A single published price card in SAR for Basic, Standard, and Premium is not present in the sources `[to confirm]`.
- Whether the parts marketplace commission is the 2% GMV fee from the 2026 plan or a per-order fee from the earlier brief `[to confirm]`.
