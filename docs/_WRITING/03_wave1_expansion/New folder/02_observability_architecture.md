# Observability Architecture — Metrics, Traces, Logs, Dashboards

**Document type:** Engineering practice deep dive
**Audience:** SRE / DevOps engineers, platform architects, security architects, on-call engineers, enterprise prospects' technical reviewers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

SalisAuto's observability stack is the sensor network of the platform. Without it, the engineering team is blind: incidents become customer escalations before they become alerts, slow queries hide until a tenant complains, and the median engineer spends thirty minutes finding the relevant log line when the answer should be five seconds away. The observability architecture documented here resolves these failure modes through three pillars — metrics, traces, and logs — instrumented to consistent taxonomies (RED for request-driven services, USE for hardware and resource-driven systems, golden signals for the user-facing experience), wired through OpenTelemetry into a Prometheus + Jaeger + Loki backend, surfaced through Grafana dashboards committed as code, and tied to per-service SLI/SLO definitions with explicit error budgets. The current state is a Phase-2 observability practice (structured logging, basic metrics, foundational tracing); this document specifies the Phase-3 target (full distributed tracing, alerting from SLO regressions, dashboards-as-code) and the migration path. It is written for an SRE who will own this stack.

---

## Table of Contents

1. Observability vs Monitoring — Why the Distinction Matters
2. The Three Pillars and How They Combine
3. Metrics Taxonomy — RED, USE, Golden Signals
4. Distributed Tracing With OpenTelemetry and Jaeger
5. Structured Logging Conventions
6. Log Retention Tiers — Hot, Warm, Cold
7. Dashboards-as-Code With Grafana JSON
8. SLI / SLO Definitions Per Service
9. Alerting Strategy — From SLO Regression to Page
10. Real-User Monitoring for the Frontend
11. The Cost of Observability and How We Manage It
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Observability vs Monitoring — Why the Distinction Matters

Monitoring is the older discipline: pre-defined metrics, pre-defined dashboards, pre-defined alerts, and pre-defined incident playbooks. It answers known questions about known failure modes. CPU above 80%, page the on-call. Disk above 90%, page the on-call. Request rate below 50% of last week's baseline, page the on-call. Monitoring works when the system is well-understood and the failure modes are bounded.

Observability is a richer discipline: the property of a system that allows arbitrary questions to be asked of it after the fact. The classical formulation (Charity Majors, Honeycomb) is that a system is observable if you can answer questions you didn't pre-imagine. The 02:00 page that reads "p95 latency spike on `/api/customers` for the last fifteen minutes" should be answerable by drilling down: which tenant? Which endpoint variant? Which database query? Which downstream dependency? Without pre-defining the dimensions.

SalisAuto's stack is moving from monitoring (where it was in 2024) to observability (where it needs to be by mid-2026). The instrumentation strategy reflects this: high-cardinality structured events, attribute-rich traces, sampled but rich logs, and dashboards that allow drill-down into any dimension that turns out to matter.

## 2. The Three Pillars and How They Combine

Metrics, traces, and logs are the three pillars of observability. Each answers different classes of question:

**Metrics** answer "how is the system behaving in aggregate?" They are pre-aggregated, time-series, low-cardinality. They are cheap to store and query but lose detail. They are right for dashboards, alerts, and trend analysis.

**Traces** answer "what happened to this specific request?" They are sampled, span-structured, high-cardinality (because they carry attribute bags). They are expensive to store but invaluable for debugging slow or failed requests. They are right for incident debugging and performance analysis.

**Logs** answer "what was the system thinking?" They are unstructured or semi-structured event records. They are voluminous but flexible. They are right for forensic analysis, audit trails, and detail that didn't fit in a span attribute.

The three pillars combine: a trace ID propagates through a request, attached to every log line emitted during that request, and the metrics emitted during the request are tagged with the relevant resource attributes. An engineer drilling into a slow request reads:

1. The metric dashboard shows the p95 latency spike.
2. The trace search filters for slow traces in the same window.
3. A representative trace opens, showing the span tree: which middleware, which database query, which external call, with timings.
4. The trace's logs (filtered by trace ID) show the in-process events: the query parameters, the cache hits/misses, any warnings.
5. The trace's metrics (correlated by resource attributes) show the system state at the time.

This is the workflow that makes observability worth the investment.

## 3. Metrics Taxonomy — RED, USE, Golden Signals

### 3.1 The Three Frameworks

Three metric frameworks dominate. They are complementary, not competing.

**RED** (Tom Wilkie) — Rate, Errors, Duration — applies to request-driven services. For every endpoint family: how many requests per second are hitting it, what fraction are erroring, and what is the latency distribution. RED is right for the SalisAuto Express API.

**USE** (Brendan Gregg) — Utilisation, Saturation, Errors — applies to resource-driven systems. For every resource (CPU, memory, disk, network, database connections): what fraction is in use, how much queue depth is forming, and how many errors are occurring. USE is right for the underlying infrastructure: the Node.js process metrics, the PostgreSQL server, the Redis cache, the disk and network.

**Golden Signals** (Google SRE Book) — Latency, Traffic, Errors, Saturation — applies to the user-facing experience as a whole. Golden signals are the four numbers a leadership review wants to see: are users waiting, are they being served, are they being broken, are we close to the wall?

SalisAuto instruments all three.

### 3.2 RED on the Express API

Every Express route emits, via OpenTelemetry's HTTP instrumentation:

- `http_server_requests_total` — counter, labelled by method, route, status_code, tenant_tier.
- `http_server_request_duration_seconds` — histogram, labelled by method, route, status_code, tenant_tier.

Buckets for the duration histogram: `[0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]` seconds. These buckets are chosen for the latency distribution we actually see (most requests under 250 ms; tail extending into seconds for AI-backed routes).

`tenant_tier` (rather than `tenant_id`) is included as a label because per-tenant labels explode metric cardinality. Per-tenant detail goes into traces, not metrics.

Example PromQL for the customer-portal RED dashboard:

```promql
# Rate
sum(rate(http_server_requests_total{route=~"/api/customer.*"}[5m])) by (route)

# Error rate
sum(rate(http_server_requests_total{route=~"/api/customer.*",status_code=~"5.."}[5m]))
/
sum(rate(http_server_requests_total{route=~"/api/customer.*"}[5m]))

# p95 latency
histogram_quantile(0.95,
  sum(rate(http_server_request_duration_seconds_bucket{route=~"/api/customer.*"}[5m])) by (le, route)
)
```

### 3.3 USE on Infrastructure

The Node.js process emits, via the `prom-client` library:

- `process_cpu_user_seconds_total`, `process_cpu_system_seconds_total` — counters.
- `process_resident_memory_bytes` — gauge.
- `nodejs_eventloop_lag_seconds` — gauge (a critical signal for Node performance).
- `nodejs_active_handles_total`, `nodejs_active_requests_total` — gauges.

PostgreSQL is scraped by the `postgres_exporter`:

- `pg_stat_database_xact_commit`, `pg_stat_database_xact_rollback` — transaction counters.
- `pg_stat_database_blks_hit`, `pg_stat_database_blks_read` — buffer cache hit ratio.
- `pg_stat_activity_count` — active connection count (saturation signal against `max_connections`).
- `pg_locks_count` — lock contention.
- `pg_replication_lag_seconds` — replication lag (on read replicas).
- `pg_stat_user_tables_n_tup_ins`, `pg_stat_user_tables_n_tup_upd`, `pg_stat_user_tables_n_tup_del` — write rates.

Redis is scraped by the `redis_exporter`:

- `redis_memory_used_bytes`, `redis_memory_max_bytes` — saturation against max memory.
- `redis_connected_clients` — connection count.
- `redis_commands_processed_total` — command throughput.
- `redis_evicted_keys_total` — eviction count (a critical signal for cache health).
- `redis_keyspace_hits_total`, `redis_keyspace_misses_total` — hit ratio.

### 3.4 Golden Signals at the Edge

The four golden signals are computed at the CloudFront / ALB edge, where the user-facing experience is most accurately captured:

- **Latency** — the p50, p90, p95, p99 latency of all user-facing requests (frontend assets plus API).
- **Traffic** — total requests per second.
- **Errors** — fraction of requests returning 5xx (and a separate metric for 4xx that excludes 401/403/404 which are user errors not system errors).
- **Saturation** — load on the upstream targets (ALB target group's `RequestCountPerTarget` and `TargetResponseTime`).

These four numbers are the canonical leadership dashboard.

### 3.5 Business Metrics

In addition to the technical metrics above, SalisAuto instruments business metrics that surface product health:

- `business_job_cards_created_total` — counter, labelled by garage_tier and country.
- `business_invoices_generated_total` — counter, labelled by zatca_phase and garage_tier.
- `business_payments_processed_total` — counter, labelled by provider (stripe, tabby, tamara, paypal).
- `business_active_users_total` — gauge, labelled by garage_tier and role.

Business metrics let the engineering team see real-time the impact of an outage in business terms — not "a 5% latency spike" but "invoice generation rate dropped 40% in the last fifteen minutes." This framing makes prioritisation calls obvious.

## 4. Distributed Tracing With OpenTelemetry and Jaeger

### 4.1 Why Distributed Tracing

The SalisAuto monolith is not a microservice deployment, but it has many integration boundaries: the Express API, the PostgreSQL database, the Redis cache, the BullMQ queue, the WebSocket fan-out, the OpenAI API, the Twilio API, the Stripe API, the ZATCA invoicing API. A slow request might be slow because of any of these. Without tracing, debugging is guesswork.

### 4.2 The OpenTelemetry Stack

OpenTelemetry is the vendor-neutral instrumentation standard. SalisAuto uses:

- `@opentelemetry/api` — the public instrumentation API.
- `@opentelemetry/sdk-node` — the Node.js SDK.
- `@opentelemetry/auto-instrumentations-node` — automatic instrumentation for Express, HTTP, PostgreSQL, Redis, BullMQ, and other common libraries.
- `@opentelemetry/exporter-trace-otlp-grpc` — OTLP exporter to the collector.

The OpenTelemetry Collector sits in front of Jaeger (the trace storage backend), giving the team flexibility to swap backends later without re-instrumenting the application.

### 4.3 Span Conventions

A request to `POST /api/job-cards` produces a span tree like:

```
http.server: POST /api/job-cards                          [125 ms]
├── middleware.auth: verifyJwt                            [  2 ms]
├── middleware.rbac: requirePermission(job-card:create)   [  1 ms]
├── handler: createJobCard
│   ├── db.query: SELECT FROM customers WHERE id = ?      [  8 ms]
│   ├── db.query: SELECT FROM vehicles WHERE id = ?       [  6 ms]
│   ├── db.transaction: BEGIN ... COMMIT                  [ 45 ms]
│   │   ├── db.query: INSERT INTO job_cards                [ 12 ms]
│   │   ├── db.query: INSERT INTO job_card_history        [  8 ms]
│   │   └── db.query: UPDATE vehicles SET ...             [  6 ms]
│   ├── queue.publish: notification.customer-arrival       [  3 ms]
│   ├── websocket.broadcast: job-card.created              [  5 ms]
│   └── ai.openai.completion: failure-prediction          [ 52 ms]
└── http.server.response: 201 Created                     [  1 ms]
```

Span attributes are rich: every span carries the `tenant_id`, the `user_id`, the `request_id`, the relevant entity IDs (`job_card_id`, `customer_id`, `vehicle_id`). Database spans carry the parameterised SQL (with values redacted to prevent PII leakage), the row count, and the affected table. External-API spans carry the upstream URL, the response code, and the upstream-service-reported request ID where available.

### 4.4 Trace Sampling

SalisAuto cannot store every trace — at peak load, the platform generates roughly 800 traces per second, which would produce terabytes per day of trace data. The sampling strategy:

- **Head sampling** — 1% of traces sampled by default at the SDK level.
- **Tail sampling** — at the collector, traces are buffered for ten seconds. Traces with errors (any span with `status_code >= 500`) are always retained. Traces with high latency (top decile per endpoint, computed against a rolling baseline) are always retained. Traces from priority tenants (Enterprise tier) are sampled at 10%.

The result is high signal in the trace store: errors and outliers are captured at 100%, normal traffic is captured at 1–10%.

### 4.5 Trace Context Propagation

Trace context propagates via the W3C `traceparent` HTTP header. The frontend, the API, the BullMQ workers, and the WebSocket fan-out tier all participate. The BullMQ integration is custom — jobs persist with their trace context, and the worker resumes the trace on dequeue, producing a continuous trace from "user clicks button" through "queue job runs three minutes later."

### 4.6 Jaeger Backend

Jaeger runs on dedicated infrastructure with Elasticsearch as the storage backend. Retention is seven days for sampled traces; aggregated trace metrics are retained for ninety days. The Jaeger UI is gated behind SSO (Okta), with read access for all engineers and admin access for SRE.

## 5. Structured Logging Conventions

### 5.1 Structured-Only

Plain-text log lines are forbidden in the codebase. Every log line is a structured JSON object with consistent keys. The team uses the `pino` library:

```typescript
import { pino } from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.passwordHash',
      '*.creditCard',
      '*.cvv',
      'body.password',
    ],
    censor: '[REDACTED]',
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export default logger;
```

### 5.2 Required Fields

Every log line carries:

- `timestamp` — ISO 8601 UTC.
- `level` — `trace`, `debug`, `info`, `warn`, `error`, `fatal`.
- `message` — a human-readable summary.
- `service` — `salisauto-api`, `salisauto-worker`, `salisauto-websocket`, etc.
- `environment` — `dev`, `staging`, `prod`.
- `version` — git SHA of the running version.
- `trace_id` — OpenTelemetry trace ID (when available).
- `span_id` — OpenTelemetry span ID (when available).
- `tenant_id` — when the log is in a tenant context.
- `user_id` — when the log is in a user context.
- `request_id` — for HTTP-driven logs.

### 5.3 Levels and What They Mean

| Level | Meaning | Sample frequency |
|---|---|---|
| `trace` | Verbose, dev-only debugging | Disabled in prod |
| `debug` | Routine state changes; useful in dev | Sampled 1% in prod |
| `info` | Notable events (login, job-card created, payment captured) | 100% |
| `warn` | Recoverable anomaly (retry attempt, fallback triggered, slow query) | 100% |
| `error` | Failed operation that requires investigation | 100% |
| `fatal` | Process-terminating event | 100%; also pages |

The team trains itself against `info` inflation — `info` is for events that someone will want to find later, not for every function entry. Excessive `info` logging is a code-review issue.

### 5.4 PII Redaction

The `pino` redaction config above blanks out high-risk fields. The team also enforces, via code review, that:

- Vehicle VINs may be logged (not PII in the PDPL sense; useful for support).
- Customer phone numbers must not appear in plain logs; if needed, log the hash.
- Customer email addresses may be logged only in the `customer_id` field's context — never as freestanding identifiers.
- Iqama numbers and Saudi national IDs must never appear in logs.
- Payment-card data must never appear in logs (PCI-DSS hard requirement).

A custom ESLint rule flags any direct `console.log` or unredacted-field usage.

### 5.5 Logging Hot Paths

Hot paths (the auth middleware, the WebSocket message handler, the database query interceptor) are bounded in logging volume. The auth middleware logs once per session at session start, not once per request. The database query interceptor logs only slow queries (over 100 ms) and errored queries; routine queries flow only through metrics.

## 6. Log Retention Tiers — Hot, Warm, Cold

Logs are an interesting cost category: every gigabyte ingested into Loki is cheap to write but compounds in storage and query cost. A three-tier retention strategy balances accessibility against cost.

### 6.1 The Three Tiers

| Tier | Storage | Retention | Query latency | Cost relative |
|---|---|---|---|---|
| Hot | Loki (compressed indexed object store) | 7 days | Seconds | 1.0 |
| Warm | S3 with Loki Boltdb-shipper indexes | 30 days | Tens of seconds | 0.2 |
| Cold | S3 Glacier with metadata pointers | 1 year (10 years for ZATCA-relevant) | Hours | 0.02 |

### 6.2 Hot Tier — Loki

The hot tier is queried daily by engineers debugging incidents and by SRE doing operational analysis. The query language is LogQL:

```logql
# All errors from the customer-portal in the last hour
{service="salisauto-api",route=~"/api/customer.*"} |~ "error" | json | level="error"

# Slow database queries
{service="salisauto-api"} | json | duration_ms > 500 | line_format "{{.tenant_id}} {{.query_name}} {{.duration_ms}}ms"

# Activity for a specific tenant
{service="salisauto-api",tenant_id="garage_07b3"} | json
```

Loki integrates with Grafana for visualisation. Engineers can pivot from a metric chart to the underlying logs by clicking the time range.

### 6.3 Warm Tier — S3 With Indexes

Logs older than seven days move to the warm tier — still queryable via Loki, but stored on S3 with the Boltdb-shipper indexes. Query latency increases to tens of seconds; the cost drops to roughly 20% of the hot tier.

### 6.4 Cold Tier — S3 Glacier

Logs older than thirty days move to S3 Glacier for the cold tier. Glacier retrieval takes hours; the cost is roughly 2% of hot. The cold tier exists for two reasons:

- **Forensic investigation** — if a security incident is discovered three months after the fact, the original logs must be retrievable.
- **ZATCA compliance** — VAT-relevant logs (specifically, the events that touch invoice generation, ZATCA submission, and ZATCA acknowledgement) are retained for ten years per ZATCA's records retention rule. These logs are partitioned at write time so they can be selectively retained.

### 6.5 The PDPL Right-to-Erasure Wrinkle

PDPL grants data subjects the right to request erasure of their personal data. Logs are a personal-data store. The team's strategy:

- Logs are pseudonymised at ingestion: customer email and phone are replaced with the `customer_id` hash.
- An erasure request triggers a workflow that identifies all logs referencing the customer's `customer_id`, partitioned by retention tier, and redacts the customer-identifying attributes (the request body, the customer name fields, the email address) while preserving the operational record (request paths, timings, error codes).
- The hot and warm tiers support in-place redaction; the cold tier supports a redaction-on-restore policy where the affected logs are restored, redacted, and re-archived.
- ZATCA-retained logs are exempt from erasure on the legal basis of regulatory record-keeping.

## 7. Dashboards-as-Code With Grafana JSON

### 7.1 Why Dashboards-as-Code

Hand-built Grafana dashboards drift. An engineer clicks "save" without realising they've changed a panel, a leadership view breaks, and the team rebuilds the dashboard from memory. Dashboards-as-code resolves this: every dashboard is a JSON file in the repository, reviewed in PR, and deployed by CI.

### 7.2 The Repository Layout

```
grafana/
├── dashboards/
│   ├── golden-signals.json
│   ├── api-overview.json
│   ├── database-overview.json
│   ├── redis-overview.json
│   ├── bullmq-overview.json
│   ├── per-tenant-drill-down.json
│   ├── business-metrics.json
│   └── deploys-and-incidents.json
├── datasources/
│   ├── prometheus.yaml
│   ├── loki.yaml
│   ├── jaeger.yaml
│   └── postgres-readonly.yaml
└── alerts/
    ├── slo-alerts.json
    ├── infrastructure-alerts.json
    └── business-alerts.json
```

### 7.3 Provisioning

Grafana's file-provisioning feature loads dashboards from the repository on startup and on file change. The CI workflow validates the JSON, runs a linter (`grafana-tools/grafana-dashboard-linter`), and pushes the dashboards to the Grafana instance via the HTTP API.

### 7.4 Canonical Dashboards

The team maintains roughly a dozen canonical dashboards:

- **Golden Signals** — the four numbers across the platform, with a 90-day time selector.
- **API Overview** — RED for each endpoint family, with drill-down into specific routes.
- **Database Overview** — USE for PostgreSQL, plus the slow-query top-twenty.
- **Redis Overview** — USE for the cache and the queue.
- **BullMQ Overview** — queue depth, processing rate, failure rate, retry rate per queue.
- **Per-Tenant Drill-Down** — variables for tenant_id, role, route; surfaces per-tenant request rate, error rate, latency.
- **Business Metrics** — job-cards created, invoices generated, payments processed, active users.
- **Deploys and Incidents** — overlay of deploy events on the golden signals; correlation of incidents with recent deploys.
- **Frontend RUM** — Core Web Vitals (LCP, FID, CLS) by route and by country.
- **AI Spend** — OpenAI token consumption by feature, cost per request, cost trend.

### 7.5 Dashboard Linting

The dashboard linter checks for:

- Panel titles consistent with the convention.
- Y-axis units specified (no unitless axes).
- Refresh interval not too aggressive (no five-second refresh on a fifty-panel dashboard).
- Variables defined consistently.
- No hardcoded tenant IDs or user IDs.

## 8. SLI / SLO Definitions Per Service

### 8.1 The SLI / SLO / SLA Hierarchy

- **SLI** (Service Level Indicator) — a measurement. "p95 latency on `/api/job-cards`."
- **SLO** (Service Level Objective) — a target on an SLI. "p95 latency on `/api/job-cards` is below 500 ms over a rolling 30 days, 99% of the time."
- **SLA** (Service Level Agreement) — a contract with the customer. "99.5% monthly uptime." SLAs are typically looser than SLOs (SLOs are the internal warning line, SLAs are the customer-facing commitment).

SalisAuto defines SLOs per service and per critical user journey.

### 8.2 Service SLOs

| Service | SLI | SLO | Error Budget (30d) |
|---|---|---|---|
| API (read endpoints) | p95 latency | < 200 ms, 99% of 1-minute windows | 7.2 hrs |
| API (write endpoints) | p95 latency | < 500 ms, 99% of 1-minute windows | 7.2 hrs |
| API (all endpoints) | Availability (non-5xx) | 99.5%, monthly | 3.6 hrs |
| Auth endpoints | p95 latency | < 300 ms, 99.5% of windows | 3.6 hrs |
| Auth endpoints | Availability | 99.9%, monthly | 43 mins |
| WebSocket | Connection success | 99.5%, monthly | 3.6 hrs |
| WebSocket | Median message delivery | < 100 ms, 99% of messages | n/a |
| Payment processing | Success rate (non-fraud, non-decline) | 99.9%, monthly | 43 mins |
| ZATCA invoice submission | Success rate | 99.5%, monthly | 3.6 hrs |
| Background workers (notifications) | End-to-end latency | < 60 seconds, 99% of jobs | n/a |

### 8.3 Critical User Journey SLOs

In addition to per-service SLOs, the team defines SLOs against user journeys:

| Journey | SLI | SLO |
|---|---|---|
| Service advisor creates a job card | End-to-end latency (page click to confirmation) | < 2 seconds, 99% |
| Technician transitions a job card state | End-to-end latency | < 1.5 seconds, 99% |
| Cashier generates a ZATCA invoice | End-to-end latency (including ZATCA submission) | < 5 seconds, 99% |
| Customer self-service booking | End-to-end latency (form submit to confirmation) | < 3 seconds, 99% |

Journey SLOs are measured via synthetic monitoring (a Playwright bot exercises the journey every five minutes against staging and against a canary production tenant).

### 8.4 Error Budget Policy

The error budget is the budget for failure: if the SLO is 99.5% over thirty days, the error budget is 0.5% — about 3.6 hours of downtime per month.

The policy:

- **Within budget (>50% remaining):** ship features. Take reasonable risks. The error budget is there to be spent.
- **Budget burn rate elevated:** review the burn-rate alerts. Determine whether to slow feature work.
- **Budget exhausted:** freeze feature releases on the affected service. All engineering capacity goes to stability work until the budget recovers.

The error-budget policy aligns engineering incentives with reliability. Without it, the team is tempted to ship through reliability problems; with it, the team self-throttles.

### 8.5 Burn-Rate Alerts

Burn-rate alerts (per the SRE Workbook) fire when the error rate is high enough that the entire budget would be exhausted in a short window if the rate continued. The team uses multi-window burn-rate alerts:

- **Fast burn** — 14.4× rate over 1 hour AND 14.4× rate over 5 minutes — page immediately (will exhaust budget in 2 hours if sustained).
- **Slow burn** — 6× rate over 6 hours AND 6× rate over 30 minutes — page (will exhaust budget in 5 days if sustained).

The multi-window construction reduces false positives — a brief spike does not page; a sustained elevated rate does.

## 9. Alerting Strategy — From SLO Regression to Page

### 9.1 The Alerting Philosophy

The team's alerting philosophy is from the SRE Book: alerts should be actionable, customer-impacting, and rare. Every alert that fires should require a human to do something; if it does not, it should be reduced to a metric. Customer impact is the threshold — internal-only issues are surfaced in dashboards and digests, not pages.

### 9.2 Alert Tiers

| Tier | Notification | Response time | Example |
|---|---|---|---|
| Page | PagerDuty page (phone call + SMS + push) | 5 min ack, 30 min triage | API error rate > 5% sustained |
| Notify | Slack notification to `#oncall-alerts` | 1 hour ack | BullMQ queue depth elevated |
| Digest | Email daily digest | Next business day | License expirations, SSL warnings |
| Ticket | Linear ticket auto-created | Next sprint | Performance regression observed weekly |

### 9.3 Alert Sources

Alerts fire from multiple sources:

- **Prometheus AlertManager** — the primary source. SLO burn-rate alerts, infrastructure saturation alerts, business-metric anomaly alerts.
- **Grafana alerting** — for dashboards-as-code alerts on multi-source queries.
- **Sentry** — for application errors above a frequency threshold.
- **PagerDuty's own checks** — for the external-availability check (independent of internal infrastructure).

### 9.4 Alert Routing

PagerDuty routes alerts to the on-call rotation per service:

- API alerts → API on-call (primary engineer, secondary engineer, manager).
- Database alerts → Database on-call (DBRE primary, API secondary).
- Payment alerts → Payment on-call (finance-eng primary, escalates to founder for Sev-1).
- ZATCA alerts → ZATCA on-call (escalates to founder for compliance impact).

The escalation path is documented in `10_sre_oncall.md`.

### 9.5 Alert Fatigue Prevention

Alert fatigue is the largest threat to the on-call rotation. The team enforces:

- **Page count budget:** each rotation aims for under five pages per week. A rotation that exceeds this triggers an alert-review session.
- **Auto-resolve alerts where possible:** PagerDuty incidents that resolve before the on-call ack are auto-acknowledged and downgraded to digest.
- **Quarterly alert review:** every alert is reviewed for false-positive rate. Alerts with >30% false positive rate are tuned, downgraded, or deleted.
- **Symptom-based alerting:** alerts target user-visible symptoms (latency, error rate, journey failure), not cause (CPU, memory, query duration). Cause-based alerts are advisory; symptom-based alerts page.

## 10. Real-User Monitoring for the Frontend

### 10.1 Why RUM

Server-side metrics tell us the API is healthy. They do not tell us the user's experience. A 100 ms API can feel slow if the frontend is shipping a 5 MB bundle over 3G; a 500 ms API can feel snappy if the page is rendering optimistically.

Real-User Monitoring (RUM) instruments the frontend in production to capture the actual user experience: Core Web Vitals, custom timing marks, error rates, and session traces.

### 10.2 RUM Stack

SalisAuto uses Sentry's Performance Monitoring for RUM, with `@sentry/browser` injected into the React entry point:

```typescript
import * as Sentry from '@sentry/browser';
import { BrowserTracing } from '@sentry/tracing';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENVIRONMENT,
  release: import.meta.env.VITE_GIT_SHA,
  integrations: [new BrowserTracing()],
  tracesSampleRate: 0.1, // 10% of sessions
  beforeSend(event, hint) {
    // Redact PII from breadcrumbs
    return redactPII(event);
  },
});
```

### 10.3 Core Web Vitals

The three Core Web Vitals — LCP (Largest Contentful Paint), FID (First Input Delay, replaced by INP — Interaction to Next Paint — in 2024), CLS (Cumulative Layout Shift) — are captured and surfaced per route:

| Metric | Good | Needs improvement | Poor |
|---|---|---|---|
| LCP | < 2.5 s | 2.5–4.0 s | > 4.0 s |
| INP | < 200 ms | 200–500 ms | > 500 ms |
| CLS | < 0.1 | 0.1–0.25 | > 0.25 |

SalisAuto's current production p75 (the metric Google uses for ranking) is LCP 2.1 s, INP 180 ms, CLS 0.06 — all "good." The mobile-3G simulation in staging produces LCP 4.2 s, which is the target for the 2026 performance programme.

### 10.4 Custom Timing Marks

The frontend emits custom marks for product-critical interactions:

```typescript
performance.mark('job-card-form-mount');
// ... form rendering ...
performance.mark('job-card-form-ready');
performance.measure('job-card-form-ttr', 'job-card-form-mount', 'job-card-form-ready');
```

These marks flow into Sentry and are surfaced on the per-route dashboards. The metric "time-to-ready for the job-card form on mobile" becomes a tracked SLI.

### 10.5 Frontend Error Tracking

Sentry catches React errors, unhandled promise rejections, and `window.onerror` events. Each error is grouped by stack trace fingerprint. The error tracking integrates with Linear: a new error type opens a Linear ticket; an error rate spike pages the on-call.

## 11. The Cost of Observability and How We Manage It

Observability is not free. At SalisAuto's current scale, the observability stack costs roughly $4,500 per month — about 12% of total infrastructure spend. The breakdown:

| Component | Monthly cost (USD) | Driver |
|---|---|---|
| Prometheus (managed) | $400 | Metric series count |
| Loki (hot logs) | $1,800 | Ingestion volume |
| S3 + Glacier (warm/cold logs) | $300 | Storage volume |
| Jaeger / Elasticsearch | $700 | Trace storage |
| Grafana Cloud (visualisation) | $400 | User seats |
| Sentry | $500 | Error count + RUM sessions |
| PagerDuty | $400 | User count |

The team controls cost through:

- **Sampling.** Traces at 1–10%; logs filtered (no `debug` in prod by default).
- **Cardinality discipline.** Per-tenant metrics are forbidden; tenant_id goes in traces, not metrics.
- **Tiered retention.** Cold logs are 2% of hot cost.
- **Aggressive Loki query review.** Expensive queries are flagged and the engineer is offered a more efficient alternative.

The observability budget is reviewed quarterly. It is treated as a fixed overhead of the engineering practice, not a variable cost to minimise.

## 12. Use Cases

### Use Case 1 — Tuesday Morning Slow Page

A customer-success engineer reports that the customer portal is slow this morning for a specific tenant. The on-call engineer opens the per-tenant drill-down dashboard, sets the tenant_id variable. The dashboard shows p95 latency at 2.4 s, up from a baseline of 280 ms. The trace search filters for slow traces from that tenant. A representative trace shows a 1.8 s span on a `SELECT FROM job_cards JOIN customers JOIN vehicles WHERE garage_id = ?` query. The slow-query log surfaces a missing index that was needed after a recent schema change. A migration adds the index `CREATE INDEX CONCURRENTLY ... ON job_cards (garage_id, status)`. The latency returns to baseline within five minutes of index creation. Total time from report to resolution: 22 minutes.

### Use Case 2 — Payment Processing Sev-1

A burn-rate alert fires: payment success rate dropped below 99.9% over the last fifteen minutes. PagerDuty pages the payment-eng on-call. The on-call opens the payment dashboard. Stripe's gateway latency has tripled. The Stripe status page confirms a Stripe incident affecting `me-south-1`. The on-call switches the primary gateway to PayPal via feature flag (a planned fallback). Payment success returns to baseline within four minutes. The on-call opens an incident ticket, monitors the situation, and switches back to Stripe when the Stripe incident is resolved.

### Use Case 3 — ZATCA Submission Failure Pattern

A weekly digest surfaces a pattern: ZATCA submission failures are concentrated in the 11:00–13:00 KSA window. The on-call team investigates. Trace analysis reveals that the ZATCA API consistently rate-limits during peak Saudi business hours. The team adds adaptive rate-limiting (token-bucket) on the SalisAuto side, smoothing submissions across the peak window. The failure pattern disappears the following week.

### Use Case 4 — Tracking Down a Mobile-Only Bug

A customer reports an "occasional" issue on iOS: job-card creation fails about 5% of the time. Sentry's RUM dashboard surfaces a JavaScript error on iOS 17 specifically, in a Date parsing routine. The error has a 3.2% rate on iOS 17 versus 0.0% on iOS 18 and Android. The engineer reproduces with a Date input containing the Arabic-Eastern numeral digits. The fix is a Unicode normalisation step in the date parser. Sentry verifies the fix on the next release.

### Use Case 5 — Capacity Planning From Dashboards

The engineering team's quarterly capacity review pulls the database dashboard's connection count, the Node.js event-loop lag, and the BullMQ queue depth over the past quarter. The growth trend extrapolates to a connection-count ceiling within three months at current adoption pace. The team plans the pgBouncer rollout (see `03_database_performance_operations.md`) ahead of the ceiling. The capacity planning is data-driven, not panicked.

## 13. Related Topics

- `00_theme_overview.md` — SPACE framework context.
- `01_cicd_pipeline.md` — Pipeline observability metrics.
- `03_database_performance_operations.md` — Database-specific metrics.
- `04_caching_strategy.md` — Cache hit-ratio metrics.
- `10_sre_oncall.md` — On-call escalation; alert response.
- `_TOPIC_FULL/23_operations_runbooks.md` — Original monitoring guide (this document is the deeper expansion).

## 14. Sources

- Beyer, Jones, Petoff, Murphy. *Site Reliability Engineering.* O'Reilly, 2016.
- Beyer, Murphy, Rensin, Kawahara, Thorne. *The Site Reliability Workbook.* O'Reilly, 2018.
- Majors, Fong-Jones, Miranda. *Observability Engineering.* O'Reilly, 2022.
- Brendan Gregg. *Systems Performance.* Addison-Wesley, 2nd ed. 2020.
- Tom Wilkie. "RED method." Weave Works blog, 2018.
- OpenTelemetry Specification (2025).
- Prometheus, Grafana, Loki, Jaeger documentation (2025).
- Google's Core Web Vitals documentation (2024–2025 — INP replaces FID).
- Sentry RUM documentation (2025).
- Internal: `_TOPIC_FULL/23_operations_runbooks.md`.

## 15. Audiences

- **SRE engineers** — primary owners; reference for the observability stack they maintain.
- **Product engineers** — instrumentation expectations and dashboard patterns.
- **On-call engineers** — alert response and dashboard navigation.
- **Engineering leadership** — DORA/SPACE measurement and capacity planning.
- **Enterprise prospects** — technical-trust evidence (we know how to run this).
- **Acquirer due-diligence** — engineering maturity evidence.
