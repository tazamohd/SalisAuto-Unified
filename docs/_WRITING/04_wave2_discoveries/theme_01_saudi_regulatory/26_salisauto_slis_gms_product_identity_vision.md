# Salisauto Slis Gms Product Identity Vision

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto (also branded SLIS-GMS in engineering branches) is a cloud-native, enterprise-grade automotive ERP / Garage Management System purpose-built for the Saudi Arabian and wider MENA service market. It unifies job-card, vehicle, parts, finance, HR, customer-experience, and compliance operations into a single AI-augmented platform delivered as SaaS, currently in production with full ZATCA Phase 2 compliance. - **Brand variants:** SALIS AUTO (product), SalisAuto (product docs), SLIS-GMS (engineering branches). - **Tagline:** "World-Class Garage Management System." - **Status:** Production Ready — live in Saudi Arabia with full ZATCA compliance. - **Original "three-system" framing:** GMS (Garage Mgmt) + SP (Spare Parts) + Clients (CRM). - **Vision statement:** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today." - **Mission:** Eliminate operational inefficiency throug

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Vision pillars:** Professional · Modern · Trustworthy · Accessible. - **Long-term pillars:** Technological Leadership (AI + IoT) · Global Reach · Partnership Expansion. - **Scale:** 156+ modules, 235 UI pages, 320+ database tables, 1,000+ API endpoints, 24 professional roles, 18 workflow-based navigation groups. - **Languages:** English + Arabic (RTL) with 2,000+ translation keys covering 100% of pages; roadmap adds Urdu, Hindi, Tagalog, Bengali, Indonesian (total 7).

## Connection to the parent theme

- **Customer base targets:** small independent garages (1–5 locations), multi-branch operations, large franchise networks, OEM service centres, fleet operators, mobile mechanic ops, specialty shops. - **Five formal project objectives:** core modules · efficiency/cost reduction · customer & partner engagement · data-driven decisions · global-expansion-ready scalability + security. - **Production support:** support@salisauto.app · https://salisauto.app · proprietary licence. - **Brand identity asset:** `client/src/assets/salis-auto-logo.png` (sidebar header + auth screens).

## Differences from existing wave-1 expansions

- **Logo-derived palette:** blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` (warnings only). - **Theme posture:** dark-first, monochrome with brand accents; WCAG 2.1 AA accessibility target. - **Performance posture:** initial load <3 s, API <200 ms avg, 99.5%+ uptime SLA, 0 TypeScript errors target. - **NextGen positioning:** cloud-native AI-powered platform vs legacy desktop DMS, generic ERPs (SAP/Oracle), simple billing apps, and international garage software that lacks Arabic + ZATCA.

## Open questions raised

A multi-tenant SaaS automotive ERP unifying field service and full garage management. It serves a multi-sided platform: service seekers (B2C/B2B), auto-business owners (garage owners, fleet operators, dealers), and six+ portal audiences (Main Dashboard, Customer Portal, VIP Client, Technician desktop + mobile, Customer Mobile PWA, Vendor/Supplier, Purchase Agent, Parts Network, Kiosk). All operations are isolated per-tenant by `garageId` enforced at storage, API, session, and DB layers. Earliest planning material split the platform into GMS, SP, and Clients modules communicating via internal REST (with GraphQL recommended for flexible cross-source queries).

## Recommended next steps

The shipped product collapses these into one monolithic full-stack architecture (TypeScript + PostgreSQL + Vite) served from a single port. Engineering reports show 156+ modules across 14 phases consolidating what was originally proposed as a microservices estate — with the legacy monolith `server/routes.ts` (~22,000 lines, 1,198 endpoints) being progressively decomposed into 17+ modular domain route files. The four pillars (Professional, Modern, Trustworthy, Accessible) translate into hard product rules: - **Professional** — enterprise-grade compliance stack (ZATCA Phase 2, VAT 15%, Zakat 2.5%, ISO 9001 QMS, GOSI, audit trails). - **Modern** — React 18 + TypeScript + Vite + shadcn/ui + dark-first Design System v14.0.0; real-time WebSocket layer; AI throughout (OpenAI GPT-4o/GPT-5 + custom ML).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
