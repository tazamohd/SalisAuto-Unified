# Project History and Governance

SALIS AUTO's project record combines five formal engineering handoffs (Group A KIHS-SALISAUTO, A SALISAUTO, B SLIS-GMS, B XZGENT, C SLIS-GMS), two folder-health/cleanup reviews (April 7 and 8 2026), a post-launch closure report with explicit target-vs-actual metrics, and a full AI governance package (v2.0.0 March 2025, legal documents effective April 2026). The closure report records that the program exceeded most launch targets — MRR $120K achieved vs $100K target, uptime 99.7% vs 99.5%, CSAT 88% vs ≥85%, feature adoption 75% vs 70% — while documenting five achievements, three lessons learned, a five-category risk register, a quarterly compliance audit programme, and an explicit AI human-rights impact assessment that produced the mandatory-human-approval workflow.

## Key facts

- 5 handoff documents consolidated: Group A KIHS-SALISAUTO, Group A SALISAUTO, Group B SLIS-GMS, Group B XZGENT, Group C SLIS-GMS.
- Main app repo: `github.com/MotazMohd/sls--claud` (private), branch `pr-branch` (40 commits ahead of main).
- Codebase scale at handoff: ~238 pages, ~175+ tables, ~250+ API endpoints, 24 roles, 7 languages with Arabic RTL.
- Critical handoff blocker: 150+ modified files on `pr-branch` uncommitted; GitHub PAT missing `repo` + `workflow` scopes blocking PRs and CI push.
- xzgent (Group B) is local-only with no remote — high data-loss risk; verified 154/154 modules + 5/5 invoice audits via 5-agent Playwright system.
- April 7 2026 folder-health scan: 68,889 files; 4 build artifacts, 10 "New folder" clutter directories, 9 large files (>100 MB) including six 379 MB `appointments_projectdoc_draft_v1_*.txt` exports.
- April 8 2026 cleanup review: nothing actually deleted — 6 large TXT files differ on full diff (not real duplicates); build artifacts contain real code; "New folder" directories contain real files.
- April 8 2026 deliverables: `SalisAuto_Folder_Restructure_Plan.html` (29 KB, 19-bucket topic-based hierarchy) and `SalisAuto_Bilingual_Report.html` (31 KB) showing 11,790 files: 98.0% English-only, 2.0% bilingual, 0% Arabic-only.
- Project closure report: MRR $120K achieved (target $100K), uptime 99.7% (target 99.5%), CSAT 88% (target ≥85%), feature adoption 75% (target 70%), support response 3.5 h (target <4 h), retention 90% at 3 months (target 85%).
- Closure financials: Year 1 revenue $1.6M (projected $1.5M), CAC $180 (projected $200), CLTV $2,300 (projected $2,000), Net Profit Margin 22% (target 20%), ROI on track for 170% (target 167%).
- 5 documented achievements: high user adoption, predictive maintenance reducing fleet downtime 20%, CSAT 88%, exceeded MRR projections, sustained 99.7% uptime.
- 3 documented lessons learned: invest in user training/onboarding, expand early beta testing phase, plan infrastructure scalability from the onset.
- Risk register: 5 categories (Decision Autonomy + Data Sensitivity + Impact Scope) feeding 3 levels (Low/Medium/High); platform overall LOW-TO-MEDIUM (advisory only).
- Risk matrix entries include: AI parts inaccuracy (Med/Med), OpenAI outage (Low/High), technician over-reliance (Med/High → Critical priority), privacy breach via AI query (Low/High), Arabic AI quality gap (Med/Med), NHTSA data gaps (Med/Low).
- AI Governance master: SALIS AUTO AI Governance v2.0.0 (March 2025); 11 governance reports under `Impact_Governance/`; legal docs effective April 2026.
- Change-management practice: 5-phase incident response (Detection 0–1 h → Containment 1–4 h → Investigation 4–24 h → Notification 24–72 h → Recovery 72+ h).
- 5% weekly manual recommendation-sample review by senior technicians; quarterly internal compliance audit; planned ISO 27001 cert Q2 2026, SDAIA assessment Q4 2025.
- Standards alignment: SDAIA AI Ethics, ISO/IEC 27001:2022, ISO/IEC 23894:2023, OECD AI Principles, Saudi PDPL, IEEE 7000-2021, IEEE Ethically Aligned Design v2.

## Five-group handoff history

The SLIS-GMS main application handoffs (Groups B and C, merged) cover three completed phases: Phase 1 Security (AUTH_BYPASS removed, WebSocket hardened, Helmet headers, `express-rate-limit`, 18 test files / 1,748 lines covering auth/customers/vehicles/job-cards/invoices/inventory); Phase 2 Backend Decomposition (10,680-line `shared/schema.ts` split into `shared/schema/` with barrel exports, 11,752-line `server/storage.ts` split into `server/storage/`, 17+ domain route modules, hybrid router); Phase 3 Frontend Fixes (70+ reversed `apiRequest(url, method)` calls fixed across 36 files, generic `useCrudMutation.ts`, 4 duplicate page pairs merged). Feature deliveries: BullMQ Workflow Engine + Event Bus, Command Center, AI Business Intelligence layer, 7 real-data financial endpoints, ZATCA Phase 2 + GOSI/EOS + Hijri + Saudi Compliance Dashboard, Digital Twin + IoT WebSocket, AI Scheduling, Franchise Management, Customer Portal, Technician Mobile Portal. Group A (SalisAuto Agent V5 / `sls-claud`) delivered 22 bug fixes in `gui_launcher.py`, an MVC refactor, ChromaDB + TF-IDF `salis_brain.py`, 12 features (SalisBrain Query, S3 Purge Sync, Report Export, Desktop Notifications, `salisauto.yaml`, Plugin Architecture, Headless CLI, Dashboard Tab, Vector Search, Voice Input, Batch Persona Sweep, Web Dashboard), 145+ passing tests, MkDocs + PyPI packaging. Group B XZGENT delivered the 5-agent Playwright audit (ExplorerAgent crawling 154 sidebar modules, FinancialAuditorAgent validating invoice VAT, ReportingAgent emitting `audit_report.xlsx`, AlertAgent dispatching Telegram, Orchestrator) with a 6-panel real-time dashboard and verified 154/154 modules OK and 5/5 invoices passing — but the dashboard and server scripts were never committed.

## Folder cleanup and document organization

The April 7 2026 folder-health scan inventoried 68,889 files. Findings: 4 regenerable build artifacts (`dist`/`.next`), 10 "New folder" / "Untitled" directories (one 440 MB, one 431 MB, one 225 MB), and 9 files over 100 MB totalling ~3 GB. The largest entries: `0/00_Archive/ai-workspace-dashboard.rar` at 576 MB, six 379 MB `appointments_projectdoc_draft_v1_*.txt` exports, a 135 MB recording, and a 107 MB PPT. The April 8 cleanup review re-checked: total files dropped to 7,383 at depth ≤3, but found a stale LibreOffice `.~lock` file and 8.8 MB of stray `node_modules`. Critically, on full diff the six "duplicate" 379 MB TXT files had different content and were preserved. The April 8 deliverables produced two professional reports: a `SalisAuto_Folder_Restructure_Plan.html` proposing migration from 7 by-type folders (DOC/HTML/MD/PPT/TXT/XLSX/pdf) to a 19-bucket topic-based hierarchy (00_Index through 99_Archive), and a `SalisAuto_Bilingual_Report.html` that surfaced a critical Arabic-translation gap: 98.0% of 11,790 files are English-only, 2.0% bilingual, 0 standalone Arabic, with massive 0% Arabic coverage in Executive (267 files), Technical (522), Legal (356), Marketing (155), and Training (77) categories — driving a 3-phase translation roadmap (Phase 1 Critical: Executive + Legal + Training; Phase 2 Core: Technical + Product + Marketing; Phase 3 Supporting).

## Project closure report

The post-launch closure report records measurable success across six headline metrics: MRR $120K (target $100K), uptime 99.7% (target 99.5%), CSAT 88% (target ≥85%), feature adoption 75% (target 70%), support response 3.5 h (target <4 h), 90% three-month retention (target 85%). Financial outcomes also exceeded plan: Year 1 revenue $1.6M (target $1.5M), CAC $180 (target $200), CLTV $2,300 (target $2,000), 22% net profit margin (target 20%), 170% ROI on track (target 167%). Five achievements are formally recognised: (1) high user adoption surpassing targets with 75% feature adoption in first 3 months; (2) operational efficiency — predictive maintenance reduced fleet downtime 20%; (3) positive customer feedback at CSAT 88%; (4) financial milestones exceeded; (5) platform stability at 99.7% uptime. Three lessons learned: invest heavily in role-based user training/onboarding (drove adoption gains); expand the early-beta phase (caught critical improvements pre-launch); plan infrastructure scalability from inception (prevented bottlenecks as user growth accelerated).

## Risk, change management, and AI human-rights

Risk management uses a three-factor framework (Decision Autonomy, Data Sensitivity, Impact Scope) producing three levels. The platform overall scores LOW-TO-MEDIUM because all AI is advisory and human approval is mandatory. The risk matrix tracks five categories: Technical (AI parts inaccuracy for obscure vehicles, OpenAI outage, NHTSA latency, multi-branch sync); Ethical (technician over-reliance, pricing inconsistency, Arabic linguistic/cultural gaps); Operational (prompt injection, accidental PII in queries, peak performance degradation); plus likelihood-and-impact-rated specific entries (e.g. technician over-reliance Medium/High → Critical priority; OpenAI outage Low/High → High priority). The change-management spine is the 5-phase incident response (Detection 0–1 h, Containment 1–4 h, Investigation 4–24 h, Notification per PDPL within 72 h, Recovery & post-mortem 72+ h). The AI Human-Rights Impact Assessment (governance doc 02) evaluates four rights dimensions — Privacy, Fair Treatment/Non-Discrimination, Labor Rights, Access to Information/Consumer Rights — and operationalised them as: privacy-by-design (only VIN + make/model/year + service history retained, PDPL-compliant), vehicle-neutral algorithms with uniform pricing, mandatory "Suggestions Only" labelling with explicit technician approval, bilingual AR/EN AI output, quarterly human-rights monitoring, annual staff-autonomy survey (Q3 2025), and an external human-rights audit (Q4 2025). Standards alignment spans SDAIA AI Ethics Principles, ISO/IEC 27001:2022 (formal cert Q2 2026), ISO/IEC 23894:2023 (AI Risk Management), OECD AI Principles, Saudi PDPL, IEEE 7000-2021, IEEE Ethically Aligned Design v2.

## Additional content - 2026-06-15

The watcher routed 145 source file(s) into this topic on 2026-06-15 - composition: 122 .md, 23 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/idea_documentation_for_salisauto_project.md` - **Idea Documentation for SalisAuto Project**. **Idea Documentation for SalisAuto Project**
- `_ORGANIZED/overview/document_structure_v26.txt` - **## Document Structure ###**. 
- `_ORGANIZED/overview/title_garageplug_proposal_presentation.md` - **GaragePlug Proposal Presentation**. --- title: "GaragePlug Proposal Presentation" date: 2024-05-18 tags: [Requirements] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_gms_sp_crm_flow.md` - **GMS SP CRM Flow**. --- title: "GMS SP CRM Flow" date: 2024-12-08 tags: [Requirements] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_compliance_likely_284.txt` - **title_compliance_likely_284**. Title: Compliance_likely_284 Date: 1986-06-21 Author: Sheryl Serrano Category: Compliance Maybe heart arrive of do. Near until factor bit course which. Audience into save impact might develop them. Baby happen quality cut data society. Should seek song activity. Sell resource doo

Additional 140 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/api_surface_v5.md` - **Api Surface**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_02_vertical_plays`. Source: `_ORGANIZED/overview/api_surface_v3.md`.
- `_ORGANIZED/overview/theme_theme_18_chroma.md` - **Theme: Theme 18 Chroma**. _Theme overview drafted on 2026-06-15. Source: `_ORGANIZED/documents/chroma.sqlite3`.

## Additional content - 2026-06-23

The watcher routed 20 source file(s) into this topic on 2026-06-23 - composition: 12 .txt, 7 .md, 1 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/gathering_analyzing_and_aligning.md` - **Gathering, Analyzing, and Aligning**. in short please outline the experience you have in the following: Collaborating with stakeholders to gather and document business requirements? Conducting in-depth analysis to identify process improvements and efficiencies?
- `_ORGANIZED/overview/creative_presentation_request.md` - **Creative Presentation Request**. i need you to check this file and work on make me a full creative visual presentation I'd be glad to help with your presentation! Please upload the file you'd like me to review, and let me know any specific details you want to include or emphasize in the presentation.
- `_ORGANIZED/overview/redesign_salis_auto_infographic.md` - **Redesign Salis Auto Infographic**. continuing to our last work lets redesign those for me to is the new infographic showcasing Salis Auto's solution To redesign the infographic for Salis Auto’s solution, we should focus on creating a clear and engaging visual representation of how the system works and its benefits. Here's a step-by-s...
- `_ORGANIZED/overview/app_prototype_creation_guide.md` - **App Prototype Creation Guide**. create app prototype Creating an app prototype involves defining the core features, designing the user interface, and laying out the user flow. Here's a structured approach to get started with your app prototype: 1.
- `_ORGANIZED/overview/salisauto_solutions_overview.md` - **SalisAuto Solutions Overview**. Introducing the Solutions (SalisAuto GMS, SP, and Clients) Solution 1: SalisAuto GMS Visual: Clean interface automatically handling appointments, repair orders, and invoices with ease. Voiceover: "With SalisAuto GMS, say goodbye to manual scheduling and paperwork.

Additional 15 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `overview/project_history_and_handoffs.md`
- `business/impact_and_governance.md` (sections 1–8: Accountability, AI Human Rights, Social/Environmental/Cultural, Performance KPIs, Risk Management, Stakeholder Engagement, Compliance, Privacy & Security)

## Audiences

- Project sponsors and executive stakeholders
- Compliance officers and external auditors
- Engineering leadership planning future phases
- Investors and board members reviewing closure metrics
