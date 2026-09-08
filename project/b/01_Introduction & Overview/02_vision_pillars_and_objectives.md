# Vision, Pillars, and Objectives

| | |
|---|---|
| **Audience** | Executives, board, new employees, brand and product leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_product_overview.md`, `../02_Project Management & Strategy/03_strategic_plan_summary.md`, `../04_Visuals/03_brand_visual_identity.md` |

## Summary

This document records the vision and mission that govern SALIS AUTO, the four brand pillars and how each one is turned into concrete product rules, the five formal project objectives the programme was measured against, and the long-term pillars that guide expansion. It exists so that anyone making a product, design, or commercial decision can check it against the same north star.

## Vision and mission

**Vision.** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform, empowering garage operators with the tools of tomorrow, today."

**Mission.** Eliminate operational inefficiency through deep digital transformation that connects customers, technicians, parts suppliers, and management on one platform.

A later strategic plan phrases the mission for the Saudi market more plainly: give every independent garage in the Kingdom the operating tools of an enterprise dealer, in Arabic, at a price they can afford. Both versions are consistent; the second is the sales-facing form.

## The four brand pillars and what they require

Each pillar is a promise that becomes a set of hard rules in the product.

| Pillar | Promise | Product rules that follow |
|---|---|---|
| **Professional** | Enterprise-grade and compliant | ZATCA Phase 2, VAT 15%, Zakat 2.5%, ISO 9001 QMS module, GOSI in payroll, immutable audit trails, 5-year invoice archival |
| **Modern** | Current technology, real-time, AI throughout | React 18 + TypeScript + Vite, shadcn/ui, dark-first Design System v14.0.0, WebSocket real-time, OpenAI GPT-4o plus custom ML |
| **Trustworthy** | Data is isolated, traceable, and tamper-evident | Tenant isolation by `garageId` at four layers, RBAC across 24 roles, SHA-256 blockchain service history, full audit logging |
| **Accessible** | Usable by everyone, everywhere | Arabic RTL as primary language plus six others, Hijri and Gregorian dual calendar, WCAG 2.1 AA target, mobile-first PWAs, 24/7 customer self-service |

Brand discipline is enforced at the design-system level. The blue gradient (#0A5ED7 to #0BB3FF) denotes primary actions and success. Deep navy (#0B1F3B) carries navigation and dark surfaces. Action orange (#F97316) is reserved for warnings, cautions, and pending states only. The logo appears only in approved locations (sidebar header and authentication screens).

## The five formal project objectives

The programme was chartered against five objectives. The closure report in `../13_Project Closure & Lessons Learned/` records the outcomes; the summary below shows how each objective maps to the delivered product.

| # | Objective | Evidence in the delivered product |
|---|---|---|
| 1 | Deliver the core modules | 156+ modules across 14 phases; 18 navigation groups; 10-module bilingual accounting suite |
| 2 | Improve efficiency and reduce cost | Documented 20 to 30% admin overhead reduction, 40% fewer scheduling conflicts, 60% fewer no-shows, SAR 15,000 to 40,000 per year licensing consolidation |
| 3 | Engage customers and partners | Customer, VIP, vendor, purchase agent, and parts network portals; loyalty, referrals, reviews, WhatsApp and SMS |
| 4 | Enable data-driven decisions | KPI dashboard, BI, custom reports, profit and LTV analysis, neural network prediction, fraud detection |
| 5 | Global-expansion-ready scalability and security | Multi-tenant franchise architecture, globalisation module, 7 languages, defence-in-depth security, PDPL and NCA-ECC alignment |

## Long-term pillars

Beyond the brand pillars, three long-term pillars set the direction for the next five years.

1. **Technological leadership.** Keep AI and IoT at the centre: 13 production AI features today, with AI Governance framework v2.0.0 and SDAIA AI ethics alignment as the guardrails.
2. **Global reach.** KSA first, then UAE and Bahrain, then Kuwait, Qatar, and Oman, then Egypt and Jordan. Saudi compliance is treated as the moat that travels.
3. **Partnership expansion.** Parts suppliers, fleet managers, diagnostic tool vendors, regional integrators, insurers, and OEMs through revenue-share, white-label, referral, and technical integration models.

## Values as stated in the strategic plan

- Arabic-first: every feature ships with Arabic UI before English; RTL is the default layout.
- Compliance-first: ZATCA, VAT, Zakat, and PDPL are built in and audited, not bolted on.
- Mobile-first: technicians live on phones; the app must work on an inexpensive Android over LTE.
- Owner-friendly pricing: no hidden modules and no per-seat surprises.
- No lock-in: public API and webhooks are a feature.

## How to use this document

- **Product decisions:** a feature that weakens a pillar (for example, an English-only screen or a non-compliant invoice path) does not ship.
- **Design decisions:** the palette rules above are non-negotiable; see `../05_Architecture & Design/02_design_system.md`.
- **Commercial decisions:** pricing and packaging changes must preserve the owner-friendly and no-lock-in values.
- **Board reviews:** report progress against the five objectives and three long-term pillars, not only against revenue.

## Open items

- The five objectives are named in the briefs but their original acceptance metrics are not reproduced there; the closure report figures are used as the de facto measures `[to confirm]`.
- Whether the sales-facing mission wording should replace the formal vision statement in external material is a brand decision still open.
