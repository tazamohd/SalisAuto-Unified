# 16 — Data & Analytics Plan

## 1. Analytics principles

1. Define the metric before the chart.
2. Telemetry is a first-class engineering deliverable, not an afterthought.
3. Self-serve over heroics — analysts unblock teams, not become bottlenecks.
4. Privacy and PDPL govern every event we capture.
5. We measure outcomes, not vanity.

## 2. Audience and use cases

| Audience | Decisions enabled | Primary surface |
|---|---|---|
| Founder | Strategic, fundraising, hiring | Weekly KPI dashboard |
| Product | Roadmap prioritisation, kill/keep | Feature usage cohorts |
| Engineering | Reliability, performance | Service SLOs + error budgets |
| Sales | Pipeline coverage, conversion | CRM dashboards |
| Marketing | Channel ROI, content performance | Marketing attribution |
| Customer Success | Health, activation, expansion | Account health dashboard |
| Customer (tenant owner) | Run the garage | In-product reporting |

## 3. Data architecture (logical)

```
Source systems
  - Application (Postgres)
  - PostHog (product events)
  - CRM (sales)
  - Marketing platforms
  - Finance system
  - Support tool
        |
        v
Ingest (Airbyte / Fivetran-lite or in-house ELT)
        |
        v
Warehouse (BigQuery or Snowflake — to decide; could be Postgres until Y2)
        |
        v
Transform (dbt)
        |
        +--> Modeled marts (mart_revenue, mart_activation, mart_health)
        |
        +--> Reverse-ETL (Customer.io / native sync) into ops tooling
        |
        v
BI (Metabase or Looker Studio early; Lightdash if dbt-centric)
        |
        v
Operating dashboards
```

For Y1 we may run dbt against Postgres + Metabase as the cheapest credible stack; revisit at 400 tenants.

## 4. Core metrics

### 4.1 North-star metric
**Weekly active garages issuing ZATCA-cleared invoices.** Captures product success (active use) + compliance value (the moat).

### 4.2 Strategic metrics
- Paying tenants
- ARR
- NRR / GRR
- CAC / LTV / payback
- Activation rate
- NPS

### 4.3 Product metrics
- Job cards / tenant / week
- Invoices / tenant / week
- Customers per tenant
- Customer-portal views per completed job
- Time-from-create to job-completion
- Multi-user-tenant share

### 4.4 Engineering metrics
- Availability per service
- P50/P95 latency per endpoint
- Error rate
- ZATCA clearance success rate
- Deployment frequency / change failure rate / lead time / MTTR (DORA)

### 4.5 Customer metrics
- CSAT / NPS
- First-response and resolution times
- Ticket density per tenant
- Health-score band distribution

### 4.6 Financial metrics
- MRR / ARR
- Gross margin
- CAC payback
- Burn / runway

## 5. Tracking plan structure

We already follow a structured tracking-plan workflow (see `_TOOLS/watcher/` and `product-tracking-skills` plugin). Standard event/property structure:

- Identify users with stable IDs + tenant_id as group
- Track verbs in past tense ("invoice_issued", "job_card_created")
- Properties always include: tenant_id, user_id, surface, version
- PII is never an event property; reference IDs instead
- Plan documented in `.telemetry/tracking-plan.yaml`

## 6. Data governance

- Data dictionary in the warehouse (dbt docs)
- Field-level lineage from source to dashboard
- Sensitive-data tagging (PII, payment, regulated)
- Access control: role-based, audited
- Data retention per policy (PDPL, ZATCA)
- Quarterly access review

## 7. Reporting cadence

| Report | Audience | Cadence |
|---|---|---|
| Weekly business KPIs | Founder + leads | Monday morning |
| Monthly P&L + dashboard | Founder + investors | Within 10 BD of month end |
| Quarterly board pack | Board (when in place) | Within 20 BD of quarter end |
| Per-tenant health pack | CSMs | Continuous |
| Per-feature usage cohorts | Product | Weekly |
| Engineering SLO report | Tech Lead | Weekly |
| Marketing attribution | Marketing | Weekly |
| Sales pipeline | Sales | Weekly (forecast Friday) |

## 8. In-product analytics (for customers)

- Owner dashboard: today's revenue, open jobs, technician utilisation
- Service-advisor dashboard: today's bookings, in-progress, blocked
- Accountant dashboard: invoices issued, cleared, pending, AR aging
- Multi-branch consolidated dashboard (Chain tier)
- Custom reports (Y2): saved queries, export to Excel/PDF/CSV
- Scheduled email reports (Y2)

## 9. Privacy and PDPL

- No personal data in product analytics events unless required + lawful
- Customer phone, email, name kept in core DB, not in PostHog
- IPs anonymized to /24 before storage
- Data subject erasure cascades to analytics warehouse
- Consent log persisted

## 10. AI / ML opportunities (later)

- Auto-suggest job estimates from VIN + symptoms
- Anomaly detection on tenant usage (potential churn signal)
- Parts demand forecasting (multi-branch)
- Customer churn likelihood (for CS prioritisation)

These ship only after baseline analytics are stable and after Y1.

## 11. Tooling decisions

| Need | Y1 pick | Y2 review |
|---|---|---|
| Product analytics | PostHog (self-hosted) | Reassess vs Mixpanel / Amplitude |
| BI | Metabase | Lightdash if dbt-centric |
| Warehouse | Postgres read replica (dbt-on-Postgres) | BigQuery or Snowflake |
| Transformations | dbt | dbt |
| Ingest | Custom Postgres -> warehouse jobs | Airbyte / Fivetran-lite |
| CDP / reverse-ETL | Lightweight in-house | Hightouch / Census |

## 12. KPI dashboard layout (Founder weekly)

- Top row: ARR, paying tenants, weekly invoices issued, NPS
- Trend row: ARR (52w), tenants (52w), NPS (52w), cash runway
- Acquisition: pipeline, new logos, CAC, payback
- Activation: % new tenants activated by day 14 / 30
- Retention: GRR, NRR, churn-risk count
- Engineering: availability, ZATCA success rate, Sev-1 count
- People: open roles, time-to-hire

## 13. Analytics KPIs (about analytics itself)

| KPI | Target |
|---|---|
| Time-from-feature-ship-to-tracking-live | < 1 day |
| % features with tracking on launch | 100% |
| Data quality issues per quarter | < 5 |
| Dashboard load time (P95) | < 5 s |
| Analytics ticket median resolution | < 3 days |
