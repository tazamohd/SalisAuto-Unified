# Executive Summary

| | |
|---|---|
| **Audience** | Executives, investors, decision makers at prospective customers, senior recruits |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_platform_at_a_glance.md`, `03_key_metrics_and_milestones.md`, `../4-Business and Financial Planning Documents_/` |

## Summary

SALIS AUTO is a cloud-native, multi-tenant garage management system and automotive ERP built for Saudi Arabia and the wider MENA market. It replaces the paper job cards, spreadsheets, and disconnected billing apps that most workshops still run on with one Arabic-first platform that is ZATCA Phase 2 compliant out of the box. The product is in production and live in the Kingdom, sold on a three-tier subscription with transaction and advertising revenue alongside it.

## The problem

The Saudi vehicle aftermarket runs on manual process. A typical independent garage keeps job cards on paper, coordinates technicians over WhatsApp, tracks parts in a spreadsheet, and issues invoices from a separate application that the accountant reconciles by hand at month end. Three costs follow:

- **Advisor time goes to status calls** rather than to selling work, because customers have no way to see their own vehicle's progress.
- **Bays sit idle** because no-shows are neither predicted nor prevented.
- **Parts are ordered from memory**, so fast movers stock out while slow movers absorb working capital.

The alternatives on offer do not fit. Imported garage software is English-only, priced in dollars, and carries no ZATCA integration. Generic enterprise systems from the large vendors need a consultant before they resemble a workshop. Simple billing apps solve invoicing and nothing else.

## The product

One platform covering the full service lifecycle: appointment, check-in, job card, diagnostics, estimate, customer approval, parts, labour, quality control, invoice, payment, follow-up. Around that core sit inventory and purchasing, accounting, HR and payroll, customer relationship management and marketing, business intelligence, and a compliance layer built for Saudi requirements rather than adapted to them.

| Dimension | Detail |
|---|---|
| Delivery | Multi-tenant software as a service, isolated per tenant by garage identifier at the storage, API, session, and database layers |
| Interfaces | Main dashboard, customer portal, VIP client portal, technician desktop and mobile, customer mobile progressive web app, vendor and supplier portal, purchase agent, parts network, kiosk check-in |
| Intelligence | Assistant and chatbot, predictive maintenance, smart scheduling and assignment, dynamic pricing, computer-vision quality control, retrieval-augmented staff assistant |
| Localisation | Seven interface languages with Arabic right-to-left as the primary locale, over 2,000 translation keys, Hijri calendar support |
| Compliance | ZATCA Phase 2 e-invoicing, 15 percent VAT, 2.5 percent Zakat, GOSI, Saudi labour law, Nitaqat, PDPL, national cybersecurity controls |

## The market

The addressable market is the Kingdom's independent and multi-brand workshops, franchise networks, dealership service centres, fleet operators, insurance repair networks, and specialty shops, followed by the same segments across the Gulf. The Vision 2030 digitisation agenda and mandatory e-invoicing have turned software adoption from a preference into a compliance requirement, which shortens the sales cycle for a product that is compliant by default.

## The business model

Three revenue streams. Subscriptions are the core, tiered Basic, Standard, and Premium with a bespoke Enterprise layer, billed monthly or annually. Transaction revenue rides on parts marketplace commission and payment processing. Advertising revenue comes from automotive promotions placed at workflow-relevant moments. The mix moves from 70/20/10 in year one to 60/30/10 in year three as marketplace volume compounds.

The reference customer, a five-bay garage with ten technicians running about 200 jobs a month, pays roughly SAR 3,000 a month all-in and recovers about SAR 20,200 in monthly benefit from labour efficiency, no-show reduction, parts upsell, software consolidation, VAT compliance, and inventory optimisation. Net benefit is about SAR 17,200 a month, with payback inside the first month.

## Status

Production-ready and live in Saudi Arabia with full ZATCA Phase 2 compliance. The platform carries 156 or more modules across 235 interface pages, over 1,000 API endpoints, 24 professional roles, and 18 workflow-based navigation groups, on a schema that has grown to 407 tables. Uptime commitments run from 99.5 percent on Basic to 99.95 percent on Premium, with service credits of 5 to 15 percent of the monthly fee on breach.

## Where each reader goes next

| Reader | Next step |
|---|---|
| Prospective customer | The product and module folder in this pack, then the proof-of-concept bundle in `../../salisauto_POC_Commercial_Bundle7` |
| Technical evaluator | The technical specification folder in this pack, in full |
| Investor | The business and financial folder, then `../../c/Executive_Pack` |
| Partner | `../../salisauto_Partner_Enablement_Bundle19` |
| New senior hire | `../../a/07_Study_Guide`, then this pack end to end |

## Open items

- Live tenant count and named reference customers are held outside this pack. Both need owner permission before external use. `[to confirm]`
- Current funding stage and round detail sit in the investor documentation rather than here. `[to confirm]`
