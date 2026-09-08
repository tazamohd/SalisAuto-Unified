# Platform Scaling and Capacity

| | |
|---|---|
| **Audience** | Head of Engineering, SRE and DevOps, platform architects, finance partner on infrastructure budget |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_multi_branch_and_enterprise_scaling.md](01_multi_branch_and_enterprise_scaling.md), [../09_Operations_and_Infrastructure_Setup/](../09_Operations_and_Infrastructure_Setup/), [../13_Performance_Monitoring_and_Analysis/01_kpi_framework.md](../13_Performance_Monitoring_and_Analysis/01_kpi_framework.md), <../../Lettered_Project_Structure/N Scaling and Growth/> |

## Summary

A platform that handles 100 garages handles 1,000 only if its bottlenecks were quantified and removed in advance. This document records how SALIS AUTO keeps capacity ahead of customer growth: four load-test patterns run on a fixed cadence, a capacity model that turns test output into provisioning and cost decisions, auto-scaling rules that act inside the model's bounds, and game days that exercise the team above them. It closes with the four-phase move from founder-mode operations to platform engineering.

## Performance commitments

| Target | Value |
|---|---|
| Initial page load | Under 3 seconds |
| API latency | Under 200 ms average; 95th percentile under 500 ms |
| Uptime | 99.5% Basic, 99.9% Standard, 99.95% Premium SLA tiers; 99.7% recorded |
| Headroom | Stress-test breaking point at least 3x current production peak |
| Cloud unit cost per tenant | Under SAR 10 a month in Year 1, falling to under SAR 6 by Year 3 |

## The four load-test patterns

| Pattern | Question answered | Shape | Pass criteria | Cadence |
|---|---|---|---|---|
| Baseline | Does today's typical load run without regression? | Ramp to the 30-day average production request rate over 5 minutes, hold 30 minutes | p95 under SLO per endpoint family; error rate under 0.1%; no memory growth; database pool under 60% | Smoke on every merge to main; full run nightly on staging |
| Spike | What happens on a sudden burst? | Hold average 5 minutes, jump to 5x for 2 minutes, drop back and watch recovery | No crash; autoscaler fires within 60 seconds; p95 stays under 3x SLO; recovery within 3 minutes; no dropped requests at the edge | Weekly on staging |
| Stress | Where is the ceiling and how does it fail? | Ramp in 10% steps every 5 minutes until error rate passes 5% or p99 passes 10 seconds | Ceiling at least 3x production peak; graceful 503s rather than crashes; full recovery within 5 minutes | Monthly on staging |
| Soak | What only shows after hours? | Hold 1.5x average for 4 hours | Stable memory, file descriptors, connections and queue depth; no p95 drift | Monthly, overnight |

The patterns are complementary: baseline catches regression, spike catches burst handling, stress finds the ceiling, soak finds leaks. Tests are written in k6 (a Go runtime with JavaScript-style tests, native HTTP/2, WebSocket and browser support), with Locust as the Python alternative for data-heavy scenarios. A quarterly run targets a production-shaped canary. Load testing is not benchmarking and is not a substitute for observability; production traffic shape drives the tests, and the tests validate capacity decisions.

## The capacity model

The model is a spreadsheet mirrored on a dashboard. Inputs are demand drivers (garage count, users per garage, peak-hour multiplier, growth rate), per-request resource cost measured in load tests (CPU-seconds, memory per concurrent request, database connection-seconds), infrastructure units and unit prices. For each of the next 12 months it outputs projected peak request rate, required vCPU with headroom, database tier, cache size, egress and monthly cost. It is recalibrated monthly against actual usage.

The headroom margin is 3x: 1x is just enough, 2x absorbs typical spikes but leaves nothing for growth between provisioning decisions, 3x absorbs spikes and six months of growth at the current trajectory, and 4x or more is overspending. If a quarterly stress test shows the system breaking at 2.5x peak, a capacity intervention is scheduled.

Enterprise tenants receive a real, priced capacity reservation: a dedicated worker pool, a read replica sized for their working set, and a namespaced, quota-limited cache slot.

| Tier (capacity model, illustrative) | Cost per garage per month | Tier price | Gross margin |
|---|---|---|---|
| Starter | $4 | $29 | 86% |
| Professional | $14 | $99 | 86% |
| Enterprise | $80 | $499+ | 84%+ |

A tier whose margin slips below 80% triggers a pricing or efficiency review. These illustrative USD figures sit alongside the SAR pricing in the fact sheet (SAR 2,500 subscription in the mid-size ROI reference) and are not reconciled in the sources.

## Auto-scaling

The primary signal is request rate per task, a leading indicator the team controls, rather than CPU, which lags.

| Trigger | Condition | Action | Cooldown |
|---|---|---|---|
| Scale up, fast | Over 100 requests per second per task for 60 seconds | Add 2 tasks | 60 seconds |
| Scale up, steady | Over 80 per task for 5 minutes | Add 1 task | 5 minutes |
| Scale down | Under 30 per task for 15 minutes | Remove 1 task | 15 minutes |
| Queue | Job queue depth over 500 for 60 seconds | Add 2 worker tasks | 60 seconds |
| WebSocket | Over 800 active connections per task for 60 seconds | Add 1 WebSocket task | 60 seconds |

Predictive pre-warming covers known patterns: Saudi peak hours (10:00 to 13:00) are pre-warmed at 09:45, the Monday-morning peak on Sunday at 18:00, and the hour before any scheduled marketing campaign. The maximum fleet size is capped at 4x the stress-test peak; traffic beyond that is treated as a DDoS, runaway client or bug, and the on-call engineer is paged to decide whether to lift the cap.

More application tasks mean more database connections. PgBouncer in transaction-pooling mode multiplexes small per-task pools (5 connections each) onto a fixed database pool, and the autoscaler maximum is sized to keep application connections under 80% of PgBouncer capacity. Without it the database becomes the binding constraint.

## Game days and chaos

Load tests show how the system behaves; game days show how the team behaves. Quarterly half-day exercises trigger a controlled failure in staging and the on-call engineer responds from the runbook. The catalogue includes killing a random API task, blocking the primary database for 60 seconds, saturating Redis memory, injecting 500 ms latency into payment-gateway responses, disconnecting every WebSocket, and pausing the worker fleet for 5 minutes. Each exercise has a hypothesis and a success bound, and produces a report of gaps and dated follow-ups. Once a year a controlled exercise runs in production outside business hours with leadership approval and an abort criterion.

## From founder mode to platform engineering

| Phase | Window | Content |
|---|---|---|
| 1 Stabilise | Completed Q4 2025 | GitHub Actions deploys, structured logging, basic dashboards, two-engineer on-call, post-mortem template |
| 2 Standardise | Q1 to Q2 2026 (current) | Trunk-based development, automated test gates, blue-green deploy with one-click rollback, OpenTelemetry tracing, SLOs with error budgets, dashboards as code, Terraform for all environments, regular game days |
| 3 Scale | Q3 to Q4 2026 | Multi-region for Premium customers, automated canary analysis with rollback on SLO regression, monthly chaos programme, automated alert routing and escalation, IaC drift detection |
| 4 Optimise | 2027 onward | Separate platform-engineering team, self-service deployment for product engineers, ML-assisted incident detection, cross-cloud failover |

The engineering theme places the team solidly in Phase 2 with selective Phase 3 capability.

## Open items

- The capacity source describes ECS Fargate and AWS pricing, while the fact sheet's production stack is Docker Compose with Caddy, Postgres, Redis and Uptime Kuma. Confirm the current hosting model `[to confirm]`.
- Confirm that the load-test suite exists in the repository at the path the source states.
- Reconcile the illustrative USD tier prices with the published SAR tiers.
