# Reporting and Custom Reports

| | |
|---|---|
| **Audience** | Business owners, general and branch managers, accountants, data analysts |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_multi_branch_fleet_and_franchise.md`, `../8. Business Intelligence-/01_bi_dashboards_and_kpis.md`, `../8. Business Intelligence-/02_analytics_data_pipeline_and_reports.md`, `../2. Core Functionalities/04_invoicing_payments_and_accounting.md` |

## Summary

Reporting in SALIS AUTO ranges from fixed operational reports to a self-serve report builder with scheduled email delivery. This document lists the report categories, explains the reporting screens and which ones read live data, walks through the Custom Report Builder, and describes scheduling and export. Chapter 8 covers the dashboards and KPI framework that sit on top of these reports.

## Who can see reports

The entire Analytics and Business Intelligence navigation group is restricted to ADMIN, MANAGER, and ACCOUNTANT roles. Within it, revenue and inventory endpoints require one of those three; technician and customer analytics require ADMIN or MANAGER. The Data Analyst role has read-only access to all data and reports. If the group is missing from the sidebar, the account lacks the role.

## The eleven report categories

Reports are grouped across four domains.

| Domain | Category | Typical contents |
|---|---|---|
| Financial | Revenue analysis | Daily, weekly, monthly, yearly; by service type, technician, location; collection rate; outstanding invoices |
| Financial | Profit and loss | Revenue versus expenses, margin by service, labour, parts, and overhead split, year-over-year |
| Financial | VAT reports | VAT collected, VAT remitted, ZATCA submission summary, TRN transaction log |
| Operations | Job card analytics | Jobs by status, average completion time, jobs by service type, technician productivity |
| Operations | Inventory | Stock levels, low-stock alerts, usage frequency, reorder recommendations, stock value |
| Operations | Technician performance | Jobs completed, average duration, revenue per technician, CSAT, utilisation |
| Customer | Customer analytics | New customers by period, retention, lifetime value, churn, top customers |
| Customer | Service history | By customer and vehicle, repeat rate, recommendations |
| Compliance | Environmental | Waste tracking, recycling, environmental reporting |
| Compliance | Quality management | ISO 9001 checklists, non-conformance, corrective actions |
| Compliance | Safety | Incidents, safety metrics, investigation summaries |

## The reporting screens

| Screen | Route | Reads live data | Best for |
|---|---|---|---|
| Reports | `/reports` | Yes | Revenue, job cards, technicians, customers, inventory with date range and garage filter |
| Advanced Reports | `/advanced-reports` | Yes | Executive summary tiles and table views with daily, weekly, monthly grouping |
| Custom Reports | `/custom-reports` | Yes | Anything the fixed screens do not offer, with export |
| Business Intelligence | `/business-intelligence` | Yes | Profitable services, peak hours, technician utilisation, acquisition cost, lifetime value |
| BI Dashboard | `/business-intelligence-dashboard` | Representative sample in current build | Headline KPI layout |
| Profit Analysis | `/profit-analysis` | Representative sample in current build | Shape of margin by service, technician, customer |
| Customer LTV Analysis | `/customer-ltv-analysis` | Representative sample in current build | Value and churn risk view |
| Business Heat Maps | `/business-heat-maps` | Representative sample in current build | Busy hours and capacity |

The user manual is explicit that four screens show representative figures until a deployment confirms they are wired to live data. For numbers you will act on, use Reports, Advanced Reports, Business Intelligence, and Custom Reports.

The Reports screen defaults to the last 30 days and All Garages. Its Revenue tab shows total, paid, and pending amounts, month-over-month and year-over-year comparison cards, a revenue trend line, invoices by status, and payments by method. The Technicians tab shows a card per technician with jobs completed, average completion time, revenue, efficiency rating, and status breakdown. The Customers tab shows the top ten customers by lifetime value. Advanced Reports adds an Executive Summary with six tiles: Total Revenue, Total Jobs, Completed Jobs, Total Customers, Total Parts, and Low Stock Parts. Its Export button shows a coming-soon notice in the current build; use Custom Reports for files.

## The Custom Report Builder

The builder has three tabs: Configuration, Preview, and Saved Reports.

1. Enter a report name.
2. Choose a data source: Invoices, Job Cards, Customers, Spare Parts, or Appointments. The brief lists four data sources (customers, job cards, invoices, inventory); the shipped screen adds appointments, so five is used here.
3. Choose a chart type: Bar, Pie, Line, or Table.
4. Click fields to include them; for example Invoices exposes invoice number, total amount, status, invoice date, and customer.
5. Add filters with an operator and value, for example created date between two dates, and aggregations of sum, average, or count.
6. Save the report or preview it. A Table type renders as a table; other types render as the chosen chart.
7. Export the preview to PDF or Excel. Saved reports list with View and Download.

Behind the screen, a report definition stores the data source, filters, columns, group-by, order-by, aggregations, chart type, and a public flag, scoped to the tenant. A query builder assembles the database select from the definition.

## Scheduling and distribution

Any saved report can be scheduled with a cron expression and a recipient list, in PDF, Excel, or CSV. The scheduler runs hourly and processes every active schedule whose next run time has passed: generate, export, email, advance the next run, and log the outcome to report history.

| Cadence | Cron expression |
|---|---|
| Daily at 08:00 | `0 8 * * *` |
| Weekly Monday 08:00 | `0 8 * * 1` |
| Monthly 1st at 08:00 | `0 8 1 * *` |
| Quarterly | `0 8 1 */3 *` |

Emails are sent from a reports mailbox with the file attached. PDF output uses an 8-point table with a branded header fill and page numbering; Excel output has a bold header row, 15-width columns, and an optional summary row from aggregations.

## Pre-built templates

| Template | Contents |
|---|---|
| Daily Revenue Summary | Revenue, invoices, payments for the day |
| Weekly Performance Dashboard | Jobs, technician output, revenue trend |
| Monthly Financial Statement | P&L, cash flow, outstanding invoices, VAT summary |
| Quarterly Business Review | Revenue by quarter, customer growth, service trends, forecast |

## Choosing the right report

| Question | Go to |
|---|---|
| Real revenue this month versus last month or last year | Reports, Revenue tab |
| Profit by service, demand by hour, technician capacity, top customers in one view | Business Intelligence |
| Quick executive summary with low-stock alert | Advanced Reports, Executive Summary |
| A cut the fixed screens do not offer, exported to PDF or Excel | Custom Reports |
| A recurring report emailed to the owner | Custom Reports plus a schedule |

## Open items

- Date when the BI Dashboard, Profit Analysis, Customer LTV, and Heat Maps screens switch from sample to live data `[to confirm]`.
- Whether the Advanced Reports export is delivered in the next release `[to confirm]`.
