# Saudi Aftermarket Industry Knowledge

| | |
|---|---|
| **Audience** | New hires, sales engineers, product managers, implementation partners, investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_lessons_from_deployments.md](./02_lessons_from_deployments.md), [03_workshop_domain_glossary.md](./03_workshop_domain_glossary.md), `../03_Business & Financial Documentation/`, `../09_Security & Compliance/02_saudi_compliance_matrix.md` |

## Summary

This document is the industry primer for anyone joining SALIS AUTO: the size and shape of the Saudi automotive service market, who the customers are and what hurts them, how a Saudi workshop actually operates through the year, and the ecosystem of insurers, fleets, distributors, and regulators around it. It condenses the market brief and the workshop domain library. Figures are as stated in those sources.

## Market size and structure

| Fact | Value |
|---|---|
| KSA automotive service market (2025) | SAR 18.5 billion |
| Growth | 8.2% CAGR, 2025 to 2030 |
| Addressable garages | about 85,000 |
| Digitised today | about 12%; roughly 75,000 garages addressable for first-time digital adoption |
| Aftermarket sub-segment | projected USD 9.8 billion by 2025 |
| Policy tailwind | Saudi Vision 2030: digital economy, SME empowerment, automotive localisation |
| Geographic rollout | Year 1 Riyadh; Year 2 Jeddah, Dammam, Khobar; Year 3 GCC (Dubai, Doha, Kuwait City, Muscat, Manama) |

The market is large, fragmented, and under-digitised. Word of mouth between garage owners in Riyadh, Jeddah, and Dammam drives both adoption and churn faster than any paid channel.

## Customer segments and pain points

| Segment | Needs | Biggest pain |
|---|---|---|
| Independent garages (1 to 5 locations) | Scheduling, CRM, inventory, ease of use | Owner loses 15+ hours a week to admin; USD 75K to 150K a year of recoverable cash flow |
| Multi-branch operators and franchises | Consolidation, inventory across sites, revenue control | USD 100K to 200K inventory savings; USD 50K to 200K a year franchise revenue leakage |
| Fleet operators | Predictive maintenance, fleet health, compliance | USD 75K to 150K a year in downtime |
| Parts suppliers and distributors | Ordering, demand forecasting, supplier dashboards | Parts managers spend 15 hours a week ordering; USD 60K to 80K of capital tied up |
| Vehicle owners | Self-service booking, transparency, loyalty, reminders | Not knowing when the car is ready or why the bill exceeds the quote |
| Staff | Less paperwork | Advisors lose 20+ hours a week to phone calls; technicians 10 to 15 hours to paperwork; accountants 50+ hours a month to data entry |

Quantified outcomes the platform is positioned on: 15 to 25% revenue uplift, 20 to 40% cost reduction, 40 to 60% admin-time reduction, 35 to 45% CSAT improvement, 10 to 15 point margin improvement.

## Competitive landscape

Positioned against AutoLeap, Tekmetric, Mitchell1, and GaragePlug on Arabic-first UX, ZATCA compliance, AI predictive maintenance, spare-parts management, and multi-outlet scale. The compliance spine is treated as the durable moat: as GCC regulators tighten (ZATCA Phase 3, UAE FTA e-invoicing, Bahrain NBR), the platform never has to retrofit.

## How a Saudi workshop operates

### The service loop

Customer drop-off, vehicle check-in (mileage, condition, fuel, photos), diagnostic intake, quote, customer approval, parts ordering, technician assignment, in-bay work, quality control, wash and valet, pickup, invoice and payment, post-service follow-up. Every step has an Arabic and an English version in the workflow library.

### Service and parts taxonomy

Services sit in a four-level tree (category, group, item, labour code) with about 500 standard labour codes, each carrying Arabic and English names, estimated minutes, skill tier, and common upsells. Parts are grouped (engine, transmission, brake, electrical, body, interior, consumables) with OE, OEM-equivalent, and aftermarket cross-references, fitment data, and a top-500 SKU common-stock list per garage size.

### Pricing norms

Labour-rate ranges by garage tier, Saudi parts-margin norms, parts warranty of 3 to 12 months plus a labour warranty, and discount conventions for corporate, fleet, and regular customers.

### Common scenarios

Insurance-claim repair, fleet maintenance contract billing, in-warranty versus out-of-warranty repair, comebacks and re-work, customer-supplied parts, several vehicles for one customer, cash versus deferred payment, damaged-part disputes with suppliers.

## The Saudi calendar and climate

| Factor | Effect on a workshop |
|---|---|
| Heat | Battery, AC, hose, and electronics failures dominate summer; peak-demand playbook |
| Sand and dust | Filter and intake checks on every service |
| Long highway driving | Distinct wear patterns; tyre and brake demand |
| Ramadan | 36-hour working week; shifted hours and evening peaks |
| Hajj and Umrah | Seasonal fleet and rental demand |
| Eid | Demand surges in the preceding week |
| School holidays | Trip-prep demand |
| Working week | 48 hours standard, Friday rest mandatory |

## The ecosystem

| Player | What matters |
|---|---|
| ZATCA | Fatoorah e-invoicing, 15% VAT, 2.5% Zakat; the annual review |
| Insurers | Panel norms, claim photo checklists, repair authorisation forms, direct billing versus reimbursement; CCHI and Tameeni references where relevant |
| Fleets | Telecom, logistics, public sector, banking; contract structures; acceptable invoice formats; Etimad procurement nuances for government |
| Parts distributors | Marketplace integration target: 5 distributors by month 24, 25 by Year 4 |
| Payments | Mada, STC Pay, Apple Pay via SAMA-licensed partners |
| Labour and Saudization | GOSI, Nitaqat tiers, Iqama renewals, end-of-service |
| Vocational training | TVTC pipeline for technicians; Customer Academy |
| Industry events | Saudi Auto-Aftermarket Show (Riyadh), Automechanika Riyadh, Jeddah, and Dubai, LEAP, Monsha'at SME Week, chamber events |

## Talking to Saudi customers

Customer messages the platform drafts replies for, each with warm, neutral, and firm variants in Saudi business register: "Is my car ready?", "Why is it more than the quote?", "Can I pay later?", "I want to talk to the manager.", "I'll come tomorrow inshallah.", "Can you arrange a tow?". WhatsApp is the primary channel; SMS is the fallback; every message exists in Arabic and English.

## Open items

- Confirm the market-size figures against the latest market analysis document.
- Confirm the current count of distributor and insurer integrations live.
- Confirm the labour-code library size in the current build `[to confirm]`.
