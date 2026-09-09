# Management Dashboard and KPIs

| | |
|---|---|
| **Audience** | Garage owners, general managers, branch managers, accountants, customer-success staff preparing business reviews |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_approvals_workflow_and_audit_trail.md`, `03_multi_branch_management.md`, `../User Documentation/03_back_office_how_to.md`, `../Executive_Pack/` |

## Summary

This document explains how a manager reads the business from inside SALIS AUTO. It maps the eight screens in the Analytics & Business Intelligence navigation group, states which of them are wired to live data and which show representative figures, describes the KPI framework and scheduled report delivery, and proposes a review cadence for daily, weekly, and monthly management. It exists so that decisions are made from the screens that hold real numbers.

## Who can see analytics

The whole Analytics & Business Intelligence group is restricted to three roles: `ADMIN`, `MANAGER`, and `ACCOUNTANT`. Any other role will not see the group in the sidebar. Access is scoped by `garageId`, so a branch manager sees their own garage unless the screen offers a garage selector and their role permits switching.

## The eight analytics screens

| Screen | Path | Question it answers | Data status |
|---|---|---|---|
| Business Intelligence | `/business-intelligence` | Which services earn the most profit, when are we busy, how utilised are technicians, who are the most valuable customers? | Live (five feeds: profitable services, peak hours, technician utilisation, acquisition cost, lifetime value) |
| BI Dashboard | `/business-intelligence-dashboard` | Headline KPIs this period; saved report definitions | Representative sample figures |
| Profit Analysis | `/profit-analysis` | Margin by service type, technician, customer; cost split | Representative sample figures |
| Customer LTV Analysis | `/customer-ltv-analysis` | Which customers are worth most and who is likely to churn | Representative sample figures |
| Business Heat Maps | `/business-heat-maps` | When we are busiest and how well capacity is used | Representative sample figures |
| Reports | `/reports` | Core operational reports: revenue, jobs, technicians, customers, inventory | Live |
| Advanced Reports | `/advanced-reports` | Tabular detail reports with an executive summary and low-stock alert | Live |
| Custom Reports | `/custom-reports` | Build a report from scratch and export it | Live |

Rule of thumb from the manual: for real financial numbers you can act on, start with Reports and Advanced Reports. Use Business Intelligence for the richest live cross-section. Use Profit Analysis, Customer LTV, Heat Maps, and the BI Dashboard to understand the shape of a metric, and confirm their figures against the live reports before deciding anything.

### Reading the Business Intelligence screen

1. Open the Filters card. Pick the garage (the first garage is selected automatically) and set Start Date and End Date. The default window is the last 30 days.
2. Read the header strip: average customer lifetime value, customer acquisition cost, peak hour (for example `14:00`), and peak day.
3. Compare the Most Profitable Services bar chart with the Profit Margin by Service pie. High-revenue but thin-margin work shows up as a tall bar with a small pie slice.
4. Use Hourly Distribution and Daily Distribution to plan staffing. Appointments sit on the left axis and revenue on the right.
5. Check Technician Utilization Rates and the Technician Performance Details table for hours worked versus hours available and revenue generated per person.
6. Review Top Customers by Lifetime Value (top 5, with invoice count, visit count, lifetime value, and average invoice).

This screen has no export button. Export the same cut from Reports, Advanced Reports, or Custom Reports.

### Period selectors

- BI Dashboard: Last 7 Days, Last 30 Days, Last Quarter, Last Year.
- Profit Analysis: Daily, Weekly, Monthly (default), Quarterly.
- Business Intelligence: explicit start and end dates.

## KPI framework

The reporting brief groups KPIs into five categories, each with target values held in the platform. Use these as the spine of every management review.

| Category | Example KPIs | Where to read them |
|---|---|---|
| Adoption | User activation, feature usage | Platform Administration overview (platform level); usage reports |
| Operational | Jobs per day, throughput, technician utilisation | Business Intelligence; Reports → Jobs and Technicians |
| Satisfaction | CSAT, NPS, review scores | Weekly Performance template; CX reports |
| Financial | Revenue, margins, collection rate | Reports → Revenue; Monthly Financial Statement template |
| Platform Health | Uptime, latency, error rate | Platform Administration → System Health (platform admin only) |

Targets are configured per deployment. Product-level performance targets are initial load under 3 seconds, average API response under 200 ms, and 99.5% or better uptime; SLA tiers commit to 99.5%, 99.9%, and 99.95%.

## Pre-built report templates and scheduling

Four templates ship with the platform:

| Template | Contents | Suggested schedule |
|---|---|---|
| Daily Revenue Summary | Revenue, jobs completed, collection rate, top services | Daily at 08:00 (`0 8 * * *`) |
| Weekly Performance Dashboard | Revenue trend, technician productivity, CSAT, inventory alerts | Monday 08:00 (`0 8 * * 1`) |
| Monthly Financial Statement | P&L, cash flow, outstanding invoices, VAT summary | 1st of month 08:00 (`0 8 1 * *`) |
| Quarterly Business Review | Revenue by quarter, customer growth, service trends, forecast | Quarterly (`0 8 1 */3 *`) |

Scheduling facts from the reporting brief:

- Saved definitions live in `customReports`; schedules in `reportSchedules`; run history in `reportHistory`.
- The scheduler runs hourly and picks up any schedule whose next run is due.
- Export formats are PDF, Excel, and CSV. Delivery is by email to the recipient list on the schedule.
- The builder supports four data sources (customers, job cards, invoices, inventory), four chart types (bar, line, pie, table), and SUM, AVG, and COUNT aggregations.

### Creating a scheduled report from the BI Dashboard

1. Click Create Report (or Create Your First Report on an empty Custom Reports tab).
2. Enter a name and optional description.
3. Choose a Report Type: Revenue Analysis, Expense Tracking, Inventory Report, Performance Metrics, or Custom Query.
4. Choose a Schedule: Manual, Daily, Weekly, or Monthly.
5. Save. Use Run to generate and Download to fetch the file.

For field-level control (columns, filters, group-by, chart type) use Custom Reports instead.

## Management review cadence

| Cadence | Owner | Screens | Checklist |
|---|---|---|---|
| Daily (10 minutes) | Branch manager | Dashboard, Reports → Revenue, Daily Revenue Summary email | Yesterday's revenue and job count; open job cards older than target; low-stock alert on Advanced Reports executive summary |
| Weekly (30 minutes) | General manager with branch managers | Business Intelligence (last 7 days), Weekly Performance template | Technician utilisation below target; peak-hour staffing; CSAT movement; parts stock-outs |
| Monthly (60 minutes) | Owner, accountant, general manager | Reports → Revenue month-on-month, Monthly Financial Statement, AR aging | Collection rate; overdue invoices in the 61 to 90 and 90+ buckets; VAT and ZATCA submission complete; payroll posted |
| Quarterly | Owner and steering committee (multi-branch) | Quarterly Business Review template, Customer LTV | Branch-level KPI comparison; churn-risk customers; expansion decisions |

## Common pitfalls

- Reading a sample-data screen as the books. Profit Analysis, Customer LTV, Heat Maps, and the BI Dashboard show representative figures until a deployment confirms they are wired to live data.
- Comparing screens with different date windows. Business Intelligence uses explicit dates; other screens use relative periods.
- Expecting an export button on Business Intelligence or Profit Analysis. Neither has one.
- Forgetting that analytics access is role-gated. If a manager cannot see the group, check their role in Role Management before raising a ticket.

## Open items

- Confirm per deployment which of the four sample-data screens have been switched to live feeds.
- Confirm the KPI target values configured for this tenant; the framework defines categories, the values are set at implementation.
- The 11 report categories in the reporting brief are not all exposed as fixed screens; confirm which are available through Custom Reports only `[to confirm]`.
