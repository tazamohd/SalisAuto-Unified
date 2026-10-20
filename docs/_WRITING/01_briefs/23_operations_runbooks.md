# Operations Runbooks

SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PITR plus manual export tiers; and a chronological release notes document tracking v1.0.0 → v14.0.0 across 30+ versions. Together they encode the platform's operational contract: 99.5% uptime baseline, RTO 1–2 hours, RPO under 1 minute on PITR, daily/weekly/monthly/quarterly health rituals, and 10-year ZATCA-mandated financial-record retention.

## Key facts

- Primary deployment target: Replit; secondary supported targets Docker, Render, Railway, Neon serverless Postgres.
- Runtime: Node.js 20+, npm 9+, PostgreSQL 15+, default port 5000, single Node process serving Express API + Vite-built React frontend.
- Required env vars (only two): `DATABASE_URL`, `SESSION_SECRET` (32+ chars, 64+ preferred).
- Optional integrations: Stripe, PayPal, Twilio, OpenAI, Google (Calendar/Gmail), GetResponse, TecDoc, ZATCA.
- Health endpoints: `GET /api/health` (basic), `/api/health/ready` (DB connectivity), `/api/health/live` (liveness), `/openapi.json` (server-up check).
- Default seeded admin: `admin@slis.sa` / `admin123`; technician `tech@salisauto.com` / `tech123`.
- Custom domain: `salisauto.net` set up via A + TXT records, total cutover 1–48 hours, FREE Replit-issued SSL.
- Subdomain mapping pattern: `customers.salisauto.net`, `tech.salisauto.net`, `admin.salisauto.net`, `app.salisauto.net`.
- Built-in metrics tracked on Replit dashboard: CPU, memory, network, deployment status, workflow status.
- Alert thresholds: CPU >80%, memory >800 MB, response time >1000 ms, error rate >1%, active connections >100.
- Recommended logging stack: Winston (JSON structured) + winston-daily-rotate-file (20 MB/14 days) + Sentry for error tracking.
- Centralized log destinations evaluated: CloudWatch, Datadog, Loggly (retention 30–90 days).
- External uptime monitoring: UptimeRobot (free, 5-min ping, 30 s timeout, expect 200), Pingdom, StatusPage.
- Backup strategy: Neon continuous PITR (7-day free / 30-day paid retention) + daily manual (90 days) + weekly archive (1 year) + monthly archive (3 years).
- Recovery objectives: Scenario 1 (recent loss) RTO 15–30 min / RPO <1 min; Scenario 2 (complete DB failure) RTO 1–2 h; Scenario 3 (partial corruption) RTO 30 min–1 h.
- Disaster recovery scenarios: Replit platform failure RTO 4–8 h; region failure RTO 2–4 h.
- ZATCA / Saudi VAT retention rule: 10 years for financial records; general industry compliance: 3 years.
- Quarterly backup test cadence: 1st Monday of each quarter, full restore-and-time drill.
- Current platform version: v14.0.0 (March 2026); 30+ versions tracked between v0.1.0 (October 2024) and v14.0.0.
- Production launch milestone: v1.0.0 / v10.0.0 in November 2025 with 151+ modules, 290+ tables, 24 roles, 174 UI pages.
- KPI framework reference: 5 categories — Adoption · Operational · Satisfaction · Financial · Platform Health.

## Deployment surface

Local dev starts with `git clone → npm install → cp .env.example .env → npm run db:push → npm run db:seed → npm run dev`. The repo ships `embedded-postgres` so a developer can run with zero external DB setup. Replit is the primary production target: Publish → choose Reserved VM or Autoscale → enable always-on → custom domain. The repo includes `render.yaml` (Blueprint deploy, auto-provisions `slis-gms` web service + `slis-gms-db` Postgres) and `railway.json` (Nixpacks builder with `/api/health` healthcheck). Docker Compose ships with Postgres 16 + healthcheck; Neon is the recommended serverless Postgres because `server/db.ts` auto-detects Neon URLs and uses the serverless WebSocket driver. Vercel is explicitly NOT recommended (no long-running Express support). Custom domain setup involves adding an A and TXT record at the registrar, waiting 15 min–48 h for DNS, auto-verification, then 15–30 min for the auto-issued SSL cert.

## Monitoring, logging, and alerts

Today the platform uses Replit's built-in CPU/memory/network metrics and console-only log output (cleared on restart). The runbook prescribes a three-phase upgrade: Phase 1 (immediate) — structured Winston logging, `/api/health` endpoint, Sentry error tracking; Phase 2 (Month 1) — UptimeRobot, performance dashboard, alerts; Phase 3 (Month 2) — log aggregation (CloudWatch/Datadog), APM (New Relic), per-incident runbooks. Logging discipline: never log passwords, API keys, credit card numbers, session tokens, or PII; do log request method/path/status/duration, auth events, DB errors, external API failures, and security events. Severity tiers: Critical (app down, DB lost, error rate >5%, payment failures, security breach), Warning (error rate >1%, slow >1 s, memory >80%, pool exhausted, disk <10%), and Info (deploy complete, backup complete, scheduled maintenance). Three notification channels are wired in the future plan: email, Slack, SMS.

## Backup and disaster recovery

The backup hierarchy has three storage tiers: primary (Neon automatic, AES-256 at rest), secondary (manual `pg_dump` exports to S3 or GCS), tertiary (local encrypted storage). Recovery scenarios are codified: Scenario 1 uses Neon Point-in-Time Recovery to a new branch and re-points `DATABASE_URL`; Scenario 2 provisions a new DB and restores from latest dump; Scenario 3 restores affected tables via `pg_restore -t`; Scenario 4 uses audit-log queries to identify deleted rows and re-import via COPY. The DR plan names roles (Incident Commander, Database Lead, Application Lead, Communications Lead) with a documented contact tree. Quarterly drills time the full restore against the documented RTO. Saudi-specific retention (ZATCA: 10 years for VAT/financial records) is built into the policy.

## Release cadence and KPIs

Versions ship roughly monthly. The current release is v14.0.0 (March 2026) with real-time bay occupancy, automated reordering, the four-tier loyalty engine, interactive workshop calendar (react-big-calendar + @dnd-kit), AR Overlay Phase 2, predictive demand forecasting, customer LTV/churn, and business heat maps. v13.0.0 added the Franchise Command Center and multi-currency globalization. v12.0.0 shipped IoT/AR/VR/blockchain/drone/edge/quantum/sustainability. v11.0.0 delivered the Marketing Hub and Loyalty Phase 1. v10.0.0 / v1.0.0 (November 2025) was the production milestone with the 151+ modules, 290+ tables, 24 roles, 174 pages, the 19-action Quick Action palette, the 7 archetype wrappers, and the 18-group navigation reorganization. The KPI framework that operations targets has five categories — Adoption, Operational, Satisfaction, Financial, Platform Health — with explicit target values used in monthly reviews.

## Additional content - 2026-06-15

The watcher routed 31 source file(s) into this topic on 2026-06-15 - composition: 27 .md, 4 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/step_13_alerts_incident_runbook_ops_playbook.md` - **STEP 13 — Alerts → Incident Runbook (Ops Playbook)**. ---
- `_ORGANIZED/overview/erp_implementation_packs_salisauto_enterprise_edition.md` - **ERP Implementation Packs - SalisAuto Enterprise Edition**. **Version:** 14.0.0 **Last Updated:** April 2026 **Document Type:** Enterprise Implementation Guide
- `_ORGANIZED/overview/title_it_infrastructure_quotation_summary.md` - **IT Infrastructure Quotation Summary**. --- title: "IT Infrastructure Quotation Summary" date: 2024-11-26 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/8_bundle_purchases_from_vendors.txt` - **8_bundle_purchases_from_vendors**. 8. Bundle Purchases from Vendors Strategy: Purchase all hardware (server, networking, UPS) from one vendor like Dell or HP to: Get discounts on bulk purchases. Reduce shipping costs. Ensure compatibility across devices.
- `_ORGANIZED/overview/step_13_alerts_incident_runbook_ops_playbook_v2.md` - **STEP 13 — Alerts → Incident Runbook (Ops Playbook)**. ---

Additional 26 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 2 source file(s) into this topic on 2026-06-15 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v2.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v3.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...

## Additional content - 2026-06-18

The watcher routed 3 source file(s) into this topic on 2026-06-18 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v4.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v5.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...
- `_ORGANIZED/overview/operations_runbooks_v7.md` - **Operations Runbooks**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v3.md`.

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/operations_runbooks_v8.md` - **Operations Runbooks**. SALIS AUTO ships four production operations runbooks: a deployment guide spanning Replit/Docker/Render/Railway/Neon with custom-domain setup; a monitoring & logging guide that combines Replit built-in metrics with future Sentry/CloudWatch plans; a backup & recovery procedure with continuous Neon PIT...
- `_ORGANIZED/overview/operations_runbooks_v9.md` - **Operations Runbooks**. The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon se...
- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_v3.md` - **Security Hardening Authentication Rbac Monitoring**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v5.md`.
- `_ORGANIZED/overview/operations_runbooks_v10.md` - **Operations Runbooks**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v5.md`.

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .json. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_general_document_detailed_processing_report_20250911_1857_v001_2025101.json` - **salisauto_general_document_detailed_processing_report_20250911_1857_v001_2025101**. { "session_info": { "start_time": "2025-09-11T18:46:27.366316", "end_time": "2025-09-11T18:57:04.335994", "duration": "0:10:36.969678", "total_folders": 815, "total_files": 79192 }, "folder_details": {}, "action_summary": { "remove_duplicates": 560 }, "file_movements": {}, "error_log": [ "Error proc...

## Sources

- `operations/deployment_guide.md`
- `operations/monitoring_and_logging.md`
- `operations/backup_and_recovery.md`
- `operations/release_notes.md`

## Audiences

- DevOps and SRE engineers
- Engineering managers / on-call rotation owners
- Compliance officers (retention policy)
- Customer-success teams tracking SLA performance
