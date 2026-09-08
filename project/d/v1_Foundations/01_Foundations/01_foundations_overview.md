# Foundations Overview

| | |
|---|---|
| **Audience** | Anyone new to SALIS AUTO: product, sales, support, onboarding, engineering |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_core_concepts_and_domain_model.md](02_core_concepts_and_domain_model.md), [03_tenancy_roles_and_navigation.md](03_tenancy_roles_and_navigation.md), `../../01_Introduction_and_Overview`, `../../v2_Developer_Pack` |

## Summary

This document is the one-page answer to "what is SALIS AUTO and why does it exist." It fixes the names, numbers, and positioning statements that every other document in the PROJECT tree assumes, so that later packs can reference them without restating them. Where sources disagree on a number, the value used here is the one from the product fact sheet, with the older value noted.

## What the product is

SALIS AUTO (also written SalisAuto in product docs; engineering branches call it SLIS-GMS) is a cloud-native, multi-tenant SaaS automotive ERP and Garage Management System built for Saudi Arabia and the wider MENA region. Its tagline is "World-Class Garage Management System." It unifies, in one platform:

| Operational area | What it replaces in a typical garage |
|---|---|
| Job cards and service execution | Paper job sheets, whiteboards, standalone workshop software |
| Vehicles and customers | Spreadsheets, a separate CRM |
| Parts and inventory | Separate stock system, supplier phone calls |
| Finance and accounting | Standalone billing and accounting packages |
| HR and payroll | Manual timesheets, separate payroll tool |
| Customer experience | Ad-hoc SMS/WhatsApp, no loyalty or feedback loop |
| Compliance | Manual VAT/ZATCA handling, manual audit preparation |

The product is production-ready and live in Saudi Arabia, with ZATCA Phase 2 (Fatoorah) e-invoicing compliance. Support runs through support@salisauto.app and https://salisauto.app. The licence is proprietary.

The earliest planning material described three separate systems: GMS (garage management), SP (spare parts), and Clients (CRM), talking over internal REST. The shipped product collapses these into a single full-stack TypeScript + PostgreSQL + Vite application served from one port. That history explains why some older documents still use the three-system framing.

## Vision, mission, and pillars

- **Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."
- **Mission.** Eliminate operational inefficiency through deep digital transformation that connects customers, technicians, parts suppliers, and management.
- **Five formal project objectives.** Core modules; efficiency and cost reduction; customer and partner engagement; data-driven decisions; scalability and security ready for global expansion.

The four vision pillars are not slogans; each one maps to hard product rules.

| Pillar | What it means in the product |
|---|---|
| Professional | Enterprise compliance stack: ZATCA Phase 2, VAT 15%, Zakat 2.5%, ISO 9001 QMS module, GOSI, audit trails |
| Modern | React 18 + TypeScript + Vite, shadcn/ui, dark-first Design System v14.0.0, real-time WebSockets, AI throughout (OpenAI GPT-4o/GPT-5 plus custom ML) |
| Trustworthy | Per-tenant isolation by `garageId`, RBAC across 24 roles, SHA-256 blockchain-style service history, 5-year invoice archival, full audit logging |
| Accessible | 7 UI languages with Arabic RTL as the primary locale, Hijri + Gregorian dual calendar, WCAG 2.1 AA target, mobile-first PWA companions, 24/7 customer self-service |

Long-term strategic pillars are Technological Leadership (AI + IoT), Global Reach, and Partnership Expansion.

## Scale at a glance

| Measure | Value | Note |
|---|---|---|
| Modules | 156+ | Across 121 unique routes in the sidebar |
| UI pages | 235 | Later QA inventories count 246 to 249 page components; the fact sheet value is used |
| Database tables | 320+ | Current schema file holds 407 tables; older docs say 230+ (v10) and 290+ (production cut) |
| API endpoints | 1,000+ | Legacy monolith about 1,100; modular catalog about 483 endpoints across about 110 route files |
| Professional roles | 24 | 25 if Apprentice Technician is counted separately |
| Navigation groups | 18 | Workflow-ordered; originally 11 |
| UI languages | 7 | English, Arabic (RTL, primary), French, Spanish, German, Chinese, Hindi; 2,000+ translation keys. One older brief lists a different roadmap set (Urdu, Tagalog, Bengali, Indonesian); the shipped locale files are authoritative |
| Design System | v14.0.0 | Dark-first, WCAG 2.1 AA target |

Performance posture: initial load under 3 s, API average under 200 ms (SLA 95th percentile under 500 ms), uptime 99.5% or better, zero TypeScript errors as a build target.

## Portals and audiences

SALIS AUTO is a multi-sided platform. One codebase serves several surfaces, each with its own layout shell and role filter.

| Portal | Primary users |
|---|---|
| Main dashboard | Owners, managers, advisors, finance, HR, compliance |
| Customer Portal (web) and Customer mobile PWA | Vehicle owners: appointments, history, invoices, tracking, chat |
| VIP client portal | High-value customers, adds e-signature |
| Technician portal (desktop + mobile) | Technicians and lead technicians executing job cards |
| Vendor / Supplier portal | Suppliers acknowledging purchase orders and confirming deliveries |
| Purchase Agent portal | Purchasing staff managing supplier orders |
| Parts Network (B2B) | Multi-supplier competitive quoting |
| Kiosk check-in | Walk-in customers at the front desk |

Native iOS and Android apps are planned; today the mobile experience is PWA-based.

## Who it is for and how it is positioned

Target customers, in order of fit: independent garages with 1 to 5 locations, multi-branch operators, franchise networks, OEM service centres, fleet operators, mobile mechanics, specialty shops, and insurance repair networks.

The primary market is the Saudi automotive service sector. The briefs cite a SAR 18.5 B market in 2025 with 85,000 garages, only 12% digitised, growing at 8.2% CAGR to 2030, with Saudi Vision 2030 as the tailwind. Expansion runs KSA → UAE → Bahrain → Kuwait/Qatar/Oman, then Egypt and Jordan.

Positioning against alternatives:

1. **Legacy desktop DMS.** No cloud, no Arabic-native RTL, no ZATCA.
2. **Generic ERPs (SAP, Oracle).** Expensive, not garage-shaped, long implementations.
3. **Simple billing apps.** No job cards, inventory, HR, or compliance depth.
4. **International garage software.** Lacks Arabic and ZATCA out of the box.

SALIS AUTO claims to be the only regional platform that is simultaneously Arabic-native, ZATCA-certified for Phase 1 and Phase 2, AI-native, and multi-tenant franchise-ready from day one. Documented early-adopter outcomes include 20 to 30% lower admin overhead, 40% fewer scheduling conflicts, 15% higher bay utilisation, and 60% fewer no-shows, replacing 10 to 15 disconnected tools.

## Commercial frame (for orientation only)

- Three subscription tiers, Basic / Standard / Premium, plus bespoke Enterprise. Older documents call the middle tier Premium; use Standard.
- SLA uptime 99.5% / 99.9% / 99.95% by tier, with service credits of 5% / 10% / 15%.
- Reference ROI for a mid-size garage (5 bays, 10 technicians, 200 jobs/month): SAR 3,000/month cost against SAR 20,200/month benefit, payback under one month.
- Implementation: 4 to 6 weeks for a mid-size SaaS rollout; 8 to 10 months for enterprise or franchise programmes.

Detailed pricing and financial plans live in `../../03_Business_and_Financials`.

## Brand essentials

- Palette: blue gradient #0A5ED7 → #0BB3FF for primary actions and success; deep navy #0B1F3B for navigation and dark surfaces; action orange #F97316 reserved for warnings and calls to action.
- Logo placement is restricted to the sidebar header and authentication screens.
- Theme posture is dark-first and monochrome with brand accents.

## Open items

- Confirm which page count (235 vs 246/249) should be the published figure going forward.
- Confirm the current shipped language list against the locale files before quoting the older roadmap languages.
- Native mobile app dates are `[to confirm]`.
