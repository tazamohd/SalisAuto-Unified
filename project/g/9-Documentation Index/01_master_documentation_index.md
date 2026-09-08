# Master Documentation Index

| | |
|---|---|
| **Audience** | Everyone who opens the PROJECT folder: PMO, writers, engineers, sales, partners, auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_documentation_standards_and_naming.md](02_documentation_standards_and_naming.md) · `../README.md` · `../../full_tree.txt` |

## Summary

The PROJECT folder is the working documentation tree for SALIS AUTO. It holds several parallel library layouts that grew up at different stages, plus the approved PMO documents, design exports, screenshots and packaging areas. This index describes every top-level folder as found on 2026-09-05, what it is meant to hold, and how the layouts relate, so a reader can find the right place to read or write. Counts are from a directory listing on that date and will drift.

## How the tree is organised

There are five kinds of top-level entries:

1. **Approved source documents** in `2/`.
2. **Library layouts** (`a`, `b`, `c`, `d`, `e`, `f`, `g`, `h`, the two Knowledge Base folders) that each propose a way to organise the whole documentation set; most are empty scaffolds waiting to be filled, and `g/` is the one this index belongs to.
3. **Stage and bundle packs** (`Stages/`, `salisauto_*` bundles, `zip/`) for packaged deliverables.
4. **Design and visual assets** (`app pages/`, `screens/`, `visuals/`).
5. **Data and templates** (`vehicle_data_templates/`).

## Top-level folders

| Folder | Status | What it is meant to hold |
|---|---|---|
| `2/` | Populated: 19 Markdown documents, 7 PDFs, media | The approved PMO document set: PRD (SA-REQ-PRD-001), SRS, user stories, architecture and master architecture, RBAC matrix, master execution plan, database hardening sprint, business and strategic plans, market and competitive analysis, marketing and sales management plans, sales playbook, product overview, feature highlights, press kit, case-study template. Treat as source of truth. |
| `a/` | 8 empty sections | A compact library: 01 Strategy, 02 Requirements, 03 Architecture, 04 Data, 05 UIUX, 06 Operations, 07 Study Guide, 09 Expert Training. Intended for a curated "study" version of the documentation. |
| `b/` | 23 sections, 21 loose files | The largest legacy layout, mixing numbered library sections (Introduction, Project Management, Business and Financial, Investor, Architecture and Design, Product and Module, Testing and QA, Deployment and Maintenance, Security and Compliance, Customer Experience, Training, Future Trends, Project Closure, Archive) with working notes. Loose files include `00.txt` (the "Workshop ERP Guide" architecture curriculum), an end-to-end platform text, UI batch prompts (`5.md`, `56.md`, `y.md`) and a spreadsheet. |
| `c/` | 19 empty sections | A knowledge-base layout: the four numbered business sections plus Admin and Maintenance, Archive Setup, Best Practices, Executive Pack, File Analysis, Help Center and Support, Learning and Certification, Management Functionalities, Manufacturing Media, Product and Module Documentation, Training and Development. |
| `d/` | 15 numbered sections, 69 sub-folders, empty | The most granular numbered library (01 Introduction through 15 Command Center and Dashboards), covering strategy, financials, investor and legal, architecture, feature modules, QA, deployment and DevOps, security and governance, support, training, innovation, lessons learned, knowledge base, command centre. Best candidate for a full enterprise documentation set. |
| `e/` | 28 sections, empty | A support-and-learning layout: Admin and Maintenance, Best Practices, Help Center, Learning Center, Phase 1 to Phase 4, Product and Module Documentation, Training and Development, User Documentation. |
| `f/` | 4 sections, empty | An executive layout: 1 Executive Overview, 2 Technical and System Specification, 3 Product and Module Documentation, 4 Business and Financial Planning. |
| `g/` | 9 sections, this library | The Project Documentation Library: 1 Core Project Documents, 2 Technical Documentation, 3 User and Training Guides, 4 Market and Competitive Analysis, 5 Partnership and Business Development, 6 Marketing and Customer Engagement, 7 Financial Documents, 8 Development and Future Planning, 9 Documentation Index. Each section has a README and two to three documents. |
| `h/` | 11 sections, empty | A book-style layout: 1 Introduction, 2 Core Functionalities, 3 Advanced Functionalities, 4 Emerging Technologies, 5 Customer Experience, 6 Sustainability, 7 Security and Data Privacy, 8 Business Intelligence, 9 Customization and Integration, 10 Future Trends, 11 References and Appendices. Suits a long-form product handbook. |
| `SalisAuto Knowledge Base/` | 6 sections, empty | Knowledge-base scaffold: 01 Introduction and Overview, 02 Project Management and Strategy, 03 Business and Financial Documentation, 04 Investor and Shareholder Documentation, Help Center and Support, Learning and Certification. |
| `SalisAuto_KnowledgeBase_Starter/` | Same 6 sections, empty | Starter copy of the knowledge-base scaffold for a new tenant or partner deployment. |
| `Stages/` | 16 stage folders; A and B contain templates | Stage-gated startup packs: Stage A idea canvas and problem-solution fit; Stage B market sizing, customer interview guide, competitor matrix; Stages C to J templates; K Team Organization Pack; N Pitch Video Pack; O Case Studies Pack; P Competitive Moat Pack; Q ESG and Vision 2030 Pack; R Localization Pack. |
| `salisauto_Full_20_Bundles_MasterPack/` | Contains bundles 15 (Help Center Tutorial) and 18 (Integration Suite), empty | Master pack that gathers the twenty numbered deliverable bundles. |
| `salisauto_POC_Commercial_Bundle7/` | Empty | Bundle 7: proof-of-concept and commercial pack. |
| `salisauto_Training_Academy_Bundle16/` | Empty | Bundle 16: training academy materials (see `g/3`). |
| `salisauto_Legal_Compliance_Bundle17/` | Empty | Bundle 17: legal and compliance pack (ZATCA, PDPL, NCA-ECC, contracts). |
| `salisauto_Partner_Enablement_Bundle19/` | Empty | Bundle 19: partner enablement (see `g/5`). |
| `app pages/` | 306 HTML design exports plus a requirements text | The design handoff: one `.dc.html` per screen and a `.Mobile.dc.html` variant for most, covering the main app (Dashboard, Job Cards, Invoices, Accounting, HR, CRM), portals (CustomerApp, CustomerPortal, TechnicianPortal, SupplierPortal, ProcurementPortal, PartsNetwork, PublicPortal), auth chain, workshop stages, and UI pattern screens (modals, views, states). This is the visual source of truth referenced by the execution plan. |
| `screens/` | 210 PNG screenshots | Named screenshots of built screens (accounting, AI, appointments, client portal, customer app, parts network, purchase agent, emerging tech). Use for manuals, marketing and visual regression baselines. |
| `visuals/` | About 3,500 PNGs plus `Videos/` and a system architecture diagram | Bulk visual exports and rendered assets; largely machine-named. Needs curation before reuse. |
| `vehicle_data_templates/` | Populated by this library | CSV import templates and validation rules for vehicles, customers and ownership, service history, parts and pricing. |
| `zip/` | Populated by this library | Staging area for packaged documentation bundles with the packaging procedure. |
| `full_tree.txt` | File | Inventory of the older `_ORGANIZED` archive (overview, business, technical, security, testing, guides). Use for archive lookups and file-analysis topics. |
| `create_the_best_version_you_co.mp4` | File | Promotional or walkthrough video export. |

## Which layout to use

- **Reading the current truth:** `2/` first, then `g/`.
- **Writing new documentation:** `g/` for programme-level summaries; `d/` when a full enterprise library is commissioned; `h/` for a long-form handbook.
- **Packaging for a customer or partner:** assemble from `g/`, `2/` and the relevant bundle folder into `zip/` per the packaging procedure.
- **Finding a screen:** `app pages/` by screen name; `screens/` for a rendered image.
- **Engineering detail:** the code-derived guides in `/c/DOCWRITR` and the briefs and plans in `/c/docs/_WRITING`, which sit outside PROJECT.

## Relationship to external documentation sets

| Location | Content |
|---|---|
| `/c/DOCWRITR/` | Code-derived engineering docs: deployment, database, frontend, endpoint catalogs, user manual, training, knowledge base, marketing kit |
| `/c/docs/_WRITING/01_briefs/` and `02_full_topics/` | 30 topic briefs and full topics |
| `/c/docs/_WRITING/03_wave1_expansion/` and `04_wave2_discoveries/` | Themed deep dives |
| `/c/docs/_WRITING/_PROJECT_PLANS/` | 101 numbered plans, competitor intelligence, SDAIA ethics |

## Open items

- Decide which of the parallel empty layouts (`a`, `c`, `d`, `e`, `f`, `h`, the two Knowledge Base folders) are kept, and archive the rest to avoid divergence.
- Curate `visuals/` and name the useful assets.
- Populate the bundle folders or remove the empty scaffolds once the zip procedure is adopted.
