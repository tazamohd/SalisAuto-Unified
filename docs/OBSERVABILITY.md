# Observability

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-OBS-001 |
| Type | Normative |
| Owner | 05 Backend & Data (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/logger.ts`, `server/src/routes/health.ts` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Operations](OPERATIONS.md) · [Error Handling](ERROR_HANDLING.md) · [Security](system/security/security-architecture.md)

---

## 1. What exists

| Pillar | State |
|--------|-------|
| Structured logs | **Implemented** — JSON, redacted, request-correlated |
| Health and readiness endpoints | **Implemented** |
| Audit trail | **Implemented** — append-only `audit_log` |
| Metrics | **Not implemented** — no Prometheus, no OpenTelemetry, no exporter |
| Tracing | **Not implemented** |
| Error aggregation | **Not implemented** — no Sentry or equivalent |
| Alerting | **Not implemented** |
| Dashboards | **Not implemented** |

This document describes the first three honestly and lists the rest as gaps.
Nothing below claims a capability the code does not have.

---

## 2. Logging

Fastify's logger, configured in `server/src/logger.ts`.

### JSON in every environment

There is deliberately no pretty-printer. A pretty-printer is a developer
convenience that would introduce a second, unredacted formatting path into the
process.

### Redaction at the serialiser

A log line is a place personal data leaks to, with a long retention period and
a wide audience. Redaction is applied at the serialiser, not by remembering not
to log something. Censored as `[redacted]`:

| Class | Paths |
|-------|-------|
| Credentials in transit | `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]`, `req.headers["idempotency-key"]` |
| Credentials in bodies | `req.body.password`, `req.body.newPassword`, `req.body.otp`, `req.body.token`, `req.body.refreshToken` |
| Personal data | `req.body.phone`, `req.body.email`, `req.body.buyerVatNumber` |
| Wildcards | `*.password`, `*.passwordHash`, `*.refreshToken`, `*.accessToken`, `*.codeHash` |

**Adding a field that carries a secret or personal data means adding it to
`REDACT_PATHS` in the same change.** There is no gate that enforces this; it is
a review obligation.

### Request serialiser

A request is logged as `{ id, method, url, ip }` — and `url` has its query
string stripped, because a query string carries filter values, search terms and
occasionally a token.

### Request id

The request id is the only handle a user can safely be given for a failure: it
correlates their report with the log line and discloses nothing about the
system. It is returned to the client on error responses — see
[Error Handling](ERROR_HANDLING.md).

### Level

`LOG_LEVEL` — one of `fatal`, `error`, `warn`, `info`, `debug`, `trace`,
`silent`. Default `info`.

---

## 3. Health and readiness

Two endpoints, both unauthenticated, both disclosing nothing beyond their
answer.

| Endpoint | Question | Touches the database |
|----------|----------|----------------------|
| `GET /health` | Is this process running? | **No** |
| `GET /ready` | Can it serve traffic? | Yes — `select 1` |

`/health` returns `{ status: "ok", uptimeSeconds }`.

`/ready` returns `{ status: "ready" }`, or `503` with
`{ status: "unavailable" }` and an `err` log line when the probe fails.

**Wire these to the right probes.** `/health` is the liveness probe and `/ready`
is the readiness probe. Pointing liveness at `/ready` means a database blip
restarts every healthy container — which is exactly the outage the split
prevents.

---

## 4. Audit trail

`audit_log` is append-only and enforced by statement-level triggers, so it
answers "what happened and who did it" even against a caller trying to erase
the answer. A mutation and its audit row commit in one transaction. See
[Database](DATABASE.md).

The audit log is a compliance and forensics record. It is not a metrics source
and should not be queried on a request path.

---

## 5. Gaps and what closing them requires

| Gap | Minimum to close |
|-----|------------------|
| No metrics | An exporter and a scrape target; decide on RED (rate, errors, duration) per route before instrumenting |
| No tracing | Trace context propagated from the app through the API to the database |
| No error aggregation | Errors are logged and then unaggregated — a recurring 500 is invisible until someone greps |
| No alerting | Nothing pages on readiness failure, error-rate rise, or a failed migration |
| No log shipping | Logs go to stdout with no documented destination or retention period |
| No SLO definition | [`system/sla-document.md`](system/sla-document.md) states commitments that nothing currently measures |
| No PII retention policy for logs | Redaction limits exposure; retention is undefined |

Until metrics and alerting exist, operational awareness depends on someone
looking. That is a production-readiness gap, not a preference.
