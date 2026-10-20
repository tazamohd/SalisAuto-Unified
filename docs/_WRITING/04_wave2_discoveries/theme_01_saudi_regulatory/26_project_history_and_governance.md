# Project History And Governance

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/project_history_and_governance_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO's project record combines five formal engineering handoffs (Group A KIHS-SALISAUTO, A SALISAUTO, B SLIS-GMS, B XZGENT, C SLIS-GMS), two folder-health/cleanup reviews (April 7 and 8 2026), a post-launch closure report with explicit target-vs-actual metrics, and a full AI governance package (v2.0.0 March 2025, legal documents effective April 2026). The closure report records that the program exceeded most launch targets — MRR $120K achieved vs $100K target, uptime 99.7% vs 99.5%, CSAT 88% vs ≥85%, feature adoption 75% vs 70% — while documenting five achievements, three lessons learned, a five-category risk register, a quarterly compliance audit programme, and an explicit AI human-rights impact assessment that produced the mandatory-human-approval workflow. - 5 handoff documents consolidated: Group A KIHS-SALISAUTO, Group A SALISAUTO, Group B SLIS-GMS, Group B XZGENT, Group C SLIS-GMS. - Main app repo: `github.com/MotazMohd/sls--claud` (private), branch `pr-branch` (40 commits 

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/project_history_and_governance_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- xzgent (Group B) is local-only with no remote — high data-loss risk; verified 154/154 modules + 5/5 invoice audits via 5-agent Playwright system. - April 7 2026 folder-health scan: 68,889 files; 4 build artifacts, 10 "New folder" clutter directories, 9 large files (>100 MB) including six 379 MB `appointments_projectdoc_draft_v1_*.txt` exports. - April 8 2026 cleanup review: nothing actually deleted — 6 large TXT files differ on full diff (not real duplicates); build artifacts contain real code; "New folder" directories contain real files. - April 8 2026 deliverables: `SalisAuto_Folder_Restructure_Plan.html` (29 KB, 19-bucket topic-based hierarchy) and `SalisAuto_Bilingual_Report.html` (31 KB) showing 11,790 files: 98.0% English-only, 2.0% bilingual, 0% Arabic-only.

## Connection to the parent theme

- Project closure report: MRR $120K achieved (target $100K), uptime 99.7% (target 99.5%), CSAT 88% (target ≥85%), feature adoption 75% (target 70%), support response 3.5 h (target <4 h), retention 90% at 3 months (target 85%). - Closure financials: Year 1 revenue $1.6M (projected $1.5M), CAC $180 (projected $200), CLTV $2,300 (projected $2,000), Net Profit Margin 22% (target 20%), ROI on track for 170% (target 167%). - 5 documented achievements: high user adoption, predictive maintenance reducing fleet downtime 20%, CSAT 88%, exceeded MRR projections, sustained 99.7% uptime. - 3 documented lessons learned: invest in user training/onboarding, expand early beta testing phase, plan infrastructure scalability from the onset.

## Differences from existing wave-1 expansions

- Risk register: 5 categories (Decision Autonomy + Data Sensitivity + Impact Scope) feeding 3 levels (Low/Medium/High); platform overall LOW-TO-MEDIUM (advisory only). - Risk matrix entries include: AI parts inaccuracy (Med/Med), OpenAI outage (Low/High), technician over-reliance (Med/High → Critical priority), privacy breach via AI query (Low/High), Arabic AI quality gap (Med/Med), NHTSA data gaps (Med/Low). - AI Governance master: SALIS AUTO AI Governance v2.0.0 (March 2025); 11 governance reports under `Impact_Governance/`; legal docs effective April 2026. - Change-management practice: 5-phase incident response (Detection 0–1 h → Containment 1–4 h → Investigation 4–24 h → Notification 24–72 h → Recovery 72+ h).

## Open questions raised

- 5% weekly manual recommendation-sample review by senior technicians; quarterly internal compliance audit; planned ISO 27001 cert Q2 2026, SDAIA assessment Q4 2025. - Standards alignment: SDAIA AI Ethics, ISO/IEC 27001:2022, ISO/IEC 23894:2023, OECD AI Principles, Saudi PDPL, IEEE 7000-2021, IEEE Ethically Aligned Design v2. The SLIS-GMS main application handoffs (Groups B and C, merged) cover three completed phases: Phase 1 Security (AUTH_BYPASS removed, WebSocket hardened, Helmet headers, `express-rate-limit`, 18 test files / 1,748 lines covering auth/customers/vehicles/job-cards/invoices/inventory); Phase 2 Backend Decomposition (10,680-line `shared/schema.ts` split into `shared/schema/` with barrel exports, 11,752-line `server/storage.ts` split into `server/storage/`, 17+ domain route modules, hybrid router); Phase 3 Frontend Fixes (70+ reversed `apiRequest(url, method)` calls fixed across 36 files, generic `useCrudMutation.ts`, 4 duplicate page pairs merged). Feature deliveries: BullMQ Workflow Engine + Event Bus, Command Center, AI Business Intelligence layer, 7 real-data financial endpoints, ZATCA Phase 2 + GOSI/EOS + Hijri + Saudi Compliance Dashboard, Digital Twin + IoT WebSocket, AI Scheduling, Franchise Management, Customer Portal, Technician Mobile Portal.

## Recommended next steps

Group A (SalisAuto Agent V5 / `sls-claud`) delivered 22 bug fixes in `gui_launcher.py`, an MVC refactor, ChromaDB + TF-IDF `salis_brain.py`, 12 features (SalisBrain Query, S3 Purge Sync, Report Export, Desktop Notifications, `salisauto.yaml`, Plugin Architecture, Headless CLI, Dashboard Tab, Vector Search, Voice Input, Batch Persona Sweep, Web Dashboard), 145+ passing tests, MkDocs + PyPI packaging. Group B XZGENT delivered the 5-agent Playwright audit (ExplorerAgent crawling 154 sidebar modules, FinancialAuditorAgent validating invoice VAT, ReportingAgent emitting `audit_report.xlsx`, AlertAgent dispatching Telegram, Orchestrator) with a 6-panel real-time dashboard and verified 154/154 modules OK and 5/5 invoices passing — but the dashboard and server scripts were never committed. The April 7 2026 folder-health scan inventoried 68,889 files. Findings: 4 regenerable build artifacts (`dist`/`.next`), 10 "New folder" / "Untitled" directories (one 440 MB, one 431 MB, one 225 MB), and 9 files over 100 MB totalling ~3 GB.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/project_history_and_governance_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
