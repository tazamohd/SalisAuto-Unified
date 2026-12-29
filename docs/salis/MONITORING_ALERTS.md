# Monitoring and alert list — recorded result (P7 readiness, V5-25)

**Outcome: recorded.** The signals the API emits are implemented and verified
below; the paging/alerting stack that consumes them is **not provisioned** —
that is a human action (GO_LIVE P-23), not a code gap, and this document does
not claim otherwise.

## 1. What the API emits today (verified against the code)

| Surface | Where | Notes |
| --- | --- | --- |
| `GET /health` | `server/src/routes/health.ts` | Liveness; answers while degraded |
| `GET /ready` | `server/src/routes/health.ts` | Readiness incl. database reachability; the deploy script waits on it |
| `GET /metrics` | `server/src/observability/plugin.ts` (`METRICS_PATH`) | Prometheus text, token-gated (404 on a bad token) |
| Structured logs | `server/src/logger.ts` | JSON, request-correlated, redaction at the serialiser (`REDACT_PATHS`) |
| Audit trail | append-only `audit_log` | Observability surface for who-did-what |

Metrics (`server/src/observability/metrics.ts`, hand-rolled, no exporter
dependency):

- `http_requests_total{method,route,status_class}` — counter; `route` is the
  route template (e.g. `/api/v1/customers/:id`) or `unmatched`; **no tenant
  label by design**.
- `http_request_duration_seconds` — histogram, buckets 0.005 … 10 s, same
  labels.
- Process gauges: CPU, resident/heap memory, event-loop lag quantiles,
  `process_start_time_seconds`.

Not implemented (by honest record in `docs/OBSERVABILITY.md` §4): tracing,
error aggregation, dashboards, and any alert *delivery*.

## 2. The alert list

The normative, maintained alert list is
[`docs/29_OPERATIONS_DEVOPS/ON_CALL.md`](../29_OPERATIONS_DEVOPS/ON_CALL.md) §5
— nineteen routes, **A-01 … A-19**, each with a condition over a metric the API
actually emits (or a check the repository makes possible), a proposed severity,
a first responder and a runbook link. Summary by theme:

| Theme | Alerts | Severity span |
| --- | --- | --- |
| Availability (`up`, `/ready`, restart loop) | A-01, A-02, A-03, A-09 | P0–P1 |
| Error ratio (5xx overall; provider routes) | A-04, A-05, A-06 | P0–P2 |
| Latency and saturation (p95, event loop, memory, DB connections) | A-07, A-08, A-10, A-11, A-16 | P1–P2 |
| Authentication (login-failure storm) | A-12 | P1–P2 |
| ZATCA (drain failed, deadline risk, CSID expiry) | A-13, A-14, A-15 | P0 escalation–P2 |
| Backup and restore (backup failed, drill stale, disk low) | A-17, A-18, A-19 | P1–P2 |

Every threshold there is **[D] proposed** until the owner ratifies SLOs;
ON_CALL.md says to retune them against the latency baseline in the latest load
test — now also recorded here as [`LOAD_TEST.json`](LOAD_TEST.json).

## 3. What remains before alerts can fire — release-readiness view

| # | Gap | Owner action |
| --- | --- | --- |
| 1 | No Prometheus/Alertmanager (or equivalent) is provisioned; A-01…A-12 are definitions with nothing to load them | **[H]** choose and provision the stack (GO_LIVE P-23) |
| 2 | No external uptime check for A-03 | **[H]** same decision |
| 3 | A-16 (DB connections) and A-19 (disk) need a database/host exporter | **[D] tooling** |
| 4 | A-13 needs a log alert (the API runs the ZATCA drain itself); A-14/A-15 need the SQL checks scheduled on the admin connection | **[H]** set up per ON_CALL §5 and §7.3 |
| 5 | Thresholds are proposed, not ratified | **[D]** owner ratifies SLOs; record in ON_CALL.md |

Until §3 is done, the monitoring readiness state is: **signals ready, delivery
not provisioned** — acceptable for staging, a named release blocker for
production go-live (see
[`RELEASE_APPROVAL_CHECKLIST.md`](RELEASE_APPROVAL_CHECKLIST.md)).
