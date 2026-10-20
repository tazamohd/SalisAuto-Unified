# Reporting & Business Intelligence — Custom Reports, Scheduling, KPIs

## Executive Summary

SalisAuto's Advanced Reporting System is the platform's BI engine — a PostgreSQL / Drizzle-backed report builder layered over the core operational data, with eleven report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble data sources, filters, columns, group-by, aggregations, and chart type into saved reports, while a cron-based scheduler delivers automated exports in PDF, Excel, or CSV via nodemailer. Four pre-built templates (Daily Revenue Summary, Weekly Performance Dashboard, Monthly Financial Statement, Quarterly Business Review) cover the most-requested executive reports out of the box. The KPI framework groups KPIs into five categories — Adoption, Operational, Satisfaction, Financial, Platform Health — each with target values for managers to track against. Predictive analytics models cover revenue (30-day and 90-day), customer churn, parts demand with seasonality awareness, capacity planning, and component-failure probability by vehicle model. The build-out follows a four-phase roadmap (Basic Reporting → Custom Reports → Scheduling → Advanced with drill-down, sharing, and API access). This document is the authoritative reference for the report categories, the builder, the schema, the scheduler, the export pipelines, the KPI framework, and the roadmap.

## Table of Contents

1. The Reporting Module Map
2. Eleven Report Categories Across Four Domains
3. Custom Report Builder — Schema, UI, Query Generation
4. Scheduled Reports — Cron, Dispatch, History
5. Export Pipelines — PDF, Excel, CSV
6. Email Delivery via nodemailer
7. Four Pre-Built Templates
8. KPI Framework — Five Categories with Targets
9. Predictive Analytics Models
10. REST API Surface
11. Four-Phase Roadmap
12. Practical Use Cases
13. Sources & Audiences

---

## 1. The Reporting Module Map

```
                    ┌───────────────────────────┐
                    │      /bi-dashboard        │
                    │   (Business Intelligence) │
                    └───────────────────────────┘
                                │
   ┌────────────────────────────┼─────────────────────────────┐
   │                            │                             │
   ▼                            ▼                             ▼
Pre-Built Templates       Custom Report Builder         Scheduled Reports
 - Daily Revenue          /custom-report-builder         /report-schedules
 - Weekly Performance         │                             │
 - Monthly Statement          │                             │
 - Quarterly Review           │                             │
                              ▼                             ▼
                       customReports table          reportSchedules table
                              │                             │
                              ├────────┬──────────┐         │
                              ▼        ▼          ▼         ▼
                            PDF     Excel       CSV     nodemailer
                          (jsPDF) (ExcelJS)   (joined)  (reports@salis-auto.com)
                              │
                              ▼
                      reportHistory table
                  (audit + downloadable archive)
```

The module is owned conceptually by the **Data Analyst / Business Analyst** for report authorship; consumed by **Finance Manager**, **Accountant**, **Compliance Officer**, **Service Manager**, **Marketing Manager**, **HR Manager**, **Business Owner**, and **General Manager** for the reports their roles require. Engineering owns the underlying report builder (`server/reportBuilder.ts`) and the export pipelines.

---

## 2. Eleven Report Categories Across Four Domains

The 11 report categories are organised into four domains: Financial, Operations, Customer, Compliance.

### 2.1 Financial Domain (3 categories)

**Revenue Analysis.** Time-grained (daily / weekly / monthly / yearly), by service type, by technician, by location / franchise, payment collection rates, outstanding invoices. Example reports: "Daily revenue trend last 30 days, line chart"; "Revenue by service type Q1, pie chart"; "Top 10 technicians by revenue last quarter, bar chart"; "Outstanding invoices over 60 days, table".

**Profit & Loss.** Revenue vs expenses, profit margins by service, cost breakdown (labour / parts / overhead), year-over-year comparison. Example reports: "Monthly P&L this year vs last year, side-by-side table"; "Gross margin by service type, bar chart"; "Cost breakdown trend over 6 months, stacked area chart".

**VAT Reports** (Saudi-specific). VAT Collected (output), VAT Remitted (input), ZATCA submission summary, TRN transaction log. Example reports: "Quarterly VAT return Q1, ZATCA-format export"; "Daily VAT collected last month, line chart"; "TRN transaction log for audit, table".

### 2.2 Operations Domain (3 categories)

**Job Card Analytics.** Jobs by status, average completion time, jobs by service type, technician productivity. Example reports: "Job card states snapshot, pie chart"; "Average completion time by service type, bar chart"; "Jobs completed per day this month, line chart".

**Inventory.** Stock levels, low-stock alerts, parts usage frequency, reorder recommendations, stock value. Example reports: "Stock value by category, table"; "Top 20 parts by usage frequency, bar chart"; "Low-stock alert list, table".

**Technician Performance.** Jobs completed, average duration, revenue per tech, CSAT, utilisation. Example reports: "Technician scorecard by month, table"; "CSAT by technician, bar chart"; "Utilisation rate by tech week-over-week, line chart".

### 2.3 Customer Domain (2 categories)

**Customer Analytics.** New customers by period, retention rate, customer lifetime value (CLV), churn, top customers by revenue. Example reports: "New customers per month, line chart"; "Retention cohort heatmap"; "Top 50 customers by lifetime spend, table"; "Churn prediction list for next 30 days, table".

**Service History.** By customer, by vehicle, repeat rate, recommendations. Example reports: "Per-vehicle service history with photos, PDF"; "Repeat-customer rate by branch, bar chart".

### 2.4 Compliance Domain (3 categories)

**Environmental.** Waste tracking, recycling rates, EPA reporting equivalents. Example reports: "Hazardous waste log, table"; "Recycling rate by quarter, bar chart".

**Quality Management.** ISO 9001 checklists, non-conformance records, corrective actions. Example reports: "Non-conformance trend over 6 months, line chart"; "Open corrective actions by owner, table".

**Safety.** OSHA-equivalent incidents, safety metrics, investigation summaries. Example reports: "Incident frequency rate, line chart"; "Days since last incident, KPI tile".

### 2.5 Category Summary Table

| # | Domain | Category | Primary Consumers |
|---|---|---|---|
| 1 | Financial | Revenue Analysis | Business Owner, Finance Manager |
| 2 | Financial | Profit & Loss | Business Owner, Finance Manager |
| 3 | Financial | VAT Reports | Compliance Officer, Accountant |
| 4 | Operations | Job Card Analytics | Service Manager, GM |
| 5 | Operations | Inventory | Parts Manager, Warehouse Manager |
| 6 | Operations | Technician Performance | Service Manager, HR Manager |
| 7 | Customer | Customer Analytics | Marketing Manager, CSM |
| 8 | Customer | Service History | Service Advisor, Customer |
| 9 | Compliance | Environmental | Compliance Officer |
| 10 | Compliance | Quality Management | QC Lead, Compliance Officer |
| 11 | Compliance | Safety | Compliance Officer, HR |

---

## 3. Custom Report Builder — Schema, UI, Query Generation

The Custom Report Builder is the heart of the BI engine. It is backed by three Drizzle / PostgreSQL tables and exposes a React UI that compiles user choices into a database query.

### 3.1 Database Schema

```sql
-- customReports
CREATE TABLE customReports (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  description   TEXT,
  createdBy     UUID REFERENCES users(id),
  reportType    TEXT CHECK (reportType IN ('financial','operations','customer')),
  dataSource    TEXT NOT NULL,           -- main table or view
  filters       JSONB,
  columns       JSONB NOT NULL,
  groupBy       JSONB,
  orderBy       JSONB,
  aggregations  JSONB,
  chartType     TEXT CHECK (chartType IN ('bar','line','pie','table')),
  isPublic      BOOLEAN DEFAULT false,
  createdAt     TIMESTAMP DEFAULT NOW()
);

-- reportSchedules
CREATE TABLE reportSchedules (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reportId    UUID REFERENCES customReports(id),
  schedule    TEXT NOT NULL,             -- cron expression
  recipients  JSONB NOT NULL,            -- email array
  format      TEXT CHECK (format IN ('pdf','excel','csv')),
  isActive    BOOLEAN DEFAULT true,
  lastRun     TIMESTAMP,
  nextRun     TIMESTAMP
);

-- reportHistory
CREATE TABLE reportHistory (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reportId      UUID REFERENCES customReports(id),
  generatedBy   UUID REFERENCES users(id),
  generatedAt   TIMESTAMP DEFAULT NOW(),
  parameters    JSONB,
  fileUrl       TEXT,
  format        TEXT,
  status        TEXT CHECK (status IN ('success','failed'))
);
```

Notes:

- `customReports.isPublic` controls whether a report is visible to other users in the same tenant or scoped to the creator only.
- `reportSchedules.lastRun` / `nextRun` drive the cron scheduler.
- `reportHistory` is the audit and downloadable archive of every report run.

### 3.2 Data Sources

The four canonical data sources exposed to the builder are:

- **customers** — customer records with denormalised aggregates (lifetime value, last service date, sentiment).
- **job_cards** — job cards with denormalised line totals, durations, technician, customer, vehicle.
- **invoices** — invoices with VAT, total, payment status.
- **inventory** — parts with stock level, value, usage frequency, supplier.

Internally, additional views and join graphs allow the builder to compose richer queries — for example, joining job_cards to invoices to compare estimated vs invoiced revenue.

### 3.3 Builder UI Components

The Builder UI is composed of five primary components arranged in a left-to-right configuration flow:

1. **Data Source Selection** — dropdown of customers / job_cards / invoices / inventory.
2. **MultiSelect Column Selector** — checkbox list of available columns for the chosen source. Selected columns appear in order in the output.
3. **FilterBuilder** — add rows of `{ field, operator, value }`. Operators: `=`, `!=`, `>`, `<`, `>=`, `<=`, `between`, `in`, `contains`, `starts_with`. Example: `{ field: 'created_at', operator: 'between', value: ['2025-01-01', '2025-12-31'] }`.
4. **Aggregation Builder** — choose aggregation functions: `SUM`, `AVG`, `COUNT` per measure column. Used in combination with groupBy to produce summary tables.
5. **Chart Type Selector** — `bar`, `line`, `pie`, or `table`.

Live preview renders the resulting query result and chart inline as the user configures.

### 3.4 Query Generation

The backend file `server/reportBuilder.ts` translates the saved configuration into a Drizzle `db.select()` chain:

```typescript
// Pseudocode of the assembly
let q = db.select({
  ...selectedFields,
  ...aggregationsAsSqlExpressions   // e.g., sum(invoices.total).as('totalRevenue')
})
  .from(dataSource);

filters.forEach(f => q = q.where(buildFilterCondition(f)));
groupBy.forEach(g => q = q.groupBy(g));
orderBy.forEach(o => q = q.orderBy(o));

const rows = await q.execute();
```

The `buildFilterCondition` helper maps the JSON operator (between, in, contains, etc.) onto the Drizzle SQL DSL (between, inArray, like, etc.).

### 3.5 Save, Share, Public

A report can be saved private (creator only), shared (specific users), or public within tenant (any role with reports access). Public reports appear in the shared library.

---

## 4. Scheduled Reports — Cron, Dispatch, History

The scheduler runs reports automatically and dispatches them by email.

### 4.1 Cron Expressions

Documented examples (UTC; tenants on Saudi timezones should adjust):

| Cadence | Cron | Meaning |
|---|---|---|
| Daily 08:00 | `0 8 * * *` | At 08:00 every day |
| Weekly Mon 08:00 | `0 8 * * 1` | At 08:00 on Mondays |
| Monthly 1st 08:00 | `0 8 1 * *` | At 08:00 on the 1st of every month |
| Quarterly 08:00 | `0 8 1 */3 *` | At 08:00 on the 1st of every 3rd month |
| Hourly | `0 * * * *` | At minute 0 of every hour |

### 4.2 Scheduler Loop

The platform's own scheduler runs **hourly** at minute 0:

```typescript
cron.schedule('0 * * * *', async () => {
  const due = await db.select()
    .from(reportSchedules)
    .where(and(eq(isActive, true), lte(nextRun, new Date())));

  for (const sched of due) {
    try {
      const rows  = await generateReport(sched.reportId);
      const file  = await exportReport(rows, sched.format);
      await emailReport(sched.recipients, file, sched.format, sched.reportName);

      await db.update(reportSchedules)
        .set({ lastRun: new Date(), nextRun: nextCron(sched.schedule) })
        .where(eq(id, sched.id));

      await db.insert(reportHistory).values({
        reportId: sched.reportId, generatedBy: 'system',
        parameters: sched.parameters, fileUrl: file.url,
        format: sched.format, status: 'success'
      });
    } catch (err) {
      await db.insert(reportHistory).values({
        reportId: sched.reportId, generatedBy: 'system',
        status: 'failed', parameters: { error: err.message }
      });
    }
  }
});
```

### 4.3 History & Archive

Every run — manual or scheduled — appends a `reportHistory` row with `generatedAt`, `parameters` (snapshot of filter values), `fileUrl` (the archived output), `format`, and `status` (`success` / `failed`). Failed runs surface to the report owner with the error.

### 4.4 Activation Controls

The owner of a schedule can pause / resume (`isActive = false / true`), edit the cron expression, edit recipients, or delete the schedule. Audit-logged.

---

## 5. Export Pipelines — PDF, Excel, CSV

Three export formats are supported with consistent styling and Saudi-compliant layouts where applicable.

### 5.1 PDF Export (jsPDF + jspdf-autotable)

The PDF pipeline produces a multi-page report with:

- **Header block** containing report name, generated date, period covered.
- **Optional chart image** if the report has an associated chart.
- **Data table** rendered with jspdf-autotable.
- **Table styling:** 8-point font; header row filled `#2980b9` (SalisAuto primary blue); alternating row stripes; right-aligned numeric columns.
- **Per-page footer:** "Page X of Y" + tenant logo (small) on the right.
- **Saudi-mode additions** for finance reports: ZATCA QR if the report represents an invoice; dual Hijri / Gregorian date in the header.

Implementation pattern:

```typescript
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const doc = new jsPDF();
doc.text(reportName, 14, 20);
doc.text(`Generated: ${formatDualDate(new Date())}`, 14, 27);
if (chartImage) doc.addImage(chartImage, 'PNG', 14, 35, 180, 80);

autoTable(doc, {
  startY: chartImage ? 125 : 35,
  head: [columnHeaders],
  body: rows,
  styles: { fontSize: 8 },
  headStyles: { fillColor: '#2980b9', textColor: 'white' },
  alternateRowStyles: { fillColor: '#f4f6f8' },
  didDrawPage: (data) => {
    doc.text(`Page ${data.pageNumber} of ${doc.internal.pages.length - 1}`,
             14, doc.internal.pageSize.height - 10);
  }
});

doc.save(`${reportName}.pdf`);
```

### 5.2 Excel Export (ExcelJS)

The Excel pipeline produces a styled `.xlsx` with:

- **Bold header row** filled `FF2980B9` (ARGB format with full opacity).
- **15-width columns** uniformly applied.
- **Bold summary row** at the bottom containing aggregation results (SUM totals, AVG, COUNT).
- **Number formatting** for currency (`#,##0.00 "SAR"`), percentages (`0.00%`), dates (Saudi-localised).
- **Freeze panes** on the header row.
- **AutoFilter** enabled across the header.

### 5.3 CSV Export

The CSV pipeline produces a plain-text, RFC 4180-compliant CSV: every cell quoted with double quotes, embedded double quotes escaped by doubling, lines separated by `\r\n`. Headers on row 1. No styling — designed for ingestion into other systems.

### 5.4 Format Selection

The user chooses format per export. Scheduled reports declare their format at schedule creation. Format can be changed per schedule edit.

---

## 6. Email Delivery via nodemailer

Email delivery uses nodemailer with the following defaults:

- **From:** `reports@salis-auto.com`
- **Reply-To:** tenant's configured reply-to (typically the report owner).
- **Subject:** `{{reportName}} — {{period}} — {{generatedDate}}`
- **Body:** HTML template with tenant branding (logo, primary colour), report name and period, brief summary if available (e.g., "Net revenue this period: SAR X"), download link to the archived `reportHistory.fileUrl`, and attachment.
- **Attachment:** `<reportName>.<format>` containing the exported file.

Delivery failures are caught, logged to `reportHistory.status = 'failed'`, and a warning email is sent to the report owner.

---

## 7. Four Pre-Built Templates

Four out-of-the-box templates cover the most-requested executive reports. Each template is shipped configured and ready to schedule.

### 7.1 Daily Revenue Summary

**Cadence:** daily 08:00 (`0 8 * * *`).
**Audience:** Business Owner, GM, Finance Manager, Branch Manager.
**Contents:** Yesterday's revenue (total, by service type, by branch); jobs completed; collection rate (paid / invoiced); top 5 services by revenue; top 5 technicians by revenue.

### 7.2 Weekly Performance Dashboard

**Cadence:** Monday 08:00 (`0 8 * * 1`).
**Audience:** GM, Service Manager, Marketing Manager.
**Contents:** Revenue trend chart for last 7 days; technician productivity (jobs and hours per tech); CSAT score and review highlights from sentiment analysis; inventory alerts (low-stock items); appointment fulfilment rate.

### 7.3 Monthly Financial Statement

**Cadence:** 1st of month 08:00 (`0 8 1 * *`).
**Audience:** Business Owner, Finance Manager, Compliance Officer.
**Contents:** Profit & Loss for prior month; cash flow summary; outstanding invoices and AR aging snapshot; VAT collected / remitted summary; AP due in next 30 days; key variances vs budget.

### 7.4 Quarterly Business Review

**Cadence:** 1st of quarter 08:00 (`0 8 1 */3 *`).
**Audience:** Business Owner, Board, Investors.
**Contents:** Revenue by quarter with YoY; customer growth (new, churned, retained); service trends; forecast (using predictive model); franchise / branch comparison if applicable; strategic KPI dashboard.

---

## 8. KPI Framework — Five Categories with Targets

The KPI framework provides a structured set of metrics with target values for managers to track.

### 8.1 The Five Categories

| Category | Example KPIs | Typical Targets |
|---|---|---|
| **Adoption** | Active users (DAU/MAU), feature usage rates, login frequency, mobile adoption | DAU/MAU ≥ 60%; AI feature usage ≥ 40% of eligible jobs |
| **Operational** | Jobs per day, throughput, technician utilisation, first-time fix rate, average completion time | Utilisation ≥ 75%; first-time fix ≥ 85% |
| **Satisfaction** | CSAT, NPS, review scores, sentiment polarity | CSAT ≥ 4.5 / 5; NPS ≥ 40 |
| **Financial** | Revenue, gross margin, collection rate, AR days, COGS ratio | Gross margin ≥ 35%; collection ≥ 95% within 30 days |
| **Platform Health** | Uptime, p95 API latency, error rate, WebSocket connection stability | Uptime ≥ 99.9%; p95 latency ≤ 200 ms; error rate ≤ 0.1% |

### 8.2 KPI Tiles on Dashboards

Each role's personalised dashboard surfaces a subset of relevant KPI tiles. The Business Owner sees Financial + Operational at the top; the Service Manager sees Operational + Satisfaction; the Marketing Manager sees Adoption + Satisfaction; the System Administrator sees Platform Health.

### 8.3 KPI Trends and Alerts

Each tile shows current value, target, percentage to target, and a 30-day trend sparkline. Tiles turn amber when within 10% of breaching target, red when breached. Breach alerts notify the role owner.

---

## 9. Predictive Analytics Models

The Neural Network Prediction screen at `/neural-network-prediction` (and the underlying forecasting engine) exposes five model families.

### 9.1 Model Family Catalogue

| Model | Inputs | Outputs | Use |
|---|---|---|---|
| **Revenue Forecast (30-day, 90-day)** | Historical revenue, seasonality, marketing campaigns, booking pipeline | Forecast with confidence interval | Cash planning, capacity planning |
| **Customer Churn** | Service frequency, last-service date, sentiment, complaint history | Probability of churn in next 90 days per customer | Retention campaigns |
| **Parts Demand** | Historical demand, seasonality (winter tyres, summer A/C), appointment pipeline | Forecast by SKU with confidence interval | Inventory planning, auto-reorder |
| **Capacity Planning** | Job pipeline, technician schedule, leave calendar | Suggested staffing levels and utilisation | HR planning |
| **Component Failure** | Vehicle make / model / mileage / age, historical failure patterns | Probability of failure per component within next 30/90 days | Predictive maintenance reminders to customer |

### 9.2 Output Visualisations

Each model surfaces:

- **Time-series chart** with confidence interval band.
- **Feature importance** explanation (which inputs drove the prediction most).
- **Prediction accuracy** tracking — historical predictions vs actuals to show model quality.

### 9.3 Operational Integration

- Revenue forecast feeds the Cash budget and the Monthly Financial Statement template.
- Churn prediction feeds the Marketing Manager's retention campaign at `/marketing-automation`.
- Parts demand feeds the Purchase Agent's auto-reorder triggers and the Parts Manager's reorder recommendations.
- Capacity planning feeds the HR Manager's scheduling and the Service Manager's bay-utilisation reviews.
- Component failure feeds the Customer Portal's Reminders & Alerts and the Service Advisor's Proactive Suggestions.

---

## 10. REST API Surface

The reporting module exposes a REST API for programmatic access.

### 10.1 Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/reports` | List reports accessible to the calling user |
| POST | `/api/reports` | Create a new report |
| GET | `/api/reports/:id` | Fetch a report's configuration |
| POST | `/api/reports/:id/generate` | Run the report and return data |
| POST | `/api/reports/:id/export` | Run and export in requested format |
| POST | `/api/reports/:id/schedule` | Schedule the report |
| DELETE | `/api/reports/:id` | Delete the report |
| GET | `/api/report-schedules` | List schedules |
| PATCH | `/api/report-schedules/:id` | Update a schedule |
| DELETE | `/api/report-schedules/:id` | Delete a schedule |
| GET | `/api/report-history` | List historical runs |

### 10.2 Auth & RBAC

All endpoints are gated by `requireAuth + requireRole(['DATA_ANALYST','FINANCE_MANAGER','ACCOUNTANT','BUSINESS_OWNER','GENERAL_MANAGER','COMPLIANCE_OFFICER','HR_MANAGER','SERVICE_MANAGER','MARKETING_MANAGER','SYSTEM_ADMIN'])` and tenant-scoped by middleware that injects `garageId` filters into queries.

### 10.3 Rate Limits

Generate / export endpoints are rate-limited per user to prevent runaway loads on the database. Standard limits: 60 requests / hour per user for `generate`; 30 / hour for `export`.

---

## 11. Four-Phase Roadmap

The reporting module is built out in four phases.

### Phase 1 — Basic Reporting (delivered)

Pre-built templates with PDF and Excel export and manual generation. Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review available out of the box.

### Phase 2 — Custom Reports (delivered)

Custom Report Builder UI with dynamic query, save, share. Three Drizzle tables in place. PDF / Excel / CSV export.

### Phase 3 — Scheduling (delivered)

Schedule configuration, automated cron-driven generation, email distribution via nodemailer, history tracking in `reportHistory`.

### Phase 4 — Advanced (in progress / roadmap)

- **Interactive dashboards** — drill-down from a chart bar into the underlying detail records.
- **Cross-filter dashboards** — multi-chart dashboards with shared filters.
- **Sharing & permissions** — granular share-with-user / share-with-role controls.
- **API access** — third-party tools (Tableau, PowerBI, Looker) connect via secured REST endpoints.
- **Predictive widgets** — embed forecast widgets on operational dashboards.

---

## 12. Practical Use Cases

### Use case 1 — Daily Revenue email at 8 AM

The Finance Manager wants a single email each morning with yesterday's revenue. She enables the Daily Revenue Summary template, sets recipients to herself + Business Owner, format PDF, cron `0 8 * * *`. Every morning at 08:00 the scheduler runs, generates the PDF with revenue total, top services, top technicians, and collection rate, emails to both recipients, and archives in `reportHistory`.

### Use case 2 — Custom report — "Service Advisor pipeline this week"

The Service Manager wants to track each Service Advisor's pipeline. He builds a custom report:

- Data source: `job_cards`.
- Columns: `assigned_advisor`, `count(*)` aggregated, `sum(total)` aggregated, `avg(completion_time)` aggregated.
- Filter: `created_at between last_monday and next_sunday`, `status in ('Pending Approval','In Progress','QC Check','Ready')`.
- Group by: `assigned_advisor`.
- Chart: bar.

Saves as "SA Pipeline Weekly". Schedules weekly Mon 08:00 to himself + Branch Manager. Receives every Monday.

### Use case 3 — Quarterly VAT export for ZATCA

The Compliance Officer runs the VAT Reports category at quarter-end. Filters: `invoice_date between Q1_start and Q1_end`, `vat_amount > 0`. Selected columns include invoice number, date (Gregorian + Hijri), customer name, buyer TRN, subtotal, VAT amount, total. Exports as Excel (which she can then convert to ZATCA-required format). Submits via ZATCA portal. Archives confirmation reference against the period.

### Use case 4 — Inventory dashboard for Parts Manager

Parts Manager builds an inventory dashboard:

- Report A: "Top 20 parts by usage frequency, last 30 days, bar chart".
- Report B: "Low-stock parts list, table".
- Report C: "Stock value by category, pie chart".
- Report D: "Suggested reorder list with AI demand forecast, table".

Scheduled daily to himself. Bookmarked in BI dashboard for live review through the day.

### Use case 5 — Churn risk list for Marketing

Marketing Manager builds a Customer Analytics report filtering customers with predicted-churn probability > 70% from the model. Schedules weekly. Marketing Manager uses the list to drive a targeted reactivation SMS / WhatsApp campaign at `/marketing-automation` and `/sms-campaigns`.

### Use case 6 — Technician scorecard for HR

HR Manager builds a technician performance report: jobs completed, average duration, CSAT, utilisation, training completion. Schedules monthly. Drives the Performance Review cycle inputs.

---

## 13. Sources & Audiences

### Additional content - 2026-06-15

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

- `_ORGANIZED/product_features/reporting_and_whitelabel.md` — Part 1 Advanced Reporting System: 11 report categories, Custom Report Builder schema (`customReports`, `reportSchedules`, `reportHistory`), Builder UI components, query generation in `server/reportBuilder.ts`, cron scheduler, export formats (jsPDF + jspdf-autotable, ExcelJS, CSV), nodemailer delivery, REST endpoints, pre-built templates, four-phase roadmap.
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` — Predictive analytics model catalogue from `/neural-network-prediction` and the AI performance summary table.

### Related topics

- **Topic 16 — Accounting & Finance** — for the underlying finance data that feeds the Financial-domain reports.
- **Topic 17 — HR Management** — for HR-related KPIs and the Technician Scorecard use case.
- **Topic 15 — Core Service Operations Workflows** — for the operational data that feeds the Operations-domain reports.
- **Topic 7 — AI and Automation** — for the predictive analytics models referenced here.
- **Topic 9 — Saudi Localization & Compliance** — for the ZATCA / VAT compliance reports.

### Audiences

- Business Analysts and Data Analysts building custom reports.
- Finance Managers and Accountants consuming pre-built templates and finance custom reports.
- Compliance Officers running VAT / ZATCA / safety / environmental reports.
- Executive sponsors (Business Owner, GM) tracking KPI framework targets.
- Backend engineers extending the report builder, scheduler, and export pipelines.
- Implementation consultants configuring tenants with the right templates and schedules at go-live.
