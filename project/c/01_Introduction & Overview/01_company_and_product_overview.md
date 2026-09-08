# Company and Product Overview

| | |
|---|---|
| **Audience** | New hires, executives, board members, partners needing a first-touch introduction |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_onboarding_reading_path_for_new_hires.md](02_onboarding_reading_path_for_new_hires.md) · [../Executive_Pack/01_executive_one_pager.md](../Executive_Pack/01_executive_one_pager.md) · [../02_Project Management & Strategy/02_strategic_priorities_2026.md](../02_Project%20Management%20%26%20Strategy/02_strategic_priorities_2026.md) |

## Summary
This document is the canonical two-page introduction to SALIS AUTO as a company and as a product. It exists so that every new person, whether an engineer, a service advisor trainer, a board observer or a reseller, starts from the same facts: what we sell, to whom, why the timing is right, and how big the platform already is. Detailed material lives in the sibling folders; this page tells you where to go next.

## What SALIS AUTO is

SALIS AUTO (product docs also say SalisAuto; engineering branches call it SLIS-GMS) is a cloud-native, multi-tenant SaaS automotive ERP and Garage Management System built for Saudi Arabia and the wider MENA region. Its tagline is "World-Class Garage Management System". The platform unifies, in one product:

- Job cards, appointments, estimates and the full intake-to-delivery workflow
- Vehicles, VIN decoding, service history and fleet management
- Parts, inventory, suppliers, purchase orders and auto-reorder
- Finance and double-entry accounting with ZATCA Phase 2 (Fatoorah) e-invoicing, VAT 15% and Zakat 2.5%
- HR, payroll, GOSI, Nitaqat/Saudization and Saudi labour-law leave rules
- CRM, customer portal, loyalty, WhatsApp/SMS communication
- Compliance (PDPL, NCA-ECC, SAMA payments, MoCI consumer protection), Hijri calendar and Arabic-first UI

The product is production-ready and live in Saudi Arabia. Support runs through support@salisauto.app and https://salisauto.app.

## Vision, mission and pillars

| Item | Statement |
|---|---|
| Vision | "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today." |
| Mission | Eliminate operational inefficiency through deep digital transformation connecting customers, technicians, parts suppliers and management. |
| Brand pillars | Professional · Modern · Trustworthy · Accessible |
| Long-term pillars | Technological leadership (AI + IoT) · Global reach · Partnership expansion |

Each pillar maps to a hard product rule. *Professional* means the compliance stack ships in every release. *Modern* means React 18 + TypeScript, a dark-first Design System v14.0.0, real-time WebSockets and AI throughout. *Trustworthy* means tenant isolation by `garageId` at storage, API, session and database layers, RBAC across 24 roles, SHA-256 hash-chained service history and 5-year invoice archival. *Accessible* means Arabic RTL as the primary language, seven UI languages, dual Hijri/Gregorian calendars and a WCAG 2.1 AA target.

## Scale of the platform

| Dimension | Figure |
|---|---|
| Modules | 156+ |
| UI pages | 235 |
| Database tables | 320+ (current schema 407) |
| API endpoints | 1,000+ (legacy monolith ~1,100; modular catalogue ~483 across ~110 route files) |
| Professional roles | 24 |
| Navigation groups | 18 workflow-based groups |
| UI languages | 7 (English, Arabic RTL, French, Spanish, German, Chinese, Hindi); 2,000+ translation keys |
| Portals | Main dashboard, Customer Portal, VIP client, Technician (desktop + mobile), Customer mobile PWA, Vendor/Supplier, Purchase Agent, Parts Network, Kiosk check-in |

The user manual describes three plan tiers seen inside the app (STARTER, PRO, ENTERPRISE) while commercial documents describe Basic / Standard / Premium plus bespoke Enterprise. Treat the commercial names as the customer-facing ones and the in-app names as engineering labels; see the pricing document in the Business & Financial folder for the reconciliation.

## Why the company exists

The origin story in the founder library describes Saudi independent garages before 2023 as running on three artefacts: paper, WhatsApp and Excel. Three structural shifts converged in 2023:

1. **ZATCA Phase 2** e-invoicing rolled out in waves, making paper-based invoicing functionally non-compliant.
2. **Large language models** reached a price point that made Arabic-first AI assistance affordable for small businesses.
3. **Vision 2030** labour and SME reforms created both pressure and subsidy for formalising the aftermarket.

International garage software was English-only and ZATCA-blind; domestic tools were spreadsheet-derived. SALIS AUTO was founded in Riyadh to be Arabic-native, ZATCA-native and priced for owners. The origin narrative records a first version shipping in late 2023, the first ten paying customers by Q1 2024, and 100 customers by November 2024 `[to confirm against current CRM figures]`.

## Who we serve

| Segment | Typical profile |
|---|---|
| Independent garages | 1 to 5 locations, 5 to 25 bays, owner-operated |
| Multi-branch operators | 2 to 10 branches needing consolidated visibility |
| Franchise networks and OEM service centres | Standardised workflows, white-label branding |
| Fleet operators | Corporate accounts with standardised invoicing and SLAs |
| Mobile mechanics and specialty shops | Mobile-first technician tooling |
| Insurance repair networks | Panel management and claim workflows |

Expansion sequence: KSA first, then UAE and Bahrain, then Kuwait/Qatar/Oman, then Egypt and Jordan.

## Commercial snapshot

- Three subscription tiers plus Enterprise; SLA uptime 99.5% / 99.9% / 99.95% with service credits of 5% / 10% / 15%.
- Revenue streams: subscription (70% in Year 1 falling to 60% in Year 3), transactions (20% rising to 30%), advertising (10%).
- Financial plan: $1.1M (Year 1, Riyadh) → $2.25M (Year 2, KSA cities) → $4.5M (Year 3, GCC); break-even in 18 to 24 months; growth target 25% per quarter.
- ROI reference for a mid-size garage (5 bays, 10 technicians, 200 jobs a month): SAR 3,000 monthly cost against SAR 20,200 monthly benefit, payback under one month, 708% annual ROI.
- Implementation: 4 to 6 weeks for a mid-size SaaS deployment; 8 to 10 months for enterprise or franchise rollouts.

## How the company runs

- **Operating rhythm**: async-first, decisions documented in a decision log, OKRs set annually with quarterly key results (see the Project Management & Strategy folder).
- **Knowledge base**: the internal workspace follows the plan-25 architecture (01_Company through 11_Field Manuals plus 99_Archive); this `c/` folder is the operator-facing view of that structure.
- **Communication**: Arabic and English are both first-class internally; public channels by default; no customer PII in unsecured channels.
- **Governance**: founder-led with a board forming at seed; board packs delivered five business days before meetings.

## Open items
- Confirm current customer count and MRR before quoting the origin-story milestones externally.
- Reconcile in-app plan names (STARTER/PRO/ENTERPRISE) with commercial tier names (Basic/Standard/Premium).
