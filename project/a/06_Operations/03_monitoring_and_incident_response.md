# Monitoring and Incident Response

| | |
|---|---|
| **Audience** | On-call engineers, SRE, support leads, incident commanders |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_runbook_index_and_on_call.md](01_runbook_index_and_on_call.md) · [04_backup_recovery_and_dr.md](04_backup_recovery_and_dr.md) · `../03_Architecture/04_deployment_and_infrastructure.md` |

## Summary

This document describes what SALIS AUTO monitors, the alert thresholds that page people, the logging and tracing conventions used to diagnose problems, and the incident response procedure from detection to post-incident review. It applies to every production environment regardless of host.

## Monitoring stack

| Layer | Tooling | What it watches |
|---|---|---|
| Uptime | Uptime Kuma (self-hosted, on the compose network, served at `status.<DOMAIN>`); external pinger such as UptimeRobot as a second opinion | `/api/health/live` and `/api/health/ready` every minute; public tracking and login pages |
| Application metrics | Host dashboard (CPU, memory, network) plus request logs aggregated by path | Latency percentiles, error rate, request volume, WebSocket connections |
| Errors | Sentry when `SENTRY_DSN` and `VITE_SENTRY_DSN` are set | Unhandled exceptions, release tagging, user-impact counts |
| Logs | Structured JSON logs (Winston pattern) with daily rotation (20 MB files, 14-day local retention); centralised store with 30 to 90 days retention | Method, path, status, `x-request-id`, duration, tenant id, user id |
| Database | `pg_stat_activity`, `pg_stat_statements`, connection counts | Long queries above 5 minutes, top 10 slow statements, pool saturation |
| Queues and cache | Redis metrics | Queue depth, job failures, memory |
| Integrations | Webhook delivery logs, provider status pages | Stripe, PayPal, Twilio, OpenAI, ZATCA Fatoora availability |
| Business health | Daily report | Invoices cleared vs failed, payments captured, failed logins, tenants with zero activity |

## Alert thresholds

| Signal | Warning | Page |
|---|---|---|
| CPU | above 80% for 5 minutes | above 90% for 10 minutes |
| Memory | above 800 MB (single-process baseline) | approaching container limit |
| Response time | p95 above 500 ms | p95 above 1,000 ms for 5 minutes |
| Error rate | above 1% | above 5% or any spike in 5xx on auth or invoices |
| Active DB connections | above 100 | pool exhausted or readiness failing |
| Readiness probe | one failure | three consecutive failures (container restarts) |
| Backup job | not run in 26 hours | not run in 48 hours |
| ZATCA clearance | failure rate above 2% | any tenant with all invoices failing |
| Certificate | expires within 14 days | expires within 3 days |
| Security | lockouts above baseline; new admin role granted | confirmed compromise signal |

Alerts route to the on-call primary; secondary after 10 minutes; Incident Commander for any P1 or BCP trigger (loss of platform access above 15 minutes, confirmed compromise).

## Logging and tracing conventions

1. Every response carries `x-request-id`; include it in every user-facing error and every support ticket.
2. Logs never contain passwords, tokens, session ids, card data or full national ids; the audit layer scrubs credentials before writing.
3. Audit events (state transitions, approvals, SOD rejections, permission changes) are written in the same transaction as the change and are append-only.
4. Tenant id and user id are attached to every application log line so incidents can be scoped to a tenant.
5. Log retention: application logs 1 year (archived), audit log indefinite.

## Incident response procedure

| Phase | Actions | Time target |
|---|---|---|
| Detect | Alert fires or support escalates; on-call acknowledges | 5 minutes |
| Triage | Classify P1 to P4; open incident channel named `inc-<date>-<slug>`; start the log | 10 minutes |
| Declare | For P1 or BCP triggers, page the Incident Commander; post the first status-page update | 15 minutes |
| Contain | Stop the damage: disable a failing integration, put a tenant in read-only, block an abusive IP, roll back a release | as fast as safe |
| Diagnose | Use request ids, Sentry, slow-query views and recent deploys; check provider status pages | continuous |
| Recover | Apply the relevant runbook (RB-001 to RB-007, rollback, restore) | within RTO (2 hours) |
| Communicate | Updates at T+15, T+60, T+120 minutes and at resolution; customers by tier; regulators where required | on schedule |
| Stand down | IC confirms verification checks pass; close the status incident | when verified |
| Review | Blameless post-incident review within 72 hours; actions tracked to closure; runbook updated | 72 hours |

### Communication templates

- Status page: "We are investigating degraded [function]. Next update in 30 minutes."
- Customer email (Premium and Enterprise): impact, workaround, expected resolution, request id for support.
- Regulator: security incidents involving personal data follow PDPL and NCA-ECC timelines; ZATCA is informed if clearance is interrupted for longer than the runbook threshold.

## Graceful degradation rules

| Dependency down | Behaviour |
|---|---|
| OpenAI | AI features return an explicit "assistant unavailable" state; scheduling and parts recommendation fall back to rules; no job is blocked |
| Twilio | SMS switches to the alternative path (email or WhatsApp where configured); OTP transport failure is surfaced, never silent |
| Payment gateway | Record payment as pending; allow cash and Mada capture; retry webhooks |
| ZATCA Fatoora | Invoices are held in a clearance queue with visible status; simplified invoices continue with reporting deferred within the allowed window |
| Redis | Rate limiting falls back to in-process limits; queues pause and resume |

## Support interface

Support tickets carry tier, tenant, request id and severity. SLA response targets: P1 24 h / 8 h / 2 h, P2 48 h / 24 h / 8 h, P3 and P4 5 / 3 / 1 business days for Basic, Standard and Premium. Support escalates to engineering through the incident channel for P1 and P2.

## Open items

- Confirm which centralised log destination is in use (CloudWatch, Datadog and Loggly were evaluated) `[to confirm]`.
- Confirm the status page product and its public URL `[to confirm]`.
