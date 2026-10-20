# Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs

## Executive Summary

SalisAuto's Advanced Reporting System is the platform's BI engine — a Postgres/Drizzle-backed report builder layered over the core operational data, with 11 report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble data sources, filters, columns, group-by, aggregations, and chart type into saved reports, while a cron-based scheduler delivers scheduled exports in PDF, Excel, or CSV via nodemailer. Four pre-built templates (Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review) cover the most-requested executive reports out of the box. KPI tracking spans five framework categories (Adoption, Operational, Satisfaction, Financial, Platform Health) with target values, and predictive analytics models cover revenue, churn, demand, capacity, and component-failure forecasting.

## Key Facts

- 11 report categories across 4 domains: Financial, Operations, Customer, Compliance
- 3 schema tables: `customReports`, `reportSchedules`, `reportHistory`
- 4 data sources for builder: customers, job_cards, invoices, inventory
- 4 chart types: bar, line, pie, table
- 4 pre-built templates: Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review
- 3 export formats: PDF (jsPDF + jspdf-autotable), Excel (ExcelJS), CSV
- Email distribution: nodemailer from `reports@salis-auto.com`
- Cron scheduler runs hourly (`0 * * * *`) and checks `nextRun <= now()`
- Cron examples: daily `0 8 * * *`, weekly `0 8 * * 1`, monthly `0 8 1 * *`, quarterly `0 8 1 */3 *`
- PDF table styling: 8pt font, header fill `#2980b9`, "Page X of Y" footer
- Excel styling: bold header row with `FF2980B9` fill, 15-width columns, bold summary row
- KPI framework: 5 categories — Adoption, Operational, Satisfaction, Financial, Platform Health — each with target values
- Predictive analytics: revenue (30/90-day), parts demand, customer churn, capacity, component failure
- REST endpoints under `/api/reports`, `/api/report-schedules`, `/api/report-history`
- Filter operator examples: `{field:'created_at', operator:'between', value:['2025-01-01','2025-12-31']}`
- Aggregations supported: SUM, AVG, COUNT
- Builder generates `db.select()` chain via `server/reportBuilder.ts`
- Phased roadmap: Phase 1 Basic Reporting → Phase 2 Custom Reports → Phase 3 Scheduling → Phase 4 Advanced (drill-down, permissions, API access)
- Saudi VAT reports: VAT Collected, VAT Remitted, ZATCA submission summary, TRN transaction log
- Compliance reports: Environmental (waste, recycling, EPA), Quality (ISO 9001), Safety (OSHA)
- Custom reports support per-tenant scoping and isPublic flag

## 11 Report Categories

**Financial.** Revenue analysis — daily/weekly/monthly/yearly, by service type, by technician, by location/franchise, payment collection rates, outstanding invoices. Profit & Loss — revenue vs expenses, profit margins by service, cost breakdown (labor/parts/overhead), YoY comparison. VAT Reports — Saudi VAT Collected / Remitted, ZATCA submission summary, TRN transaction log. **Operations.** Job Card Analytics — jobs by status, average completion time, jobs by service type, technician productivity. Inventory — stock levels, low-stock alerts, parts usage frequency, reorder recommendations, stock value. Technician Performance — jobs completed, avg duration, revenue per tech, CSAT, utilization. **Customer.** Customer Analytics — new customers by period, retention rate, lifetime value (CLV), churn, top customers by revenue. Service History — by customer, by vehicle, repeat rate, recommendations. **Compliance.** Environmental (waste tracking, recycling, EPA reporting), Quality Management (ISO 9001 checklists, non-conformance, corrective actions), Safety (OSHA incidents, safety metrics, investigation summaries).

## Custom Report Builder

The builder is backed by three Drizzle tables. **`customReports`** stores id (uuid PK), name, description, createdBy (users.id), reportType (`'financial' | 'operations' | 'customer'`), dataSource (main table/view), filters (JSON), columns (JSON, NOT NULL), groupBy (JSON), orderBy (JSON), aggregations (JSON), chartType (`'bar' | 'line' | 'pie' | 'table'`), isPublic, createdAt. **`reportSchedules`** stores id, reportId, schedule (cron), recipients (JSON email array), format (`'pdf' | 'excel' | 'csv'`), isActive, lastRun, nextRun. **`reportHistory`** stores id, reportId, generatedBy, generatedAt, parameters (JSON), fileUrl, format, status (`'success' | 'failed'`).

The Builder UI exposes a Data Source Selection (customers / job_cards / invoices / inventory), a MultiSelect Column Selector, a FilterBuilder (operator + value, e.g. `{field:'created_at', operator:'between', value:['2025-01-01','2025-12-31']}`), an Aggregation Builder (sum/avg/count), and a Chart Type Selector. Query generation lives in `server/reportBuilder.ts` and assembles a `db.select()` chain with selected fields, applied filters (`buildFilterCondition`), groupBy clauses, and aggregations such as `SUM(col)`.

## Scheduled Reports & Exports

Cron-driven scheduling supports any standard expression. Documented examples: daily `0 8 * * *` (08:00), weekly `0 8 * * 1` (Mon 08:00), monthly `0 8 1 * *` (1st 08:00), quarterly `0 8 1 */3 *`. The scheduler runs hourly (`cron.schedule('0 * * * *', ...)`) and queries `reportSchedules` where active and `nextRun <= now()`. For each due schedule: `generateReport` → `exportReport(format)` → `emailReport(recipients)` → update `nextRun` → log success/failure to `reportHistory`. Email delivery uses nodemailer with `from: reports@salis-auto.com`, attaching `<reportName>.<format>`.

**PDF export** uses jsPDF + jspdf-autotable with a header block (name, generated date, period), optional chart image, a data table at 8pt with header fill `#2980b9`, and per-page "Page X of Y" footer. **Excel export** uses ExcelJS with a bold header row filled `FF2980B9`, 15-width columns, and an optional bold summary row from aggregations. **CSV export** is plain quoted-cell joined with commas.

REST surface: `GET /api/reports` (list), `POST /api/reports` (create), `GET /api/reports/:id`, `POST /api/reports/:id/generate`, `POST /api/reports/:id/export`, `POST /api/reports/:id/schedule`, `DELETE /api/reports/:id`, `GET /api/report-schedules`, `PATCH /api/report-schedules/:id`, `DELETE /api/report-schedules/:id`, `GET /api/report-history`.

## Pre-Built Templates & KPI Framework

Four out-of-the-box templates: **Daily Revenue Summary** (revenue, jobs completed, collection rate, top services); **Weekly Performance Dashboard** (revenue trend, technician productivity, CSAT, inventory alerts); **Monthly Financial Statement** (P&L, cash flow, outstanding invoices, VAT summary); **Quarterly Business Review** (revenue by quarter, customer growth, service trends, forecast). The KPI framework groups KPIs into five categories with target values — **Adoption** (user activation, feature usage), **Operational** (jobs/day, throughput, utilization), **Satisfaction** (CSAT, NPS, review scores), **Financial** (revenue, margins, collection), and **Platform Health** (uptime, latency, error rate). Predictive analytics models cover revenue (30/90-day), customer churn, parts demand (with seasonality), capacity planning staffing, and component-failure probability by vehicle model — surfaced as time-series with confidence intervals, feature-importance explanations, and prediction-accuracy tracking.

## Roadmap

Phased build-out: **Phase 1 Basic Reporting** — templates + PDF/Excel export + manual generation; **Phase 2 Custom Reports** — builder UI, dynamic query, save; **Phase 3 Scheduling** — configuration, automated generation, email distribution; **Phase 4 Advanced** — interactive dashboards, drill-down, sharing/permissions, API access.

## Additional content - 2026-06-15

The watcher routed 1796 source file(s) into this topic on 2026-06-15 - composition: 1559 .md, 172 .txt, 40 .csv, 21 .json, 4 .html. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/deploy_salisauto_publish_guide.md` - **Deploy SalisAuto — Publish Guide**. **Use `SalisAuto_final.html`** as the site of record. (An automated regenerator in this folder keeps rewriting/truncating `SalisAuto.html`, so the finished, verified build is saved as `SalisAuto_final.html`.) It's a single self-contained file (13 views) that references real media
- `_ORGANIZED/technical/salis_auto_system_architecture.md` - **SALIS AUTO — System Architecture**. **Document Type:** Technical Architecture   **Version:** 14.0.0   **Date:** March 2026
- `_ORGANIZED/overview/salis_auto_component_library.md` - **SALIS AUTO — Component Library**. **Document Type:** Component Library   **Version:** 14.0.0   **Framework:** React 18 + shadcn/ui + Radix UI
- `_ORGANIZED/product_features/salis_auto_design_system.md` - **SALIS AUTO — Design System**. **Document Type:** Design System   **Version:** 14.0.0   **Theme:** Dark-first, monochrome with brand accent colors
- `_ORGANIZED/user_guides/salis_auto_technician_user_guide.md` - **SALIS AUTO — Technician User Guide**. **Document Type:** Training Manual   **Audience:** Technicians, Lead Technicians, Apprentices   **Level:** Standard   **Version:** 14.0.0

Additional 1791 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 5 source file(s) into this topic on 2026-06-15 - composition: 5 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v2.md` - **Core Service Operations Workflows — Intake to Delivery**. SalisAuto's core service operations are organized around a top-level Customer Journey — **Intake → Service → Quality → Delivery** — that decomposes into ten reusable workflow primitives: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Parts Ordering, Invoice & Payment, Smart Technician As...
- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v2.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a Postgres/Drizzle-backed report builder layered over the core operational data, with 11 report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble ...
- `_ORGANIZED/overview/testing_and_quality_assurance_v2.md` - **Testing and Quality Assurance**. SALIS AUTO's QA program combines a documented test strategy (60/30/10 unit/integration/E2E pyramid using Jest + Supertest + Playwright/Cypress), four dated production-readiness reports (Oct 17 2025, Dec 26 2025, Jan 7 2026, plus a system check), a living bugs log carrying critical/high/medium/low bu...
- `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v3.md` - **The 18 Workflow-Based Navigation Groups**. SalisAuto's sidebar reorganises what was once 28 flat menu items into **18 collapsible, workflow-ordered groups** that follow the natural garage operational sequence: from start-of-day dashboard review through customer intake, vehicle management, inspection, diagnostics, service planning, parts mana...
- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v3.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a PostgreSQL / Drizzle-backed report builder layered over the core operational data, with eleven report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users a...

## Additional content - 2026-06-18

The watcher routed 5 source file(s) into this topic on 2026-06-18 - composition: 5 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v4.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a Postgres/Drizzle-backed report builder layered over the core operational data, with 11 report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble ...
- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v5.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a PostgreSQL / Drizzle-backed report builder layered over the core operational data, with eleven report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users a...
- `_ORGANIZED/overview/testing_and_quality_assurance_v4.md` - **Testing And Quality Assurance**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/testing_and_quality_assurance_v2.md`.
- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_sch_v2.md` - **Reporting Business Intelligence Custom Reports Sch**. _Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v3.md`.
- `_ORGANIZED/overview/build_an_interconnected_knowledge_graph_from_the_archive.md` - **Build an interconnected knowledge graph from the archive**. The archive holds ~58,000 files and ~17,400 `.md`/`.txt`, but almost all are duplicates, auto-generated reports, or huge chat-export dumps (one `.md` was 396 MB). Feeding that raw to `he` would be a single, enormous, costly call.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v6.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a Postgres/Drizzle-backed report builder layered over the core operational data, with 11 report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble ...
- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v7.md` - **Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs**. SalisAuto's Advanced Reporting System is the platform's BI engine — a PostgreSQL / Drizzle-backed report builder layered over the core operational data, with eleven report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users a...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/security_policy_v6.md` - **Security Policy**. Full details of the Automattic Security Policy can be found on [automattic.com](https://automattic.com/security/). Generally, only the latest version of Jetpack has continued support.

## Additional content - 2026-06-19

The watcher routed 2 source file(s) into this topic on 2026-06-19 - composition: 1 .md, 1 .txt. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/module_04_distributed_customer_portals_pwas_scr_108_128.md` - **MODULE 04: DISTRIBUTED CUSTOMER PORTALS & PWAs (SCR 108-128)**. [Roles: Portal Client] | [Layout: #LAYOUT_DESKTOP] - Screens: 108-Client-Portal-Dashboard, 109-Client-Portal-Vehicles, 110-Client-Portal-Appointments, 111-Client-Portal-Invoices, 112-Client-Portal-Profile, 113-Client-Portal-Service-History, 114-Client-Portal-Live-Tracking, 115-Client-Portal-Reminder...
- `_ORGANIZED/overview/multi_tenant_design.txt` - **Multi Tenant Design**. Multi-Tenant Design: The system will employ a multi-tenant architecture, where subcontractors can only view data related to their workers, while Panda Market has a cross-tenant view for oversight. Role-Based Access: Secure data access based on roles, ensuring data privacy and compliance across the p...

## Additional content - 2026-06-23

The watcher routed 80 source file(s) into this topic on 2026-06-23 - composition: 32 .txt, 24 .json, 21 .md, 2 .html, 1 .log. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_salisauto_alert_payload_spec_step14.json` - **20260108_salisauto_alert_payload_spec_step14**. { "version": "1.0", "envelope": { "source": "salisauto-analytics", "environment": "prod", "sent_at": "ISO-8601", "correlation_id": "request/trace id", "org_id": "optional", "branch_id": "optional" }, "event": { "type": "dq_fail|kpi_threshold|system_error", "severity": "SEV1|SEV2|SEV3|SEV4", "title":...
- `_ORGANIZED/technical/20260108_salisauto_bi_dashboard_config_step12.json` - **20260108_salisauto_bi_dashboard_config_step12**. { "version": "1.0", "bi_tools": [ "Metabase", "Power BI" ], "models": [ { "name": "FinanceDaily", "table": "wh.fact_finance_daily", "joins": [ { "to": "wh.dim_date", "on": "date_key" }, { "to": "wh.dim_branch", "on": "branch_key" } ] }, { "name": "WorkOrdersDaily", "table": "wh.fact_work_orders_dail...
- `_ORGANIZED/technical/ar_1776765871.json` - **ar_1776765871**. { "app": { "title": "سالس أوتو", "subtitle": "منصة إدارة الأساطيل" }, "nav": { "dashboard": "لوحة التحكم", "tracking": "التتبع المباشر", "vehicles": "المركبات", "drivers": "السائقون", "routes": "المسارات", "maintenance": "الصيانة", "geofences": "السياجات الجغرافية", "alerts": "التنبيهات", "fuelTrans...
- `_ORGANIZED/technical/en_1776765871.json` - **en_1776765871**. { "app": { "title": "SALIS AUTO", "subtitle": "Fleet Management Platform" }, "nav": { "dashboard": "Dashboard", "tracking": "Live Tracking", "vehicles": "Vehicles", "drivers": "Drivers", "routes": "Routes", "maintenance": "Maintenance", "geofences": "Geofences", "alerts": "Alerts", "fuelTransactions...
- `_ORGANIZED/technical/package_1768965683.json` - **package_1768965683**. { "name": "@zxing/library", "version": "0.21.3", "description": "TypeScript port of ZXing multi-format 1D/2D barcode image processing library.", "keywords": [ "reader", "writer", "decode", "encode", "scanner", "generator", "barcode", "qr-code", "barcode 1d", "barcode 2d", "typescript", "zxing" ], "a...

Additional 75 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/reporting_and_whitelabel.md`

## Audiences

- Business Analysts and Data Analysts building custom reports
- Finance Managers and accountants consuming pre-built templates
- Executive sponsors tracking KPI framework targets
- Backend engineers extending the report builder and scheduler
