# Project History And Governance

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/project_history_and_governance_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SALIS AUTO / SLIS-GMS represents one of the most extensively documented enterprise software programs in the Saudi automotive sector, spanning five distinct engineering handoffs across three working groups, two formal folder-health and cleanup reviews conducted in April 2026, a post-launch project closure report quantifying target-versus-actual delivery across six headline KPIs, and a full AI Governance v2.0.0 package (March 2025) accompanied by legal documents (Privacy Policy, Terms of Service, SLA) made effective in April 2026. The closure report records that the program exceeded almost every launch target: $120K MRR against a $100K target, 99.7% uptime against 99.5%, 88% CSAT against an 85% floor, and 75% feature adoption against 70%. Around these numbers sits a comprehensive five-category risk register, a quarterly compliance audit cadence, a four-dimension AI human-rights impact assessment that produced the mandatory-human-approval workflow, a five-phase incident-response plan compliant with Saudi PDPL 72-hour notification, and standards alignment with SDAIA AI Ethics, ISO/IEC 27001:2022, ISO/IEC 23894:2023, OECD AI Principles, IEEE 7000-2021, and the IEEE Ethically Aligned Des

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[Change Management and Incident Response](#5-change-management-and-incident-response) 6. [AI Human-Rights Impact Assessment](#6-ai-human-rights-impact-assessment) 7. [Governance, Legal, and Compliance Documents](#7-governance-legal-and-compliance-documents) 8. [Future Enhancement Recommendations](#8-future-enhancement-recommendations) --- The SalisAuto codebase reached production through five distinct engineering handoffs, each authored by a different working group under the same developer ecosystem (MotazMohd) and each documenting a different sub-project or phase.

## 2. Source-document key facts

Three of the five handoffs cover the main SLIS-GMS application (Groups B and C merged); one covers the SalisAuto Agent V5 desktop/web tooling (Group A); and one covers the xzgent multi-agent Playwright audit harness (Group B). The five projects share the same target customer — salisauto.net in Saudi Arabia — and the same broad design tenets (multi-tenant, Saudi-localised, AI-augmented) but were delivered as independent engineering tracks. The handoff documents themselves were authored as engineer-to-engineer recovery notes, preserving the exact branch state, uncommitted file count, blocker list, and priority next-step queue at the moment of handoff. The combined Group A session originated from a shared developer workflow in which both the SalisAuto Agent V5 (`sls-claud`) and the sibling Khartoum International High Schools LMS (`kihs`) project were handled in parallel.

## 3. Technical surface area

The rationale for the co-handoff was that both projects belong to the same MotazMohd ecosystem, share Python and AI tooling patterns, and the SalisAuto AI agent could in principle become the AI backbone for KIHS in a later phase. The KIHS side of the work, while not part of SalisAuto's deliverables, surfaced a pattern that recurs in the SalisAuto project: Phase 1 work committed cleanly, Phase 2 work entirely uncommitted at handoff time. For KIHS this meant 8 admin modules (accounting, admissions, CRM, ERP, HR, library, transport, website-api), 19 new database entities, and full frontend pages — all of them at high risk of data loss until committed. The SalisAuto Agent V5 handoff (`M:/sls-claud/`, repo `github.com/MotazMohd/mero`, branch `salisauto-v5`, latest commit `6de2013`) documents the Python/Tkinter desktop application plus Flask web dashboard that complements the main web platform.

## 4. Operational workflows

The handoff records 22 bug fixes in `gui_launcher.py`, a full MVC refactor introducing the `AppController` pattern (with `SalisApp` reduced to UI-only), and the creation of `salis_brain.py` — a ChromaDB and TF-IDF vector search engine for SalisAuto's brain layer. Twelve features shipped: SalisBrain Query UI, S3 Purge Sync, Report Export (HTML/TXT), Desktop Notifications, the `salisauto.yaml` config file, a Plugin Architecture, a Headless CLI, a Dashboard Tab, Vector Search, Voice Input, Batch Persona Sweep, and the Web Dashboard. Operational tooling included MkDocs documentation generation, PyPI packaging via `pyproject.toml` with optional dependency groups, Docker support (`Dockerfile` + `docker-compose.salisauto.yml`), an i18n module supporting English and Arabic, WebSocket (Flask-SocketIO) plus SSE fallback for the dual-channel realtime layer, a CI pipeline, and GitHub Pages deployment for docs. The test suite reached 145+ passing tests.

## 5. Compliance and audit posture

The principal blocker recorded was PR #2 on `github.com/MotazMohd/mero/pull/2` requiring manual merge because the GitHub PAT lacked `Contents: write` permission. Architectural decisions captured include deferred file moves queued after ThreadPool, OS keychain (`keyring`) for secrets with graceful fallback, optional dependencies with graceful degradation everywhere, the SSE + WebSocket dual channel, and Saudi compliance (ZATCA Phase 2, PDPL, MISA, Saudization). The SLIS-GMS Group B and Group C handoffs were merged because they cover the same main application across consecutive phases. The combined handoff records three completed engineering phases.

## 6. Risk and exposure analysis

**Phase 1 (Security)** removed the AUTH_BYPASS vulnerability from `server/auth.ts`, hardened the WebSocket with session validation and cookie signatures, removed an exposed credentials file and updated `.gitignore`, added Helmet security headers (CSP and HSTS), introduced Express rate limiting via `express-rate-limit`, fixed the global error handler, and replaced `console.*` with a structured logger (with the monolith `routes.ts` carved out as an exception). Eighteen test files comprising 1,748 lines of test code now cover auth, customers, vehicles, job-cards, invoices, inventory, and related domains. **Phase 2 (Backend Decomposition)** split the 10,680-line `shared/schema.ts` into a `shared/schema/` directory with barrel exports, and split the 11,752-line `server/storage.ts` into a `server/storage/` directory with barrel exports. Seventeen-plus domain route modules were created under `server/routes/`, and a hybrid router was wired such that modular routes take priority while the monolith provides fallback for unmigrated endpoints.

## 7. Stakeholder map

All `@ts-nocheck` directives were removed, leaving zero TypeScript errors. **Phase 3 (Frontend Fixes)** fixed 70-plus reversed `apiRequest(url, method)` calls across 36 files, added a runtime dev-mode guard for `apiRequest`, created a generic `useCrudMutation.ts` CRUD hook (with six pages migrated), and merged four pairs of duplicate pages. Feature deliveries on top of those three phases include the BullMQ Workflow Engine and Event Bus, the Command Center page plus API route, the AI Business Intelligence layer, seven real-data financial endpoints (General Ledger, Balance Sheet, Income Statement, Trial Balance, Cash Flow, Accounts Receivable, Accounts Payable), the Saudi Compliance package (ZATCA Phase 2, GOSI/EOS/vacation calculator, Hijri dates, Saudi Compliance Dashboard), the Digital Twin + IoT layer with WebSocket live sensors, the AI Scheduling Engine, Franchise Management, the Customer Portal, and the Technician Mobile Portal. The critical recorded blocker was that 150-plus modified files on `pr-branch` were uncommitted at handoff and the GitHub PAT was missing `repo` and `workflow` scopes, blocking PR creation and CI push.

## 8. Implementation checklist

Six test failures from Phase 4 security work were noted as either pre-existing or caused by Helmet and rate-limit changes. The xzgent handoff documents a five-agent Playwright multi-agent audit system built in Python at `C:/Users/TAZAM/Downloads/xzgent/`. The architecture is sequential: `ExplorerAgent` crawls 154 sidebar modules on salisauto.net; `FinancialAuditorAgent` validates invoice VAT math; `ReportingAgent` generates `audit_report.xlsx`; `AlertAgent` dispatches Telegram alerts on failures; and an `Orchestrator` sequences the four agents. The system delivered a 6-panel real-time HTML dashboard with a live browser viewport view.

## 9. KPIs and observability

The full audit run verified 154 of 154 modules OK and 5 of 5 invoices passing VAT validation. The two critical issues recorded at handoff were that (1) `dashboard.html` and `server.py` were never committed (untracked, high data-loss risk), and (2) the repository is local-only with no remote configured, leaving the entire project at risk of total loss in a hardware failure. Recommended next steps included committing the untracked files immediately, adding a remote repository, listing playwright/pandas/flask/openpyxl/python-dotenv in `requirements.txt`, adding agent error recovery (the agents currently stop on first failure), adding a scheduled/cron mode for daily auto-runs, and considering integration of xzgent as a quality-assurance module inside the main SalisAuto platform. The Group C handoff is the production handoff layer atop Group B.

## 10. Roadmap and open questions

It records the final test-suite state at 139 of 139 tests passing across 20 files (also reported as 133/133 in a parallel worktree count), the Railway deployment success with the `/api/health` endpoint confirmed live, the optionalisation of OpenAI and PayPal credentials so the application boots without them, and a full codebase review producing 32 actionable recommendations. Two architecture documents (`docs/SYSTEM_ARCHITECTURE.md` and `docs/USER_SCENARIOS.md`) were authored. Phase 4 security hardening began with Helmet CSP and a Redis-backed rate limiter; the build passes at 2.0 MB. The Group C document inherits all blockers from Group B and adds two worktree-cleanup tasks (the `reverent-kare` directory exists under `.claude/worktrees/` without being registered as a git worktree, and the `happy-mcclintock` branch exists without a directory).

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Project History And Governance surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Project History And Governance module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Project History And Governance architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Project History And Governance` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/project_history_and_governance_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
