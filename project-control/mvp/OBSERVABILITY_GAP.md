# Observability gap

Date: 2026-10-06

## Present

- Health/readiness style server endpoints exist in the codebase.
- Structured logging is present.
- Audit-log evidence and platform audit mechanisms are present.
- Backup restore drill record exists.

## Missing or unverified

- Sentry/error tracking is absent from current evidence.
- Metrics endpoint/export is absent or not certified.
- Alert rules are absent or not certified.
- Real user monitoring is absent.
- Synthetic checks are absent.
- Production log retention and incident dashboards are not certified.

## Remaining sprint work

1. Define minimum production telemetry:
   - uptime/readiness
   - API latency/error rate
   - auth failures
   - payment/ZATCA failures
   - background job failures
   - DB connectivity and migration drift
2. Implement or configure metrics and alert sinks.
3. Add a release evidence page with screenshots or command output from the monitoring system.
4. Reclassify observability from repository-present to operations-ready only after the alerts fire in a test drill.
