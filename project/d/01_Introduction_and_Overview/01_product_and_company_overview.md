# Product and Company Overview

| | |
|---|---|
| **Audience** | New employees, board members, investors, partners, auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_handbook_structure_and_reading_guide.md](02_handbook_structure_and_reading_guide.md) · [../02_Project_Management_and_Strategy/02_strategic_plan.md](../02_Project_Management_and_Strategy/02_strategic_plan.md) · [../05_Product_Architecture_and_Design/01_system_architecture.md](../05_Product_Architecture_and_Design/01_system_architecture.md) |

## Summary

This document is the front door of the SALIS AUTO Corporate Handbook. It states what the company sells, who it sells to, where the product stands today, and the principles that every later section of the handbook assumes. Read it first; every other section refers back to the facts fixed here.

## What SALIS AUTO is

SALIS AUTO (also written SalisAuto; engineering branches call it SLIS-GMS) is a cloud-native, multi-tenant SaaS automotive ERP and Garage Management System built for Saudi Arabia and the wider MENA region. Its tagline is "World-Class Garage Management System."

The platform unifies, in one product, the operations that a garage would otherwise run across 10 to 15 disconnected tools:

| Operational area | What the platform covers |
|---|---|
| Job cards and workshop lifecycle | Check-in, inspection, estimate, repair, quality control, delivery |
| Vehicles | Registry, VIN decode, service history, fleet and loaner management |
| Parts and inventory | Stock, suppliers, purchase orders, marketplace, B2B parts network |
| Finance and accounting | Invoicing, payments, VAT, Zakat, ten bilingual accounting modules |
| HR | Saudi labour-law leave, GOSI, Iqama tracking, payroll, end-of-service |
| CRM and customer experience | Portals, loyalty, reviews, WhatsApp and SMS, AI chatbot |
| Compliance | ZATCA Phase 2 e-invoicing, PDPL, NCA-ECC, audit trails |

The product originated as three separate systems (Garage Management, Spare Parts, Clients/CRM) and was consolidated into a single full-stack TypeScript application served from one port.

## Status and scale

| Fact | Value |
|---|---|
| Status | Production-ready, live in Saudi Arabia, ZATCA Phase 2 (Fatoorah) compliant |
| Modules | 156+ |
| UI pages | 235 |
| Database tables | 320+ (current schema 407) |
| API endpoints | 1,000+ (legacy monolith ~1,100; modular catalog ~483 across ~110 route files) |
| Professional roles | 24 |
| Navigation groups | 18 workflow-based groups |
| UI languages | 7 (English, Arabic RTL primary, French, Spanish, German, Chinese, Hindi) |
| Translation keys | 2,000+ |
| Design system | v14.0.0, dark-first, WCAG 2.1 AA target |
| Support | support@salisauto.app · https://salisauto.app |

The platform is delivered through several portals on the same backend: the main dashboard, Customer Portal, VIP client portal, Technician portal (desktop and mobile), Customer mobile PWA, Vendor/Supplier portal, Purchase Agent portal, Parts Network, and Kiosk check-in. Native iOS and Android apps are planned.

## Vision, mission, and pillars

**Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."

**Mission.** Eliminate operational inefficiency through deep digital transformation that connects customers, technicians, parts suppliers, and management.

**Vision pillars and what they mean in practice.**

| Pillar | Product rule it produces |
|---|---|
| Professional | Enterprise-grade compliance stack: ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, audit trails |
| Modern | React 18 + TypeScript, dark-first design system, real-time WebSockets, AI throughout |
| Trustworthy | Tenant isolation by `garageId`, RBAC across 24 roles, SHA-256 blockchain service history, 5-year invoice archival |
| Accessible | Arabic-first with full RTL, Hijri and Gregorian calendars, WCAG 2.1 AA, mobile PWAs, 24/7 self-service |

Long-term pillars are Technological Leadership (AI and IoT), Global Reach, and Partnership Expansion.

## Who we serve

| Segment | Typical need |
|---|---|
| Independent garages (1 to 5 locations) | Replace paper and spreadsheets, issue compliant invoices |
| Multi-branch operators | Consolidated reporting and branch-scoped permissions |
| Franchise networks | White-label theming, franchise command center |
| OEM service centres | Warranty, parts catalog integration, brand standards |
| Fleet operators | Consolidated billing, vehicle health, predictive maintenance |
| Mobile mechanics and specialty shops | Route optimisation, lightweight mobile workflows |
| Insurance repair networks | Claim-linked job cards and damage assessment |

Primary market is the Kingdom of Saudi Arabia. Expansion follows KSA to the UAE and Bahrain, then Kuwait, Qatar, and Oman, then Egypt and Jordan.

## Commercial model in one page

- **Subscription tiers.** Basic, Standard (called Premium in older documents), and Premium, plus a bespoke Enterprise layer. SLA uptime is 99.5%, 99.9%, and 99.95% with service credits of 5%, 10%, and 15%.
- **Revenue streams.** Subscription (70% in Year 1 falling to 60% in Year 3), transactions (20% rising to 30%), advertising (10%).
- **Financial plan.** Revenue of $1.1M (Year 1, Riyadh), $2.25M (Year 2, KSA cities), $4.5M (Year 3, GCC). Break-even in 18 to 24 months. Growth target 25% per quarter.
- **Customer ROI reference.** A mid-size garage (5 bays, 10 technicians, 200 jobs per month) pays about SAR 3,000 per month and gains about SAR 20,200, netting SAR 17,200 per month, with payback under one month and 708% annual ROI.
- **Implementation.** Mid-size SaaS deployment in 4 to 6 weeks; enterprise or franchise rollout in 8 to 10 months.

Full detail is in section 03 (Business and Financials).

## Technology in one page

| Layer | Choice |
|---|---|
| Frontend | React 18, TypeScript, Vite, shadcn/ui, Tailwind, wouter, TanStack Query v5 |
| Backend | Node.js, Express, Passport.js sessions, Zod validation, WebSockets |
| Data | PostgreSQL (Neon or pg) through Drizzle ORM, Redis |
| Production stack | Docker Compose with Caddy, Postgres, Redis, Uptime Kuma |
| AI | OpenAI GPT-4o / GPT-5 plus custom ML models |

Performance targets are initial load under 3 seconds, average API response under 200 ms (SLA 95th percentile under 500 ms), and 99.5% or better uptime.

## Brand essentials

- Palette: blue gradient #0A5ED7 to #0BB3FF for primary actions and success; deep navy #0B1F3B for navigation and dark surfaces; action orange #F97316 reserved for warnings and CTAs.
- Logo appears only in approved locations (sidebar header and authentication screens).
- Tone: professional, direct, bilingual. Arabic is a first-class language, never an afterthought.

## How to use this overview

1. New staff: read this document, then the reading guide, then the section for your function.
2. Sales and partners: pair this document with section 03 and the pricing document.
3. Auditors and enterprise buyers: continue to sections 08 and 09.
4. Engineers: continue to sections 05, 07, and 08.

## Open items

- Role count differs across sources (24 in the fact sheet, 14 in the PRD, 6 in the training orientation). The handbook uses 24 as canonical; the smaller sets are subsets used in specific documents. `[to confirm]` which set the current build enforces.
- Endpoint totals vary by counting method (legacy monolith versus modular catalog); both figures are given above.
