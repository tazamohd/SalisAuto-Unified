# Stage M Checklist — Performance and Optimization

| | |
|---|---|
| **Audience** | Founder/CEO, Product Manager, Tech Lead, Head of Operations |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_stage_worksheet.md`, `../C Strategic Planning/01_stage_checklist.md`, `../../Complete_Project_Business_Development/13_Performance_Monitoring_and_Analysis`, `../../24_Analytics_Data_and_Reports` |

## Summary
The measurement gate checks that every decision-maker has a defined metric before a chart is built, that telemetry is an engineering deliverable, that product experiments have a hypothesis and stopping rule, and that PDPL governs every event captured. It is the stage that turns "we think it is working" into "here is the cohort".

## Entry criteria
- Stage L has produced at least one activated cohort.
- Stage C OKRs name the key results that need dashboards.
- A data owner is named, even if part-time.

## Deliverables checklist

| # | Deliverable | Owner role | Exit criteria | Evidence required | Gate | Status |
|---|---|---|---|---|---|---|
| M1 | Analytics principles | Founder/CEO | Five or fewer; includes "define the metric before the chart" and PDPL | Principles page | Gate | |
| M2 | Audience-to-decision map | Head of Operations | Each audience lists the decisions enabled and its primary surface | Map table | Gate | |
| M3 | Data architecture | Tech Lead | Sources, ingest, warehouse, transform, BI, reverse-ETL named with a year-one minimum stack | Architecture diagram | Gate | |
| M4 | North-star metric | Founder/CEO | One metric that captures product use and the moat | Definition with formula | Gate | |
| M5 | Metric catalogue | Product Manager | Strategic, product, engineering, customer, financial families with owners | Catalogue | Gate | |
| M6 | Event taxonomy and tracking plan | Product Manager | Naming rules; required properties; no PII; versioned plan reviewed at sprint planning | Tracking plan file | Gate | |
| M7 | Cohort definitions | Product Manager | Acquisition, activation, plan, geography, use-case, behaviour cohorts | Cohort page | | |
| M8 | Experimentation framework | Product Manager | Hypothesis format, primary metric ex ante, power calculation, stopping rules, minimum runtime | Framework page | Gate | |
| M9 | Rollout ramp | Tech Lead | Canary percentages and hold times; rollback trigger | Ramp table | Gate | |
| M10 | Dashboards | Head of Operations | Founder weekly KPI, product usage, engineering SLOs, CS health, sales pipeline | Dashboard links | Gate | |
| M11 | Reporting cadence | Head of Operations | Weekly product readout, monthly funnel, quarterly retention, annual insights | Calendar | Gate | |
| M12 | Performance budgets | Tech Lead | Latency, availability, and error targets per surface with regression flags in CI | Budget table | | |

## Exit gate
All Gate rows Done and the north-star metric (M4) is visible on the founder dashboard with at least four weeks of history.

## Sign-off

| Role | Name | Date | Decision |
|---|---|---|---|
| Founder/CEO | | | Approve / Revise |
| Product Manager | | | |
| Tech Lead | | | |

## Worked example: how SALIS AUTO passed this gate

| Row | What SALIS AUTO recorded |
|---|---|
| M1 | Define the metric before the chart; telemetry is a first-class deliverable; self-serve over heroics; PDPL governs every event; measure outcomes not vanity |
| M3 | Sources: application Postgres, product events, CRM, marketing, finance, support. Ingest via ELT; warehouse to decide (Postgres until year two); dbt transforms into revenue, activation, and health marts; BI via a lightweight tool; reverse-ETL into ops tooling |
| M4 | Weekly active garages issuing ZATCA-cleared invoices |
| M5 | Strategic: paying tenants, ARR, NRR/GRR, CAC/LTV/payback, activation, NPS. Product: job cards and invoices per tenant per week, portal views per completed job, time to completion, multi-user share. Engineering: availability, P50/P95 latency, error rate, ZATCA clearance success, DORA metrics |
| M6 | Past-tense verbs (job_card_created); consistent tenant, user, surface, version properties; group properties per tenant; no PII |
| M8 | "If we change X, we expect Y because Z"; 14-day minimum unless unambiguous; significant positive ships, negative stays off, inconclusive extends or kills |
| M9 | Canary 10% for 24 hours, 25% for 48 hours, 50% for 48 hours, then 100% with monitoring |
| M12 | Initial load under 3 s; API under 200 ms average with 95th percentile under 500 ms; 99.5%+ uptime; page load under 2 s measured in QA |

## Common failure modes
- Dashboards built from whatever events happen to exist, so the north star cannot be computed.
- Experiments stopped early when the first day looks good.
- Event payloads carry customer names or phone numbers, breaching PDPL.

## Open items
- Warehouse and BI tool actually adopted `[to confirm]`.
- Confirm whether the product-analytics tracking plan file exists in the code base at the stated path.
