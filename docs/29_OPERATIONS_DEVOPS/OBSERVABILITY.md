**Status:** NORMATIVE · **Owner:** Operations architect

# Observability

What this system can be observed with today, and what it cannot. This describes instrumentation **present in the repository**, not a monitored production service: nothing here is deployed, nothing is collecting, and no dashboard, alert or metric series exists anywhere in this workspace. Where a signal is absent, this document says so plainly rather than describing what would be nice to have.

> **Corrected 2026-10-27 (MVP-26 · C050).** §4 below is now accurate again, and
> two rows that read "Absent" were the reason a working feature came to be
> written off as missing: the metrics code ships in every build
> (`server/src/observability/`) and is merely **off** until `METRICS_TOKEN` is
> set, and the alerting **routes** ship as code and as a deployment pack
> (`deploy/monitoring/`) while the **sink** — the place a page is delivered to —
> is the operator's. `GET /diagnostics/observability` now answers the difference
> from inside the running process: `metrics.codePresent` (always true) beside
> `metrics.enabled` (this deployment's choice), and `paging.configured` beside
> the keys that would turn it on. The rows that are still absent are marked
> as such below.

Three real observability surfaces exist: two HTTP probes, a structured redacting log, and an immutable audit trail. Everything beyond those three is absent.

---

## 1. Health and readiness probes

Both are defined in `server/src/routes/health.ts` and are listed in the `PUBLIC_PATHS` set in `server/src/app.ts`, so they are unauthenticated. Neither discloses anything beyond its own answer.

| Probe | Response | Behaviour |
| --- | --- | --- |
| `GET /health` | `{ status: "ok", uptimeSeconds: N }`, 200 | Liveness. **Never touches the database** — a database blip must not restart every healthy container. `uptimeSeconds` is `process.uptime()` rounded. |
| `GET /ready` | `{ status: "ready" }` 200, or `{ status: "unavailable" }` 503 | Readiness. Executes `select 1` through the Drizzle client. On failure it logs at error level with the caught error and returns 503. |

The separation is the point: an orchestrator maps `/health` to a liveness probe and `/ready` to a readiness probe, so a database outage removes instances from a load balancer without restarting them. `docs/system/operations/devops-guide.md` §7 records that mapping.

Limits worth knowing before relying on them:

- `/ready` tests connectivity, not capacity. A pool at its `DATABASE_POOL_MAX` ceiling with queries queueing can still answer `select 1` promptly.
- Neither probe reports a version, build, commit or migration state, so "which build is running" and "are migrations applied" have no observable answer.
- **Nothing polls either probe.** No uptime monitor, orchestrator manifest or healthcheck directive exists in this repository — `docker-compose.yml` has no `healthcheck` block. The probes are available; nobody is asking them.

## 2. Structured logging

Configured in `server/src/logger.ts` and passed to Fastify, which uses Pino.

| Property | Value |
| --- | --- |
| Format | JSON in every environment. There is deliberately no pretty-printer: a second formatting path would be a second, unredacted output channel. |
| Level | `LOG_LEVEL`, one of fatal, error, warn, info, debug, trace, silent; default info |
| Destination | stdout. **No log shipping, aggregation, retention or search is configured anywhere.** |

### 2.1 Redaction

Redaction happens at the serialiser, not by remembering not to log something. The censored paths cover the authorization and cookie headers, the idempotency key, `set-cookie`, and in request bodies `password`, `newPassword`, `otp`, `token`, `refreshToken`, `phone`, `email` and `buyerVatNumber`; plus wildcard paths for `password`, `passwordHash`, `refreshToken`, `accessToken` and `codeHash` at any depth. The censor value is `[redacted]`.

### 2.2 Request serialisation

The request serialiser emits exactly four fields: `id`, `method`, `url` **with the query string stripped**, and `ip`. Stripping the query string is deliberate — filters and search terms carry customer data.

The consequence for diagnosis is real and should be planned for: query parameters never appear in logs, so a slow or failing list request cannot be reproduced from the log line alone. The request id is the handle instead.

### 2.3 The request id

Every response carries `x-request-id` (`server/src/app.ts`), `x-request-id` is an allowed CORS header, every error envelope includes `requestId`, and the 500 message tells the user to quote it. The same id is written to the audit row for the mutation it caused. It is the one correlation key that links what a user saw, what the log recorded and what the database change was — and it discloses nothing about the system.

### 2.4 Error classification

`server/src/app.ts` maps failures onto a single error envelope with a stable code taxonomy: `ApiError` instances serialise themselves, Zod failures become field-level validation errors, and driver errors are unwrapped through the `cause` chain to find the real SQLSTATE so a unique violation answers 409 with the colliding field rather than 500. This makes error *classes* distinguishable in the logs — which matters, because nothing else counts them.

## 3. The audit log as an observability surface

`server/src/audit/audit.ts` writes one row per mutation **inside the same transaction as the change**, so there is no state in which a change happened and the record of it did not. The table is append-only at the database level: a trigger (`server/drizzle/0011_audit_log_statement_immutability.sql`) refuses UPDATE and DELETE, and `server/scripts/migrate.ts` additionally revokes those grants from the application role.

Each row carries: `id`, `orgId`, `branchId`, `actorId`, `actorRole`, `action`, `entity`, `entityId`, `before`, `after` (JSONB), `reason`, `source` (`api` | `seed` | `job` | `import`), `requestId`, `ip`, `userAgent`, `ts`. Indexes exist on (org, entity, entity id) and (org, timestamp).

This is the strongest observability asset the system has, and it is worth being explicit about what it can and cannot answer.

| It can answer | It cannot answer |
| --- | --- |
| Who changed what, when, from which address, under which role and request id | Anything about a read — queries and exports are not audit events |
| The before and after state of any mutation | Latency, throughput, error rate or resource use |
| Whether an approval respected its ceiling and segregation of duties | Anything at all when the API is not running |
| The full history behind every `GET .../history` endpoint | Trends, without someone writing the query — there is no reporting over it |

Audit payloads exclude credential-shaped values by design; the log is read by support staff, and a hash or token in it would be a credential leak with a long retention period.

## 4. What is NOT instrumented

Checked, not assumed. Each row below was verified against the dependency manifests, the source tree and the workflows.

| Signal | Status | Evidence |
| --- | --- | --- |
| Metrics | **Present, off by default.** `server/src/observability/metrics.ts` renders Prometheus text 0.0.4 — `http_requests_total`, the `http_request_duration_seconds` histogram and the process/Node gauges — and `server/src/observability/plugin.ts` serves `GET /metrics` behind a bearer token. It answers **404** when `METRICS_TOKEN` is unset, when the header is missing, when the token is wrong and when a valid user token is presented: the endpoint's existence is not disclosed. A 404 on `/metrics` therefore means *off or mistoken*, never *absent code*. `GET /diagnostics/observability` says which. | `server/src/observability/`; `GET /metrics`; `BACKUP_RESTORE_DRILL.md` §9 |
| Distributed tracing | **Absent.** No spans, no trace context propagation, no exporter. | No OpenTelemetry SDK or instrumentation package is a dependency of `server` or `app`. `@opentelemetry/api` appears in `server/package-lock.json` only as a transitive dependency of another package; nothing imports it and no tracer is registered. |
| Error tracking | **Absent.** | No Sentry, Rollbar or equivalent client in either workspace. Unhandled errors reach the log and the error envelope, and nowhere else. The runbooks' references to error-tracker alerts describe intended tooling. |
| Alerting and paging | **The rules and the routes are present; the sink is the operator's.** The alert catalogue is code (`server/src/ops/monitoring/catalogue.ts`), the deployed rules are `deploy/monitoring/rules/alerts.yml`, the routing is `deploy/monitoring/alertmanager/alertmanager.yml` and the named roster is `deploy/monitoring/oncall-roster.json` — the operator's file, with a template beside it. What is **absent** is a configured sink: no receiver in this repository points at a real responder, and the drill (`npm run ops:alert-drill`) reports `refused` with the keys that would turn paging on until an operator fills the roster and the transport. Nothing fires into nothing silently: `SalisPagingDeliveryFailing` watches the delivery path, and `SalisMetricsScrapeAbsent` separates "the scrape is gone" from "the code is gone". | `deploy/monitoring/`; `server/src/ops/monitoring/`; ON_CALL §5 |
| Dashboards | **Present as a definition, not as a running dashboard.** `deploy/monitoring/grafana/dashboards/salis-service-health.json` is the minimum dashboard: request rate and latency by route, failed sign-ins, payment and ZATCA 5xx, backup freshness and the paging-delivery counter. It needs a Grafana instance and a Prometheus behind it. | `deploy/monitoring/grafana/` |
| Uptime monitoring | **Present as a definition.** A blackbox exporter probes `/health` and `/ready` from outside the deployment's network (`deploy/monitoring/prometheus.yml`), which is what A-03 needs. Nothing polls them until the operator starts the stack. | `deploy/monitoring/prometheus.yml`; ON_CALL A-03 |
| Log aggregation and retention | **Absent.** | Logs go to stdout. No shipper, no retention policy, no search. Once a container restarts, its logs are gone unless the host keeps them. |
| Frontend telemetry — real user monitoring, Core Web Vitals, JS error reporting | **Absent.** | No analytics or RUM script in `app/`; the CSP `connect-src 'self'` would block one anyway until deliberately widened. |
| Database observability | **Absent as instrumentation.** | No `pg_stat_statements` setup, no slow-query log configuration, no pool-utilisation gauge. PostgreSQL's own views are available to anyone with a psql session, which is not the same as monitoring. |
| Business and service-level metrics | **Absent.** | No job-throughput, invoice-issue-rate, approval-latency or any other service metric is computed or stored. The in-product reporting surfaces report business data to tenants; they are not operational telemetry. |
| Build and deployment observability | **Partial.** | GitHub Actions run history, the artefacts uploaded by `ci.yml` (gap report, golden-path record) and the PR report comment its `report` job posts are the only trend data the project keeps. There is no deployment marker, no version endpoint and no way to correlate a deployment with a behaviour change. |
| Synthetic transaction monitoring | **Absent in operation, present in CI.** | The Playwright smoke and golden-path suites are exactly the right shape for synthetic monitoring, but they run only in CI against a locally built preview, never against a deployed environment. |

### The consequence

The runbooks' trigger conditions can now fire — but only once an operator has started the monitoring stack, filled the roster and pointed the sink at a responder. Until then, detection is still a human noticing, and that remains the largest operational gap in this repository. What changed is that the gap is now a **configuration** gap with a documented checklist (`deploy/monitoring/README.md` §3) rather than a **code** gap, and that the difference is readable from inside the product: `GET /diagnostics/observability` says which half is missing.

`runbooks/performance-degradation.md` triggers on p95 latency, error rate, query time, pool utilisation, memory and CPU: the first, second, fifth and sixth are measured by the pack; pool utilisation and query time still are not. `runbooks/deployment-rollback.md` triggers on error rate and repeated probe failures: both are measurable now, and the A-09 restart-loop rule covers the "did it start with a deploy" case. `runbooks/database-failover.md` triggers on replication lag and an automated database-down alert: there is no replication, and the database-down signal is the readiness probe (A-03).

## 5. Minimum instrumentation to make the runbooks operable

| Priority | Capability | State |
| --- | --- | --- |
| 1 | An external uptime check against `/ready` with a notification target | **Definition shipped** (MVP-26): a blackbox probe on `/ready` and `/health` in `deploy/monitoring/prometheus.yml`, routed to A-03. The operator starts the stack and names the responder. |
| 2 | Log shipping with retention and search | **Absent.** The logs already exist and are already redacted; without shipping they vanish on restart and cannot be searched during an incident. |
| 3 | Request-rate, latency and error-rate metrics from the Fastify layer | **Shipped** (MVP-26): `server/src/observability/` and the A-04/A-05/A-07/A-08 rules. Off until `METRICS_TOKEN` is set. |
| 4 | Error tracking with grouping | **Absent.** Turns individual 500s into countable classes with a first-seen timestamp. |
| 5 | Database metrics — connections, slow queries, replication lag if a standby exists | **Partly.** The readiness probe is the database-down signal (A-03) and the `ON_CALL §7.1` SQL check covers connection exhaustion; a pool gauge and `pg_stat_statements` are still absent. |
| 6 | A version or build identifier on a probe response, and a deployment marker | **Absent.** Makes "which build is running" and "did this start after the deploy" answerable. The A-09 restart-loop rule works around the second half. |
| 7 | Tracing | **Absent, and least valuable at this architecture** — one API process and one database. Worth deferring until there is a second service. |

## 6. Related documents

| Document | Relationship |
| --- | --- |
| `deploy/monitoring/README.md` | The minimum monitoring deployment: what it is, the four things only an operator can do, the drill, and what it does not do |
| `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` | The alert catalogue this deployment implements (§5), the rungs (§4) and the playbooks (§7) |
| `server/src/ops/monitoring/catalogue.ts` | The alert catalogue in code — the source the deployed rules are checked against |
| `GET /diagnostics/observability` | The honest posture read: metrics code present vs enabled, paging configured or not, the catalogue |
| `docs/system/operations/monitoring-logging.md` | The longer reference on logging, error classification and the audit trail. |
| `docs/29_OPERATIONS_DEVOPS/RUNBOOK_INDEX.md` | The procedures whose trigger conditions depend on the signals listed here. |
| `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` | Where the probes and logs would run, once anything runs. |
| `docs/28_ITIL_SERVICE_MANAGEMENT/SERVICE_MANAGEMENT_MODEL.md` | Why incident, availability and capacity management are all TARGET. |
