# Phased Delivery History

| | |
|---|---|
| **Audience** | Engineering leadership, PMO, auditors, anyone inheriting the codebase |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_project_governance_and_methodology.md`, `../03_Technical Docs/01_architecture.md`, `../13_Project Closure & Lessons Learned/`, `../../2/SALIS_AUTO_EXECUTION_PLAN.md` |

## Summary

SALIS AUTO was not built in one pass. It grew through five engineering handoff groups, three hardening phases on the main application, fourteen module phases, two folder-health reviews, and a formal rebuild execution plan. This document lays out that history in order so that the current state of the code and documentation can be understood as the product of specific, dated decisions.

## Timeline at a glance

| When | Milestone |
|---|---|
| Early planning | Three-system design: GMS, SP, and Clients over internal REST |
| 13 to 14 module phases | Consolidation into one full-stack TypeScript monolith; 156+ modules |
| 17 October 2025 | Sidebar regrouped from 28 flat items into 18 workflow navigation groups |
| December 2025 | 10 core bilingual accounting modules released |
| March 2025 | AI Governance framework v2.0.0 |
| 1 April 2026 | Production SLA effective; AI legal documents effective |
| 7 to 8 April 2026 | Folder-health scan and cleanup review |
| 31 August 2026 | Business plan v1.0 approved by the PMO |
| 2026 | Rebuild and production execution plan authored against the design handoff |

## The five handoff groups

| Group | Codebase | What it delivered |
|---|---|---|
| A: KIHS-SALISAUTO and SALISAUTO | SalisAuto Agent V5 (`sls-claud`) | 22 bug fixes in the GUI launcher, MVC refactor, a ChromaDB plus TF-IDF knowledge brain, 12 features (query, S3 purge sync, report export, notifications, YAML config, plugin architecture, headless CLI, dashboard, vector search, voice input, batch persona sweep, web dashboard), 145+ passing tests, MkDocs and PyPI packaging |
| B: SLIS-GMS | Main application | Phases 1 to 3 hardening (below) plus feature deliveries |
| B: XZGENT | Local-only audit tooling | A 5-agent Playwright audit (Explorer, Financial Auditor, Reporting, Alert, Orchestrator) that verified 154 of 154 sidebar modules and 5 of 5 invoice VAT checks; dashboard and server scripts were never committed and the repository had no remote |
| C: SLIS-GMS | Main application | Merged with Group B; same three phases |

Main repository at handoff: a private GitHub repository on a `pr-branch` 40 commits ahead of main, with 150+ modified files uncommitted and a personal access token missing the `repo` and `workflow` scopes, which blocked pull requests and CI. Codebase scale at that point: about 238 pages, 175+ tables, 250+ endpoints, 24 roles, 7 languages.

## The three hardening phases on the main application

| Phase | Scope | Key outcomes |
|---|---|---|
| 1: Security | Authentication and transport | Auth bypass removed, WebSocket hardened, Helmet headers, rate limiting, 18 test files (1,748 lines) covering auth, customers, vehicles, job cards, invoices, inventory |
| 2: Backend decomposition | Schema and storage | 10,680-line schema split into a `shared/schema/` package with barrel exports; 11,752-line storage file split into `server/storage/`; 17+ domain route modules behind a hybrid router |
| 3: Frontend fixes | Client correctness | 70+ reversed `apiRequest(url, method)` calls fixed across 36 files; a generic CRUD mutation hook; 4 duplicate page pairs merged |

Feature deliveries in the same period: BullMQ workflow engine and event bus, Command Center, AI business intelligence layer, seven real-data financial endpoints, ZATCA Phase 2 with GOSI, end-of-service and Hijri support, Saudi Compliance Dashboard, Digital Twin and IoT WebSocket, AI scheduling, franchise management, Customer Portal, and Technician Mobile Portal.

## The fourteen module phases

The module map was delivered in phases that double as the product's family structure. The catalogue view lists 13 phases (Core Foundation 12 modules, Operations Excellence 10, Financial 19 plus 10 accounting, Customer Experience 11, Team 8, Analytics 10, Franchise 12, AI 10, Compliance 8, Marketing 9, Emerging Tech 15, Integration 12, Operational Excellence 15). The engineering audit adds a fourteenth phase for hardening and reports 156+ modules. Backend services were built per phase (`ai-service`, `analytics-service`, and phase 3 to 7 services for integrations, customer experience, operations, compliance, and hardware).

## Folder-health and documentation reviews

| Date | Finding | Action |
|---|---|---|
| 7 April 2026 | 68,889 files scanned; 4 build artifacts, 10 "New folder" clutter directories (one 440 MB, one 431 MB, one 225 MB), 9 files over 100 MB totalling about 3 GB | Inventory only |
| 8 April 2026 | Six "duplicate" 379 MB text exports differed on full diff; build artifacts contained real code; nothing deleted | Restructure plan proposing 19 topic buckets (00_Index to 99_Archive) replacing 7 by-type folders |
| 8 April 2026 | Bilingual report: 11,790 files, 98.0% English-only, 2.0% bilingual, 0% Arabic-only; zero Arabic coverage in Executive (267 files), Technical (522), Legal (356), Marketing (155), Training (77) | Three-phase translation roadmap: Critical (Executive, Legal, Training), Core (Technical, Product, Marketing), Supporting |

The `b/` folder structure that this documentation set fills is a direct descendant of the 19-bucket restructure plan.

## The rebuild and production execution plan

A separate React rebuild of the design handoff exists under `app/`. At audit, 113 of 402 routed screens were built and 289 rendered a placeholder, with mock data and no server. The execution plan for that track establishes:

1. A generated master screen registry as the only authoritative inventory; hard-coded counts in documents are dated snapshots.
2. Capability-first delivery: the primary KPI is verified business capabilities, not screens completed.
3. A source-of-truth hierarchy: design files and spec shots for visuals, the spec folder for capabilities, existing app code for behaviour, and the handoff data model, RBAC, API, and flow documents for business authority.
4. Multi-agent execution in waves with a follow-up tracker, financial and inventory integrity suites, named golden-path journeys as release blockers, and chaos, recovery, and AI evaluation runs.
5. Target architecture with Fastify, PostgreSQL 16 row-level security, Drizzle, shared Zod contracts, JWT with rotating refresh tokens, and money stored as integer halalas.

This plan describes the target for the rebuild track; the production platform described elsewhere in this set is the Express and Drizzle monolith that is live today. See `../03_Technical Docs/01_architecture.md` for how the two relate.

## Lessons the history teaches

- Consolidating three systems into one monolith shipped faster than the proposed microservices estate, at the cost of a 22,000-line route file that is still being decomposed.
- Uncommitted local work (Group B XZGENT) is a real data-loss risk; every deliverable must land in a remote repository.
- "Duplicate" large files must be diffed before deletion; the April 2026 review avoided destroying unique exports.
- Documentation drift is the norm; counts must be regenerated from the repository rather than copied between documents.

## Open items

- Current state of the `pr-branch` merge and token-scope blocker `[to confirm]`.
- Whether the XZGENT audit tooling was ever pushed to a remote `[to confirm]`.
- Progress of the `app/` rebuild against the 402-capability registry since the audit snapshot `[to confirm]`.
