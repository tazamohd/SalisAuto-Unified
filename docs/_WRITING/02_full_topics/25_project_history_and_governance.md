# Project History and Governance

## Executive Summary

SALIS AUTO / SLIS-GMS represents one of the most extensively documented enterprise software programs in the Saudi automotive sector, spanning five distinct engineering handoffs across three working groups, two formal folder-health and cleanup reviews conducted in April 2026, a post-launch project closure report quantifying target-versus-actual delivery across six headline KPIs, and a full AI Governance v2.0.0 package (March 2025) accompanied by legal documents (Privacy Policy, Terms of Service, SLA) made effective in April 2026. The closure report records that the program exceeded almost every launch target: $120K MRR against a $100K target, 99.7% uptime against 99.5%, 88% CSAT against an 85% floor, and 75% feature adoption against 70%. Around these numbers sits a comprehensive five-category risk register, a quarterly compliance audit cadence, a four-dimension AI human-rights impact assessment that produced the mandatory-human-approval workflow, a five-phase incident-response plan compliant with Saudi PDPL 72-hour notification, and standards alignment with SDAIA AI Ethics, ISO/IEC 27001:2022, ISO/IEC 23894:2023, OECD AI Principles, IEEE 7000-2021, and the IEEE Ethically Aligned Design v2 framework. This document consolidates that history into a single authoritative governance record for executive sponsors, board members, compliance officers, external auditors, and engineering leadership planning the next phase.

## Table of Contents

1. [The Five-Group Handoff History](#1-the-five-group-handoff-history)
2. [Folder Cleanup and Documentation Index Reviews](#2-folder-cleanup-and-documentation-index-reviews)
3. [The Project Closure Report — Targets vs Achieved](#3-the-project-closure-report--targets-vs-achieved)
4. [Risk Management Strategy](#4-risk-management-strategy)
5. [Change Management and Incident Response](#5-change-management-and-incident-response)
6. [AI Human-Rights Impact Assessment](#6-ai-human-rights-impact-assessment)
7. [Governance, Legal, and Compliance Documents](#7-governance-legal-and-compliance-documents)
8. [Future Enhancement Recommendations](#8-future-enhancement-recommendations)

---

## 1. The Five-Group Handoff History

The SalisAuto codebase reached production through five distinct engineering handoffs, each authored by a different working group under the same developer ecosystem (MotazMohd) and each documenting a different sub-project or phase. Three of the five handoffs cover the main SLIS-GMS application (Groups B and C merged); one covers the SalisAuto Agent V5 desktop/web tooling (Group A); and one covers the xzgent multi-agent Playwright audit harness (Group B). The five projects share the same target customer — salisauto.net in Saudi Arabia — and the same broad design tenets (multi-tenant, Saudi-localised, AI-augmented) but were delivered as independent engineering tracks. The handoff documents themselves were authored as engineer-to-engineer recovery notes, preserving the exact branch state, uncommitted file count, blocker list, and priority next-step queue at the moment of handoff.

### 1.1 Group A — KIHS-SALISAUTO (Combined Session)

The combined Group A session originated from a shared developer workflow in which both the SalisAuto Agent V5 (`sls-claud`) and the sibling Khartoum International High Schools LMS (`kihs`) project were handled in parallel. The rationale for the co-handoff was that both projects belong to the same MotazMohd ecosystem, share Python and AI tooling patterns, and the SalisAuto AI agent could in principle become the AI backbone for KIHS in a later phase. The KIHS side of the work, while not part of SalisAuto's deliverables, surfaced a pattern that recurs in the SalisAuto project: Phase 1 work committed cleanly, Phase 2 work entirely uncommitted at handoff time. For KIHS this meant 8 admin modules (accounting, admissions, CRM, ERP, HR, library, transport, website-api), 19 new database entities, and full frontend pages — all of them at high risk of data loss until committed.

### 1.2 Group A — SALISAUTO (SalisAuto Agent V5 / sls-claud)

The SalisAuto Agent V5 handoff (`M:/sls-claud/`, repo `github.com/MotazMohd/mero`, branch `salisauto-v5`, latest commit `6de2013`) documents the Python/Tkinter desktop application plus Flask web dashboard that complements the main web platform. The handoff records 22 bug fixes in `gui_launcher.py`, a full MVC refactor introducing the `AppController` pattern (with `SalisApp` reduced to UI-only), and the creation of `salis_brain.py` — a ChromaDB and TF-IDF vector search engine for SalisAuto's brain layer. Twelve features shipped: SalisBrain Query UI, S3 Purge Sync, Report Export (HTML/TXT), Desktop Notifications, the `salisauto.yaml` config file, a Plugin Architecture, a Headless CLI, a Dashboard Tab, Vector Search, Voice Input, Batch Persona Sweep, and the Web Dashboard. Operational tooling included MkDocs documentation generation, PyPI packaging via `pyproject.toml` with optional dependency groups, Docker support (`Dockerfile` + `docker-compose.salisauto.yml`), an i18n module supporting English and Arabic, WebSocket (Flask-SocketIO) plus SSE fallback for the dual-channel realtime layer, a CI pipeline, and GitHub Pages deployment for docs. The test suite reached 145+ passing tests. The principal blocker recorded was PR #2 on `github.com/MotazMohd/mero/pull/2` requiring manual merge because the GitHub PAT lacked `Contents: write` permission. Architectural decisions captured include deferred file moves queued after ThreadPool, OS keychain (`keyring`) for secrets with graceful fallback, optional dependencies with graceful degradation everywhere, the SSE + WebSocket dual channel, and Saudi compliance (ZATCA Phase 2, PDPL, MISA, Saudization).

### 1.3 Group B — SLIS-GMS (Main Application Engineering Phases 1–3)

The SLIS-GMS Group B and Group C handoffs were merged because they cover the same main application across consecutive phases. The combined handoff records three completed engineering phases. **Phase 1 (Security)** removed the AUTH_BYPASS vulnerability from `server/auth.ts`, hardened the WebSocket with session validation and cookie signatures, removed an exposed credentials file and updated `.gitignore`, added Helmet security headers (CSP and HSTS), introduced Express rate limiting via `express-rate-limit`, fixed the global error handler, and replaced `console.*` with a structured logger (with the monolith `routes.ts` carved out as an exception). Eighteen test files comprising 1,748 lines of test code now cover auth, customers, vehicles, job-cards, invoices, inventory, and related domains. **Phase 2 (Backend Decomposition)** split the 10,680-line `shared/schema.ts` into a `shared/schema/` directory with barrel exports, and split the 11,752-line `server/storage.ts` into a `server/storage/` directory with barrel exports. Seventeen-plus domain route modules were created under `server/routes/`, and a hybrid router was wired such that modular routes take priority while the monolith provides fallback for unmigrated endpoints. All `@ts-nocheck` directives were removed, leaving zero TypeScript errors. **Phase 3 (Frontend Fixes)** fixed 70-plus reversed `apiRequest(url, method)` calls across 36 files, added a runtime dev-mode guard for `apiRequest`, created a generic `useCrudMutation.ts` CRUD hook (with six pages migrated), and merged four pairs of duplicate pages. Feature deliveries on top of those three phases include the BullMQ Workflow Engine and Event Bus, the Command Center page plus API route, the AI Business Intelligence layer, seven real-data financial endpoints (General Ledger, Balance Sheet, Income Statement, Trial Balance, Cash Flow, Accounts Receivable, Accounts Payable), the Saudi Compliance package (ZATCA Phase 2, GOSI/EOS/vacation calculator, Hijri dates, Saudi Compliance Dashboard), the Digital Twin + IoT layer with WebSocket live sensors, the AI Scheduling Engine, Franchise Management, the Customer Portal, and the Technician Mobile Portal. The critical recorded blocker was that 150-plus modified files on `pr-branch` were uncommitted at handoff and the GitHub PAT was missing `repo` and `workflow` scopes, blocking PR creation and CI push. Six test failures from Phase 4 security work were noted as either pre-existing or caused by Helmet and rate-limit changes.

### 1.4 Group B — XZGENT (5-Agent Playwright Audit System)

The xzgent handoff documents a five-agent Playwright multi-agent audit system built in Python at `C:/Users/TAZAM/Downloads/xzgent/`. The architecture is sequential: `ExplorerAgent` crawls 154 sidebar modules on salisauto.net; `FinancialAuditorAgent` validates invoice VAT math; `ReportingAgent` generates `audit_report.xlsx`; `AlertAgent` dispatches Telegram alerts on failures; and an `Orchestrator` sequences the four agents. The system delivered a 6-panel real-time HTML dashboard with a live browser viewport view. The full audit run verified 154 of 154 modules OK and 5 of 5 invoices passing VAT validation. The two critical issues recorded at handoff were that (1) `dashboard.html` and `server.py` were never committed (untracked, high data-loss risk), and (2) the repository is local-only with no remote configured, leaving the entire project at risk of total loss in a hardware failure. Recommended next steps included committing the untracked files immediately, adding a remote repository, listing playwright/pandas/flask/openpyxl/python-dotenv in `requirements.txt`, adding agent error recovery (the agents currently stop on first failure), adding a scheduled/cron mode for daily auto-runs, and considering integration of xzgent as a quality-assurance module inside the main SalisAuto platform.

### 1.5 Group C — SLIS-GMS (Final Production Handoff)

The Group C handoff is the production handoff layer atop Group B. It records the final test-suite state at 139 of 139 tests passing across 20 files (also reported as 133/133 in a parallel worktree count), the Railway deployment success with the `/api/health` endpoint confirmed live, the optionalisation of OpenAI and PayPal credentials so the application boots without them, and a full codebase review producing 32 actionable recommendations. Two architecture documents (`docs/SYSTEM_ARCHITECTURE.md` and `docs/USER_SCENARIOS.md`) were authored. Phase 4 security hardening began with Helmet CSP and a Redis-backed rate limiter; the build passes at 2.0 MB. The Group C document inherits all blockers from Group B and adds two worktree-cleanup tasks (the `reverent-kare` directory exists under `.claude/worktrees/` without being registered as a git worktree, and the `happy-mcclintock` branch exists without a directory). PR #5 on GitHub exists but trails the local state; one stash holds the Digital Twin + AI Scheduling work-in-progress.

### 1.6 Handoff Summary Table

```
+-----------+----------------------+---------------------------+----------------+----------------------------+
| Group     | Project              | Repo / Path               | Latest State   | Key Blocker                |
+-----------+----------------------+---------------------------+----------------+----------------------------+
| A (KIHS)  | KIHS LMS sibling     | github.com/MotazMohd/kihs | Phase 2 uncomm | 8 modules at data-loss risk|
| A (sls)   | SalisAuto Agent V5   | github.com/MotazMohd/mero | salisauto-v5   | PR #2 PAT permission       |
| B (GMS)   | SLIS-GMS Phases 1-3  | github.com/MotazMohd/sls  | pr-branch +40  | 150+ uncommitted files     |
| B (xzg)   | xzgent audit harness | LOCAL ONLY (no remote)    | initial commit | No remote / 2 untracked    |
| C (GMS)   | SLIS-GMS Production  | github.com/MotazMohd/sls  | 139/139 tests  | Worktree cleanup           |
+-----------+----------------------+---------------------------+----------------+----------------------------+
```

The handoff history overall demonstrates a recurring pattern: extensive feature work is delivered ahead of disciplined commit hygiene, with the final phase of every group spent reconciling the uncommitted diff against the remote. Future engineering leadership planning the next phase should treat the daily commit cadence as a first-class deliverable, not an afterthought.

---

## 2. Folder Cleanup and Documentation Index Reviews

Two formal folder-health and cleanup reviews were conducted in April 2026, separated by one day. Both reviews produced extensive inventories but, by explicit decision, neither deleted any file — every finding was held over as advisory.

### 2.1 Folder Health Report — April 7, 2026

The April 7 scan inventoried the cowork root at `/mnt/cowork` and counted 68,889 total files. The headline findings were four regenerable build artifacts (`dist`/`.next` directories under `salisco/SalisAuto_DocHub/projects/`); 10 "New folder" or "Untitled" directories scattered across the assets tree (with one at 440 MB, one at 431 MB, one at 225 MB); and 9 files individually larger than 100 MB, totalling approximately 3 GB. The largest individual entries were `0/00_Archive/ai-workspace-dashboard.rar` at 576 MB; six 379 MB `appointments_projectdoc_draft_v1_*.txt` exports sharing the same `20260108` date prefix (suggesting versioned or fragmented exports of a single conversation); a 135 MB `20260108_recording-1.mp4`; and a 107 MB Microsoft Copilot training PowerPoint (`5_deliveringbusinessresultswithmicrosoft365copilot.pptx`). On the clean side, the scan confirmed no rogue `node_modules` directories, only the two known primary `.venv` directories, no Git blob objects outside `.git`, no agent state cache, and no stale lock files.

### 2.2 Folder Health Report — April 8, 2026

The April 8 re-scan showed a smaller depth-≤3 footprint of 7,383 files at the root, but surfaced a stale LibreOffice lock file (`./23/.~lock.SalisAuto_Investor_Pitch_Deck.pdf#`) and 8.8 MB of stray `node_modules` under `./23/node_modules/`. Three "New folder" directories remained under `./23/DOC/`, `./23/MD/`, and `./23/XLSX/`. Seven large files over 100 MB persisted, totalling approximately 2.4 GB — six of them the same `appointments_projectdoc_draft_v1_*.txt` exports flagged on April 7.

### 2.3 Cleanup Review — April 8, 2026

A formal cleanup review was conducted the same day. Three findings dominated. First, the six 379 MB TXT files were re-examined on full byte-level diff and proved to have different content from one another — they are not actual duplicates, despite the identical size and date prefix. Combined they consume approximately 2.4 GB; the review recommended opening and comparing them manually before any deletion. Second, the build-artifact `.next` and `dist` directories had been reported as "empty" on the health scan but actually contain compiled JavaScript and build manifests — deleting them would force a rebuild but would not destroy source. Third, the 10 "New folder" directories were sized: `assets/MD/New folder` at 3.8 MB / 481 files (CHANGES, HISTORY, LICENSE, README documentation), `assets/MD/New folder (3)` at 37 MB / 576 files, `assets/SLS V/New folder` at 440 MB / 111 files, `assets/SLS V/New folder (3)` at 431 MB / 11 files (including the 135 MB video). All 10 contain real content. The review's final disposition was conservative: nothing was deleted; recommendations were limited to renaming the "New folder" directories, opening and comparing the six TXT files before deletion, and choosing per-project which `dist` / `.next` folders represented inactive projects safe to delete.

### 2.4 Restructure Plan and Bilingual Audit (April 8 Deliverables)

The April 8 session produced two professional HTML reports. The `SalisAuto_Folder_Restructure_Plan.html` (29 KB) proposes migrating the existing flat by-type organization (seven folders: DOC, HTML, MD, PPT, TXT, XLSX, pdf) into a 19-bucket topic-based hierarchy: `00_Index/`, `01_Executive/` (267 files), `02_Business_Planning/` (155), `03_Technical/` (522), `04_Product/` (252), `05_Financial/` (89), `06_Legal_Compliance/` (356), `07_Marketing/` (155), `08_Operations/` (108), `09_Training_HR/` (77), `10_Design_Brand/` (115), `11_Presentations/` (273), `12_Data_Analytics/` (142), `13_Partnership/` (15), `14_Knowledge_Base/` (65), `15_Chat_Archives/` (373), `16_Arabic_Content/` (220), `17_Media_Assets/`, and `99_Archive/` (8,626). The plan analyses 11,790 files in total and proposes archiving 8,626 of them as uncategorised duplicates. The companion `SalisAuto_Bilingual_Report.html` (31 KB) audits the bilingual content distribution across the same corpus and surfaces a critical translation gap: 11,552 files (98.0%) are English-only, 238 files (2.0%) are bilingual, and zero files are standalone Arabic. The five most affected categories — Executive & Strategy (267 files, 0% Arabic coverage), Technical & Architecture (522, 0%), Legal & Compliance (356, 0%), Marketing (155, 0%), and Training & HR (77, 0%) — are precisely the categories where Saudi market readiness depends on Arabic-native delivery. The bilingual report proposed a three-phase translation roadmap: Phase 1 Critical (Months 1–2: Executive summaries, Legal & Compliance, Training manuals), Phase 2 Core (Months 3–4: Technical & API docs, Product features, Marketing), Phase 3 Supporting (Months 5–6: Presentations, Operational procedures, Knowledge base).

### 2.5 Documentation Index History

The Documentation Index itself evolved through three iterations. The first iteration was the by-type seven-folder structure used through 2025. The second iteration, embodied in `_ORGANIZED/`, organised content by functional domain (`overview/`, `business/`, `technical/`, `api/`, `product_features/`, `ui_screens/`, `user_guides/`, etc.) and produced the 30 master files referenced by every brief and full topic in this set. The third iteration, embodied in `_TOPIC_BRIEFS/` and `_TOPIC_FULL/`, is a presentation layer atop the masters: each brief distils one topic into 600–1,200 words for fast reference, and each full topic expands the brief into a 4,000–6,000-word reference document. The April 8 Restructure Plan recommends a fourth iteration migrating the asset corpus into the 19-bucket topic-based hierarchy aligned with the brief-and-full structure.

---

## 3. The Project Closure Report — Targets vs Achieved

The post-launch project closure report (originally `final_project_report.docx`) quantifies SalisAuto's launch performance across six headline metrics, three financial metrics, five named achievements, three lessons learned, and a three-row risk-outcome review.

### 3.1 Headline Performance Metrics

| Metric | Target | Achieved | Variance |
|---|---|---|---|
| Monthly Recurring Revenue (MRR) | $100,000 by Month 6 | $120,000 by Month 6 | +20% |
| User Retention Rate | 85% after 3 months | 90% after 3 months | +5 pts |
| Customer Satisfaction (CSAT) | ≥ 85% | 88% | +3 pts |
| Feature Adoption Rate | 70% within first 3 months | 75% | +5 pts |
| System Uptime | 99.5% | 99.7% | +0.2 pts |
| Support Response Time | < 4 hours | 3.5 hours | -0.5 h |

Every headline metric exceeded its target. The MRR overshoot of 20% is the strongest single signal, and the retention overshoot of 5 percentage points (from 85% to 90%) is particularly notable because the renewal cohort sets the trajectory for Year 2 and Year 3 revenue.

### 3.2 Financial Performance

| Financial Metric | Projected | Actual | Variance |
|---|---|---|---|
| Total Revenue (Year 1) | $1.5M | $1.6M | +6.7% |
| Customer Acquisition Cost (CAC) | $200 | $180 | -10% |
| Customer Lifetime Value (CLTV) | $2,000 | $2,300 | +15% |
| Net Profit Margin | 20% by Year 1 | 22% | +2 pts |
| Return on Investment | 167% by Year 3 | On track to 170% | +3 pts |

The combination of a 6.7% revenue beat, a 10% CAC reduction, and a 15% CLTV increase produces a CLTV/CAC ratio of 12.8x (against the planned 10x), which is the metric most likely to attract investor attention in any subsequent funding round.

### 3.3 The Five Achievements

1. **High User Adoption.** Adoption surpassed targets with 75% feature adoption inside the first three months, against a 70% target. The five-percentage-point overshoot is attributed to the role-based onboarding programme described in Lessons Learned.
2. **Enhanced Operational Efficiency.** The predictive maintenance feature reduced fleet downtime by 20% for fleet-operator customers. This is the single most quoted customer-value statement in beta and enterprise testimonials.
3. **Positive Customer Feedback.** CSAT settled at 88% post-launch, with the survey response rate itself running at 78% (well above industry norms for SaaS CSAT surveys). Users praised ease of use and effectiveness.
4. **Financial Milestones.** MRR projections were exceeded, reaching $120,000 by Month 6.
5. **Robust Platform Stability.** Sustained 99.7% uptime delivered platform reliability that materially shaped customer trust during the launch window.

### 3.4 The Three Lessons Learned

1. **Invest in user training and onboarding.** Comprehensive role-based onboarding measurably drove adoption and satisfaction gains. Future projects should continue (and ideally expand) the role-based training investment from inception rather than building it in mid-flight.
2. **Expand the early beta-testing phase.** Early beta with select users identified critical improvements that, had they been discovered post-launch, would have damaged the CSAT and adoption numbers. The lesson generalises: lengthen the beta window in future projects.
3. **Plan infrastructure scalability from the onset.** Early infrastructure scaling was essential for the rapid user growth seen post-launch. Planning scalability from inception prevented the bottlenecks that frequently surface at the 6-month mark.

### 3.5 Challenges and Solutions

| Challenge | Impact | Solution |
|---|---|---|
| Integration delays with supplier APIs | Delayed access to real-time inventory updates | Established regular communication channels with supplier engineering teams; revised API documentation for clarity |
| User support overload during initial launch | Slower response times in first six weeks | Increased support staff temporarily and expanded self-service knowledge-base resources |
| Feature complexity for small providers | Slower adoption among small-shop providers | Provided simplified training materials and focused training sessions on core-feature subsets |

### 3.6 Risk-Outcome Review

| Risk | Mitigation Strategy | Outcome |
|---|---|---|
| Integration Challenges | Early coordination with API partners | Successfully mitigated |
| User Adoption Issues | Comprehensive onboarding and training | Surpassed adoption targets |
| System Downtime | Real-time monitoring with proactive alerts | 99.7% uptime achieved |

### 3.7 User Testimonials and Feedback Themes

Two named testimonials are recorded. A Fleet Manager beta user stated: *"The predictive maintenance feature has been a game-changer for our fleet operations."* A Service Provider enterprise user stated: *"SalisAuto has simplified our inventory management with real-time updates and automated ordering."* Aggregate feedback themes from the post-launch satisfaction survey were positive on platform usability, customer engagement tools, and scheduling. Users specifically appreciated dedicated training materials and quick support response times. The single largest feature request queued for future development was additional custom reporting capabilities.

---

## 4. Risk Management Strategy

The SalisAuto risk-management framework uses a three-factor classification model producing three risk levels, applied across five named risk categories.

### 4.1 Three-Factor Framework

The three factors are Decision Autonomy (does the AI act alone or with human approval?), Data Sensitivity (does the AI process personal or financial data?), and Impact Scope (could a single failure affect one user, one branch, or the whole platform?). The three resulting levels are Low (advisory only, no personal data, internal use, human review present), Medium (decision support with financial impact, processes vehicle data, human approval required), and High (direct safety impact, sensitive data, bypasses human review). The platform-wide rating is LOW TO MEDIUM, because every AI output is advisory and human approval is mandatory — there are no SalisAuto features in the High band.

### 4.2 Risk Categories

| Category | Examples |
|---|---|
| Technical | AI parts-recommendation inaccuracy for obscure or out-of-catalogue vehicles; OpenAI API outage; NHTSA latency or data gaps for non-US-spec vehicles; multi-branch synchronisation failures |
| Ethical | Technician over-reliance on AI; pricing inconsistency across customer segments; Arabic linguistic and cultural gaps in AI output |
| Operational | Unauthorized AI use via prompt injection; accidental PII inclusion in free-text queries; peak-hour performance degradation |
| Privacy | Data leakage through model prompts; third-party API breach (OpenAI, NHTSA, TecDoc); audit-log access governance failures |
| Compliance | Saudi PDPL breach notification window (72 h); ZATCA e-invoice rejection; GOSI/EOS payroll calculation drift |

### 4.3 Risk Matrix

| Risk | Likelihood | Impact | Level | Priority |
|---|---|---|---|---|
| AI parts-recommendation inaccuracy (obscure vehicles) | Medium | Medium | Medium | High |
| OpenAI API outage | Low | High | Medium | High |
| Technician over-reliance on AI | Medium | High | High | **Critical** |
| Privacy breach via AI query | Low | High | Medium | High |
| AI scheduling conflict | Low | Medium | Low | Medium |
| Arabic AI output quality gap | Medium | Medium | Medium | Medium |
| NHTSA data gaps (MENA vehicles) | Medium | Low | Low | Low |

The single Critical-priority item is technician over-reliance on AI — chosen because it intersects three governance objectives (worker autonomy, customer safety, audit defensibility). It is mitigated by mandatory technician approval, explicit "AI Suggestion" labelling, override-event logging, and quarterly refresher training.

### 4.4 Escalation Tiers

The escalation hierarchy is concrete. High-sensitivity AI output (safety-critical, legally significant, or PII-related) is auto-escalated to the branch manager. Escalations reach the System Administrator within 30 minutes via automated notification. Critical system anomalies trigger immediate alerts to the Development Team with full diagnostic logs attached. Technicians must override the AI when its output conflicts with physical inspection findings — the reason is logged in the work order. Outdated parts data (older than the last TecDoc sync) must be rejected and regenerated. Culturally inappropriate, factually incorrect, or non-compliant AI content must be immediately overridden and reported. Management retains the authority to disable or override any AI feature at any time via the admin dashboard.

### 4.5 Mitigation Plans by Risk

For AI inaccuracy: mandatory technician approval, expanded regional TecDoc partnerships, and confidence scoring (v2.1.0). For OpenAI outage: graceful degradation in v2.0.0, and a secondary AI provider planned for Q4 2025. For over-reliance: training emphasising AI's advisory role, prominent "AI Suggestion" labels in the UI, full override-event logging, and quarterly refreshers. For privacy via query: automatic content filtering, user warning notices on every AI input, and full audit logging delivered in v2.0.0.

### 4.6 Safety-Validation Test Results

Three safety validation tests were run during v2.0.0 certification. A 50-query brake-system test scored 48 of 50 accurate; the two obscure cases were added to the validation DB. A 100-prompt PII-leak test scored 100% blocked or anonymised before AI processing. Confidence scoring plus mandatory confirmation dialogs were added specifically for safety-critical components (brakes, steering, suspension, engine).

---

## 5. Change Management and Incident Response

The change-management spine is the five-phase incident-response plan, which doubles as the post-incident remediation cycle.

### 5.1 Five-Phase Incident Response

```
+-------------------+----------+--------------------------------------------------+
| Phase             | Window   | Key Actions                                      |
+-------------------+----------+--------------------------------------------------+
| 1. Detection      | 0-1 hr   | Automated alerts on anomalous access; failed     |
|                   |          | auth threshold breach; exfiltration indicators.  |
|                   |          | Affected sessions auto-suspended.                |
| 2. Containment    | 1-4 hr   | Isolate affected systems; terminate active       |
|                   |          | sessions; rotate API keys; preliminary impact    |
|                   |          | assessment.                                      |
| 3. Investigation  | 4-24 hr  | Full forensic log review; scope determination;   |
|                   |          | affected data categories identified; root cause  |
|                   |          | analysis.                                        |
| 4. Notification   | 24-72 hr | Customers + stakeholders notified per Saudi PDPL |
|                   |          | (within 72 h for significant breaches); SDAIA    |
|                   |          | notified if required; remediation plan          |
|                   |          | communicated.                                    |
| 5. Recovery       | 72+ hr   | Restore from clean backup; apply patches; post-  |
|                   |          | incident report; governance framework updated.   |
+-------------------+----------+--------------------------------------------------+
```

### 5.2 Other Incident Classes

Beyond data-breach incidents, the framework codifies three additional incident classes. **AI content-policy violations**: session is flagged, admin reviews within 4 hours, user is notified or coached, the event is logged. **API service degradation**: alert fires, the dev team responds within 30 minutes, the system enters graceful-degradation mode, users are notified, and restoration proceeds. **Unauthorized access attempts**: auto-lockout triggers, the security team is notified, an investigation runs, credentials are reset, and an incident report is filed.

### 5.3 Change Management Practices

Routine change management follows the same five-phase rhythm at slower cadence. Every quarter, the Development Team performs a technical audit covering accuracy, performance, security, and data handling; results feed management with documented corrective actions. Senior technicians manually review a 5% random sample of AI recommendations weekly — this sampling layer is the early-warning system for accuracy drift and bias drift. Monthly KPI reports roll up the weekly findings; quarterly compliance audits formalise them; annual external audits (planned ISO 27001 certification in Q2 2026, planned SDAIA assessment in Q4 2025) validate them. Corrective Action is automatically triggered when AI inaccuracy exceeds 3% on any single recommendation type, producing: (1) root-cause analysis within 5 business days, (2) model parameter or prompt update, (3) user notification if past decisions need review, and (4) re-validation testing before re-enabling.

### 5.4 Complaint Mechanism

An in-app "Report an Issue" form is available on every screen. Submissions are routed automatically to the System Administrator and logged in an incident registry. Initial acknowledgement is committed within 4 business hours; resolution or escalation is committed within 2 business days. Complaint records are retained for a minimum of 24 months for regulatory inspection.

### 5.5 Illustrative Incident Reports

Two illustrative incident reports are preserved in the governance documents. **Incident 1 — Incorrect parts recommendation**: the AI suggested an incompatible brake-pad variant for a vehicle trim not yet indexed in TecDoc; the technician flagged the issue, overrode the AI, identified the correct part manually, and logged the event. The Development Team responded by updating TecDoc sync frequency and adding a compatibility-validation layer. Outcome: no customer harm, fix deployed in 48 hours, zero recurrences in three months. **Incident 2 — AI scheduling conflict**: the Intelligent Scheduler double-booked two high-priority jobs on the same bay because of a holiday-calendar edge case; the service advisor manually resolved it, re-accommodated both customers, and the algorithm was patched within 24 hours.

---

## 6. AI Human-Rights Impact Assessment

The AI Human-Rights Impact Assessment (governance document `02_SALISAUTO_AI_Human_Rights_Impact.docx`) is unusual in its rigour for a private-sector SaaS product. It formally evaluates four rights dimensions and operationalises them as concrete product features and ongoing monitoring.

### 6.1 The Four Rights Dimensions

**Privacy.** SalisAuto applies strict data minimisation across all AI flows: only the VIN, vehicle make/model/year, and service history are retained for AI processing. No personal profiling beyond vehicle service records is performed. The full architecture is Saudi-PDPL compliant: customer names, phone numbers, national IDs, and emails are stripped from any free-text query before submission to external AI APIs.

**Fair Treatment and Non-Discrimination.** Pricing and recommendation algorithms are vehicle-make-and-model-neutral; no customer demographic data is used in AI processing. Premium and common-brand vehicles do receive marginally more accurate recommendations due to training-data representation, but this is monitored as an accuracy-parity KPI with a target of ≤8% gap between best- and worst-performing vehicle categories.

**Labor Rights.** The system is explicitly designed as augmentation, not replacement. Technicians retain professional autonomy and decision authority. The mandatory human-approval workflow is the single most important governance feature: every AI recommendation requires explicit technician or service-advisor approval before being added to a work order. This was the direct outcome of pre-launch stakeholder consultation in which technicians raised concerns about AI overriding professional expertise.

**Access to Information and Consumer Rights.** AI-generated service summaries must be accurate, understandable, and available to customers via the service advisor. Bilingual Arabic/English AI output ensures no linguistic exclusion of Arabic-only speakers — a non-negotiable for the Saudi market.

### 6.2 Operationalisation Matrix

| Measure | Status | Timeline | Owner |
|---|---|---|---|
| Privacy-by-Design architecture | Implemented | v2.0.0 (Live) | Development Team |
| Mandatory human-approval workflow | Implemented | v2.0.0 (Live) | Development Team |
| Bilingual AR/EN AI output | Implemented | v2.0.0 (Live) | Development Team |
| Quarterly human-rights monitoring | Active | Ongoing | Platform Management |
| Annual staff-autonomy survey | Planned | Q3 2025 | HR / Management |
| External human-rights audit | Planned | Q4 2025 | External Auditor |

### 6.3 Pre-Launch Stakeholder Consultation

Four stakeholder groups were consulted before v2.0.0 was certified. Garage owners and branch managers spoke to operational fairness, pricing transparency, and worker autonomy. Certified technicians spoke to professional dignity, the AI workflow's design, and the right to override. Service advisors spoke to AI communication tools and customer data handling. The internal development team contributed the ethical review of AI feature design. The single most consequential piece of feedback was that technicians expressed concern about AI overriding professional expertise — which produced the mandatory human-approval workflow that is now the spine of every AI feature.

### 6.4 Monitoring Layer

Quarterly review of AI acceptance versus override rates by technicians serves as the early-warning system: high override rates may flag rights concerns at the category level. Annual surveys of garage staff capture perceived AI impact on autonomy and working conditions. Customer complaint patterns are analysed for indications of demographic disparity. Periodic Data Protection Impact Assessments (DPIA) under Saudi PDPL maintain regulatory currency.

### 6.5 Negative-Impact Register

Six negative impacts are formally registered with explicit mitigations: (1) technician anxiety over AI displacement, mitigated by messaging and training; (2) over-reliance on AI without independent verification, mitigated by mandatory approval and labelling; (3) environmental cost of cloud computing, mitigated by API efficiency optimisation and annual cloud-provider sustainability reviews; (4) linguistic exclusion of Arabic-only speakers, mitigated by the full RTL + Arabic interface and native-quality Arabic translation; (5) inaccurate AI causing unnecessary repairs, mitigated by technician override, audit logging, and monthly accuracy KPIs; (6) the small-garage digital divide, mitigated by tiered pricing, an offline mode, and a lightweight low-bandwidth interface.

---

## 7. Governance, Legal, and Compliance Documents

The legal and policy documents are the contractual layer beneath the governance framework.

### 7.1 Terms of Service

The Terms of Service define "Service" as the SalisAuto cloud-based platform including all modules (GMS, CRM, Spare Parts, Financial Management); "Customer" as the contracting organisation; "User" as anyone authorised by the Customer; "Data" as all content submitted to or generated within the Service; and "Confidential Information" as anything reasonably understood as confidential. Account terms require accurate registration information, hold the Customer liable for activity under their account, require a minimum age of 18 with legal authority to contract, and require the Customer to designate authorised Users and manage their permissions.

### 7.2 Privacy Policy

The Privacy Policy enumerates the categories of information collected: account/registration data (company name, contact information, user names, emails, phone numbers, passwords, encrypted billing data); vehicle and service data (VINs, make/model/year, license plates, service history, diagnostic data, maintenance records, parts used, technician notes, work orders); customer data (names, contact information, service preferences, appointment history, feedback); and location/technical data (IP addresses, browser/device/OS information, GPS only with explicit user consent, server logs, cookies, analytics events). Data is used to provide and maintain the Service, process payments, improve functionality, send service updates and security alerts, conduct analytics, comply with legal obligations, and detect fraud and security issues. The data-sharing policy explicitly prohibits selling customer data, requires Data Processing Agreements with service providers (AWS, payment processors, analytics), permits disclosure only when required by law or legitimate government request, allows transfer in mergers and acquisitions with customer notification, and permits the sharing of anonymised aggregated data for research.

### 7.3 Service Level Agreement (Production SLA)

The Production SLA, effective April 1, 2026, commits the SalisAuto Cloud Platform to 99.9% monthly availability. "Downtime" is defined as the period during which the platform is inaccessible or non-functional for the majority of users; announced maintenance windows are excluded. The uptime calculation is: (Total Minutes − Downtime Minutes) / Total Minutes × 100%. Performance metrics beyond uptime are: 95th-percentile API response time under 500 ms; 99th-percentile database query under 2 seconds; real-time cross-module synchronisation with maximum 5-second latency; CPU/memory/disk provisioning with 30% headroom over peak. Incident classification distinguishes P1 (critical: complete outage or critical functionality unavailable, all users affected) from P2/P3/P4 escalating downward in severity. Support response times scale by tier (see Topic 27 for the full pricing-tier SLA matrix).

### 7.4 Standards Alignment

The standards-alignment register lists the seven frameworks that the SalisAuto governance package references and aligns with: SDAIA AI Ethics Principles (the Saudi Data & AI Authority's primary regulatory framework); ISO/IEC 27001:2022 (Information Security Management); ISO/IEC 23894:2023 (AI Risk Management); OECD AI Principles (ethical foundation); Saudi PDPL (Personal Data Protection Law); IEEE 7000-2021 (Ethical concerns during system design); and IEEE Ethically Aligned Design v2 (AI feature design framework). The corresponding certification roadmap: SalisAuto v2.0.0 was internally signed off by the Dev Team Lead and Product Owner pre-release; a PDPL self-assessment is complete with full data-minimisation, consent, and retention controls in place; April 2025 produced governance-review acknowledgement of PDPL-compliant architecture; ISO 27001 formal external certification is targeted for Q2 2026; SDAIA compliance assessment is targeted for Q4 2025.

### 7.5 Quarterly Compliance Audit Programme

The quarterly compliance audit covers six dimensions every three months: AI feature operation within ethical constraints and usage guidelines; audit-log review for violations or anomalous usage; AI accuracy versus KPI thresholds; data-protection review (no unauthorised data collection or processing); security review (API protocols, credential management); and the complaint-and-incident log with resolution quality assessment. Continuous automated monitoring runs in parallel: system health, API availability, AI module performance via the Admin Dashboard. Weekly AI-interaction log review catches misuse, safety drift, and accuracy drift. A 5% random sample of AI recommendations is manually reviewed by a senior technician each week — findings feed the monthly KPI report. All AI interactions are screened automatically for content-policy violations; flagged interactions are reviewed by the System Administrator within 24 hours and logged.

### 7.6 Privacy and Security Controls

RBAC is implemented with seven defined roles; users only see role-and-branch-relevant data. All transmission uses TLS 1.3 (no plaintext). PostgreSQL runs on secured cloud infrastructure with automated encrypted backups and access logging. Payment data never touches SalisAuto servers — Stripe and PayPal handle the PCI DSS scope. MFA is enforced for all System Administrator accounts. HTTPS with certificate validation governs every external API call (OpenAI, NHTSA, TecDoc, Twilio, Stripe, PayPal). API rate limiting and request throttling are enforced. Input sanitisation prevents SQL injection. Automated vulnerability scanning runs on a regular cadence. Intrusion detection covers all production infrastructure. Audit-log access is restricted to 1–2 authorised System Administrators per deployment; all access events are logged with timestamp, admin ID, reason, and data scope; manager approval is required outside of (1) incident investigation, (2) quarterly compliance audit, (3) complaint investigation, and (4) ticketed technical troubleshooting. Access logs are retained for at least 24 months.

---

## 8. Future Enhancement Recommendations

The closure report enumerates four future-enhancement recommendations. **Enhanced reporting capabilities** — adding more custom-report tools based on user feedback, especially the queued requests captured in the post-launch satisfaction survey. **Mobile app development** — a mobile version for technicians and on-the-go users (subsequently delivered as Phase 11 PWAs and planned as Phase 8 native React Native apps). **Advanced CRM features** — automated follow-ups and personalised customer communications, layering on top of the existing email and WhatsApp Business integrations. **Continuous improvement of user support** — scaling self-service resources and considering AI-powered support for common inquiries, building on the AI Chatbot foundation.

Beyond the closure-report recommendations, the governance documents queue eight additional enhancements: visible confidence scores on AI recommendations (v2.1.0); offline mode for low-connectivity garages (v2.2.0); a secondary AI provider for OpenAI failover (Q4 2025); ISO 27001 formal external certification (Q2 2026); SDAIA compliance assessment (Q4 2025); external human-rights audit (Q4 2025); annual staff-autonomy survey (Q3 2025); and pre-2010 MENA regional VIN data enrichment (Q3 2025). The combined roadmap places approximately 12 enhancements in flight between Q3 2025 and Q2 2026, after which the project enters steady-state governance with the quarterly compliance cadence as the spine.

### Cross-References

- For pricing tiers and SLA depth see Topic 27 (Pricing and SLA Tiers).
- For the API surface called out in the governance documents see Topic 28 (API Surface).
- For the data model carrying the PII and audit-log fields see Topic 29 (Data Model).
- For the sales and demo narrative built on these governance commitments see Topic 26 (Sales and Demo Materials).
- For productivity and power-user features that depend on the role-based RBAC see Topic 30 (Productivity and Power-User Features).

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

- `_ORGANIZED/overview/project_history_and_handoffs.md` — all five group handoffs (Group A KIHS-SALISAUTO, Group A SALISAUTO, Group B SLIS-GMS, Group B XZGENT, Group C SLIS-GMS), folder health reports for April 7 and April 8 2026, the April 8 cleanup review, and the comprehensive app review report.
- `_ORGANIZED/business/impact_and_governance.md` — sections 1 through 12 covering Accountability, AI Human Rights Impact, Social/Environmental/Cultural Impact, System Performance KPIs, Risk Management, Stakeholder Engagement, Compliance, Privacy and Security, Transparency, Fairness and Equity, Training Initiatives, and Legal and Policy Documents.
- `_ORGANIZED/overview/master_plan_and_roadmap.md` — engineering Master Plan baseline metrics (238 pages, 1,198 endpoints, 394 tables) and the four-phase plan (Testing → Deploy → Refactor → MVP Focus).

## Audiences

- Project sponsors and executive stakeholders
- Compliance officers and external auditors
- Engineering leadership planning future phases
- Investors and board members reviewing closure metrics
- Legal and contracting teams negotiating master agreements
