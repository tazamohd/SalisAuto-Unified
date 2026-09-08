# Vision, Mission and Positioning

| | |
|---|---|
| **Audience** | Leadership, new hires, sales and partner teams, investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_market_and_competitive_landscape.md](02_market_and_competitive_landscape.md) · [03_business_model_and_pricing.md](03_business_model_and_pricing.md) · [04_three_year_strategic_roadmap.md](04_three_year_strategic_roadmap.md) · `../../f/1-Executive Overview/` |

## Summary

This document is the canonical statement of what SALIS AUTO is, why it exists, and how it is positioned in the Saudi and MENA automotive service market. Every downstream artifact (pitch decks, sales scripts, marketing pages, onboarding material) should trace its claims back to this page. When the story changes, this page changes first.

## Identity

| Item | Value |
|---|---|
| Product name | **SALIS AUTO** (also written SalisAuto; engineering branches use SLIS-GMS) |
| Tagline | "World-Class Garage Management System" |
| Category | Cloud-native, multi-tenant SaaS automotive ERP / Garage Management System |
| Home market | Kingdom of Saudi Arabia, expanding across MENA |
| Status | Production-ready, live in Saudi Arabia, ZATCA Phase 2 (Fatoorah) e-invoicing compliant |
| Support | support@salisauto.app · https://salisauto.app |
| Licence | Proprietary |

The original planning framing split the product into three systems: GMS (garage management), SP (spare parts) and Clients (CRM). The shipped product consolidates all three into one platform that unifies job cards, vehicles, parts and inventory, finance and accounting, HR, CRM and customer experience, and compliance.

## Vision and mission

**Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."

**Mission.** Eliminate operational inefficiency in automotive service businesses through deep digital transformation that connects customers, technicians, parts suppliers and management on one platform.

The 2026-2029 strategic plan (PROJECT/2) states the same ambition in a shorter, Saudi-centred form: "The intelligent platform that powers every automotive workshop in Saudi Arabia." The internal plan library adds a value-led mission: give every independent garage in the Kingdom the operating tools of an enterprise dealer, in Arabic, at a price they can afford.

### Five formal project objectives

1. Deliver the core operational modules (job cards, vehicles, parts, finance, HR, CRM).
2. Raise efficiency and reduce cost for garage operators.
3. Deepen customer and partner engagement (portals, loyalty, supplier network).
4. Enable data-driven decisions through reporting, BI and AI.
5. Build for global expansion with scalability, security and compliance from day one.

## Brand pillars and what they mean in practice

| Pillar | Product rule it creates |
|---|---|
| **Professional** | Enterprise-grade compliance stack: ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, Saudi labour law, audit trails, ISO 9001-style quality management |
| **Modern** | React 18 + TypeScript + Vite, shadcn/ui, dark-first Design System v14.0.0, real-time WebSockets, AI embedded across workflows (OpenAI GPT-4o/GPT-5 plus custom ML) |
| **Trustworthy** | Tenant isolation by `garageId` at storage, API, session and DB layers; RBAC across 24 roles; SHA-256 blockchain-style service history; 5-year invoice archival; full audit logging |
| **Accessible** | Arabic-first RTL with 7 UI languages and 2,000+ translation keys; Hijri and Gregorian dual calendar; WCAG 2.1 AA target; mobile PWA companions; 24/7 customer self-service |

Long-term pillars beyond the brand: Technological Leadership (AI and IoT), Global Reach, Partnership Expansion.

Core values from the 2026-2029 plan: Customer-first, Saudi-proud, Data-driven, Quality-obsessed, Team-empowered. The internal plan library phrases the same values as Arabic-first, compliance-first, mobile-first, owner-friendly pricing, no lock-in.

## Positioning statement

SALIS AUTO is the only automotive workshop platform in the regional market that is simultaneously:

1. **Arabic-native** with full RTL, not a bolt-on translation.
2. **ZATCA-certified** for Phase 1 and Phase 2 out of the box, with Phase 3 readiness on the roadmap.
3. **AI-native**, with real GPT-4o/GPT-5 integration across chatbot, parts recommendation, scheduling, diagnostics, fraud, sentiment and computer vision.
4. **Multi-tenant and franchise-ready** from day one rather than retrofitted.

Short form for sales: *"Run your whole garage from one screen, in Arabic, fully ZATCA-ready, for less than the cost of one technician."*

### Four sales positioning pillars

| Pillar | Message |
|---|---|
| Industry-specific | Built for automotive, not a generic ERP; every screen knows it is in a garage |
| Unified ecosystem | Replaces 10 to 15 disconnected tools (job management, inventory, billing, accounting, HR/payroll, CRM, scheduling, compliance) |
| Faster and easier | Mid-size cloud implementation in 4 to 6 weeks; superior bilingual UX |
| Modern tech and security | Cloud-native, PDPL and NCA-ECC aligned, AI/ML throughout |

### Documented early-adopter outcomes

| Outcome | Reported figure |
|---|---|
| Admin overhead reduction | 20% to 30% |
| Fewer scheduling conflicts | 40% |
| Higher bay utilisation | 15% |
| Fewer no-shows | 60% |
| Licensing savings from tool consolidation | SAR 15,000 to 40,000 per year |

## Why now

Five forcing functions converge in the Saudi market:

1. **ZATCA Phase 2** makes cryptographically stamped e-invoicing mandatory; every garage needs a software answer, and Phase 3 is in the pipeline.
2. **Vision 2030 SME programmes** (Monsha'at, HRDF, Tamheer) subsidise SMEs adopting digital tooling.
3. **Smartphone saturation** among owners and technicians makes mobile-first finally beat desktop-first in the garage.
4. **Payment rails** (Mada, Apple Pay, STC Pay) are mature enough for customer-portal pay-online flows.
5. **Generative AI** lowers the cost of building polished Arabic software, while Saudi-native product judgment remains the differentiator.

## Who we serve

| Segment | Core need |
|---|---|
| Independent garages (1 to 5 locations) | Scheduling, CRM, inventory, ease of use |
| Multi-branch operators and franchise networks | Consolidated visibility, brand compliance, multi-tenant isolation |
| OEM service centres | Warranty and OEM data workflows |
| Fleet operators | Predictive maintenance, fleet-health analytics, standardised invoicing |
| Mobile mechanics and specialty shops | Lightweight mobile-first operation |
| Insurance repair networks | Panel-garage claim workflows |
| Parts suppliers and distributors | Streamlined ordering, demand forecasting, supplier dashboard |
| Vehicle owners (end users) | Self-service booking, transparency, loyalty rewards, reminders |

## Open items

- The vision statement exists in three phrasings (product brief, 2026-2029 strategic plan, internal plan library). This document treats the product-brief version as canonical; confirm with leadership `[to confirm]`.
- Older sources describe the 7-language roadmap as adding Urdu, Hindi, Tagalog, Bengali and Indonesian; the current fact sheet lists English, Arabic, French, Spanish, German, Chinese and Hindi. The fact sheet is used here.
