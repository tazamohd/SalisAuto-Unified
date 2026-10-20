# Operational KPI Dashboard Design: Tier-1/2/3 Metric Drill-Down

## Executive Summary

SalisAuto runs at the intersection of physical operations (workshop bays), digital operations (SLIS-GMS), customer service and finance. The number of countable things explodes: bay utilisation, technician productivity, first-time-right rate, NPS, days sales outstanding, parts fill rate, andon signals, energy consumption. A dashboard that shows all of them shows nothing. This document specifies the SalisAuto operational KPI architecture: the three-tier model (Tier 1 — operator, Tier 2 — manager, Tier 3 — executive), with metric drill-down between them; the design principles (one screen per role, freshness honest, definitions controlled); the technology stack (warehouse, semantic layer, dashboard); and the governance rituals that keep numbers trustworthy.

## Table of Contents

1. The Tier 1/2/3 Model
2. The North-Star Metric and Supporting Metrics
3. Tier 1: Operator Dashboards
4. Tier 2: Manager Dashboards
5. Tier 3: Executive Dashboards
6. Definition Control and the Semantic Layer
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Tier 1/2/3 Model

A useful dashboard exists in service of a decision. Different roles make different decisions; therefore different roles need different dashboards. SalisAuto uses three tiers:

| Tier | Role | Decision horizon | Refresh |
|---|---|---|---|
| Tier 1 | Operator (technician, advisor, parts staff) | Now to end-of-shift | Real-time |
| Tier 2 | Manager (workshop, regional) | Day to week | Hourly to daily |
| Tier 3 | Executive (CXO, board) | Week to quarter | Weekly |

The tiers are **linked by drill-down**. A Tier-3 number — say, "Western Region NPS = 62" — can be drilled into the Tier-2 view of "NPS by workshop" → "NPS by service category at Jeddah Marina" → "individual surveys", which is Tier-1 territory.

This model has profound consequences:

- A Tier-3 KPI cannot exist in isolation; it must be decomposable.
- Two different Tier-3 KPIs must not yield different totals when summed (numbers must reconcile).
- Tier 1 dashboards must align to the operator's immediate task.

## 2. The North-Star Metric and Supporting Metrics

SalisAuto's North Star is **Customer-Approved Job Quality (CAJQ)**:

> Percentage of jobs that close with (a) customer approval recorded, (b) zero come-back within 30 days, (c) NPS ≥ 8.

Why this metric:

- It is the customer's experience of us.
- It links to revenue (come-backs are costly), to operations (first-time-right), and to brand (NPS).
- It can be decomposed cleanly: a denominator (closed jobs) and three numerator conditions.

Supporting metrics (Tier 2 / 3) are organised around four "houses":

```
                  CAJQ (North Star)
                  /     |     \      \
            People  Process  Customer  Finance
              |        |        |         |
         Engagement  FTR%     NPS      Gross margin
         Cert. cov.  Cycle    On-time   DSO
         Safety     Andon    Repeat    Inventory turn
```

Within each house, 4-6 Tier-2 metrics are tracked; each Tier-2 has 3-5 Tier-1 underlying.

## 3. Tier 1: Operator Dashboards

Operator dashboards live where the operator works:

### Technician (bay tablet)

- Current RTO progress (% complete by step).
- Time vs standard time (green / yellow / red gauge).
- Next-step instructions.
- Andon button.
- Parts available status.

### Service advisor (desk monitor)

- Customer queue with status.
- RTOs by stage.
- Open quotes awaiting customer approval.
- Today's revenue vs plan.
- Outbound messages awaiting reply.

### Parts staff (counter monitor)

- Open part requests by bay.
- Stockouts.
- Inbound expected today.
- Cycle-count tasks.

### Workshop reception kiosk

- Customer arrivals expected.
- Vehicles ready for pickup.
- Queue length and current wait estimate.

The Tier-1 view shows numbers but more often shows *work to do*. "Three RTOs awaiting your QA sign-off" is more actionable than "QA pass rate = 92%".

## 4. Tier 2: Manager Dashboards

### Workshop manager — daily

A single screen at the supervisor desk:

| Block | Metric | Visualisation |
|---|---|---|
| Capacity | Bay utilisation today | Bay-by-bay timeline |
| Quality | First-time-right (today) | Gauge |
| Customer | NPS rolling 7-day | Sparkline |
| Andon | Signals today + Pareto | Bar |
| Parts | Stockouts that hurt today | List |
| People | On-shift, absences | Heads |
| Revenue | Closed today vs plan | Bar |

The screen is designed for a 30-second look every 2 hours. No drill-down inside the screen — drill-down is on the manager's laptop.

### Regional manager — weekly

Compare workshops on the same metrics; rank; identify outliers. Targets per workshop are derived from a transparent benchmarking formula (size, age, region) — not arbitrary.

### Functional managers

Parts manager, training manager, IT manager each have a Tier-2 dashboard scoped to their domain — e.g., parts manager tracks fill rate, inventory turn, dead-stock, demand-forecast accuracy.

## 5. Tier 3: Executive Dashboards

The CEO dashboard fits on one page (or one screen) and shows ~12 numbers. The board pack adds context.

### CEO weekly

- CAJQ (North Star) trend.
- Revenue WTD vs plan; gross margin.
- NPS by region.
- Workshop network status (open / impaired / closed).
- Major incidents this week.
- People: hires, departures, safety.
- Cash position / runway.

### Functional Cxx dashboards

Each functional executive has a Tier-3 dashboard scoped to their function (COO operations, CFO finance, CTO platform health, CCO commercial pipeline).

### Board pack (quarterly)

A separate document, not a dashboard, drawing on these dashboards for evidence. See `theme_17_founder_executive/20_quarterly_board_meeting_design.md`.

```
   Tier 3 (CEO)  ---> CAJQ, NPS, revenue, runway
       |
   Tier 2 (Mgr)  ---> Workshop drill-down
       |
   Tier 1 (Op)   ---> Bay / advisor / parts view
```

## 6. Definition Control and the Semantic Layer

The bug that destroys dashboards is **drift in definitions**: two reports show "active workshops" but one excludes those in setup. The solution is a single semantic layer.

### Architecture

```
   [Operational sources: SLIS-GMS, finance, HR, telematics]
                            |
                    [ELT pipelines]
                            |
                  [Warehouse: snowflake/bigquery]
                            |
              [dbt models — versioned, tested]
                            |
                  [Semantic layer (Cube / LookML)]
                            |
              [Dashboards (Looker / Metabase / Tableau)]
```

### Governance

- Every metric has a written definition in a metric catalog.
- Definition changes require a metric review board approval; previous version is archived; dashboards versioned.
- Tier 3 metrics are reviewed quarterly; Tier 2 monthly; Tier 1 as needed.

### Trust

- Each dashboard widget shows the freshness ("Updated 14 minutes ago") and the source.
- Each metric has an owner — a named person.
- Drill from any number to row-level data (with permissions) is enabled by default.

### Quality checks

- dbt tests run on every load; failures alert the data team.
- Snapshots compare period-over-period — large unexplained shifts surface.
- Manual reconciliation of finance numbers to general ledger weekly.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Morning standup at Jeddah Marina.** The workshop manager opens the Tier-2 dashboard at 08:00. Yesterday's CAJQ was 82% vs target 88%. Drill into the misses: 3 come-backs, two on a specific gearbox repair done by Tech-7 (Silver). Action: Master tech to ride along on Tech-7's next two gearbox jobs. Future come-backs prevented.

**Use case 2 — CEO weekly review.** CEO sees NPS dropped 4 points in Eastern Region. Drill into Tier-2 — Dammam Industrial workshop is the cause. Drill into Tier-1 — the survey verbatims show comments about waiting time. Cross-reference with capacity: parts fill rate dropped. Action: parts manager + Dammam manager called.

**Use case 3 — Board pack preparation.** Q2 board pack draws CAJQ, revenue, NPS and runway from the same warehouse. CFO and COO numbers reconcile because they share the semantic layer. No "your dashboard vs my dashboard" debate.

### Related topics

- `16_andon_visual_management.md` — Andon signals feed Tier-1 and aggregate to Tier 2.
- `18_standard_work_documentation.md` — Standard work makes metrics meaningful.
- `20_capacity_planning_workshop.md` — Capacity metrics inform Tier-2/3.
- `theme_17_founder_executive/20_quarterly_board_meeting_design.md` — Board pack uses these dashboards.

### Sources

- Wheeler, *Understanding Variation*.
- Kahn et al., *Lean Analytics*.
- *The Information* on Looker / Cube / dbt practices.
- SalisAuto Metric Catalog v1.6.

### Audiences

- Operations leadership
- Finance team
- Data engineering and analytics team
- Workshop managers
- Executive team
