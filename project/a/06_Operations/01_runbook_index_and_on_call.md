# Runbook Index and On-Call

| | |
|---|---|
| **Audience** | On-call engineers, SRE and DevOps, engineering managers, support leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_deployment_and_release_procedure.md](02_deployment_and_release_procedure.md) · [03_monitoring_and_incident_response.md](03_monitoring_and_incident_response.md) · [04_backup_recovery_and_dr.md](04_backup_recovery_and_dr.md) · `../03_Architecture/04_deployment_and_infrastructure.md` |

## Summary

This document is the entry point for operating SALIS AUTO in production. It indexes the runbooks that exist, states the operational contract they protect, defines the on-call rotation and escalation model, and lists the daily, weekly, monthly and quarterly rituals that keep the platform healthy. Start here at 03:00; the linked documents hold the detail.

## Operational contract

| Commitment | Value |
|---|---|
| Uptime | 99.5% baseline; 99.9% Standard tier; 99.95% Premium tier |
| Latency | API under 200 ms average; SLA 95th percentile under 500 ms |
| Recovery objectives | RTO 2 hours, RPO 15 minutes (headline SLO); PITR scenarios reach RPO under 1 minute |
| Throughput | 10,000 transactions per minute |
| Retention | Financial records 7 to 10 years per ZATCA guidance; audit log indefinite |
| Support response (P1) | Basic 24 h, Standard 8 h, Premium 2 h |

Engineering practice is measured against the DORA four keys (deployment frequency, lead time for changes, change failure rate, mean time to restore) and reviewed monthly.

## Runbook index

| ID | Runbook | Where |
|---|---|---|
| OPS-01 | Deploy and release (Docker Compose, PaaS), rollback | [02_deployment_and_release_procedure.md](02_deployment_and_release_procedure.md) |
| OPS-02 | Monitoring, alert thresholds, incident severity and response | [03_monitoring_and_incident_response.md](03_monitoring_and_incident_response.md) |
| OPS-03 | Backup, restore, business continuity | [04_backup_recovery_and_dr.md](04_backup_recovery_and_dr.md) |
| DB-01 | Migrations, monitoring queries, restore drill | `../04_Data/03_database_operations_migrations_backups.md` |
| RB-001 | Cloud region outage, failover to standby region | DR runbook library (wave 1, theme 12) |
| RB-002 | Database corruption or wrong delete, point-in-time recovery | DR runbook library |
| RB-003 | Key-person unavailability, succession activation | DR runbook library |
| RB-004 | Ransomware containment, recovery, regulatory notification | DR runbook library |
| RB-005 | Accidental mass delete, targeted restore and backfill | DR runbook library |
| RB-006 | OpenAI outage, graceful AI degradation | DR runbook library |
| RB-007 | Twilio outage, alternative SMS path | DR runbook library |
| BCP | Business continuity plan (activation, critical processes, personnel matrix, communications tree) | Wave 1, theme 12 |

Every runbook follows the same structure: pre-conditions, detection, decision tree, declaration, containment, recovery commands, verification, communication checkpoints (T+15, T+60, T+120), stand-down, post-incident review within 72 hours.

## On-call model

| Element | Rule |
|---|---|
| Rotation | One primary and one secondary engineer per week; handover on Sunday morning KSA time with a written summary |
| Paging | Uptime monitor and alert rules page the primary; the secondary is paged after 10 minutes without acknowledgement |
| Escalation | On-call must page an Incident Commander within 15 minutes of a P1 or a BCP trigger; the IC (CTO for technical, CISO for security, COO for operational) owns declaration and stand-down |
| Break-glass access | Elevated production credentials are issued only during a confirmed incident, require MFA, are logged, and expire within 24 hours; the CISO reviews issuance weekly |
| Logging | Every step is logged in the incident channel with timestamp and operator initials; command output is stored in the incident folder |
| Customer communication | Status page update within 15 minutes of P1 declaration; tier-appropriate notifications per the SLA |
| Regulator communication | Security incidents affecting personal data follow PDPL and NCA-ECC notification timelines; ZATCA is informed if invoice clearance is interrupted |

## Severity definitions

| Level | Definition | Examples |
|---|---|---|
| P1 | Complete outage or critical function unavailable for all users | Platform down, authentication failure, database unavailable, ZATCA clearance failing for all tenants |
| P2 | Major function degraded for many users | Payments failing for one gateway, WebSocket updates stalled, reports timing out |
| P3 | Minor function degraded or single tenant affected | One tenant's integration failing, a report export error |
| P4 | Cosmetic or low-impact | UI glitch, translation gap |

## Health rituals

| Cadence | Tasks |
|---|---|
| Daily | Review overnight alerts, error rate and latency dashboards; confirm the backup job succeeded; check queue depth and WebSocket connection counts; scan security logs for lockouts and unusual logins |
| Weekly | Review slow queries and connection pressure; review dependency and image updates; rotate on-call; review open incidents and action items |
| Monthly | DORA metrics review; capacity review against the 30% headroom rule; restore one backup to a scratch database; review access lists and break-glass issuance |
| Quarterly | Full restore-and-time drill on the first Monday of the quarter; tabletop exercise (cyber attack Q1, regional outage Q2, insider breach Q3, key-person loss Q4); BCP review and re-publish; certificate and secret rotation audit |
| Annually | Live DR drill; board review of the BCP; SLA and tier review |

## Environment and access basics

- Production runs the Docker Compose stack (Caddy, app on port 5000, PostgreSQL 16, Redis 7, Uptime Kuma) on a VPS; Railway and Render configurations exist as alternatives; earlier deployments ran on Replit.
- Health endpoints: `/api/health`, `/api/health/ready`, `/api/health/live`; `/openapi.json` doubles as a server-up check.
- Configuration comes only from environment variables (`DATABASE_URL`, `SESSION_SECRET`, `REDIS_URL`, gateway and API keys). Seeded demo accounts must never remain enabled on internet-reachable environments; rotate them at first deploy.
- Subdomain pattern for public surfaces: `app`, `admin`, `tech`, `customers` and `status` under the production domain.

## Open items

- Confirm the paging tool and rotation calendar in use (PagerDuty is referenced in the DR library) `[to confirm]`.
- Confirm the current primary production host so the runbooks name one environment `[to confirm]`.
