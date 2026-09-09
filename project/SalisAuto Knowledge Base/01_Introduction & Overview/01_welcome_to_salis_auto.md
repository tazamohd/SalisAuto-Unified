# Welcome to SALIS AUTO

| | |
|---|---|
| **Audience** | New users, prospective customers, partners, new team members |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_platform_tour.md`, `03_key_concepts_and_glossary.md`, `../03_Business & Financial Documentation/01_pricing_plans_explained.md`, `../../2/product-overview.md` |

## Summary

This article introduces SALIS AUTO, the "World-Class Garage Management System", to someone who has never used it. It explains what the product does, who it is built for, the vision behind it, and the scale of what has been shipped. It exists so that every other article in this knowledge base can assume a shared baseline.

## What SALIS AUTO is

SALIS AUTO (written SalisAuto in product documents and SLIS-GMS in engineering branches) is a cloud-native, multi-tenant SaaS automotive ERP and Garage Management System. It was purpose-built for the Saudi Arabian service market and the wider MENA region, and it is in production today with full ZATCA Phase 2 e-invoicing compliance.

One platform replaces the 10 to 15 disconnected tools a typical garage runs today. It unifies:

| Area | What lives there |
|---|---|
| Service operations | Appointments, estimates, job cards, technician assignment, quality checks |
| Vehicles and customers | Vehicle records with VIN decode, service history, customer profiles, loyalty |
| Parts and inventory | Stock, reorder rules, suppliers, purchase orders, parts marketplace |
| Finance and accounting | Invoices with 15% VAT, payments, ZATCA e-invoicing, full accounting suite |
| HR | Staff records, time and attendance, payroll, GOSI, Saudi labour law |
| Customer experience | Customer portal, live tracking links, reminders, reviews, marketing |
| Compliance | ZATCA, VAT, Zakat, PDPL, NCA-ECC, Hijri calendar, Arabic-first UI |

The original planning material framed this as three systems: GMS (garage management), SP (spare parts), and Clients (CRM). The shipped product consolidates them into one full-stack application served from a single origin.

## Who it serves

SALIS AUTO is a multi-sided platform. The primary paying customers are automotive businesses; the platform also serves their customers and their suppliers.

| Segment | Typical need |
|---|---|
| Independent garages (1 to 5 locations) | Replace paper job cards and spreadsheets, get ZATCA compliant |
| Multi-branch operators | One view across branches, consolidated reporting |
| Franchise networks | Standardised operations, white-label branding, franchise management |
| OEM service centres | Warranty, contracts, OEM software subscriptions |
| Fleet operators | Fleet tracking, preventive maintenance, corporate accounts |
| Mobile mechanics and specialty shops | Mobile-first technician tools, focused workflows |
| Insurance repair networks | Claims attachment and audit-ready service history |

Internally, users are organised into 24 professional roles across four scopes (system, garage, branch, franchise). Externally, customers, VIP clients, vendors and suppliers, and B2B parts-network members each get their own portal.

## Vision and pillars

The stated vision is: "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."

Four pillars translate that vision into product rules:

1. **Professional.** Enterprise-grade compliance: ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, audit trails, ISO 9001 quality management module.
2. **Modern.** React 18, TypeScript, and a dark-first Design System v14.0.0; real-time updates over WebSockets; AI throughout the product.
3. **Trustworthy.** Tenant isolation by `garageId` at storage, API, session, and database layers; role-based access control across 24 roles; SHA-256 blockchain-style service history; 5-year invoice archival.
4. **Accessible.** Arabic-first with full RTL, seven UI languages, Hijri and Gregorian calendars, WCAG 2.1 AA target, mobile PWA companions, 24/7 customer self-service.

Brand discipline follows from the pillars: the blue gradient (#0A5ED7 to #0BB3FF) marks primary actions, deep navy (#0B1F3B) carries navigation and dark surfaces, and orange (#F97316) is reserved for warnings and calls to action.

## Scale of the platform

| Measure | Value |
|---|---|
| Modules | 156+ |
| UI pages | 235 |
| Database tables | 320+ (current schema 407) |
| API endpoints | 1,000+ (legacy monolith about 1,100; modular catalog about 483 across about 110 route files) |
| Professional roles | 24 |
| Navigation groups | 18, ordered by workflow |
| UI languages | 7 (English, Arabic RTL primary, French, Spanish, German, Chinese, Hindi) |
| Translation keys | 2,000+ |

Performance targets are an initial page load under 3 seconds, average API response under 200 ms (SLA 95th percentile under 500 ms), and 99.5% or better uptime.

## AI in the product

SALIS AUTO uses OpenAI GPT-4o and GPT-5 alongside custom machine-learning models. Visible features include an AI assistant and chatbot, predictive maintenance, smart scheduling, dynamic pricing, computer-vision quality control, and a retrieval-augmented staff assistant. All AI output is advisory: recommendations are labelled as suggestions and require human approval, in line with the AI Governance framework v2.0.0 and SDAIA AI ethics principles.

## What "production-ready in Saudi Arabia" means

- Invoices are validated, carry a ZATCA QR code, and are submitted for clearance through Fatoorah. Live clearance requires the administrator to configure `ZATCA_CSID` and `ZATCA_API_URL`; until then submissions return a development stub result.
- VAT is applied automatically at 15% and VAT summaries are available by period.
- HR features cover GOSI, end-of-service, Saudi labour law, and Nitaqat (Saudization) reporting.
- Personal data handling follows PDPL; security controls align with NCA-ECC; payments align with SAMA rules through Mada, STC Pay, and card gateways.
- The interface is Arabic-first and every workflow is reviewed for Arabic completeness before release.

## Where to go next

- Take the interface tour in `02_platform_tour.md`.
- Learn the vocabulary in `03_key_concepts_and_glossary.md`.
- If you are onboarding staff, go to `../Learning & Certification/01_learning_paths.md`.
- If you need help right now, go to `../Help Center & Support/01_getting_help.md`.

## Open items

- The seven-language list follows the product fact sheet; the in-app language switcher currently lists additional languages (Italian, Portuguese, Japanese) that are still rolling out `[to confirm]`.
- Native iOS and Android apps are planned; only the PWA is live today.
