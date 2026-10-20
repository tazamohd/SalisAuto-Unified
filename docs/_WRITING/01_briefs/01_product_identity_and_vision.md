# SalisAuto / SLIS-GMS — Product Identity & Vision

SalisAuto (also branded SLIS-GMS in engineering branches) is a cloud-native, enterprise-grade automotive ERP / Garage Management System purpose-built for the Saudi Arabian and wider MENA service market. It unifies job-card, vehicle, parts, finance, HR, customer-experience, and compliance operations into a single AI-augmented platform delivered as SaaS, currently in production with full ZATCA Phase 2 compliance.

## Key facts

- **Brand variants:** SALIS AUTO (product), SalisAuto (product docs), SLIS-GMS (engineering branches).
- **Tagline:** "World-Class Garage Management System."
- **Status:** Production Ready — live in Saudi Arabia with full ZATCA compliance.
- **Original "three-system" framing:** GMS (Garage Mgmt) + SP (Spare Parts) + Clients (CRM).
- **Vision statement:** "To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today."
- **Mission:** Eliminate operational inefficiency through deep digital transformation connecting customers, technicians, parts suppliers, and management.
- **Vision pillars:** Professional · Modern · Trustworthy · Accessible.
- **Long-term pillars:** Technological Leadership (AI + IoT) · Global Reach · Partnership Expansion.
- **Scale:** 156+ modules, 235 UI pages, 320+ database tables, 1,000+ API endpoints, 24 professional roles, 18 workflow-based navigation groups.
- **Languages:** English + Arabic (RTL) with 2,000+ translation keys covering 100% of pages; roadmap adds Urdu, Hindi, Tagalog, Bengali, Indonesian (total 7).
- **Customer base targets:** small independent garages (1–5 locations), multi-branch operations, large franchise networks, OEM service centres, fleet operators, mobile mechanic ops, specialty shops.
- **Five formal project objectives:** core modules · efficiency/cost reduction · customer & partner engagement · data-driven decisions · global-expansion-ready scalability + security.
- **Production support:** support@salisauto.app · https://salisauto.app · proprietary licence.
- **Brand identity asset:** `client/src/assets/salis-auto-logo.png` (sidebar header + auth screens).
- **Logo-derived palette:** blue gradient `#0A5ED7 → #0BB3FF`, deep navy `#0B1F3B`, action orange `#F97316` (warnings only).
- **Theme posture:** dark-first, monochrome with brand accents; WCAG 2.1 AA accessibility target.
- **Performance posture:** initial load <3 s, API <200 ms avg, 99.5%+ uptime SLA, 0 TypeScript errors target.
- **NextGen positioning:** cloud-native AI-powered platform vs legacy desktop DMS, generic ERPs (SAP/Oracle), simple billing apps, and international garage software that lacks Arabic + ZATCA.

## What SalisAuto is

A multi-tenant SaaS automotive ERP unifying field service and full garage management. It serves a multi-sided platform: service seekers (B2C/B2B), auto-business owners (garage owners, fleet operators, dealers), and six+ portal audiences (Main Dashboard, Customer Portal, VIP Client, Technician desktop + mobile, Customer Mobile PWA, Vendor/Supplier, Purchase Agent, Parts Network, Kiosk). All operations are isolated per-tenant by `garageId` enforced at storage, API, session, and DB layers.

## The "three-system" origin and current consolidation

Earliest planning material split the platform into GMS, SP, and Clients modules communicating via internal REST (with GraphQL recommended for flexible cross-source queries). The shipped product collapses these into one monolithic full-stack architecture (TypeScript + PostgreSQL + Vite) served from a single port. Engineering reports show 156+ modules across 14 phases consolidating what was originally proposed as a microservices estate — with the legacy monolith `server/routes.ts` (~22,000 lines, 1,198 endpoints) being progressively decomposed into 17+ modular domain route files.

## Vision pillars and brand discipline

The four pillars (Professional, Modern, Trustworthy, Accessible) translate into hard product rules:
- **Professional** — enterprise-grade compliance stack (ZATCA Phase 2, VAT 15%, Zakat 2.5%, ISO 9001 QMS, GOSI, audit trails).
- **Modern** — React 18 + TypeScript + Vite + shadcn/ui + dark-first Design System v14.0.0; real-time WebSocket layer; AI throughout (OpenAI GPT-4o/GPT-5 + custom ML).
- **Trustworthy** — multi-tenant isolation, RBAC across 24 roles, blockchain service history (SHA-256), 5-year invoice archival, full audit logging.
- **Accessible** — bilingual EN/AR with full RTL, Hijri+Gregorian dual-calendar, WCAG 2.1 AA, mobile-first PWA companions, 24/7 customer self-service.

Brand discipline is enforced at the design-system level: the blue gradient denotes primary actions and success; orange `#F97316` is reserved exclusively for warnings; deep navy `#0B1F3B` carries navigation and dark surfaces. Logos sit only in approved locations (sidebar header, auth screens).

## Target market: KSA-first, MENA-wide, global-ready

Primary market is the Kingdom of Saudi Arabia automotive service industry — SAR 18.5 B (2025), 85,000 garages, only 12% digitized, 8.2% CAGR through 2030. Tailwind is Saudi Vision 2030's digital-economy, SME, and automotive-localization push. From the KSA base, the roadmap expands to GCC (Year 3: Dubai, Doha, Kuwait City, Muscat, Manama), then North Africa (Cairo, Casablanca) and South Africa (Years 4–5), then Asia-Pacific and Europe (Year 6+). External users include B2B fleet customers, parts suppliers via the Vendor Portal, and B2B Parts Network members.

## NextGen positioning vs legacy systems

SalisAuto's positioning is the only platform in the regional market that is simultaneously: (1) Arabic-native with full RTL, (2) ZATCA-certified Phase 1 + Phase 2 out of the box, (3) AI-native (real GPT-4o integration across chatbot, parts, scheduling, diagnostics, fraud, sentiment, computer vision), and (4) multi-tenant franchise-ready from day one rather than retrofit. It replaces 10–15 disconnected tools (job mgmt, inventory/ERP, billing, accounting, HR/payroll, CRM, scheduling, compliance) at SAR 15,000–40,000/year licensing savings, and is documented as delivering 20–30% admin overhead reduction, 40% fewer scheduling conflicts, 15% higher bay utilization, and 60% fewer no-shows in early-adopter deployments.

## Additional content - 2026-06-15

The watcher routed 23 source file(s) into this topic on 2026-06-15 - composition: 20 .md, 3 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_readme_v4.md` - **README**. --- title: "README" source: 0_Raw_Inbox/llama.cpp/examples/parallel/README.md project: llama.cpp created: 2025-12-20 12:58:08 size: 694 keywords: ['example', 'parallel', 'requests', '128', '10', 'junk', 'llama', 'client', 'ns', 'np', 'pps', 'models'] ---
- `_ORGANIZED/overview/title_readme_v160.md` - **README**. --- title: "README" source: 0_Raw_Inbox/SALISAUTO PLATFORM Q/.venv/Lib/site-packages/flask/sansio/README.md project: SALISAUTO PLATFORM Q created: 2025-12-20 15:47:56 size: 228 keywords: ['code', 'flask', 'cannot', 'io', 'sansio', 'folder', 'contains', 'can', 'used', 'alternative
- `_ORGANIZED/overview/title_documents_20250308_105609_documents_20250308_105552_documents_20250308_105_v8.md` - **Documents-20250308-105609-Documents-20250308-105552-Documents-20250308-105539-Documents-20250308-105523-Documents-20250308-105511-Documents - 20250308-060748 - source_paths_template (1).xlsx_analysis**. --- title: "Documents-20250308-105609-Documents-20250308-105552-Documents-20250308-105539-Documents-20250308-105523-Documents-20250308-105511-Documents - 2...
- `_ORGANIZED/overview/title_documents_20250308_105609_documents_20250308_105552_documents_20250308_105_v9.md` - **Documents-20250308-105609-Documents-20250308-105552-Documents-20250308-105539-Documents-20250308-105523-Documents-20250308-105511-Documents - 20250308-060748 - source_paths_template.xlsx_analysis**. --- title: "Documents-20250308-105609-Documents-20250308-105552-Documents-20250308-105539-Documents-20250308-105523-Documents-20250308-105511-Documents - 20250...
- `_ORGANIZED/overview/title_salisauto_integrated_manag_platform_odt_error.md` - **__SalisAuto Integrated Manag Platform.odt_Error**. --- title: "__SalisAuto Integrated Manag Platform.odt_Error" source: 0_Raw_Inbox/sls/TXT/__SalisAuto Integrated Manag Platform.odt_Error.txt project: sls created: 2025-12-21 00:45:39 size: 173 keywords: ['50', 'file', 'cannot', 'downloaded', 'exceptiontype', 'accessexpiredmetaexc

Additional 18 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .txt. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/document_structure_v138.txt` - **## Document Structure ###**. {'Headings': [], 'Key Points': ['None الصنف سعر الفحمات سعر الحساس الاجور رقم الفحمات رقم الحساس None', 'None فحمات فوج كلاسك امامي مكينة 300 2005-2009 522 None None LR019618 EM500080 انجليزي', 'None فحمات فوج كلاسك خلفي مكينة 300/400 2005-2009 675 None None LR021316 OE000025 انجليزي', 'None فحمات ف...

## Sources

- `_ORGANIZED/overview/readme.md`
- `_ORGANIZED/overview/project_overview.md`

## Audiences

- Investors and board members
- New employees and onboarding
- Sales prospects (executive briefing)
- Strategic partners
