# Backup, Recovery and Disaster Recovery

| | |
|---|---|
| **Audience** | On-call engineers, DBAs, incident commanders, COO and CTO |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_runbook_index_and_on_call.md](01_runbook_index_and_on_call.md) · [03_monitoring_and_incident_response.md](03_monitoring_and_incident_response.md) · `../04_Data/03_database_operations_migrations_backups.md` |

## Summary

This document defines how SALIS AUTO data is protected and how service is restored after loss: the backup tiers and schedule, the recovery objectives per scenario, the restore procedures, the disaster-recovery runbook library, and the business continuity plan that wraps them. It is exercised through quarterly drills and tabletop exercises, not shelved.

## Backup tiers

| Tier | Mechanism | Retention |
|---|---|---|
| Primary | Managed continuous point-in-time recovery when hosted on Neon (7 days free, 30 days paid); WAL archiving on self-hosted PostgreSQL; AES-256 at rest | 7 to 30 days |
| Secondary | Daily custom-format `pg_dump` from `scripts/backup-db.sh` (compose sidecar at `BACKUP_HOUR_UTC`, default 02:00 UTC) copied off-site to object storage via `BACKUP_*` and `AWS_S3_BUCKET` | 90 days daily; weekly archives 1 year; monthly archives 3 years |
| Tertiary | Encrypted local copy on the host or an operator workstation for the most recent archives | Rolling |
| Records | Financial records and invoices retained for regulatory purposes | 7 years per PRD and SRS; 10 years per the operations runbook for ZATCA VAT records; 5-year archival minimum in the product fact sheet |

Backups never contain plaintext secrets; the environment file is backed up separately in the secrets manager, not in the database dump.

## Recovery objectives

| Scenario | RTO | RPO |
|---|---|---|
| Recent data loss with PITR available | 15 to 30 minutes | under 1 minute |
| Complete database failure, restore from latest dump | 1 to 2 hours | up to 24 hours (daily dump) or 15 minutes with WAL |
| Partial corruption, restore selected tables | 30 minutes to 1 hour | as PITR |
| Accidental mass delete, targeted restore and backfill | 1 hour | as PITR |
| Hosting platform failure | 4 to 8 hours | as secondary tier |
| Region failure, failover to standby | 2 to 4 hours | 15 minutes |

Headline SLO across runbooks: RTO 2 hours, RPO 15 minutes. Where a runbook cannot meet it, the gap and the accepted risk are written in the runbook.

## Restore procedures

### Point-in-time recovery (RB-002)

1. Declare the incident and freeze writes to the affected tenant or the platform.
2. Identify the target timestamp from the audit log (last known good transaction).
3. Restore to a new branch or scratch database at that timestamp.
4. Verify row counts and spot-check the spine (customers, vehicles, job cards, invoices, payments) against the audit log.
5. Repoint `DATABASE_URL`, restart the app, run the health checks and the cross-role acceptance scenario.
6. Communicate at T+15, T+60, T+120; stand down when verified.

### Full restore from dump

1. Provision a new PostgreSQL instance (compose service or managed).
2. Restore the latest archive with `pg_restore` in a single transaction; do not restore over the damaged database.
3. Replay any migrations newer than the archive.
4. Verify as above, then promote by swapping `DATABASE_URL` in a maintenance window.

### Targeted table restore and backfill (RB-005)

1. Restore the archive into a scratch database.
2. Extract the affected tables (`pg_restore -t`) or the affected rows identified from the audit log.
3. Import with `COPY` into production inside a transaction; re-run integrity checks; reconcile invoice sequences with ZATCA records before releasing invoicing.

## Disaster-recovery runbook library

| ID | Scenario | Key steps |
|---|---|---|
| RB-001 | Cloud region outage | Disable writes at primary, fail health check to accelerate DNS failover, promote the standby database, update infrastructure state and DNS, warm application instances, re-enable signing with the standby key, verify, plan failback later |
| RB-002 | Database corruption or wrong delete | PITR as above |
| RB-003 | Key-person unavailability | Activate the succession matrix (primary, secondary, tertiary per role); release externalised tribal knowledge; re-issue credentials |
| RB-004 | Ransomware | Isolate, preserve evidence (IC may pause recovery), restore from immutable backups, rotate every secret, notify regulators within PDPL and NCA-ECC timelines |
| RB-005 | Accidental mass delete | Targeted restore and backfill |
| RB-006 | OpenAI outage | Switch AI features to explicit degraded mode; rules-based fallbacks; no workflow blocked |
| RB-007 | Twilio outage | Route SMS through the alternative provider or channel; surface OTP transport status |

Every runbook: pre-conditions, detection, decision tree, declaration, containment, recovery commands, verification, communication checkpoints, stand-down, post-incident review within 72 hours. Elevated production access uses a break-glass profile issued only during a confirmed incident, MFA-protected, logged and expiring within 24 hours.

## Business continuity plan

| Element | Content |
|---|---|
| Standard | ISO 22301:2019 aligned; built on the March 2026 business impact analysis |
| Ownership | COO owns the plan; CEO sponsors and signs; reviewed every 90 days |
| Activation | CEO, COO, CTO (technical), CISO (security) or the on-call SRE with escalation within 15 minutes; triggers include platform loss above 15 minutes, confirmed compromise, loss of an office, C-suite incapacity |
| Critical processes | 12 top processes with RTO and RPO out of 87 catalogued; minimum business continuity objectives defined |
| People | Primary, secondary and tertiary named for 19 key roles; key-person protocol |
| Communications | Five-tier tree covering about 6,300 stakeholders; internal cadence, customer policy, regulator policy (ZATCA, CITC, NDMO, SAMA, Ministry of Commerce) |
| Locations | Two alternative work locations (Riyadh Olaya, Jeddah Tahlia) |
| Exercises | Quarterly tabletops (cyber attack, regional outage, insider breach, key-person loss, plus a rotating fifth such as ZATCA suspension or customer mass-churn); annual live DR drill; annual board review |

## Drill calendar

| When | Drill |
|---|---|
| Monthly | Restore latest backup to scratch and verify |
| First Monday each quarter | Full restore-and-time drill against RTO |
| Quarterly | Tabletop exercise scored on five dimensions with an improvement register |
| Annually | Live failover drill; BCP re-approval |

## Open items

- Reconcile the financial-record retention figure (5, 7 or 10 years) in one policy statement approved by compliance `[to confirm]`.
- Confirm the standby region and the object-storage location satisfy KSA data-residency requirements `[to confirm]`.
- Record the date and result of the most recent full restore drill `[to confirm]`.
