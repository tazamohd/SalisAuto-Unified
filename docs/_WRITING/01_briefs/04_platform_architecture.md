# Platform Architecture

SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ portal layouts, and a 156+ module map. Whitepaper-era documentation also describes a proposed Node + MongoDB + AWS microservices architecture which the production system has consolidated rather than implemented.

## Key facts

- **Production stack:** React 18.3.1 + TypeScript 5.6.3 (strict) + Vite 5.4.15 + Express.js 4.21.2 + Node.js 20 + PostgreSQL 14+ + Drizzle ORM 0.39.1.
- **Frontend libs:** Wouter 3.3.5 routing, TanStack Query v5.60.5, shadcn/ui + Radix, Tailwind 3.4.17, Framer Motion 11.13.1, i18next 25.6.0, @dnd-kit 6.3.1, Recharts 2.15.2, react-big-calendar 1.19.4, jsPDF, @zxing/library.
- **Backend libs:** Passport.js 0.7.0 (Local), bcrypt + scrypt, express-session 1.18.1 + connect-pg-simple 10.0.0, ws 8.18.0, speakeasy + qrcode (TOTP 2FA), express-rate-limit, Helmet, OpenAI SDK 6.3.0, BullMQ.
- **Database:** 320+ tables, schema in `shared/schema/` (split from 10,680-line monolith); Neon-serverless compatible; sessions in PG via `connect-pg-simple`.
- **Monorepo layout:** `client/` (React SPA) · `server/` (Express + TS) · `shared/` (Drizzle schema + Zod types + `vatUtils.ts` / `zatcaUtils.ts` / `hijriUtils.ts`).
- **Hybrid router:** new modular files in `server/routes/*.ts` take priority; legacy `server/routes.ts` (~22,156 lines, 1,198 endpoints) is fallback being decomposed.
- **17+ modular domain routes:** auth, customers, vehicles, jobcards, fleet, financial, hr, ai-insights, iot, franchise, customer-portal, technician-mobile, workflow, command-center, mobile, integrations, pricing, analytics, security, notifications, chat, call-center, nextgen, emerging-tech, health, docs, public, settings.
- **Endpoint distribution (top files):** hr.routes 77 · nextgen.routes 61 · fleet.routes 37 · ai-insights 26 · call-center.routes 25 · security.routes 21 · notifications.routes 21 · mobile.routes 18.
- **6+ portal architecture:** Main Dashboard · Technician (TechnicianLayout) · Customer Portal · VIP Client (ClientLayout) · Purchase Agent · Customer Mobile PWA · Technician Mobile PWA · Vendor/Supplier · Parts Network · Public Tracking · Kiosk.
- **Module map:** 156+ modules across 14 phases (also 8-phase and 13-phase views in docs).
- **WebSocket paths:** `/ws/chat`, `/ws/notifications`; events `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, `presence`; session-cookie authenticated; polling fallback.
- **SLA targets:** 99.5% uptime · 10K tx/min · RTO 2 hr · RPO 15 min.
- **Performance targets:** initial load <3 s (PWA <2 s on 3G) · API <200 ms avg (<100 ms hot paths) · frontend bundle ~244 KB gzipped · backend bundle ~229 KB · 0 TypeScript errors.
- **Rate limits:** 200 req/15 min global · 10 req/15 min auth.
- **Hosting:** Replit (primary), Railway (verified live), Render — all with `Dockerfile`, `docker-compose.yml`, `railway.json`, `render.yaml`.
- **Whitepaper-era proposed stack:** Node + MongoDB + AWS microservices; AWS Lambda triggers; GraphQL for cross-source queries — consolidated into the production monolith.

## Production stack and project structure

The shipped platform is a monolithic full-stack TypeScript application served from a single port. The frontend is React 18 + Vite producing a SPA in `client/`; the backend is Express + Node 20 + TypeScript with `tsx` for dev execution. Drizzle ORM gives type-safe, parameterized queries against PostgreSQL (Neon-serverless compatible). The repo splits into `client/`, `server/`, and `shared/` (which holds the Drizzle schema split from a previous 10,680-line monolithic file plus VAT, ZATCA, and Hijri utility modules). Vite serves the frontend in dev and Express serves static `dist/public/` in production — same port (5000) in both modes.

End-to-end type safety is enforced: Zod schemas live in `shared/` and are used by both frontend (react-hook-form via `@hookform/resolvers`) and backend (request validation). `drizzle-zod` auto-generates Zod schemas from the DB tables. `npm run check` runs `tsc --noEmit` with 0-error target across 100% TypeScript coverage.

## Hybrid router and service layer

The backend uses a hybrid routing pattern: new modular route files in `server/routes/` (17+ domain files) are loaded with priority. The legacy `server/routes.ts` monolith (~22,156 lines, ~798 KB, 1,198 endpoints in audit) is the fallback while endpoints are migrated and the monolith is incrementally deleted. The top route files by endpoint count are hr.routes.ts (77), nextgen.routes.ts (61), fleet.routes.ts (37), ai-insights.ts (26), call-center.routes.ts (25), security.routes.ts (21), and notifications.routes.ts (21).

Business logic sits in `*-service.ts` modules (ai-service, analytics-service, phase3-integrations, phase4-cx, phase5-operations, phase6-compliance, phase7-hardware, workflow engine). Below that, storage uses an `IStorage` interface with a `DatabaseStorage` implementation — `garageId`-scoped repository pattern over Drizzle. Cross-cutting middleware includes Passport.js LocalStrategy auth, RBAC middleware (`rbac-middleware.ts` against `rbac-config.ts`), helmet headers, express-rate-limit, and audit logging.

## Multi-tenant isolation

Multi-tenancy is enforced by `garageId` (sometimes `tenantId`) at four layers:
1. **Storage** — every repository method accepts and scopes by `garageId`.
2. **API** — handlers read `garageId` from the authenticated session.
3. **Session** — express-session + connect-pg-simple stores user → garage binding.
4. **Database** — every multi-tenant table carries `garageId` and is indexed accordingly.

Branch-level scoping layers on top via `user_role_branch` joins and RBAC.

## 6+ portal architecture

The same backend exposes the platform through differentiated frontend layouts under `client/src/components/layouts/`:

- **Main Dashboard** (`Layout.tsx`) — 156 modules, 18-group sidebar, role-filtered, resizable (200–400 px, default 280 px).
- **Technician Portal** (`TechnicianLayout`) — Dashboard, My Jobs, Time Clock, Parts, Profile, Docs, Attendance, Guides.
- **Customer Portal** (`CustomerPortalLayout`) — Dashboard, Vehicles, Appointments, Invoices, History, Live Track, Reviews.
- **VIP Client Portal** (`ClientLayout`) — B2B corporate/fleet with consolidated billing.
- **Purchase Agent Portal** (`PurchaseAgentLayout`) — Orders, Quotes, Suppliers, Prices, Inventory, Tracking, Reports.
- **Mobile PWAs** (`CustomerMobileLayout` / `TechnicianMobileLayout`) — bottom tab nav, 5 pages each.
- Plus Vendor/Supplier, B2B Parts Network, and Public Tracking (no-login) endpoints.

## 156-module map

Modules are documented in two parallel views — an 8-phase view and a 14-phase engineering view. The 8-phase view: Phase 1 Core Operations (20) · Phase 2 Advanced Operations (20) · Phase 3 Financial (20) · Phase 4 HR & Compliance (16) · Phase 5 Customer Experience (14) · Phase 6 Analytics (10) · Phase 7 AI & Automation (12) · Phase 8 Emerging Tech (14). The latest engineering audit reports 156+ modules across 14 phases, 235 UI pages, 320+ tables, and 1,000+ API endpoints (1,198 when including the monolith). 6,250+ seeded records and 70 staff users back the demo environment.

## Real-time, performance, and SLA

WebSocket connections are session-authenticated and exposed at `/ws/chat` and `/ws/notifications`. Message types include `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, and `presence`. Updates use in-memory broadcast for minimal latency, with polling fallback for clients that can't hold a WS connection.

Performance targets: initial load <3 s, mobile PWA <2 s on 3G, average API <200 ms (<100 ms for hot paths), frontend bundle ~244 KB gzipped, backend ~229 KB. SLA targets across production deployments are 99.5%+ uptime (Standard tier 99.9%, Premium tier 99.95%), 10K tx/min throughput, RTO 2 hr, RPO 15 min. Backup profile: daily incremental + weekly full + continuous failover. Rate limits: 200 req/15 min global, 10 req/15 min on auth endpoints (with a separate 5 req/15 min on `/api/login`).

## Whitepaper-era vs production architecture

Earlier strategic documents describe a proposed Node.js + MongoDB + AWS microservices estate with AWS Lambda for serverless triggers, ESB (MuleSoft, Apache Camel) for routing/mediation, API management via Kong or Apigee, Apache Kafka for real-time streaming, and Tableau/Power BI for analytics. The shipped product collapses this into the monolithic TypeScript+PostgreSQL stack above. The whitepaper integration roadmap (GraphQL flexible querying, regional payment gateways, WhatsApp, advanced analytics, AI-diagnostic providers, IoT vehicle sensors) is partly delivered (WhatsApp via Twilio, IoT via MQTT, AI via OpenAI) and partly planned (GraphQL, Tableau, Kong/Apigee, Kafka, MuleSoft).

## Additional content - 2026-06-15

The watcher routed 13924 source file(s) into this topic on 2026-06-15 - composition: 12110 .py, 1496 .js, 276 .md, 27 .txt, 8 .html, 3 .json, 2 .xml, 1 .yaml, 1 .jsx. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/salis_auto_database_schema_reference.md` - **SALIS AUTO — Database Schema Reference**. **Document Type:** Database Schema   **ORM:** Drizzle ORM   **Database:** PostgreSQL   **Schema File:** `shared/schema.ts` (~10,681 lines)   **Total Tables:** 320+
- `_ORGANIZED/operations/salis_auto_deployment_guide.md` - **SALIS AUTO — Deployment Guide**. **Document Type:** Deployment Guide   **Version:** 14.0.0   **Platform:** Replit
- `_ORGANIZED/technical/salis_auto_frontend_architecture_guide.md` - **SALIS AUTO — Frontend Architecture Guide**. **Document Type:** Technical Architecture   **Audience:** Frontend Developers   **Version:** 14.0.0
- `_ORGANIZED/overview/salis_auto_audit_trail_action_history_guide.md` - **SALIS AUTO - Audit Trail & Action History Guide**. SALIS AUTO implements comprehensive audit trail and action history tracking across all 141+ modules. This ensures complete accountability, regulatory compliance, and the ability to trace every change made within the system.
- `_ORGANIZED/overview/technician_portal_security_notice.md` - **Technician Portal Security Notice**. - `/api/technicians/:technicianId/job-cards` - Returns ONLY the technician's assigned job cards - `/api/technicians/:technicianId/time-clock` - Returns ONLY the technician's time clock entries

Additional 13919 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 3 source file(s) into this topic on 2026-06-15 - composition: 2 .py, 1 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v2.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...
- `_ORGANIZED/technical/main.py` - **main**. """ Multi-Agent Audit System for salisauto.net Agents: Explorer, Financial Auditor, Reporting, Alert, Orchestrator Single-file implementation with Playwright + Pandas. """ import asyncio import glob as globmod import os import re from datetime import datetime import httpx import pandas as pd from do...
- `_ORGANIZED/technical/server.py` - **server**. """ Web GUI Server for Multi-Agent Audit System FastAPI + SSE for real-time per-agent streaming. """ import asyncio import base64 import json import os import re from datetime import datetime from pathlib import Path from dotenv import load_dotenv from fastapi import FastAPI, Request from fastapi.re...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v4.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/platform_architecture_v8.md` - **Platform Architecture**. SalisAuto ships as a monolithic full-stack TypeScript application (React 18 + Vite frontend, Express + Node 20 backend, PostgreSQL via Drizzle ORM) served on a single port. The runtime is multi-tenant by `garageId` enforced at storage, API, session, and DB layers, with WebSocket real-time, six+ port...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/table_of_contents_general_document_draft_v1044_docx_v3.md` - **Table of Contents - General_Document_Draft_V1044.docx**. This document has been split into 9 parts for better organization. [SalisAuto_Platform_In-Depth_Technical_and_Operati](01_SalisAuto_Platform_In-Depth_Technical_and_Operati.txt) 2.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .js. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_icons.js` - **salisauto_icons**. /* SalisAuto — shared icon + nav engine (Lucide). Maps emoji placeholders to professional Lucide icons rendered in the brand gradient, styles the brand mark, and unifies the top nav across every page.

## Additional content - 2026-06-23

The watcher routed 137 source file(s) into this topic on 2026-06-23 - composition: 88 .json, 24 .ts, 11 .tsx, 10 .txt, 2 .py, 2 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/build_grounded_briefs.py` - **build_grounded_briefs**. #!/usr/bin/env python3 """ build_grounded_briefs.py - generate grounded, citable briefs from a Hyper-Extract knowledge graph. Replacement for the sentence-padding run_all_kinds.py executor.
- `_ORGANIZED/technical/stage_corpus.py` - **stage_corpus**. #!/usr/bin/env python3 """ stage_corpus.py - prepare a clean Hyper-Extract input corpus from _ORGANIZED. WHY --- `he parse` only ingests .txt/.md and merges every file into ONE extraction call.
- `_ORGANIZED/overview/garageplug_video_assistance.md` - **GaragePlug Video Assistance**. It seems you've uploaded a file named "GaragePlug full demo.mp4." How can I assist you with it? Are you looking for insights, documentation, or a technical analysis based on the content of the video?
- `_ORGANIZED/technical/salisauto_clientportal_document_message_feedback_v001_20251012.json` - **salisauto_clientportal_document_message_feedback_v001_20251012**. [{"id": "bddf9100-7e09-4f52-bd69-20cd40d2b1d8", "conversation_id": "ec3c5142-8895-46cb-83f1-4e00942eb97b", "user_id": "user-vuftz5wp5usGsNvdee9kAaPT", "rating": "thumbs_down", "create_time": "2023-05-29T20:25:07.227279Z", "workspace_id": null, "content": "{}", "evaluation_name": null, "evaluation_tr...
- `_ORGANIZED/technical/salisauto_general_code_api_red_dashboard_v001_20251010_1.json` - **salisauto_general_code_api_red_dashboard_v001_20251010_1**. { "title": "SalisAuto \u2013 API RED", "timezone": "browser", "panels": [ { "type": "timeseries", "title": "RPS", "targets": [ { "expr": "job:http_requests:rps" } ], "gridPos": { "x": 0, "y": 0, "w": 24, "h": 8 } }, { "type": "timeseries", "title": "Error rate", "targets": [ { "expr": "job:http_requ...

Additional 132 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/technical/architecture_and_tech_stack.md`

## Audiences

- Engineering team
- Solutions architects evaluating the platform
- Technical due-diligence reviewers
- Site reliability and DevOps
