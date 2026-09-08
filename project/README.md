# SALIS AUTO — PROJECT Documentation Root

This folder is the master documentation workspace for **SALIS AUTO** (SalisAuto; engineering branches: SLIS-GMS), the cloud-native, multi-tenant Garage Management System / automotive ERP built for Saudi Arabia and the wider MENA market. Everything here is Markdown unless noted. Each sub-folder has its own `README.md` index.

| | |
|---|---|
| **Audience** | Founder, executive team, engineering, sales, customer success, partners, new hires |
| **Status** | Draft v1.0 (folder fill completed 2026-09-05) |
| **Sources** | `C:\docs\_WRITING` (briefs, full topics, theme expansions, 100 project plans), `C:\DOCWRITR` (engineering docs, user manual, training, knowledge base, marketing), and the existing documents in `2/` |

## How the workspace is organised

| Folder | Purpose | Start with |
|---|---|---|
| `2/` | Original project documents: PRD, SRS, user stories, architecture, RBAC matrix, execution plan, business/strategic/marketing/sales plans, press kit, PDFs, promo videos | `2/prd.md`, `2/MASTER_ARCHITECTURE.md` |
| `a/` | Core Reference Set: strategy, requirements, architecture, data, UI/UX, operations, study guide, expert training | `a/README.md` |
| `b/` | Project Documentation Set (delivery-oriented): 23 sections from introduction to closure, plus help centre and learning | `b/README.md` |
| `c/` | Company & Executive Knowledge Base: operating rhythm, executive pack, admin, best practices, OpenAPI utilities | `c/README.md` |
| `d/` | Corporate Handbook: 26 formal sections, archive, the 16-stage Business Development series, the A–P Lettered workbook, and the v1 Foundations / v2 Developer / v3 AI Layer packs | `d/README.md` |
| `e/` | Knowledge Base Program: the four-phase plan to build, publish and maintain the knowledge base, plus its operating folders and help articles | `e/README.md` |
| `f/` | Executive & Specification Pack: executive overview, technical specification, product documentation, business and financial planning | `f/README.md` |
| `g/` | Project Documentation Library: nine numbered sections including the master documentation index | `g/9-Documentation Index/` |
| `h/` | Platform Handbook: an 11-chapter reader-friendly book from introduction to appendices | `h/README.md` |
| `SalisAuto Knowledge Base/` | Published, reader-facing knowledge base articles in six sections | its `README.md` |
| `SalisAuto_KnowledgeBase_Starter/` | Starter kit (templates and seed articles) for standing up a copy of the knowledge base | its `README.md` |
| `Stages/` | Stage Template & Pack Library: fill-in templates for stages A–J and specialised packs K, N, O, P, Q, R | `Stages/README.md` |
| `salisauto_Full_20_Bundles_MasterPack/` | Master pack index for the 20-bundle concept; holds Bundle 15 (Help Center Tutorials) and Bundle 18 (Integration Suite) | its `README.md` |
| `salisauto_POC_Commercial_Bundle7/` | Proof-of-concept and commercial offer pack | its `README.md` |
| `salisauto_Training_Academy_Bundle16/` | Training academy curriculum and exam blueprint | its `README.md` |
| `salisauto_Legal_Compliance_Bundle17/` | Saudi legal and compliance pack (ZATCA, VAT, Zakat, PDPL, labour law) | its `README.md` |
| `salisauto_Partner_Enablement_Bundle19/` | Partner and reseller enablement pack | its `README.md` |
| `vehicle_data_templates/` | Import templates for vehicles, customers, service history and parts, with validation rules | its `README.md` |
| `app pages/` | Exported page designs (`*.dc.html`) for desktop and mobile screens, plus the SRS text | browse by page name |
| `screens/` | Screen images | browse |
| `visuals/` | Visual assets (thousands of images) and `Videos/` | browse |
| `zip/` | Staging area for packaged documentation bundles | `zip/README.md` |
| `full_tree.txt` | Inventory of the older `_ORGANIZED` archive (17 sections) | reference only |

## Reading paths by audience

- **New hire (any role):** `a/07_Study_Guide` → `h/1. Introduction` → `SalisAuto Knowledge Base/01_Introduction & Overview` → your role track in `b/11_Training & Development`.
- **Engineer:** `a/03_Architecture` → `a/04_Data` → `d/v2_Developer_Pack` → `c/Utilities_Openapi` → `a/06_Operations`.
- **Sales / partner:** `f/1-Executive Overview` → `g/4-Market and Competitive Analysis_` → `salisauto_POC_Commercial_Bundle7` → `Stages/Stage_O_Case_Studies_Pack` → `salisauto_Partner_Enablement_Bundle19`.
- **Investor / board:** `c/Executive_Pack` → `b/04_Investor & Shareholder Documentation` → `d/03_Business_and_Financials` → `Stages/Stage_P_Competitive_Moat_Pack`.
- **Compliance / security:** `salisauto_Legal_Compliance_Bundle17` → `d/09_Security_Compliance_and_Governance` → `b/09_Security & Compliance` → `h/7. Security and Data Privacy`.
- **Customer success / trainer:** `e/Help Center/Articles` → `salisauto_Training_Academy_Bundle16` → `c/Learning & Certification/Learning Center` → `d/18_Learning_and_Certification`.

## Conventions used across the workspace

- File names: `NN_snake_case.md`; every folder has a `README.md` index.
- Each document opens with an Audience / Status / Last updated / Related table, a Summary, substantive sections, and an Open items list.
- Facts (module counts, prices, dates) come from the source libraries; anything unverified is marked `[to confirm]`.
- Environment variables are referred to by name only. No credentials, keys, or connection strings appear anywhere in this tree.
- Language: English, with Saudi regulatory and product terms (ZATCA, Fatoorah, Nitaqat, GOSI, PDPL, NCA-ECC, Mada, STC Pay) used as-is.

## Product facts at a glance

| Item | Value |
|---|---|
| Tagline | World-Class Garage Management System |
| Status | Production-ready, live in Saudi Arabia, ZATCA Phase 2 compliant |
| Scale | 156+ modules, 235 UI pages, 320+ tables (schema 407), 1,000+ API endpoints, 24 roles, 18 navigation groups |
| Stack | React 18 + TypeScript + Vite, shadcn/ui, TanStack Query, Node/Express, Drizzle ORM, PostgreSQL, Redis, WebSockets |
| Languages | 7 UI languages, Arabic RTL primary |
| Tiers / SLA | Basic 99.5% · Standard 99.9% · Premium 99.95% · Enterprise bespoke |
| Support | support@salisauto.app · https://salisauto.app |

## Open items

- Confirm which of the 20 bundles beyond 7, 15, 16, 17, 18 and 19 are planned.
- Decide whether `SalisAuto Knowledge Base` becomes the published source for the in-app help centre (see `e/Phase 3/Platforms`).
- `app pages/`, `screens/` and `visuals/` are binary-heavy; consider moving them out of OneDrive sync if sync becomes slow.
