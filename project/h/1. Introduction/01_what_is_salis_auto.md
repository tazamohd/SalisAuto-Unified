# What Is SALIS AUTO

| | |
|---|---|
| **Audience** | Anyone new to the platform: owners, managers, partners, investors, new staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_who_this_handbook_is_for_and_how_to_read_it.md`, `../2. Core Functionalities/README.md`, `../11. References and Appendices/03_roles_and_modules_quick_tables.md` |

## Summary

SALIS AUTO is a cloud-native, multi-tenant Software-as-a-Service platform that runs an automotive service business end to end. It combines a Garage Management System with the finance, HR, CRM, and compliance functions of an ERP, and it is built for Saudi Arabia first. This document introduces the product, the problem it solves, its scale and technology, and the vision that shapes it. The tagline is "World-Class Garage Management System".

## The problem SALIS AUTO solves

A typical garage runs on a patchwork of tools: a job book or spreadsheet for work orders, a separate billing application, a desktop accounting package, paper inspection sheets, WhatsApp for customer updates, and manual VAT and ZATCA e-invoicing work at month end. Source material puts the replaced stack at ten to fifteen disconnected tools. That fragmentation costs time, causes scheduling conflicts, hides parts stock, and makes Saudi compliance a chore.

SALIS AUTO replaces the patchwork with one system. Every job card, vehicle, part, invoice, payslip, and customer message lives in the same database, isolated per garage. The platform is live in Saudi Arabia and is ZATCA Phase 2 (Fatoorah) e-invoicing compliant. The Saudi market context in the briefs: an SAR 18.5 billion automotive service industry in 2025 with roughly 85,000 garages, of which only about 12% are digitised.

## Product identity at a glance

| Item | Detail |
|---|---|
| Product name | SALIS AUTO (also SalisAuto; engineering branches use SLIS-GMS) |
| Category | Multi-tenant SaaS automotive ERP and Garage Management System |
| Primary market | Kingdom of Saudi Arabia, then GCC and wider MENA |
| Status | Production-ready, live in Saudi Arabia, ZATCA Phase 2 compliant |
| Support | support@salisauto.app and https://salisauto.app |
| Licence | Proprietary |
| Languages | 7 UI languages: English, Arabic (RTL, primary), French, Spanish, German, Chinese, Hindi; 2,000+ translation keys |
| Calendar | Hijri and Gregorian dual display |

## What the platform contains

The platform is organised into 18 workflow-based navigation groups that follow the order of a real service visit: Dashboard, Customer Intake, Vehicle, Inspection, Diagnostics, Service Planning, Parts, Service Execution, Quality, Billing, Analytics, Customer Experience, Team and HR, Compliance, Enterprise and Franchise, Emerging Tech, AI and Automation, and System and Settings.

| Scale measure | Figure |
|---|---|
| Feature modules | 156+ |
| UI pages | 235 |
| Database tables | 320+ (current schema 407) |
| API endpoints | 1,000+ (legacy monolith about 1,100; modular catalog about 483 across about 110 route files) |
| Professional roles | 24 |
| Navigation groups | 18 |

An older module catalogue counts 141 modules across 13 phases. The engineering audit that reports 156+ modules across 14 phases is more recent and is used throughout this handbook.

## Portals and audiences

SALIS AUTO is a multi-sided platform. Staff use the main dashboard, technicians use a desktop and mobile technician portal, and outside parties reach their own surfaces.

| Portal | Who uses it |
|---|---|
| Main dashboard | Owners, managers, advisors, finance, HR, and other staff roles |
| Technician portal (desktop and mobile) | Technicians and lead technicians |
| Customer Portal and customer mobile PWA | Retail customers booking, tracking, and paying |
| VIP client portal | High-value and business accounts, with e-signature |
| Vendor / Supplier portal | Suppliers acknowledging orders and confirming deliveries |
| Purchase Agent portal | Buying staff managing supplier orders |
| Parts Network | Garages sharing and quoting parts between each other |
| Kiosk check-in | Walk-in customers on a tablet at reception |

Native iOS and Android apps are planned. Today's mobile experience is the Progressive Web App.

## Technology in one paragraph

The front end is React 18 with TypeScript and Vite, using shadcn/ui and Tailwind, wouter for routing, and TanStack Query v5 for data. The back end is Node and Express with Drizzle ORM on PostgreSQL, Redis, Passport.js sessions, Zod validation at every API boundary, and WebSockets for real-time updates such as bay status and chat. The production Docker Compose stack adds Caddy, Postgres, Redis, and Uptime Kuma. Design System v14.0.0 is dark-first and targets WCAG 2.1 AA. Performance targets are an initial load under 3 seconds, average API response under 200 ms, and 99.5% or better uptime.

## Vision and pillars

The stated vision is: "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today." Four pillars turn that into product rules.

| Pillar | What it means in the product |
|---|---|
| Professional | Enterprise compliance: ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, audit trails |
| Modern | Current web stack, real-time layer, AI throughout (OpenAI GPT-4o/GPT-5 plus custom ML) |
| Trustworthy | Tenant isolation by `garageId`, RBAC across 24 roles, SHA-256 blockchain service history, 5-year invoice archival |
| Accessible | Arabic-first with full RTL, dual calendar, WCAG 2.1 AA, mobile PWAs, 24/7 customer self-service |

Brand discipline follows the same logic. The blue gradient from #0A5ED7 to #0BB3FF marks primary actions, deep navy #0B1F3B carries navigation and dark surfaces, and action orange #F97316 is reserved for warnings and calls to action.

## Who it is for

| Segment | Typical need |
|---|---|
| Independent garages (1 to 5 locations) | Replace paper and spreadsheets, get ZATCA compliance out of the box |
| Multi-branch operators | Consolidated reporting, shared inventory, branch-level roles |
| Franchise networks | White-label branding, revenue-sharing rules, cross-location analytics |
| OEM service centres | OEM software subscriptions, warranty and recall workflows |
| Fleet operators | Fleet accounts, maintenance schedules, telematics |
| Mobile mechanics and specialty shops | Route optimisation, focused module sets |
| Insurance repair networks | Damage assessment, claim documentation, tamper-proof history |

## Commercial shape

There are three subscription tiers, Basic, Standard, and Premium, plus bespoke Enterprise agreements. Older documents call the middle tier Premium; the current naming is used here. Uptime commitments are 99.5%, 99.9%, and 99.95% with service credits of 5%, 10%, and 15%. A mid-size SaaS implementation takes 4 to 6 weeks; an enterprise or franchise rollout takes 8 to 10 months.

The reference ROI case is a five-bay, ten-technician garage doing 200 jobs a month.

| ROI line | Monthly figure |
|---|---|
| Cost (of which subscription SAR 2,500) | SAR 3,000 |
| Benefit | SAR 20,200 |
| Net benefit | SAR 17,200 |
| Payback | Under 1 month; 708% annual ROI |

## How SALIS AUTO is positioned

The briefs position SALIS AUTO as the only regional platform that is at once Arabic-native with full RTL, ZATCA-certified for Phase 1 and Phase 2 out of the box, AI-native with real GPT-4o features in production, and multi-tenant franchise-ready from day one. Competing categories are legacy desktop dealer systems, generic ERPs such as SAP and Oracle, simple billing apps, and international garage software without Arabic and ZATCA support.

Early-adopter outcomes cited in the briefs:

| Outcome | Reported change |
|---|---|
| Admin overhead | 20 to 30% reduction |
| Scheduling conflicts | 40% fewer |
| Bay utilisation | 15% higher |
| No-shows | 60% fewer |
| Licensing savings from replaced tools | SAR 15,000 to 40,000 per year |

## Open items

- Native iOS and Android release dates `[to confirm]`.
- Whether the 141-module catalogue or the 156+ engineering audit is the figure used in current sales collateral `[to confirm]`.
