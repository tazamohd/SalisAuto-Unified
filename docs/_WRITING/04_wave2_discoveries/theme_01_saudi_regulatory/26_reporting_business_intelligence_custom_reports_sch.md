# Reporting Business Intelligence Custom Reports Sch

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's Advanced Reporting System is the platform's BI engine — a Postgres/Drizzle-backed report builder layered over the core operational data, with 11 report categories spanning Financial, Operations, Customer, and Compliance domains. A drag-and-build Custom Report Builder lets users assemble data sources, filters, columns, group-by, aggregations, and chart type into saved reports, while a cron-based scheduler delivers scheduled exports in PDF, Excel, or CSV via nodemailer. Four pre-built templates (Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review) cover the most-requested executive reports out of the box. KPI tracking spans five framework categories (Adoption, Operational, Satisfaction, Financial, Platform Health) with target values, and predictive analytics models cover revenue, churn, demand, capacity, and component-failure forecasting. - 11 report categories across 4 domains: Financial, Operations, Customer, Compliance - 3 schema table

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

VAT Reports — Saudi VAT Collected / Remitted, ZATCA submission summary, TRN transaction log. **Operations.** Job Card Analytics — jobs by status, average completion time, jobs by service type, technician productivity. Inventory — stock levels, low-stock alerts, parts usage frequency, reorder recommendations, stock value. Technician Performance — jobs completed, avg duration, revenue per tech, CSAT, utilization.

## Connection to the parent theme

**Customer.** Customer Analytics — new customers by period, retention rate, lifetime value (CLV), churn, top customers by revenue. Service History — by customer, by vehicle, repeat rate, recommendations. **Compliance.** Environmental (waste tracking, recycling, EPA reporting), Quality Management (ISO 9001 checklists, non-conformance, corrective actions), Safety (OSHA incidents, safety metrics, investigation summaries). The builder is backed by three Drizzle tables.

## Differences from existing wave-1 expansions

**`customReports`** stores id (uuid PK), name, description, createdBy (users.id), reportType (`'financial' | 'operations' | 'customer'`), dataSource (main table/view), filters (JSON), columns (JSON, NOT NULL), groupBy (JSON), orderBy (JSON), aggregations (JSON), chartType (`'bar' | 'line' | 'pie' | 'table'`), isPublic, createdAt. **`reportSchedules`** stores id, reportId, schedule (cron), recipients (JSON email array), format (`'pdf' | 'excel' | 'csv'`), isActive, lastRun, nextRun. **`reportHistory`** stores id, reportId, generatedBy, generatedAt, parameters (JSON), fileUrl, format, status (`'success' | 'failed'`). The Builder UI exposes a Data Source Selection (customers / job_cards / invoices / inventory), a MultiSelect Column Selector, a FilterBuilder (operator + value, e.g.

## Open questions raised

`{field:'created_at', operator:'between', value:['2025-01-01','2025-12-31']}`), an Aggregation Builder (sum/avg/count), and a Chart Type Selector. Query generation lives in `server/reportBuilder.ts` and assembles a `db.select()` chain with selected fields, applied filters (`buildFilterCondition`), groupBy clauses, and aggregations such as `SUM(col)`. Cron-driven scheduling supports any standard expression. Documented examples: daily `0 8 * * *` (08:00), weekly `0 8 * * 1` (Mon 08:00), monthly `0 8 1 * *` (1st 08:00), quarterly `0 8 1 */3 *`.

## Recommended next steps

The scheduler runs hourly (`cron.schedule('0 * * * *', ...)`) and queries `reportSchedules` where active and `nextRun <= now()`. For each due schedule: `generateReport` → `exportReport(format)` → `emailReport(recipients)` → update `nextRun` → log success/failure to `reportHistory`. Email delivery uses nodemailer with `from: reports@salis-auto.com`, attaching `<reportName>.<format>`. **PDF export** uses jsPDF + jspdf-autotable with a header block (name, generated date, period), optional chart image, a data table at 8pt with header fill `#2980b9`, and per-page "Page X of Y" footer.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/reporting_business_intelligence_custom_reports_scheduling_kpis_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
