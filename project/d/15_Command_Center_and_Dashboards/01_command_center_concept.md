# Command Center Concept

| | |
|---|---|
| **Audience** | Founder, function leads, product management, customer-facing owners and managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_dashboard_catalogue_by_role.md](02_dashboard_catalogue_by_role.md), [03_kpi_definitions.md](03_kpi_definitions.md), [../24_Analytics_Data_and_Reports/01_data_analytics_strategy.md](../24_Analytics_Data_and_Reports/01_data_analytics_strategy.md) |

## Summary

The "command center" is the idea that every decision-maker, inside SALIS AUTO and inside every customer garage, has one screen that answers the question they ask most. This document defines the two command centers we run: the **company command center** (how SALIS AUTO steers itself) and the **garage command center** (the in-product dashboards a tenant uses to run the workshop). It sets the principles, the layering of surfaces, and the operating cadence that keeps dashboards trusted.

## Principles

1. **Define the metric before the chart.** No widget ships without a written definition in [03_kpi_definitions.md](03_kpi_definitions.md).
2. **Telemetry is a first-class deliverable.** A feature without tracking is not done; target 100% of features tracked at launch.
3. **Self-serve over heroics.** Analysts unblock teams; they do not become the reporting bottleneck.
4. **Privacy and PDPL govern every event.** No personal data in analytics events; reference IDs only.
5. **Measure outcomes, not vanity.** The company north-star is *weekly active garages issuing ZATCA-cleared invoices*, which combines real use with the compliance moat.
6. **Live numbers beat pretty numbers.** Where a screen still shows representative sample data, it is labelled as illustrative and users are pointed to the wired reports.

## Two command centers

| | Company command center | Garage command center |
|---|---|---|
| Who | Founder, leads, board | Owner, manager, advisor, accountant, technician |
| Data source | Application Postgres, PostHog events, CRM, finance, support tool | Tenant's own operational data scoped by `garageId` |
| Surface | Metabase (year one) over dbt marts on a Postgres read replica; BigQuery or Snowflake reviewed at ~400 tenants | In-product pages under Analytics and Reports |
| Cadence | Weekly KPI review Monday morning | Daily glance, monthly close |
| Owner | Founder with analytics lead | Product (Analytics PM) |

## Company command center layout

The founder weekly view, in reading order:

| Row | Widgets |
|---|---|
| Top | ARR, paying tenants, weekly invoices issued, NPS |
| Trend | ARR (52 weeks), tenants (52 weeks), NPS (52 weeks), cash runway |
| Acquisition | Pipeline, new logos, CAC, payback |
| Activation | % of new tenants activated by day 14 and day 30 |
| Retention | GRR, NRR, churn-risk count |
| Engineering | Availability, ZATCA clearance success rate, Sev-1 count |
| People | Open roles, time-to-hire |

Function leads each get a companion board (see [02_dashboard_catalogue_by_role.md](02_dashboard_catalogue_by_role.md)).

## Garage command center layout

The in-product analytics area is organized so that "real numbers to act on" and "shape of the metric" are visibly separated.

| Need | Screen | Wired to live data |
|---|---|---|
| Real revenue this month vs last month or last year | Reports (`/reports`) | Yes |
| Live cross-section: profit by service, demand by hour, technician capacity, top customers | Business Intelligence (`/business-intelligence`) | Yes, five live feeds |
| Quick executive summary with low-stock alert | Advanced Reports → Executive Summary | Yes |
| Margin by service, technician, or customer | Profit Analysis | Illustrative until wired |
| Most valuable customers and churn risk | Customer LTV Analysis | Illustrative until wired |
| Busiest hours and technician load | Business Heat Maps | Illustrative until wired |
| Glanceable headline KPIs | BI Dashboard | Illustrative until wired |
| A cut no fixed screen offers, exported to PDF or Excel | Custom Reports | Yes, with real export |

Rule communicated to customers: start with Reports and Advanced Reports for actionable financials; use Business Intelligence for the richest live view; confirm figures from the illustrative screens against live reports before deciding.

## Data flow (logical)

```
Application (Postgres, scoped by garageId)  PostHog events  CRM  Finance  Support
                     |
              Ingest / ELT (in-house jobs in year one)
                     |
              Warehouse (Postgres read replica -> BigQuery/Snowflake later)
                     |
              dbt models -> mart_revenue, mart_activation, mart_health
                     |
        Metabase boards (company)      Reverse-ETL to ops tools
```

In-product dashboards read directly from operational tables through the API, not from the warehouse, so tenants always see current data.

## Operating cadence

| Ritual | Audience | When |
|---|---|---|
| Weekly business KPIs | Founder and leads | Monday morning |
| Monthly P&L and dashboard | Founder and investors | Within 10 business days of month end |
| Quarterly board pack | Board (once in place) | Within 20 business days of quarter end |
| Per-tenant health pack | CSMs | Continuous |
| Feature usage cohorts | Product | Weekly |
| Engineering SLO report | Tech Lead | Weekly |
| Sales pipeline and forecast | Sales | Weekly, forecast Friday |

## Trust and governance

- Every dashboard names an owner and a definition link.
- Data dictionary in dbt docs; field-level lineage from source to widget.
- Sensitive fields tagged (PII, payment, regulated) and access is role-based and audited, with a quarterly access review.
- Retention follows PDPL and ZATCA rules: five-year invoice archive in product, ten-year signed XML in cold storage.
- Illustrative screens carry an on-screen label until wired.

## Roadmap

| Phase | Scope |
|---|---|
| 1 Basic reporting | Templates, PDF and Excel export, manual generation (shipped) |
| 2 Custom reports | Builder UI, dynamic query, saved reports (shipped) |
| 3 Scheduling | Cron schedules, automated generation, email distribution (shipped) |
| 4 Advanced | Interactive dashboards, drill-down, sharing permissions, API access |
| Later | Wire Profit Analysis, Customer LTV, Heat Maps, and BI Dashboard to live feeds; multi-branch consolidated dashboard for chain tier |

## Open items

- Confirm which illustrative screens are wired in the current release; the user manual and FAQ list four as sample-only `[to confirm]`.
- Decide the warehouse (BigQuery vs Snowflake) at the 400-tenant review point.
- Assign a named owner to each company board.
