# Maintenance Schedule and Runbooks

| | |
|---|---|
| **Audience** | On-call engineers, DevOps, Tech Lead, support leads who escalate incidents |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_deployment_guide.md](./01_deployment_guide.md), [03_backup_and_recovery.md](./03_backup_and_recovery.md), `../09_Security & Compliance/01_security_controls.md`, `../10_Customer Experience & Support/02_support_operations.md` |

## Summary

This document sets the recurring maintenance rhythm for a SALIS AUTO production instance and gives short runbooks for the alerts an on-call engineer is most likely to receive. It draws on the monitoring and logging guide, the operations runbooks brief, and the QA plan's bug lifecycle. Each runbook is written to be followed at 3 a.m. without further reading.

## Operational contract

| Commitment | Value |
|---|---|
| Uptime baseline | 99.5% (Basic tier); 99.9% and 99.95% on higher tiers |
| Service credits on SLA miss | 5% / 10% / 15% by tier |
| API latency | under 200 ms average; SLA 95th percentile under 500 ms |
| Initial page load | under 3 s |
| Recovery time objective (typical) | 1 to 2 hours for a full database failure |
| Recovery point objective (PITR) | under 1 minute |
| Financial record retention | 10 years (ZATCA and Saudi VAT) |

## Maintenance calendar

| Cadence | Task | Owner |
|---|---|---|
| Daily | Review error-tracking dashboard for new exception signatures; confirm backup job completed; review ZATCA clearance reconciliation report | On-call, Finance |
| Daily | Check Uptime Kuma probe history and any overnight alerts | On-call |
| Weekly | Review slow-query log and API latency percentiles; triage ZATCA certificate expiry alerts; rotate log files (20 MB, 14-day retention) | DevOps, Tech Lead |
| Weekly | Refresh the PDPL-cleansed staging snapshot | DevOps |
| Monthly | Apply OS and container base-image patches; review dependency audit output; review clearance success rate | DevOps, Tech Lead |
| Quarterly | Full backup restore drill timed against RTO (first Monday of the quarter); access review; phishing simulation; vendor performance review | DevOps, Ops |
| Annually | Penetration test by a Saudi-licensed firm; security training refresh; compliance attestation; policy review | Tech Lead, Ops, Legal |

Patch SLA from the security plan: critical within 7 days, high within 30 days, medium within 90 days.

## Monitoring and alert thresholds

| Signal | Warning | Critical |
|---|---|---|
| Error rate | above 1% | above 5% |
| Response time | above 1,000 ms | sustained, with user reports |
| Memory | above 800 MB or 80% | pool exhaustion |
| CPU | above 80% | sustained above 80% |
| Active DB connections | above 100 | pool exhausted |
| Disk | below 10% free | write failures |
| Payment failures | any spike | any confirmed failed capture |
| Security | anomalous logins, privilege changes, large exports | confirmed breach |

Info-level notifications: deploy complete, backup complete, scheduled maintenance. Channels planned: email, Slack, SMS. Every response carries an `x-request-id` header; request logs record method, path, status, request id, and duration. Logging rules: never log passwords, API keys, card numbers, session tokens, or personal data.

## Runbook: application down (liveness failing)

1. Confirm with the uptime monitor and a direct call to the liveness endpoint.
2. Check container status; if the `app` container is restarting, read its last 200 log lines.
3. If the migrate service failed, the app never started: read the migrate logs, fix or revert the migration, redeploy.
4. If the database is unreachable, follow the database runbook below.
5. If the cause is a bad release, roll back (runbook below).
6. Post a status-page update within 15 minutes; use the outage macro across in-app, email, and WhatsApp.

## Runbook: readiness failing but process alive

1. Readiness checks database connectivity. Check the postgres container health and connection count.
2. If connections are exhausted, identify the offending queries and restart the app to release the pool.
3. If Redis is down, rate limiting and queues degrade; restart Redis and confirm append-only persistence recovered.
4. Verify readiness returns healthy, then check queued jobs drained.

## Runbook: rollback a release

1. Declare the incident and note the current tag.
2. Check out the previous release tag on the VPS.
3. If the failed release included a migration that is not backward compatible, restore the pre-release backup first (see backup document); additive migrations can stay.
4. Rebuild and restart with the standard compose command.
5. Run the post-deploy smoke checklist.
6. File the postmortem within 5 business days.

## Runbook: ZATCA clearance failures

1. Distinguish outage from rejection. A Fatoora portal outage produces timeouts; a rejection returns a schema or signature error.
2. Outage: invoices queue and retry with exponential backoff. Alert if the backlog exceeds 1 hour. Keep Finance informed; B2C reporting has a 24-hour window.
3. Rejection: surface the explanation to the tenant, file an engineering ticket automatically, and issue a corrected invoice within 1 hour (compliance KPI).
4. Certificate revoked or expired: the tenant is flagged and cannot issue new invoices; alert the Tech Lead and the customer; renewal alerts fire at 30, 7, and 1 days before expiry.
5. If submissions return a stub result, live credentials are not configured; confirm `ZATCA_CSID` and `ZATCA_API_URL` are set.

## Runbook: high error rate after deploy

1. Compare exception signatures before and after the deploy timestamp.
2. If a single endpoint dominates, check for the reversed-argument or query-key patterns that caused earlier regressions.
3. If errors exceed 5% for more than 10 minutes, roll back.
4. Otherwise hotfix under the Sev-1 24-hour rule and add a regression test.

## Runbook: security event

Follow the five-phase incident response: Detection (0 to 1 h), Containment (1 to 4 h), Investigation (4 to 24 h), Notification (24 to 72 h; regulator within 72 h of a confirmed breach under PDPL), Recovery (72 h onward). Named roles: Incident Commander, Database Lead, Application Lead, Communications Lead. Rotate any credential that may have been exposed. Full detail lives in the security folder.

## Seasonal operating notes

- **Ramadan.** Reduced support hours and shifted peak traffic to evenings; schedule maintenance windows after Taraweeh rather than mid-afternoon.
- **Hajj and Eid.** Demand surges before Eid; freeze non-essential releases in the week before.
- **Year-end.** VAT and ZATCA crunch; heightened-risk release rules apply through January.

## Open items

- Confirm the on-call rota and paging tool.
- Confirm Sentry (or equivalent) is enabled in production.
- Confirm the status page URL used in outage macros.
- Decide whether centralised log aggregation (CloudWatch, Datadog, or Loggly, 30 to 90 day retention) is in place or still planned.
