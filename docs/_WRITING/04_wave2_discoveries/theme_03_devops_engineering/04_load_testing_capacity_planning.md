# Load Testing and Capacity Planning — k6 Patterns, Models, and Auto-Scaling Triggers

**Document type:** Engineering practice deep dive
**Audience:** SRE / DevOps engineers, performance engineers, platform architects, engineering managers, finance partners on infrastructure budget
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/23_operations_runbooks.md`

---

## Executive Summary

A platform that has never been load-tested is a platform that learns its breaking points during a real incident, often during the most expensive possible moment — a Saudi National Day promotion, a Black Friday burst, an enterprise customer's first month-end. Load testing converts that learning from "unplanned outage" into "planned drill," and capacity planning converts the drill's findings into a predictable cost and headroom curve. SalisAuto runs four canonical load-test patterns — baseline, spike, stress, and soak — on a weekly cadence against staging and on a quarterly cadence against a production-shaped canary, using k6 as the primary load generator with Locust as a backup for Python-team contributions. This document specifies the test patterns, the capacity model that turns load-test output into provisioning decisions, the auto-scaling rules that respond to demand inside the model's bounds, and the chaos and game-day rituals that exercise the system above the model's bounds. It is written for an SRE or performance engineer who will own this practice.

---

## Table of Contents

1. Why Load Testing — And Why It Is Not Optional
2. The Four Load-Test Patterns
3. The k6 Stack and Test Architecture
4. Realistic Test Data — Tenant, User, and Workload Shape
5. The Capacity Model — From Throughput to Cost
6. Auto-Scaling Triggers and Policy
7. Game Days and Chaos Engineering
8. Continuous Performance Testing in CI
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Load Testing — And Why It Is Not Optional

The argument against load testing is always the same: it is expensive, it is fiddly, and the platform "feels fine" today. Each argument is true and each is irrelevant.

It is expensive — but an outage is far more expensive. A 30-minute payment processing outage during peak hours costs SalisAuto's garage customers thousands in delayed transactions, and costs SalisAuto in renewal-conversation friction. The annualised cost of a load-testing programme (two engineers' time + cloud spend) is a small fraction of one such outage.

It is fiddly — but the fiddliness has dropped dramatically in the past five years. k6 with realistic test data, parameterised scenarios, and CI integration converts load testing from "a quarterly project" to "a weekly check."

The platform feels fine today — but "today" is the small numerator over which the platform's adoption curve is integrating. A platform that handles 100 garages handles 1,000 garages only if its bottlenecks have been quantified and removed in advance. Without load testing, the team learns about each bottleneck during the customer escalation that exposes it.

### 1.1 What Load Testing Is Not

A pair of disclaimers:

- Load testing is not benchmarking. Benchmarks compare implementations under contrived conditions. Load tests reproduce realistic workloads under realistic conditions. The numbers are different and the conclusions are different.
- Load testing is not a substitute for observability. A load test that shows "the system handles 1,000 RPS" is meaningful only if the test reflects production traffic shape, and only observability tells you what production shape actually is.

The two practices reinforce each other: observability shapes the load tests, the load tests validate the capacity decisions, and the capacity decisions are reviewed against observability data quarterly.

## 2. The Four Load-Test Patterns

The team runs four canonical patterns. Each answers a different question.

### 2.1 Baseline (Smoke + Average Load)

**Question:** "Does the system handle today's typical load without regression?"

**Pattern:** Ramp from 0 to the average production RPS over 5 minutes; sustain for 30 minutes; ramp down over 5 minutes. The target RPS is derived from the rolling 30-day average of production traffic.

**Pass criteria:**
- p95 latency under the SLO threshold for each endpoint family.
- Error rate under 0.1%.
- No memory growth beyond expected steady state.
- Database connection pool utilisation below 60%.

**Cadence:** Every PR merged to `main` triggers a smoke baseline (10% of full baseline). Full baseline runs nightly against staging.

**Use:** Regression detection. Catches the merged commit that quietly halved throughput.

### 2.2 Spike (Sudden Burst)

**Question:** "How does the system respond to a sudden traffic spike?"

**Pattern:** Hold at average load for 5 minutes; jump instantaneously to 5× average for 2 minutes; drop back to average for 10 minutes; observe recovery.

**Pass criteria:**
- The system does not crash.
- The auto-scaler triggers within 60 seconds.
- p95 latency degrades but does not exceed 3× the SLO during the spike.
- Recovery to baseline within 3 minutes of the spike ending.
- No request is dropped or 5xx'd at the edge (the queue absorbs the burst).

**Cadence:** Weekly against staging.

**Use:** Validates the platform's burst tolerance. Tests the auto-scaler. Catches the moment when burst exposes a bottleneck (Redis becomes the limit, the connection pool exhausts, a downstream provider rate-limits).

### 2.3 Stress (Find the Breaking Point)

**Question:** "What is the system's absolute capacity ceiling, and how does it fail?"

**Pattern:** Ramp from 0 RPS in 10% increments every 5 minutes. Continue until error rate exceeds 5% or p99 latency exceeds 10 seconds — that is the "breaking point." Hold at breaking-point load for 5 minutes; ramp down; observe recovery.

**Pass criteria:**
- The breaking point is at least 3× current production peak (the team's headroom target).
- The failure mode is graceful — the system 503s requests rather than crashing.
- Recovery from breaking-point load is complete (no lingering bad state) within 5 minutes.

**Cadence:** Monthly against staging.

**Use:** Establishes the capacity ceiling that informs the capacity model. Validates that the headroom margin is real.

### 2.4 Soak (Sustained Load Over Time)

**Question:** "Are there issues that only manifest after hours of sustained load?"

**Pattern:** Hold at 1.5× average production load for 4 hours.

**Pass criteria:**
- No memory leak (RSS stable across the soak).
- No file-descriptor leak.
- No database connection leak.
- No accumulating queue depth.
- No degradation in p95 latency over the soak window.

**Cadence:** Monthly, overnight.

**Use:** Catches the subtle failures — a leak in the OpenAI client that allocates 100 MB per hour, an unclosed Redis connection per WebSocket disconnect, a slow query that gradually degrades the buffer cache. These do not show up in short tests.

### 2.5 The Pattern Coverage Matrix

| Pattern | Catches | Misses |
|---|---|---|
| Baseline | Regression | New peaks, edge failures |
| Spike | Burst handling, scaling | Sustained issues |
| Stress | Capacity ceiling | Subtle degradation |
| Soak | Leaks, drift | Burst-only failures |

The four patterns are complementary. Running only one leaves blind spots.

## 3. The k6 Stack and Test Architecture

### 3.1 Why k6

The team uses k6 (Grafana Labs) as the primary load generator. The decision factors:

- **TypeScript / JavaScript test authoring.** k6 tests are JavaScript-like (technically a Go-embedded JS runtime). The team's engineers write tests in a language they already use; no separate skill investment.
- **Performance.** k6's Go runtime generates load efficiently — a single 4-vCPU runner produces several thousand RPS of realistic load. This matters when the test target is "5× production peak."
- **Native protocols.** k6 supports HTTP/2, WebSocket, gRPC, and Browser (via Chromium). The team uses HTTP/2 (the API), WebSocket (Socket.IO), and Browser (real user-flow simulation).
- **Open source.** k6 OSS handles the team's current scale. k6 Cloud is available if distributed-load generation is needed in the future.

### 3.2 Locust as the Python Alternative

A subset of the team — particularly data-team contributors — prefers Python for test authoring. Locust supports this. Locust tests live alongside k6 tests in the repository; the CI runner detects the test type and dispatches appropriately.

In practice, k6 handles 90% of tests. Locust handles the cases where the test logic benefits from Python's data-science libraries (generating realistic invoice data from a Pandas dataframe, for example).

### 3.3 Test Structure

Tests live in `tests/load/` in the API repository:

```
tests/load/
├── lib/
│   ├── auth.ts           # JWT issuance for synthetic users
│   ├── data.ts           # Test data fixtures
│   ├── checks.ts         # Common assertion helpers
│   └── thresholds.ts     # Shared SLO thresholds
├── scenarios/
│   ├── customer_journey.ts
│   ├── job_card_lifecycle.ts
│   ├── invoice_generation.ts
│   ├── service_advisor_workflow.ts
│   └── websocket_messaging.ts
├── patterns/
│   ├── baseline.ts       # Imports scenarios; configures pattern
│   ├── spike.ts
│   ├── stress.ts
│   └── soak.ts
└── config/
    ├── staging.json
    ├── canary.json
    └── thresholds.json
```

### 3.4 A Canonical Test

A k6 test for the job-card creation workflow:

```typescript
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { issueJwt } from '../lib/auth';
import { randomVehicle, randomCustomer } from '../lib/data';

const jobCardLatency = new Trend('job_card_latency', true);
const jobCardErrors = new Rate('job_card_errors');

export const options = {
  scenarios: {
    job_card_creation: {
      executor: 'ramping-arrival-rate',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 500,
      stages: [
        { duration: '5m', target: 100 }, // ramp to 100 RPS
        { duration: '30m', target: 100 }, // sustain
        { duration: '5m', target: 0 }, // ramp down
      ],
    },
  },
  thresholds: {
    job_card_latency: ['p(95)<500', 'p(99)<1500'],
    job_card_errors: ['rate<0.001'],
    http_req_duration: ['p(95)<800'],
  },
};

export default function () {
  const jwt = issueJwt({ role: 'service-advisor', tenantId: 'load-test-tenant' });
  const customer = randomCustomer();
  const vehicle = randomVehicle(customer.id);

  const payload = JSON.stringify({
    customerId: customer.id,
    vehicleId: vehicle.id,
    serviceType: 'routine-maintenance',
    notes: 'Load-test job card',
  });

  const response = http.post(`${__ENV.API_URL}/api/job-cards`, payload, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
    tags: { endpoint: 'job-card-create' },
  });

  jobCardLatency.add(response.timings.duration);
  jobCardErrors.add(response.status >= 400);

  check(response, {
    'status 201': (r) => r.status === 201,
    'has id': (r) => r.json('id') !== undefined,
  });

  sleep(Math.random() * 2);
}
```

The test uses `ramping-arrival-rate` (open-model load — k6 issues N requests per second regardless of how long the system takes to respond). This matches reality: real users arrive at their own pace, they do not pace themselves to system response time.

### 3.5 The Test Runner

CI runs k6 against staging via a GitHub Actions job that connects to a dedicated load-test runner (a 4-vCPU EC2 instance in `me-south-1`, in the same VPC as staging, to avoid cross-network latency confounding the results). Results are pushed to Prometheus via the k6 Prometheus output and surfaced in a Grafana dashboard alongside the application's own metrics.

## 4. Realistic Test Data — Tenant, User, and Workload Shape

### 4.1 The Realism Imperative

A load test against a freshly seeded database with one tenant and one user tells you nothing useful. Production has hundreds of tenants of varying sizes, thousands of vehicles per tenant, years of job-card history, and a request shape distributed across read-heavy and write-heavy endpoints in specific ratios.

The team invests in realism in three dimensions: data volume, tenant distribution, and request shape.

### 4.2 Data Volume

The staging database is seeded with a production-shaped dataset:

- 100 tenants distributed across small (5 vehicles), medium (50 vehicles), and large (500 vehicles).
- 2 years of job-card history per tenant.
- Realistic data distributions (job-card status distribution matches production: 60% completed, 25% in-progress, 10% scheduled, 5% other).
- Realistic data sizes (job-card notes have median 150 characters, p95 1,500 characters).

The seed script is regenerated quarterly from anonymised production statistics.

### 4.3 Tenant Distribution

The load test exercises tenants in proportion to production:

- 70% of requests come from medium tenants (the bulk of the load).
- 20% from large tenants (long-tail database queries).
- 10% from small tenants (the typical onboarding garage).

A test that ignored this distribution and hit one giant tenant with all the load would over-stress that tenant's row counts and under-stress the request-router-level concurrency.

### 4.4 Request Shape

The endpoint mix matches production:

| Endpoint family | Production share | Load-test share |
|---|---|---|
| GET /api/job-cards (list) | 28% | 28% |
| GET /api/customers (search) | 18% | 18% |
| POST /api/job-cards | 8% | 8% |
| PATCH /api/job-cards/:id | 12% | 12% |
| POST /api/invoices | 6% | 6% |
| GET /api/vehicles/:id | 14% | 14% |
| WebSocket connection + msg | 10% | 10% |
| Misc reads | 4% | 4% |

The proportions are recalibrated quarterly from production metrics.

### 4.5 The "PII-Safe" Production Replay

For the highest-fidelity tests, the team replays anonymised production traffic. A nightly job:

1. Samples production HTTP request metadata (method, route, status, latency, request-byte size).
2. Strips identifying information (tenant ID, user ID, customer IDs are tokenised to load-test stand-ins).
3. Synthesises bodies (the real body is not replayed; a synthesised body matching the original's size and structural shape is generated).
4. Stores the replay as a k6-readable JSON file.

The replay file is the input to a k6 scenario that reproduces the production traffic shape against staging. This is the closest the team comes to "test in production without testing in production."

## 5. The Capacity Model — From Throughput to Cost

### 5.1 The Model Inputs

The capacity model is a spreadsheet (also exposed as a Grafana dashboard) that takes:

- **Demand drivers:** number of garages, average users per garage, peak-hour multiplier, growth rate.
- **Per-request resource cost:** measured from load tests — CPU-seconds per request, memory per concurrent request, database connection-seconds per request.
- **Infrastructure unit:** CPU, memory, IOPS, network throughput, database tier.
- **Cost per unit:** AWS pricing for the chosen tier.

### 5.2 The Model Output

For each month over the planning horizon (12 months), the model produces:

- Projected RPS at peak hour.
- Required vCPU count to serve peak with the team's headroom margin (3×).
- Required database tier.
- Required cache size.
- Required egress bandwidth.
- Projected monthly cost.

The model is calibrated against actual usage monthly — if projected RPS for last month was 1,000 and actual was 1,400, the demand-driver assumptions are revisited.

### 5.3 The Headroom Margin

The team carries a 3× headroom margin. The reasoning:

- 1× is "just enough" — no margin for spikes or growth.
- 2× absorbs typical spikes (2× peak) but leaves no margin for growth between provisioning decisions.
- 3× absorbs spikes and accommodates 6 months of growth at the current trajectory.
- 4× or more is overspending — the marginal absorption capacity is not worth the cost.

The 3× margin is checked against quarterly stress-test results. If the stress test demonstrates that the system breaks at 2.5× of peak, the headroom shrinks below target, and a capacity intervention is scheduled.

### 5.4 The Per-Tenant Capacity Reservation

Enterprise tenants get a capacity reservation: their peak load is added to the model with a guarantee that the platform can absorb it. The implementation:

- Enterprise tenants are pinned to a dedicated worker pool for compute.
- Their database queries route to a read replica that is sized for their working set.
- Their Redis cache slot is namespaced and quota-limited.

The reservation costs money — it is a real allocation, not virtual. It is included in the enterprise tier pricing.

### 5.5 The Cost Per Garage

The capacity model derives a "fully-burdened cost per garage per month." This number is used in pricing decisions: the team's gross margin per tier is the difference between the tier's price and the fully-burdened cost.

Current numbers (illustrative):

| Tier | Avg cost/garage/month | Tier price | Gross margin |
|---|---|---|---|
| Starter | $4 | $29 | 86% |
| Professional | $14 | $99 | 86% |
| Enterprise | $80 | $499+ | 84%+ |

The numbers are revisited each capacity-model refresh. A tier whose margin slips below the target (80%) triggers a pricing review or an efficiency review.

## 6. Auto-Scaling Triggers and Policy

### 6.1 The Auto-Scaling Architecture

The API runs on ECS Fargate with a target-tracking scaling policy. The cluster scales between a minimum (covering quiet-hours load with the 3× headroom) and a maximum (covering stress-test peak load with the 3× headroom).

The autoscaler's primary signal is request rate per task, not CPU. CPU is a lagging indicator of saturation; request rate is the leading indicator that the team controls.

### 6.2 The Scaling Triggers

| Trigger | Condition | Action | Cooldown |
|---|---|---|---|
| Scale up (fast) | Request rate per task > 100 RPS for 60s | Add 2 tasks | 60s |
| Scale up (steady) | Request rate per task > 80 RPS for 5 min | Add 1 task | 5 min |
| Scale down | Request rate per task < 30 RPS for 15 min | Remove 1 task | 15 min |
| Scale up (queue) | BullMQ queue depth > 500 for 60s | Add 2 worker tasks | 60s |
| Scale up (websocket) | Active connections per task > 800 for 60s | Add 1 websocket task | 60s |

### 6.3 The Predictive Scaling Layer

In addition to reactive scaling, the team runs predictive scaling for known patterns:

- Saudi peak hours (10:00–13:00 KSA) trigger pre-warming at 09:45.
- Monday morning peak triggers pre-warming on Sunday at 18:00.
- The hour preceding a marketing campaign launch (configured in advance) pre-warms.

Predictive scaling reduces the latency of the spike response. Without it, the autoscaler reacts to the spike — but the reaction takes 60 seconds, during which p95 latency is degraded. With predictive pre-warming, the spike arrives at an already-scaled-out fleet.

### 6.4 The Database Connection Constraint

A subtle constraint: more application tasks mean more database connection-pool members, which can saturate the database's `max_connections`. The team's mitigation:

- PgBouncer sits in front of PostgreSQL, multiplexing transient application connections onto a fixed pool of database connections.
- The application's connection pool is small (5 connections per task) — most connection work flows through PgBouncer's transaction-mode pooling.
- The autoscaler maximum is sized to keep total PgBouncer-bound application connections below 80% of PgBouncer's capacity.

Without PgBouncer, the autoscaler would have to be capped much lower, and the database would become the binding constraint.

### 6.5 The Cost-Aware Maximum

The autoscaler's maximum is not "infinity." It is bounded at 4× the stress-test peak. The reasoning: if traffic exceeds 4× stress-test peak, something is wrong — a DDoS, a runaway client, a bug. The right response is not "scale infinitely and pay arbitrary cost" but "page the on-call, investigate, decide whether to lift the cap."

The cap is an alarm, not a hard limit. An on-call SRE can raise the cap immediately if the load is legitimate.

## 7. Game Days and Chaos Engineering

### 7.1 Why Game Days

Load tests answer "how does the system behave under load?" Game days answer "how does the team behave when the system breaks?" Both are essential; only the second is rehearsed by deliberate practice.

The team runs game days quarterly. A game day is a half-day exercise in which the SRE team triggers a controlled failure (or simulated failure) in the staging environment, the on-call engineer responds per the runbook, and the team reviews what worked and what did not.

### 7.2 The Chaos Catalogue

The team's chaos catalogue includes:

- Kill a random API task. The autoscaler should replace it; no requests should fail.
- Block the primary database for 60 seconds. The application should fail over to the read replica for reads; writes should retry with backoff.
- Saturate Redis memory. The application should degrade gracefully — cache misses go to the database without cascading failure.
- Inject 500ms latency into Stripe responses. The application should queue, not block — the user gets a "payment processing" message rather than a 30-second hang.
- Disconnect every WebSocket. The clients should reconnect within 10 seconds without losing state.
- Pause the BullMQ worker fleet for 5 minutes. The queue depth should grow but the API should remain responsive.

Each chaos exercise has a defined hypothesis ("we believe the system handles X") and a defined success criterion ("Y metric remains within Z bounds").

### 7.3 Production Game Days

Once a year, the team runs a controlled chaos exercise in production — outside business hours, with leadership approval, with a defined abort criterion. The exercise validates that the responses rehearsed in staging actually work in production. Production behaves differently from staging in subtle ways (real data volumes, real network paths, real third-party dependencies); the staging-only rehearsal is necessary but not sufficient.

### 7.4 The Game Day Report

Each game day produces a written report:

- What was the chaos event?
- What did we hypothesise?
- What actually happened?
- What gaps were exposed (in the runbook, in observability, in the design)?
- What follow-up actions, with owners, with due dates?

The reports accumulate in the SRE wiki and are reviewed annually for trends.

## 8. Continuous Performance Testing in CI

### 8.1 The Smoke Test in CI

Every PR runs a 5-minute "smoke baseline" test: 10% of full baseline load against an ephemeral staging environment. The thresholds:

- p95 latency for each endpoint family must be within 10% of the rolling baseline.
- Error rate must be under 0.1%.

A PR that fails these thresholds blocks merge until investigated.

### 8.2 The Performance Regression Bisection

When a smoke test regresses, the team uses git-bisect-style investigation: which commit between the last green run and the current red run introduced the regression? CI automation runs the smoke test against intermediate commits and identifies the offending change.

This converts "performance regression" from a multi-hour investigation into a 30-minute targeted fix.

### 8.3 The Performance Budget Per Endpoint

Each endpoint has a documented performance budget: the time it gets to do its work. The budget is broken down into typical components:

- Auth middleware: 5 ms.
- Validation: 5 ms.
- Database query (or queries): 50 ms.
- Business logic: 20 ms.
- Response serialisation: 5 ms.
- Total budget: 85 ms (with a 200 ms p95 SLO target leaving 115 ms of headroom).

A code change that pushes the budget consumption above the limit triggers a discussion: is the new behaviour worth the cost? If yes, the budget is renegotiated. If no, the implementation is revised.

### 8.4 The Frontend Performance Budget

The frontend has its own budget: a JavaScript bundle budget (200 KB gzipped for the critical-path bundle), a CSS budget (50 KB), an image budget (the page should not load more than 300 KB of images on initial render). A build that exceeds the budget fails CI.

The budgets are reviewed quarterly against the realised Core Web Vitals — if LCP is comfortably under target, the bundle budget can grow; if LCP is at target, the bundle must shrink to accommodate new features.

## 9. Use Cases

### Use Case 1 — Pre-Launch Capacity Validation

A new marketing campaign is scheduled to drive a 5× spike in customer-portal sign-ups over a 4-hour window on a specific Tuesday. Two weeks before launch, the team runs a spike test simulating the projected traffic shape. The test reveals a bottleneck in the sign-up flow — the email verification step calls SendGrid synchronously, and SendGrid rate-limits at the projected peak. The team refactors the verification to use a queue, reruns the spike test (passes), and the campaign launches without incident.

### Use Case 2 — Soak Test Catches a Memory Leak

The monthly soak test reveals slow memory growth: RSS climbs 50 MB per hour. Heap snapshots taken at 30-minute intervals identify the leak — a Socket.IO disconnect handler is not cleaning up a `Map` entry. The fix is a one-line `Map.delete()` addition. The soak test reruns clean. The memory leak, which would have caused unexpected pod restarts in production within a few days, is caught before reaching customers.

### Use Case 3 — Stress Test Drives a Capacity Conversation

The quarterly stress test breaks the system at 2.8× of current production peak — under the 3× headroom target. The team investigates: the database connection pool is the binding constraint. The capacity model is updated to account for the constraint, and a 2-week project is scoped to add a second PgBouncer instance plus pool-sizing adjustments. The next stress test breaks at 4.1×, restoring the headroom margin.

### Use Case 4 — Game Day Surfaces a Runbook Gap

The quarterly game day kills the primary database. The on-call engineer follows the runbook — but the runbook references an outdated AWS console path; the failover steps are not where the runbook says they are. The engineer recovers from memory, but the after-action review identifies the runbook drift. The runbook is updated, and a process improvement schedules monthly runbook freshness checks.

### Use Case 5 — Autoscaler Prevents a Customer-Facing Issue

A large enterprise tenant runs their monthly billing job at 02:00 KSA. The job generates 50,000 invoices in 30 minutes — well above typical write load. The autoscaler responds within 60 seconds, the queue absorbs the burst, and p95 latency for other tenants remains within SLO. The tenant's billing job completes 8 minutes faster than the previous month due to the additional capacity. No human intervention was required.

## 10. Related Topics

- `01_cicd_pipeline.md` (theme 03) — How smoke tests integrate with CI.
- `02_observability_architecture.md` (theme 03) — Metrics that inform the capacity model.
- `05_blue_green_canary_deployments.md` (this folder) — Deployment patterns that interact with capacity.
- `_TOPIC_FULL/23_operations_runbooks.md` — Runbook discipline tested in game days.
- `_TOPIC_FULL/04_platform_architecture.md` — Platform architecture parent.

## 11. Sources

- Brendan Gregg. *Systems Performance.* Addison-Wesley, 2nd ed. 2020.
- Beyer, Jones, Petoff, Murphy. *Site Reliability Engineering.* O'Reilly, 2016.
- Casey Rosenthal, Nora Jones. *Chaos Engineering: System Resilience in Practice.* O'Reilly, 2020.
- Grafana Labs. *k6 Documentation.* Vendor documentation, 2025.
- Locust Project. *Locust Documentation.* Open-source documentation, 2025.
- AWS. *Best Practices for ECS Fargate Auto Scaling.* AWS documentation, 2025.
- Tammy Bryant Butow. "Chaos engineering at Gremlin." InfoQ presentation, 2022.
- Internal: SalisAuto capacity-model spreadsheet, game-day playbook, k6 test catalogue.

## 12. Audiences

- **SRE and DevOps engineers** — primary owners of the load-test programme.
- **Performance engineers** — owners of the test scenarios and threshold calibration.
- **Platform architects** — consumers of the capacity model for design decisions.
- **Engineering managers** — owners of the capacity-investment decisions.
- **Finance partners** — consumers of the cost-per-garage data for pricing.
- **Enterprise prospects** — technical-trust evidence (we know our capacity ceiling).
- **Customer success** — consumers of capacity reservation commitments.
