# Reporting Business Intelligence Custom Reports Sch

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's Advanced Reporting System is the platform's BI engine — a PostgreSQL / Drizzle-backed report builder layered over the core operational data, with eleven report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble data sources, filters, columns, group-by, aggregations, and chart type into saved reports, while a cron-based scheduler delivers automated exports in PDF, Excel, or CSV via nodemailer. Four pre-built templates (Daily Revenue Summary, Weekly Performance Dashboard, Monthly Financial Statement, Quarterly Business Review) cover the most-requested executive reports out of the box. The KPI framework groups KPIs into five categories — Adoption, Operational, Satisfaction, Financial, Platform Health — each with target values for managers to track against. Predictive analytics models cover revenue (30-day and 90-day), customer churn, parts demand with seasonality awareness, capacity planning, and component-failure probability by vehicle model. The build-out follows a four-phase roadmap (Basic Reporting → Custom Reports → Scheduling → Advanced with drill-down, sharing, and API access). This

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

Eleven Report Categories Across Four Domains 3. Custom Report Builder — Schema, UI, Query Generation 4. Scheduled Reports — Cron, Dispatch, History 5. Export Pipelines — PDF, Excel, CSV 6.

## 2. Source-document key facts

Email Delivery via nodemailer 7. Four Pre-Built Templates 8. KPI Framework — Five Categories with Targets 9. Predictive Analytics Models 10.

## 3. Technical surface area

REST API Surface 11. Four-Phase Roadmap 12. Practical Use Cases 13. Sources & Audiences --- ``` ┌───────────────────────────┐ │ /bi-dashboard │ │ (Business Intelligence) │ └───────────────────────────┘ │ ┌────────────────────────────┼─────────────────────────────┐ │ │ │ ▼ ▼ ▼ Pre-Built Templates Custom Report Builder Scheduled Reports - Daily Revenue /custom-report-builder /report-schedules - Weekly Performance │ │ - Monthly Statement │ │ - Quarterly Review │ │ ▼ ▼ customReports table reportSchedules table │ │ ├────────┬──────────┐ │ ▼ ▼ ▼ ▼ PDF Excel CSV nodemailer (jsPDF) (ExcelJS) (joined) (reports@salis-auto.com) │ ▼ reportHistory table (audit + downloadable archive) ``` The module is owned conceptually by the **Data Analyst / Business Analyst** for report authorship; consumed by **Finance Manager**, **Accountant**, **Compliance Officer**, **Service Manager**, **Marketing Manager**, **HR Manager**, **Business Owner**, and **General Manager** for the reports their roles require.

## 4. Operational workflows

Engineering owns the underlying report builder (`server/reportBuilder.ts`) and the export pipelines. --- The 11 report categories are organised into four domains: Financial, Operations, Customer, Compliance. **Revenue Analysis.** Time-grained (daily / weekly / monthly / yearly), by service type, by technician, by location / franchise, payment collection rates, outstanding invoices. Example reports: "Daily revenue trend last 30 days, line chart"; "Revenue by service type Q1, pie chart"; "Top 10 technicians by revenue last quarter, bar chart"; "Outstanding invoices over 60 days, table".

## 5. Compliance and audit posture

**Profit & Loss.** Revenue vs expenses, profit margins by service, cost breakdown (labour / parts / overhead), year-over-year comparison. Example reports: "Monthly P&L this year vs last year, side-by-side table"; "Gross margin by service type, bar chart"; "Cost breakdown trend over 6 months, stacked area chart". **VAT Reports** (Saudi-specific). VAT Collected (output), VAT Remitted (input), ZATCA submission summary, TRN transaction log.

## 6. Risk and exposure analysis

Example reports: "Quarterly VAT return Q1, ZATCA-format export"; "Daily VAT collected last month, line chart"; "TRN transaction log for audit, table". **Job Card Analytics.** Jobs by status, average completion time, jobs by service type, technician productivity. Example reports: "Job card states snapshot, pie chart"; "Average completion time by service type, bar chart"; "Jobs completed per day this month, line chart". **Inventory.** Stock levels, low-stock alerts, parts usage frequency, reorder recommendations, stock value.

## 7. Stakeholder map

Example reports: "Stock value by category, table"; "Top 20 parts by usage frequency, bar chart"; "Low-stock alert list, table". **Technician Performance.** Jobs completed, average duration, revenue per tech, CSAT, utilisation. Example reports: "Technician scorecard by month, table"; "CSAT by technician, bar chart"; "Utilisation rate by tech week-over-week, line chart". **Customer Analytics.** New customers by period, retention rate, customer lifetime value (CLV), churn, top customers by revenue.

## 8. Implementation checklist

Example reports: "New customers per month, line chart"; "Retention cohort heatmap"; "Top 50 customers by lifetime spend, table"; "Churn prediction list for next 30 days, table". **Service History.** By customer, by vehicle, repeat rate, recommendations. Example reports: "Per-vehicle service history with photos, PDF"; "Repeat-customer rate by branch, bar chart". **Environmental.** Waste tracking, recycling rates, EPA reporting equivalents.

## 9. KPIs and observability

Example reports: "Hazardous waste log, table"; "Recycling rate by quarter, bar chart". **Quality Management.** ISO 9001 checklists, non-conformance records, corrective actions. Example reports: "Non-conformance trend over 6 months, line chart"; "Open corrective actions by owner, table". **Safety.** OSHA-equivalent incidents, safety metrics, investigation summaries.

## 10. Roadmap and open questions

Example reports: "Incident frequency rate, line chart"; "Days since last incident, KPI tile". | # | Domain | Category | Primary Consumers | |---|---|---|---| | 1 | Financial | Revenue Analysis | Business Owner, Finance Manager | | 2 | Financial | Profit & Loss | Business Owner, Finance Manager | | 3 | Financial | VAT Reports | Compliance Officer, Accountant | | 4 | Operations | Job Card Analytics | Service Manager, GM | | 5 | Operations | Inventory | Parts Manager, Warehouse Manager | | 6 | Operations | Technician Performance | Service Manager, HR Manager | | 7 | Customer | Customer Analytics | Marketing Manager, CSM | | 8 | Customer | Service History | Service Advisor, Customer | | 9 | Compliance | Environmental | Compliance Officer | | 10 | Compliance | Quality Management | QC Lead, Compliance Officer | | 11 | Compliance | Safety | Compliance Officer, HR | --- The Custom Report Builder is the heart of the BI engine. It is backed by three Drizzle / PostgreSQL tables and exposes a React UI that compiles user choices into a database query. ```sql -- customReports CREATE TABLE customReports ( id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, description TEXT, createdBy UUID REFERENCES users(id), reportType TEXT CHECK (reportType IN ('financial','operations','customer')), dataSource TEXT NOT NULL, -- main table or view filters JSONB, columns JSONB NOT NULL, groupBy JSONB, orderBy JSONB, aggregations JSONB, chartType TEXT CHECK (chartType IN ('bar','line','pie','table')), isPublic BOOLEAN DEFAULT false, createdAt TIMESTAMP DEFAULT NOW() ); -- reportSchedules CREATE TABLE reportSchedules ( id UUID PRIMARY KEY DEFAULT gen_random_uuid(), reportId UUID REFERENCES customReports(id), schedule TEXT NOT NULL, -- cron expression recipients JSONB NOT NULL, -- email array format TEXT CHECK (format IN ('pdf','excel','csv')), isActive BOOLEAN DEFAULT true, lastRun TIMESTAMP, nextRun TIMESTAMP ); -- reportHistory CREATE TABLE reportHistory ( id UUID PRIMARY KEY DEFAULT gen_random_uuid(), reportId UUID REFERENCES customReports(id), generatedBy UUID REFERENCES users(id), generatedAt TIMESTAMP DEFAULT NOW(), parameters JSONB, fileUrl TEXT, format TEXT, status TEXT CHECK (status IN ('success','failed')) ); ``` Notes: - `customReports.isPublic` controls whether a report is visible to other users in the same tenant or scoped to the creator only.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Reporting Business Intelligence Custom Reports Sch surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Reporting Business Intelligence Custom Reports Sch module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Reporting Business Intelligence Custom Reports Sch architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Reporting Business Intelligence Custom Reports Sch` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
