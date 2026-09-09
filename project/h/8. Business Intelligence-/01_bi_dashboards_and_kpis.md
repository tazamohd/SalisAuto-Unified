# BI Dashboards and KPIs

| | |
|---|---|
| **Audience** | Business owners, general and branch managers, finance managers, data analysts |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_analytics_data_pipeline_and_reports.md`, `../3. Advanced Functionalities/03_reporting_and_custom_reports.md`, `../4. Emerging Technologies/01_ai_and_machine_learning.md`, `../2. Core Functionalities/04_invoicing_payments_and_accounting.md` |

## Summary

Dashboards answer the questions an owner asks every morning: how much did we earn, where is the profit, who is busy, which customers matter, and when are we full. This document describes the role dashboards, the eight analytics screens and the question each answers, the KPI framework the platform tracks against targets, the predictive models that look ahead, and the rule for telling live figures from illustrative ones.

## Role dashboards

Every user lands on a dashboard shaped by their role and plan.

| Role | Dashboard focus |
|---|---|
| Owner and general manager | Today's revenue, open jobs, technician utilisation, outstanding invoices, alerts |
| Service advisor | Today's bookings, in-progress and blocked jobs, estimates awaiting approval |
| Accountant | Invoices issued, cleared with ZATCA, pending, AR aging |
| Parts manager | Low stock, out of stock, open purchase orders |
| HR manager | Headcount, pending leave, compliance alerts |
| Multi-branch owner | Consolidated view across garages with branch comparison |

The KPI Dashboard at `/kpi-dashboard` and the Service Bay Monitor at `/service-bay-dashboard` sit in the Dashboard and Overview group for everyone.

## The eight analytics screens

The Analytics and Business Intelligence group is restricted to ADMIN, MANAGER, and ACCOUNTANT roles.

| Screen | Route | Question it answers |
|---|---|---|
| Business Intelligence | `/business-intelligence` | Where do profit, demand, and staff capacity actually come from, per garage and date range |
| BI Dashboard | `/business-intelligence-dashboard` | What are the headline KPIs this period, and can I save a report |
| Profit Analysis | `/profit-analysis` | Which services, technicians, and customers make the most margin |
| Customer LTV Analysis | `/customer-ltv-analysis` | Which customers are worth most and which are about to leave |
| Business Heat Maps | `/business-heat-maps` | When are we busiest and how well is capacity used |
| Reports | `/reports` | The core operational report set with live numbers |
| Advanced Reports | `/advanced-reports` | Tabular detail plus an executive summary |
| Custom Reports | `/custom-reports` | Build my own cut and export it |

Business Intelligence pulls five live feeds: profitable services, peak hours, technician utilisation, customer acquisition cost, and customer lifetime value. Its header shows average lifetime value, acquisition cost, peak hour, and peak day, followed by profit by service, hourly and daily distribution with appointments and revenue on two axes, technician utilisation, acquisition sources, and the top five customers.

Profit Analysis shows total revenue, costs, net profit, and margin with a trend line and four tabs: by service type, by technician, by customer, and cost breakdown into labour, parts, overhead, and other. Customer LTV Analysis segments customers into high, medium, low, and new, and its At Risk tab lists churn probability with a recommended action and a Take Action button; the manual suggests using it as a weekly call list. Business Heat Maps show an hour-by-day grid shaded from Low (0 to 7 appointments) through Medium (8 to 15) and High (16 to 22) to Peak (23 or more), service demand share, and a technician-by-day utilisation grid with an optimal range of 75 to 90%.

## Live versus illustrative data

The user manual states that Business Intelligence, Reports, and Advanced Reports read live figures from the database, while the BI Dashboard, Profit Analysis, Customer LTV Analysis, and Business Heat Maps currently display representative sample figures to show layout and structure until a deployment confirms live wiring. The rule of thumb: for real financial numbers, start with Reports and Advanced Reports; use Business Intelligence for the richest live cross-section; use the other four for the shape of a metric and confirm before acting.

## The KPI framework

The reporting brief groups KPIs into five categories, each with target values.

| Category | Example KPIs |
|---|---|
| Adoption | User activation, feature usage |
| Operational | Jobs per day, throughput, bay and technician utilisation |
| Satisfaction | CSAT, NPS, review scores |
| Financial | Revenue, margins, collection rate |
| Platform Health | Uptime, latency, error rate |

Targets that appear elsewhere in the source library and belong on a garage's KPI board:

| KPI | Reference target |
|---|---|
| Technician utilisation | 75 to 90% optimal band |
| Scheduling conflicts | 40% fewer than before adoption |
| No-shows | 60% fewer with automated reminders |
| Bay utilisation | 15% higher |
| Initial page load | Under 3 seconds |
| API response | Under 200 ms average; 95th percentile under 500 ms |
| Uptime | 99.5%, 99.9%, or 99.95% by tier |

## Predictive analytics

Neural Network Prediction and the analytics models forecast five things: revenue over 30 and 90 days, customer churn, parts demand with seasonality, capacity-planning staffing, and component-failure probability by vehicle model. Outputs are time series with confidence intervals, feature-importance explanations, and prediction-accuracy tracking so a manager can see how well last quarter's forecast held. These models require the PRO plan.

## Company-level KPI dashboard

For SALIS AUTO as a business, the analytics plan lays out a weekly founder dashboard: annual recurring revenue, paying tenants, weekly invoices issued, and NPS on the top row; 52-week trends and cash runway; acquisition (pipeline, new logos, acquisition cost, payback); activation by day 14 and day 30; retention (gross and net revenue retention, churn-risk count); engineering (availability, ZATCA clearance success rate, Sev-1 count); and people (open roles, time to hire). The north-star metric is weekly active garages issuing ZATCA-cleared invoices, because it captures product use and compliance value together.

## Reading a dashboard well

1. Set the garage and date range first; every chart refreshes on those filters.
2. Compare margin, not just revenue; heavy repair is often high revenue and low margin while diagnostics leads on margin.
3. Read utilisation against the 75 to 90% band; above it quality suffers, below it capacity is wasted.
4. Work the At Risk list weekly and log the action taken.
5. Cross-check any sample-data screen against Reports before a financial decision.

## Open items

- Which screens have been confirmed as live-wired in the current production build `[to confirm]`.
- Published numeric targets per KPI category for tenants `[to confirm]`.
