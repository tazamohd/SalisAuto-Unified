# Business Plan

| | |
|---|---|
| **Audience** | Founder, leadership team, investors, board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_financial_model.md](02_financial_model.md), [03_pricing_strategy.md](03_pricing_strategy.md), [../03_Strategic_Planning/01_strategic_plan_and_major_bets.md](../03_Strategic_Planning/01_strategic_plan_and_major_bets.md), <../../Lettered_Project_Structure/D Business Planning and Financials/> |

## Summary

This is the condensed business plan for SALIS AUTO, synthesised from the strategic business plan in the planning library and the commercial fact sheet. It states what the company sells, to whom, how it makes money, what it must prove, and what could stop it. Numbers from the two planning frames are labelled so that readers can tell the authoritative commercial plan from the earlier scenario model.

## Executive summary

SALIS AUTO (engineering name SLIS-GMS) is a cloud-native, multi-tenant SaaS automotive ERP and garage management system for Saudi Arabia and MENA. It unifies job cards, vehicles, parts and inventory, finance and accounting, HR, CRM and customer experience, and compliance in one Arabic-first web application, and is live in production with ZATCA Phase 2 e-invoicing.

The Saudi aftermarket is large and under-digitised: SAR 18.5B of automotive service revenue growing at 8.2% a year, with roughly 88% of service providers still on paper, WhatsApp and Excel. The company targets the long tail of independent multi-bay garages and small chains that have outgrown manual operations but cannot afford or do not need a dealer management system, then expands to multi-branch operators, franchise networks, OEM service centres, fleet operators, mobile mechanics, specialty shops and insurance repair networks.

The 36-month goal is to become the default operating system for independent garages in KSA, then expand to the GCC with Saudi compliance as the moat.

## Mission, vision and values

- **Mission.** Give every independent garage in the Kingdom the operating tools of an enterprise dealer, in Arabic, at a price they can afford; eliminate operational inefficiency by connecting customers, technicians, parts suppliers and management.
- **Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform, empowering garage operators with the tools of tomorrow, today." By 2030, the regional standard for independent garage operations across the GCC with embedded financial services on top.
- **Pillars.** Professional, Modern, Trustworthy, Accessible.
- **Values.** Arabic-first, compliance-first, mobile-first, owner-friendly pricing, no lock-in.

## What the company sells

| Layer | Content |
|---|---|
| Core platform | 156+ modules, 235 UI pages, 320+ database tables (schema now 407), 1,000+ API endpoints, 24 professional roles, 18 workflow-based navigation groups |
| Portals | Main dashboard, Customer Portal, VIP client, Technician (desktop and mobile), Customer mobile PWA, Vendor/Supplier, Purchase Agent, Parts Network, Kiosk check-in |
| Compliance | ZATCA Phase 2 (Fatoorah), VAT 15%, Zakat 2.5%, GOSI, Saudi labour law, Nitaqat, PDPL, NCA-ECC, SAMA for payments, MoCI consumer protection, Hijri calendar |
| AI | Assistant and chatbot, predictive maintenance, smart scheduling, dynamic pricing, computer-vision QC, RAG staff assistant; AI Governance v2.0.0 |
| Languages | Seven UI languages with Arabic RTL primary; 2,000+ translation keys |

## Value propositions

| To | Promise |
|---|---|
| Garage owner | Run the whole garage from one screen, in Arabic, fully ZATCA-ready, for less than the cost of one technician |
| Technician | Open the job card on a phone, take photos, record parts, stop chasing paper |
| Customer | Track the repair, see quotes, approve work and pay without phone calls |
| Accountant | Every invoice ZATCA-stamped, every payment reconciled, every cost tied to a job |
| Multi-branch owner | Every riyal across every branch, in real time |

Reference ROI for a mid-size garage (5 bays, 10 technicians, 200 jobs a month): SAR 3,000 monthly cost against SAR 20,200 monthly benefit, net SAR 17,200, payback under one month, 708% annual ROI.

## Business model

Three revenue streams: subscriptions (70% of revenue in Year 1 falling to 60% in Year 3), transactions such as parts-marketplace commissions and payment-processing fees (20% rising to 30%), and advertising and partner promotions (10%). Subscriptions come in three tiers, Basic / Standard / Premium, plus a bespoke Enterprise tier, with SLA uptime of 99.5%, 99.9% and 99.95% and service credits of 5%, 10% and 15%.

The planning library's earlier model used five tiers (Starter SAR 299, Growth SAR 599, Pro SAR 1,199, Chain and Enterprise on quote) and secondary revenue from marketplace commissions, insurance lead generation, payment rebates and training. Cost-of-revenue assumptions in that model: cloud ~SAR 8 and support ~SAR 25 per garage per month at scale, gross margin target 75% by end of Year 2.

Implementation is 4 to 6 weeks for a mid-size SaaS deployment and 8 to 10 months for an enterprise or franchise rollout.

## Three-year objectives

| Horizon | Commercial plan | Planning-library scenario |
|---|---|---|
| Year 1 | Riyadh stronghold; revenue $1.1M | Ship MVP, 75 paying garages in Riyadh, Jeddah and Dammam; ARR SAR 540K |
| Year 2 | Jeddah, Dammam, Khobar; revenue $2.25M | Eight secondary cities, parts marketplace; 400 logos, ARR SAR 3.6M |
| Year 3 | GCC capitals; revenue $4.5M | UAE and Bahrain, financial-services layer; 1,200 logos plus 60 chains, ARR SAR 12 to 15M |

Break-even is planned at 18 to 24 months with 25% quarter-on-quarter growth in the commercial plan. The closure report for the first production year recorded revenue of $1.6M against a $1.5M projection and net margin of 22%.

## Assumptions to validate

| Assumption | Validation | Threshold |
|---|---|---|
| Garages pay for a mid tier | 20 paid pilots, months 4 to 6 | 14 of 20 renew at month 3 |
| ZATCA readiness is a top-3 trigger | 25 owner interviews | 18 cite it |
| Multi-role permissions matter above 10 bays | Pilot data | 70% enable 3+ roles |
| Customer portal is used | Telemetry | 30% of jobs get a portal view |

## Strategic risks

Regulatory shifts (ZATCA Phase 3, PDPL enforcement); a US or EU competitor entering with Saudi funding; a free OEM-backed solution for franchise garages; USD-denominated cloud costs; founder bandwidth and key-person risk. Financial risks named in the brief: slow small-workshop adoption (mitigated by flexible tiers and early-adopter offers), dependence on transaction volume (mitigated by parts-supplier partnerships), and cloud cost escalation (mitigated by monitoring and scaling automation).

## Open items

- The library's alternative projection ($800K, $1.35M, $2M with break-even at end of Year 2) assumes a broader geographic spread; confirm it is retired in favour of the KSA-first plan `[to confirm]`.
- Reconcile the closure report's Year 1 revenue ($1.6M) with the commercial plan ($1.1M) by stating which year each refers to `[to confirm]`.
