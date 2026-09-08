# Observability and Incident Response

| | |
|---|---|
| **Audience** | On-call engineers, DevOps, support tier 3 and 4, security officer |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_deployment_runbook.md](02_deployment_runbook.md) · [04_maintenance_calendar.md](04_maintenance_calendar.md) · [../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md](../07_Quality_Assurance_and_Testing/03_bug_triage_and_release_criteria.md) · [../09_Security_Compliance_and_Governance/01_security_program.md](../09_Security_Compliance_and_Governance/01_security_program.md) |

## Summary

This document describes how SALIS AUTO is observed in production (metrics, logs, traces, uptime probes, alerts), the service-level objectives the observability underwrites, and the incident response process from detection to post-mortem. It records the current tooling, the phased upgrade plan, and the roles and communication rules during an incident.

## Observability stack

| Signal | Current | Planned |
|---|---|---|
| Uptime | Uptime Kuma on the compose network probing liveness and readiness; earlier external pings via UptimeRobot (5-minute interval, 30 s timeout) | Status page for customers |
| Metrics | Host and container CPU, memory, network; alert thresholds | Grafana dashboards as code, SLI/SLO per service with error budgets |
| Logs | Structured JSON logging (Winston) with daily rotation (20 MB, 14 days); request logs carry method, path, status, request id, duration | Centralised aggregation with 1-year retention (CloudWatch, Datadog, or equivalent) |
| Errors | Sentry when `SENTRY_DSN` and `VITE_SENTRY_DSN` are set | Alert routing to on-call |
| Traces | `x-request-id` on every response | OpenTelemetry distributed tracing across API, queue, and integrations |
| Database | `pg_stat_activity` for queries over 5 minutes; `pg_stat_statements` for slowest queries and connection counts | Automated slow-query alerts |
| Security | Audit log of admin actions; failed-login, privilege-escalation, and large-export anomaly alerts | SIEM-light with quarterly access review |

Three-phase upgrade plan: immediate (structured logging, health endpoint, error tracking); month 1 (uptime monitoring, performance dashboard, alerts); month 2 (log aggregation, APM, per-incident runbooks).

## Logging discipline

- Never log passwords, API keys, card numbers, session tokens, or personal data.
- Do log request method, path, status, duration, authentication events, database errors, external API failures, and security events.
- Retention: centralised logs 1 year; login history 2 years; system events 1 year; financial audit records 7 to 10 years per policy.

## Alert thresholds and severity tiers

| Tier | Conditions | Channel |
|---|---|---|
| Critical | App down, database lost, error rate above 5%, payment failures, security breach | Page on-call; email, chat, SMS |
| Warning | Error rate above 1%, response time above 1 s, memory above 80% or 800 MB, CPU above 80%, active connections above 100, pool exhausted, disk under 10% | Chat and email |
| Info | Deploy complete, backup complete, scheduled maintenance | Chat |

## Service-level objectives

| Dimension | Standard | Premium | Enterprise (negotiated) |
|---|---|---|---|
| Uptime (rolling 30 days) | 99.5 to 99.9% | 99.95% | 99.99% |
| P50 / P95 API latency | < 200 ms / < 800 ms | < 150 ms / < 500 ms | < 100 ms / < 300 ms |
| Frontend LCP on 3G | < 3 s | < 2 s | < 1.5 s |
| RPO / RTO | < 5 min / < 4 h | < 60 s / < 1 h | < 60 s with cross-region / < 30 min |
| Sev-1 response | < 30 min business hours | 24/7 < 15 min | 24/7 < 5 min |
| Sev-1 resolution | < 4 h | < 2 h | < 1 h |
| Maintenance window | Friday 02:00 to 04:00 KSA, notified in advance | Same with hot standby | Zero-downtime |

Internal engineering targets are tighter than the contractual figures (about 80% of the customer-facing objective) to leave room for variance. The commercial SLA card in section 03 governs contracts; this table is the engineering view.

## Incident response process

The security programme defines five phases; the operational timeline attaches targets to each.

| Phase | Target window | Actions |
|---|---|---|
| Detection | 0 to 1 h | Alert fires or report received; on-call acknowledges (Sev-1 within 15 min); incident channel opened; severity assigned |
| Containment | 1 to 4 h | Limit blast radius: disable feature flag, roll back, isolate tenant, revoke credentials; customer status update |
| Investigation and eradication | 4 to 24 h | Root cause with request ids and audit log; fix prepared with regression test; two reviewers for compliance code |
| Notification | 24 to 72 h | Affected customers informed; regulators notified where statutory (PDPL; 72-hour framework where GDPR applies); ZATCA-relevant incidents recorded |
| Recovery and review | 72 h+ | Service fully restored; post-mortem within five business days; actions tracked; test added |

Incident roles: Incident Commander, Database Lead, Application Lead, Communications Lead, with a documented contact tree. Tier-4 escalation is the Tech Lead.

## Communication rules during an incident

- Customer-facing updates every hour for Sev-1 until resolved, using the outage macro across in-app, email, and WhatsApp.
- Status page updated before internal chatter.
- No speculation on cause in customer messages; state impact, workaround, and next update time.
- SLA credits applied automatically for qualifying breaches; apology macro sent.

## Post-mortem template

1. Summary and impact (tenants, duration, data).
2. Timeline with timestamps.
3. Root cause and contributing factors.
4. What went well and what did not.
5. Action items with owners and dates.
6. Tests added and runbook changes.
7. SDAIA or PDPL addenda if AI or personal data were involved.

## ZATCA-specific failure handling

- Fatoora portal outage: queue and retry with exponential backoff; alert if backlog exceeds 1 hour.
- Certificate revoked: tenant flagged and cannot issue new invoices; alert Tech Lead and customer.
- Schema rejection: surface to tenant with explanation; engineering ticket auto-filed.
- KPIs: clearance success at or above 99.5%; replacement invoice within 1 hour of rejection.

## Open items

- Confirm which log-aggregation and tracing tools are live versus planned `[to confirm]`.
- Publish the customer-facing status page URL `[to confirm]`.
