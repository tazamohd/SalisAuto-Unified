# Backup and Recovery

| | |
|---|---|
| **Audience** | DevOps, Database Lead, Incident Commander, compliance officer |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_deployment_guide.md](./01_deployment_guide.md), [02_maintenance_schedule_and_runbooks.md](./02_maintenance_schedule_and_runbooks.md), `../09_Security & Compliance/`, `../07_Testing & Quality Assurance/` |

## Summary

This document defines the backup tiers, retention rules, recovery scenarios, and drill cadence for SALIS AUTO data. It combines the compose-stack backup sidecar from the codebase deployment guide with the tiered retention and recovery scenarios from the operations runbooks. Retention is driven by Saudi requirements: ZATCA and VAT records are kept for 10 years.

## Backup tiers

| Tier | Mechanism | Frequency | Retention | Encryption |
|---|---|---|---|---|
| Primary (managed Postgres) | Continuous point-in-time recovery (Neon or equivalent) | Continuous | 7 days free tier, 30 days paid `[to confirm]` | AES-256 at rest |
| Primary (self-hosted stack) | `pg_dump` custom-format archive via the backup script, run by the compose sidecar or host cron | Daily at `BACKUP_HOUR_UTC` (default 02:00 UTC, about 05:00 KSA) | 90 days | Volume encryption plus encrypted off-site copy |
| Secondary | Off-site copy to object storage controlled by the `BACKUP_*` and `AWS_S3_BUCKET` variables | Daily after dump | Weekly archives 1 year; monthly archives 3 years | Server-side encryption, versioning, separate key |
| Tertiary | Local encrypted export held by the operator | Monthly | Per policy | Encrypted archive |
| Signed ZATCA XML | Stored with the invoice record | On issue | 10 years | Same as database |

Older security documentation describes daily incremental plus weekly full backups with continuous failover and a 24-hour RPO. The current design with continuous PITR gives an RPO under 1 minute; the older figure is retained only as the worst-case commitment.

## Retention rules by data class

| Data class | Retention | Driver |
|---|---|---|
| Financial records, invoices, signed XML | 10 years | ZATCA and Saudi VAT law |
| Invoice archive (product commitment) | 5 years minimum | Product fact sheet |
| Customer data after inactivity | 5 years | Internal policy, PDPL minimisation |
| Login history | 2 years | Security policy |
| System events | 1 year | Security policy |
| General industry compliance baseline | 3 years | Internal policy |
| Logs (centralised) | 1 year; rotated files 14 days locally | Security plan |

## Recovery objectives

| Scenario | RTO | RPO |
|---|---|---|
| 1. Recent data loss (bad delete, bad migration) | 15 to 30 minutes | under 1 minute with PITR |
| 2. Complete database failure | 1 to 2 hours | last daily dump, or under 1 minute with PITR |
| 3. Partial corruption (specific tables) | 30 minutes to 1 hour | under 1 minute |
| 4. Accidental row deletion by a user | 1 hour | Audit-log driven, near zero |
| 5. Hosting platform failure | 4 to 8 hours | last off-site copy |
| 6. Region failure | 2 to 4 hours | last off-site copy |

## Recovery procedures

### Scenario 1: point-in-time recovery

1. Declare the incident; freeze writes if the cause is ongoing.
2. Identify the last known-good timestamp from the audit log.
3. Create a PITR branch at that timestamp (managed Postgres) or restore the most recent dump to a scratch database (self-hosted).
4. Verify a sample of records against the audit log.
5. Re-point `DATABASE_URL` at the recovered database and restart the app so the readiness check passes.
6. Record the recovery time against the RTO.

### Scenario 2: full database rebuild

1. Provision a new Postgres instance (compose service or managed).
2. Restore the latest custom-format dump with `pg_restore`.
3. Run migrations to confirm the schema is at the current version.
4. Update `DATABASE_URL`, restart, run the post-deploy smoke checklist.
5. Verify the last cleared ZATCA invoice is present; re-run reconciliation for the gap.

### Scenario 3: table-level restore

1. Restore only the affected tables from the dump using the table selector on `pg_restore` into a scratch schema.
2. Compare row counts and checksums with the live table.
3. Merge or replace rows inside a transaction; keep `garageId` scoping intact.

### Scenario 4: user-deleted rows

1. Query the immutable audit log for the delete events (entity type, entity id, old values).
2. Reconstruct rows from the stored old values.
3. Re-import with a bulk copy inside a transaction and confirm with the tenant.

## Verification and drills

- **Daily.** Confirm the backup job exited 0 and the archive size is within expected range.
- **Weekly.** Restore the latest dump to a scratch database and run a row-count check on invoices, job cards, and customers.
- **Quarterly.** Full restore-and-time drill on the first Monday of the quarter; the compliance KPI is 4 of 4 drills succeeding per year.
- **Annually.** Tabletop exercise for platform and region failure with the named incident roles.

## Roles

| Role | Responsibility |
|---|---|
| Incident Commander | Declares the incident, owns the timeline, approves the restore |
| Database Lead | Executes the restore and verifies integrity |
| Application Lead | Re-points the app, runs smoke tests, monitors error rate |
| Communications Lead | Status page, tenant notifications, regulator notification if personal data is affected |

## Data residency and security of backups

- The compose stack publishes no database ports; data leaves the host only as an encrypted off-site copy.
- Off-site storage must sit in-Kingdom or under contractual safeguards that satisfy PDPL.
- Backups are encrypted with keys separate from the database keys.
- Restores into any non-production environment must use the PDPL-cleansed snapshot, never a raw production dump.

## Open items

- Confirm the managed-Postgres PITR retention tier in use.
- Confirm the off-site bucket region and that it satisfies in-Kingdom residency.
- Confirm the date and result of the most recent quarterly restore drill.
- Confirm whether the tertiary local export is actually performed or is policy-only.
