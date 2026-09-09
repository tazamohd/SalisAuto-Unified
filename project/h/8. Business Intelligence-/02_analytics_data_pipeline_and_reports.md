# Analytics Data Pipeline and Reports

| | |
|---|---|
| **Audience** | Data analysts, product managers, engineering leads, finance managers, compliance officers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_bi_dashboards_and_kpis.md`, `../3. Advanced Functionalities/03_reporting_and_custom_reports.md`, `../7. Security and Data Privacy/02_pdpl_and_data_privacy_practices.md`, `../9. Customization and Integration/02_integrations_and_api.md` |

## Summary

Behind every dashboard is a pipeline. This document describes two: the in-product pipeline that turns a tenant's operational tables into reports, and the company pipeline that turns product events and business systems into the metrics SALIS AUTO runs on. It covers the logical architecture, the metric definitions, event tracking rules, governance, reporting cadence, experimentation discipline, and how scheduled reports are distributed.

## Principles

1. Define the metric before the chart.
2. Telemetry is a first-class engineering deliverable, not an afterthought.
3. Self-serve over heroics; analysts unblock teams rather than becoming bottlenecks.
4. Privacy and PDPL govern every event captured.
5. Measure outcomes, not vanity.

## In-product pipeline for tenants

| Stage | Component |
|---|---|
| Source | Operational PostgreSQL tables: customers, vehicles, job cards, invoices, payments, inventory, appointments |
| Query | Report definitions stored per tenant; a query builder assembles selects with filters, group-by, and aggregations |
| Live analytics feeds | Profitable services, peak hours, technician utilisation, acquisition cost, lifetime value |
| Export | PDF, Excel, CSV |
| Distribution | Hourly scheduler emails due reports and logs history |

Every query is scoped by `garageId`, so a report can never leak another tenant's rows. Report history records who generated what, when, with which parameters, and whether it succeeded.

## Company pipeline

The analytics plan sets a logical architecture that starts cheap and grows.

| Stage | Year 1 choice | Year 2 review |
|---|---|---|
| Sources | Application database, product analytics events, CRM, marketing platforms, finance system, support tool | Same |
| Product analytics | Self-hosted PostHog | Reassess against Mixpanel or Amplitude |
| Ingest | Custom database-to-warehouse jobs | Airbyte or a light Fivetran |
| Warehouse | Postgres read replica | BigQuery or Snowflake, revisit at 400 tenants |
| Transformation | dbt | dbt |
| BI | Metabase | Lightdash if dbt-centric |
| Reverse ETL | Lightweight in-house | Hightouch or Census |

Modelled marts cover revenue, activation, and account health, and reverse ETL pushes health scores into customer success tooling. Field-level lineage runs from source to dashboard, and a data dictionary lives with the transformation code.

## Metric definitions

| Group | Metrics |
|---|---|
| North star | Weekly active garages issuing ZATCA-cleared invoices |
| Strategic | Paying tenants, ARR, net and gross revenue retention, CAC, LTV, payback, activation rate, NPS |
| Product | Job cards and invoices per tenant per week, customers per tenant, portal views per completed job, create-to-complete time, share of multi-user tenants |
| Engineering | Availability per service, P50 and P95 latency per endpoint, error rate, ZATCA clearance success rate, DORA metrics |
| Customer | CSAT, NPS, first-response and resolution times, ticket density, health-score bands |
| Financial | MRR, ARR, gross margin, CAC payback, burn and runway |

## Event tracking rules

- Identify users with stable IDs and the tenant as a group.
- Name events as past-tense verbs, for example invoice_issued or job_card_created.
- Every event carries tenant, user, surface, and version properties.
- Never put personal data in an event; reference IDs instead.
- The tracking plan is a versioned file reviewed at sprint planning, with deprecation discipline.
- Tracking-plan coverage at release is targeted at 100%.

## Data governance and PDPL

| Control | Practice |
|---|---|
| Sensitive-data tagging | PII, payment, and regulated fields tagged in the warehouse |
| Access | Role-based and audited, with a quarterly access review |
| Retention | Per policy under PDPL and ZATCA |
| Personal data | Name, phone, and email stay in the core database and never enter product analytics |
| IP addresses | Anonymised to the /24 before storage |
| Erasure | Cascades from the core database to the analytics warehouse |
| Consent | Consent log persisted; experiment subjects consented via terms; no special-category data as variables |

## Reporting cadence

| Report | Audience | Cadence |
|---|---|---|
| Weekly business KPIs | Founder and leads | Monday morning |
| Monthly P&L and dashboard | Founder and investors | Within 10 business days of month end |
| Quarterly board pack | Board | Within 20 business days of quarter end |
| Per-tenant health pack | Customer success | Continuous |
| Feature usage cohorts | Product | Weekly |
| Engineering SLO report | Tech lead | Weekly |
| Marketing attribution | Marketing | Weekly |
| Sales pipeline | Sales | Weekly, forecast on Friday |

## Experimentation discipline

The product analytics framework treats experiments as a way to answer questions, not replace judgement. Each experiment states a hypothesis in the form "if we change X, we expect Y because Z", a primary metric fixed in advance, secondary metrics, sample size and power, stopping rules, and a minimum window of about 14 days unless the effect is unambiguous. Decision rules: ship on a significant, material positive; keep off on a significant negative; extend, redesign, or kill on inconclusive; investigate surprising secondary regressions before shipping. Roll-outs step through 10% for 24 hours, 25% for 48 hours, 50% for 48 hours, then 100% with monitoring and rollback on alert. Pricing experiments are quasi-experimental by geography, time window, or new customers only; existing customers are never price-tested without notice.

Cohorts are cut by acquisition month, activation month, plan, geography, use case (single bay, multi-bay, multi-branch, fleet partner), and behaviour. Funnels track owner activation, service-advisor adoption, customer-portal usage, mobile PWA adoption, and ZATCA invoicing volume per tenant.

## Scheduled report distribution for tenants

1. Build or pick a report in Custom Reports.
2. Attach a schedule: daily, weekly, monthly, or quarterly cron.
3. Add recipients and choose PDF, Excel, or CSV.
4. The scheduler checks hourly, generates and emails due reports, advances the next run, and logs the result.
5. Review report history for failures; a failed run records the error and does not silently skip.

## Later AI opportunities

The analytics plan lists opportunities that ship only after baseline analytics are stable: auto-suggested job estimates from VIN and symptoms, anomaly detection on tenant usage as a churn signal, multi-branch parts demand forecasting, and churn likelihood for customer success prioritisation. Several already exist in the AI feature set described in Chapter 4; the plan describes the sequencing at planning time.

## Open items

- Whether the warehouse has moved off the Postgres read replica `[to confirm]`.
- Current experiment count per quarter against the target of six or more `[to confirm]`.
- Whether tenant report history is surfaced in the UI or only in the database `[to confirm]`.
