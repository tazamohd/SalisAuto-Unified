# Dashboard Catalogue by Role

| | |
|---|---|
| **Audience** | Product, CS, support, and every SALIS AUTO function lead; customer admins configuring roles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_command_center_concept.md](01_command_center_concept.md), [03_kpi_definitions.md](03_kpi_definitions.md), [../24_Analytics_Data_and_Reports/02_report_catalogue.md](../24_Analytics_Data_and_Reports/02_report_catalogue.md) |

## Summary

This catalogue lists every dashboard surface, who sees it, what question it answers, and where the data comes from. Part A covers the in-product dashboards a garage's 24 roles use; Part B covers SALIS AUTO's internal boards. It exists so that role design, training tracks, and support answers all point at the same screen names.

## Part A: In-product dashboards

Sidebar navigation is filtered by role and by minimum subscription plan. Analytics screens are visible to ADMIN, MANAGER, and ACCOUNTANT role groups; technician and customer analytics are ADMIN and MANAGER only.

| Screen | Path | Primary roles | Question it answers | Data status |
|---|---|---|---|---|
| Main Dashboard | `/dashboard` | Owner, General Manager, Garage Manager, Branch Manager, Service Advisor | Today's revenue, open jobs, technician utilisation, bookings | Live |
| Technician Dashboard | `/technician-portal` | Technician, Lead Technician, Apprentice | My jobs, my vehicles, check-in; simplified, no business charts | Live |
| Accounting Dashboard | `/accounting-dashboard` | Finance Manager, Accountant | Invoices issued, cleared, pending; AR aging | Live |
| Business Intelligence | `/business-intelligence` | Owner, GM, Data Analyst | Profitable services, peak hours, technician utilisation, CAC, CLV | Live (five feeds) |
| BI Dashboard | `/business-intelligence-dashboard` | Owner, Manager | Headline KPIs by period; create and run a report inline | Illustrative |
| Profit Analysis | `/profit-analysis` | Owner, Finance Manager | Margin by service, technician, customer | Illustrative |
| Customer LTV Analysis | `/customer-ltv-analysis` | Owner, Marketing Manager, CSM | Most valuable customers, churn risk | Illustrative |
| Business Heat Maps | `/business-heat-maps` | Manager, Service Manager | Busiest hours and days, technician load | Illustrative |
| Reports | `/reports` | Admin, Manager, Accountant | Revenue, inventory, summary tabs by period and garage | Live |
| Advanced Reports | `/advanced-reports` | Admin, Manager, Accountant | Executive summary, technician throughput, inventory turnover | Live; export "coming soon" |
| Custom Reports | `/custom-reports` | Admin, Manager, Accountant | Any cut of customers, job cards, invoices, inventory; export PDF/Excel | Live |
| Inventory | `/inventory` | Parts Manager, Inventory Controller | Stock levels, low-stock alerts, reorder | Live |
| HR Management | `/hr-management` | HR Manager | Staff, payroll, leave, GOSI, Iqama alerts | Live |
| Compliance | `/compliance` | Compliance Officer | ZATCA submission status, VAT, recent compliance issues | Live |
| Fleet Management | `/fleet-management` | Fleet Manager | Fleet vehicles, maintenance due | Live |
| Marketing Automation | `/marketing-automation` | Marketing Manager, BDC Specialist | Campaigns, loyalty, reviews | Partly sample until integrations connected |
| Customer Portal | `/client/dashboard` | Customer, VIP Client | My vehicles, appointments, invoices, tracking | Live (portal flagged for production hardening) |

"Illustrative" screens show representative figures until wired to live data; the FAQ tells users to confirm against Reports and Advanced Reports.

## Business Intelligence screen in detail

Filters: garage (first garage auto-selected), start date, end date (default last 30 days).

| Block | Chart | Reading |
|---|---|---|
| Header strip | Metric tiles | Avg CLV, CAC, peak hour (e.g. 14:00), peak day |
| Most Profitable Services | Bar | Revenue, cost, profit per service type |
| Profit Margin by Service | Pie | Each service's share of margin |
| Hourly and Daily Distribution | Line and bar, two axes | Appointments (left axis) and revenue (right axis) |
| Technician Utilization Rates | Bar | Hours worked vs hours available |
| Customer Acquisition Sources | Pie | New customers by channel |
| Top Customers by Lifetime Value | Table | Top 5 with invoice count, visits, CLV, average invoice |
| Technician Performance Details | Table | Utilisation %, hours, revenue per technician |

This screen has no export; use Reports, Advanced Reports, or Custom Reports.

## Pre-built report templates

| Template | Contents | Typical schedule |
|---|---|---|
| Daily Revenue Summary | Revenue, jobs completed, collection rate, top services | Daily 08:00 (`0 8 * * *`) |
| Weekly Performance Dashboard | Revenue trend, technician productivity, CSAT, inventory alerts | Monday 08:00 (`0 8 * * 1`) |
| Monthly Financial Statement | P&L, cash flow, outstanding invoices, VAT summary | 1st 08:00 (`0 8 1 * *`) |
| Quarterly Business Review | Revenue by quarter, customer growth, service trends, forecast | Quarterly (`0 8 1 */3 *`) |

Scheduled reports are delivered by email in PDF, Excel, or CSV; the scheduler runs hourly and dispatches anything whose next run is due.

## Part B: Internal SALIS AUTO boards

| Board | Audience | Decisions enabled | Source marts |
|---|---|---|---|
| Founder weekly KPI | Founder, leads | Strategy, fundraising, hiring | mart_revenue, mart_activation, mart_health |
| Product usage cohorts | Product | Roadmap prioritisation, kill or keep | PostHog events by tenant |
| Engineering SLOs | Tech Lead | Reliability, performance, error budgets | Observability plus ZATCA clearance logs |
| Sales pipeline | Sales | Coverage, conversion, forecast | CRM |
| Marketing attribution | Marketing | Channel ROI, content performance | Marketing platforms plus CRM |
| Account health | CS | Health bands, activation, expansion, renewal risk | mart_health plus support tool |
| Support queue health | Support lead | Oldest open, SLA at-risk, tag distribution, CSAT | Support platform |
| Finance | Founder, Finance | MRR/ARR, gross margin, burn, runway | Finance system |
| Localization | Localization lead | String coverage, TM leverage, bug rate | TMS |
| Business continuity | Ops | Drill completion, RTO hit rate, restore success | Incident tool |

## Role-to-dashboard quick map

| Role group | Start here | Then |
|---|---|---|
| Owner / Franchise Owner | Main Dashboard | Business Intelligence, Reports |
| General / Garage / Branch Manager | Main Dashboard | Heat Maps, Advanced Reports |
| Service Advisor | Main Dashboard (appointments) | Job cards |
| Technician | Technician Dashboard | Own job cards only |
| Finance Manager / Accountant | Accounting Dashboard | Reports, Compliance, Custom Reports |
| Parts Manager / Inventory Controller | Inventory | Reports → Inventory tab |
| HR Manager | HR Management | Payroll and leave views |
| Compliance Officer | Compliance | ZATCA issues list |
| Marketing Manager | Marketing Automation | Customer LTV Analysis |
| Data Analyst | Business Intelligence | Custom Reports (read-only role) |
| Customer | Customer Portal | Tracking links (7-day expiry) |

## Open items

- Confirm current live/illustrative status per screen at each release and update this table `[to confirm]`.
- Confirm whether the multi-branch consolidated dashboard for chain-tier tenants has shipped `[to confirm]`.
