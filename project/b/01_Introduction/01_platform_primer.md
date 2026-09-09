# SALIS AUTO Platform Primer

| | |
|---|---|
| **Audience** | Anyone new to the project: new hires, partners, auditors, investors, contractors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_how_to_use_this_documentation_set.md`, `../01_Introduction & Overview/01_product_overview.md`, `../03_Technical Docs/01_architecture.md` |

## Summary

This primer answers the four questions every newcomer asks in their first hour: what SALIS AUTO is, where it came from, how big it is, and whether it is real. It is deliberately short. Deeper material on every topic lives in the sibling folders listed in the reading guide.

## What SALIS AUTO is

SALIS AUTO (also written SalisAuto; engineering branches call it SLIS-GMS) is a cloud-native, multi-tenant SaaS automotive ERP and Garage Management System built for Saudi Arabia and the wider MENA region. Its tagline is "World-Class Garage Management System".

One platform replaces the 10 to 15 disconnected tools a typical workshop runs today. It unifies:

| Domain | What it covers |
|---|---|
| Service operations | Appointments, check-in, job cards, technician dispatch, quality control, delivery |
| Vehicles | Registry, VIN decode, history, fleet tracking, loaner vehicles |
| Parts and inventory | Spare parts, suppliers, purchase orders, marketplace, B2B parts network |
| Finance and accounting | Invoicing, payments, double-entry accounting, VAT 15%, Zakat 2.5%, ZATCA Phase 2 e-invoicing (Fatoorah) |
| People | HR, payroll with GOSI, Saudi labour law leave types, Nitaqat/Saudization tracking |
| Customer experience | Customer portal, VIP client portal, loyalty, referrals, reviews, WhatsApp and SMS |
| Compliance | ZATCA, PDPL, NCA-ECC, MoCI consumer protection, audit trails |
| Intelligence | AI assistant, chatbot, predictive maintenance, smart scheduling, computer-vision QC |

The stated vision is: "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform, empowering garage operators with the tools of tomorrow, today." The four brand pillars are Professional, Modern, Trustworthy, and Accessible.

## Where it came from: the three-system origin

The earliest planning material described SALIS AUTO as three cooperating systems talking to each other over internal REST:

| Original system | Purpose | Where it lives today |
|---|---|---|
| **GMS** (Garage Management System) | Appointments, repair orders, technicians, invoices | Core Operations and Billing navigation groups |
| **SP** (Spare Parts) | Parts catalogue, stock, suppliers, ordering | Parts & Inventory navigation group and the Parts Network portal |
| **Clients** (CRM) | Customer records, communication, loyalty | Customer Intake, Customer Experience & Growth groups, and the Customer Portal |

The shipped product collapsed these into a single full-stack TypeScript application served from one port. Engineering reports describe 156+ modules delivered across 14 phases, consolidating what was first proposed as a microservices estate. The legacy monolithic route file (about 1,100 endpoints) is being decomposed progressively into modular domain route files; roughly 483 endpoints now sit in about 110 modular files.

## How big it is

| Measure | Value |
|---|---|
| Feature modules | 156+ |
| UI pages | 235 |
| Database tables | 320+ documented; current schema file defines 407 |
| API endpoints | 1,000+ (legacy monolith about 1,100; modular catalogue about 483) |
| Professional roles | 24 |
| Navigation groups | 18, ordered by workshop workflow |
| UI languages | 7 (English, Arabic RTL as primary, French, Spanish, German, Chinese, Hindi) |
| Translation keys | 2,000+ |
| Portals | Main dashboard, Customer Portal, VIP client, Technician (desktop and mobile), Customer mobile PWA, Vendor/Supplier, Purchase Agent, Parts Network, Kiosk check-in |

## Technology in one paragraph

The frontend is React 18 with TypeScript and Vite, using shadcn/ui on Tailwind, wouter for routing, and TanStack Query v5 for server state. The backend is Node and Express with Drizzle ORM on PostgreSQL (Neon or standard pg), Redis for rate limiting and queues, Passport.js sessions, WebSockets for real-time updates, and Zod validation shared between client and server. The production stack runs under Docker Compose with Caddy for automatic HTTPS, Postgres, Redis, and Uptime Kuma. Design System v14.0.0 is dark-first with a WCAG 2.1 AA target. Tenant isolation is enforced by `garageId` at the storage, API, session, and database layers.

## Current status

- **Production-ready and live in Saudi Arabia.** ZATCA Phase 2 e-invoicing is compliant.
- **Support:** support@salisauto.app and https://salisauto.app.
- **Closure report headline metrics** (target vs actual): MRR $120K vs $100K, uptime 99.7% vs 99.5%, CSAT 88% vs 85% or better, feature adoption 75% vs 70%, support response 3.5 h vs under 4 h, three-month retention 90% vs 85%.
- **Performance targets:** initial load under 3 s, API under 200 ms average, 99.5%+ uptime.
- **Commercial model:** three subscription tiers (Basic, Standard, Premium) plus bespoke Enterprise, with SLA uptime of 99.5% / 99.9% / 99.95%.
- **Next horizon (Phase 2):** native iOS and Android apps, UAE and Bahrain entry, hardware integrations, completion of the modular route decomposition, and AI Governance v2. See `../05_Phase2/`.

## Ten terms you will hear on day one

| Term | Meaning |
|---|---|
| Job card | The central work record for one vehicle visit; six states from Draft to Completed |
| ZATCA / Fatoorah | Saudi tax authority and its e-invoicing programme; Phase 2 requires signed, cleared XML invoices with QR codes |
| garageId | The tenant key that scopes every record to one garage |
| Navigation group | One of 18 sidebar sections ordered by the workshop workflow |
| Portal | A separate layout for a distinct audience (customer, technician, purchase agent, vendor) |
| RBAC | Role-based access control across 24 roles with per-user overrides |
| Hijri | The Islamic calendar shown alongside Gregorian on statements |
| GOSI | Saudi social insurance, reflected in payroll |
| Nitaqat | Saudization quota programme tracked in HR |
| PDPL | Saudi Personal Data Protection Law, driving privacy-by-design and 72-hour breach notification |

## Open items

- The exact current table count (320+ in briefs, 407 in the schema file) should be re-derived from the repository before quoting externally.
- The endpoint split between legacy and modular routers changes with every decomposition sprint; treat the numbers above as a dated snapshot.
