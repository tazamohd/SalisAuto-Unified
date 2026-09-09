# Data and Analytics Strategy

| | |
|---|---|
| **Audience** | Founder and leadership, analytics lead, Tech Lead, product and customer success managers, investors reading the KPI pack |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_report_catalogue.md`, `03_product_analytics_and_experimentation.md`, `../15_Command_Center_and_Dashboards/`, `../09_Security_Compliance_and_Governance/` |

## Summary

This document is the company-side analytics plan for SALIS AUTO: what gets measured, for whom, on what stack, and under what rules. It fixes a single north-star metric, a metric tree beneath it, a cheap and credible Year 1 data stack built on the existing PostgreSQL platform, a structured tracking plan, governance and PDPL controls, and the reporting cadence from the Monday KPI dashboard to the quarterly board pack. In-product reporting for garages is described separately in the report catalogue.

## 1. Principles

1. Define the metric before the chart.
2. Telemetry is a first-class engineering deliverable, not an afterthought.
3. Self-serve over heroics: analysts unblock teams rather than becoming the bottleneck.
4. Privacy and PDPL govern every event captured.
5. Measure outcomes, not vanity.

## 2. Audiences and the decisions they make

| Audience | Decisions enabled | Primary surface |
|---|---|---|
| Founder | Strategy, fundraising, hiring | Weekly KPI dashboard |
| Product | Roadmap prioritisation, keep or kill | Feature usage cohorts |
| Engineering | Reliability, performance | Service SLOs and error budgets |
| Sales | Pipeline coverage, conversion | CRM dashboards |
| Marketing | Channel ROI, content performance | Marketing attribution |
| Customer Success | Health, activation, expansion | Account health dashboard |
| Garage owner (tenant) | Run the garage | In-product reporting (see `02_report_catalogue.md`) |

## 3. Logical data architecture

| Layer | Year 1 choice | Year 2 review |
|---|---|---|
| Sources | Application PostgreSQL, product events, CRM, marketing platforms, finance system, support tool | Same |
| Ingest | Custom PostgreSQL to warehouse jobs | Managed ELT connector |
| Warehouse | PostgreSQL read replica (dbt on Postgres) | BigQuery or Snowflake |
| Transform | dbt, producing marts for revenue, activation and account health | dbt |
| Reverse ETL | Lightweight in-house sync into operations tooling | Hosted reverse-ETL tool |
| BI | Metabase | Lightdash if the stack stays dbt-centric |
| Product analytics | Self-hosted PostHog | Reassess against Mixpanel or Amplitude |

Rule: run the cheapest credible stack against Postgres until the platform reaches roughly 400 tenants, then revisit the warehouse decision.

## 4. Metric tree

North-star: **weekly active garages issuing ZATCA-cleared invoices**. It captures product success (active use) and compliance value (the moat) in one number.

| Layer | Metrics |
|---|---|
| Strategic | Paying tenants, ARR, NRR and GRR, CAC, LTV, payback, activation rate, NPS |
| Product | Job cards per tenant per week, invoices per tenant per week, customers per tenant, customer-portal views per completed job, create-to-completion time, share of multi-user tenants |
| Engineering | Availability per service, P50 and P95 latency per endpoint, error rate, ZATCA clearance success rate, DORA metrics (deployment frequency, change failure rate, lead time, MTTR) |
| Customer | CSAT and NPS, first-response and resolution times, ticket density per tenant, health-score band distribution |
| Financial | MRR and ARR, gross margin, CAC payback, burn and runway |

Performance targets from the product fact sheet anchor the engineering layer: API average under 200 ms with 95th percentile under 500 ms, initial load under 3 s, uptime 99.5% or better.

## 5. Tracking plan structure

- Identify users with stable IDs and the tenant as a group property.
- Event names are past-tense verbs: `invoice_issued`, `job_card_created`.
- Every event carries tenant ID, user ID, surface and version.
- PII is never an event property; reference IDs are used instead.
- The plan lives in a versioned tracking-plan file in the repository and is reviewed at sprint planning.

## 6. Governance

| Control | Practice |
|---|---|
| Data dictionary | Generated dbt documentation in the warehouse |
| Lineage | Field-level from source to dashboard |
| Sensitive-data tagging | PII, payment, regulated |
| Access | Role-based, audited, reviewed quarterly |
| Retention | Per PDPL and ZATCA policy (5-year tenant invoice archival in product, 10-year corporate retention) |

## 7. PDPL rules for analytics

- No personal data in product analytics events unless required and lawful.
- Customer phone, email and name stay in the core database, never in the events tool.
- IP addresses are anonymised to the /24 block before storage.
- Data-subject erasure cascades to the analytics warehouse.
- The consent log is persisted.

## 8. Reporting cadence

| Report | Audience | Cadence |
|---|---|---|
| Weekly business KPIs | Founder and leads | Monday morning |
| Monthly P&L and dashboard | Founder and investors | Within 10 business days of month end |
| Quarterly board pack | Board | Within 20 business days of quarter end |
| Per-tenant health pack | Customer success managers | Continuous |
| Per-feature usage cohorts | Product | Weekly |
| Engineering SLO report | Tech Lead | Weekly |
| Marketing attribution | Marketing | Weekly |
| Sales pipeline | Sales | Weekly, forecast on Friday |

Founder weekly dashboard layout:

1. Top row: ARR, paying tenants, weekly invoices issued, NPS.
2. Trend row (52 weeks): ARR, tenants, NPS, cash runway.
3. Acquisition: pipeline, new logos, CAC, payback.
4. Activation: share of new tenants activated by day 14 and day 30.
5. Retention: GRR, NRR, churn-risk count.
6. Engineering: availability, ZATCA success rate, Sev-1 count.
7. People: open roles, time to hire.

## 9. Later AI and ML uses

Only after baseline analytics are stable and after Year 1: auto-suggested job estimates from VIN and symptoms, anomaly detection on tenant usage as a churn signal, multi-branch parts demand forecasting, and churn likelihood scoring for customer success prioritisation.

## 10. KPIs for the analytics function itself

| KPI | Target |
|---|---|
| Time from feature ship to tracking live | Under 1 day |
| Features with tracking on launch | 100% |
| Data quality issues per quarter | Fewer than 5 |
| Dashboard load time (P95) | Under 5 s |
| Analytics ticket median resolution | Under 3 days |

## Open items

- Decide the Year 2 warehouse (BigQuery or Snowflake) once tenant count approaches 400 `[to confirm]`.
- Confirm that the tracking-plan file exists in the current repository and is wired to release checks `[to confirm]`.
- Agree the health-score band definitions with customer success.
- Confirm the finance system that feeds the monthly P&L.
