# Database Operations, Migrations and Backups

| | |
|---|---|
| **Audience** | DBAs, DevOps, on-call engineers, backend developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_data_model_overview.md](01_data_model_overview.md) · `../03_Architecture/04_deployment_and_infrastructure.md` · `../06_Operations/04_backup_recovery_and_dr.md` · `/c/DOCWRITR/DATABASE.md` |

## Summary

This document covers the day-to-day and release-time handling of the SALIS AUTO database: the migration workflow from development push to production replay, the backup and restore approach, routine monitoring queries, connection and driver behaviour, and the rules that keep schema history trustworthy. It complements the deployment guide and the DR runbook.

## Migration workflow

| Stage | Command or mechanism | Notes |
|---|---|---|
| Change schema | Edit `shared/schema.ts` (or the `shared/schema/` barrel) | Schema is the single source of truth |
| Development sync | `npm run db:push` (drizzle-kit push) | Fast iteration against a local or Neon database |
| Generate migration | drizzle-kit generate into `migrations/` with `meta/` snapshots | Review the SQL before committing |
| Production apply | `migrate` one-shot compose service runs `npm run db:migrate` (backed by `server/scripts/migrate.ts`) before the app starts | A failing migration blocks the rollout instead of booting a half-migrated app |

Versioned migrations currently shipped:

| File | Purpose |
|---|---|
| `0001` | Baseline schema |
| `0002`, `0003` | Schema iterations |
| `0004_schema_drift_catchup` | Reconcile drift between push and versioned history |
| `0005_add_performance_indexes` | Performance indexes |
| `0006_payment_gateway_columns` | Payment gateway fields |
| `0007_tax_config` | Tax configuration |
| `0008_gate_passes` | Gate passes |
| `0009_zatca_clearance` | ZATCA e-invoicing clearance |

The prototype repository carries 13 migrations through `0012_snapshot_realign` after a snapshot-mismatch repair; the same rules apply there.

### Migration rules

1. Never hand-edit a shipped migration; add a new one.
2. Never regenerate migration history from scratch or delete legitimate history.
3. Keep the drizzle journal and `meta/` snapshots in sync with the SQL files; a migration without a journal entry (the orphan `0000_lonely_black_widow.sql` found in the prototype) must be removed rather than applied.
4. Add a CI check that fails when the schema and the latest snapshot diverge.
5. Every migration that touches money keeps `bigint` halalas; every timestamp stays `timestamptz`.
6. Additive first: add columns nullable or with defaults, backfill, then tighten to NOT NULL in a later migration.
7. Test the migration against a restored production backup before release.

## Connections and drivers

- The driver is chosen at boot from `DATABASE_URL`: Neon serverless pool over WebSockets when the host is Neon, otherwise node-postgres. Application code imports one `db` handle and is driver-agnostic.
- Sessions live in the `sessions` table with a one-week TTL; the table must exist before login works because automatic creation is disabled.
- In the Docker production stack PostgreSQL publishes no ports; only the app, the migrate job and the backup sidecar reach it over the compose network.
- The runtime role should hold least privilege. The hardening sprint traces the OTP lifecycle so that the application role keeps only the grants it needs on `otp_challenges` rather than blanket CRUD.

## Backups

| Item | Practice |
|---|---|
| Tool | `scripts/backup-db.sh` produces custom-format `pg_dump` archives into the host-mounted `./backups` directory |
| Schedule | Optional `backup` sidecar runs daily at `BACKUP_HOUR_UTC` (default 02:00 UTC, about 05:00 KSA); host cron is preferred for stricter scheduling |
| Off-site | Retention and optional S3 copy controlled by `BACKUP_*` and `AWS_S3_BUCKET` variables |
| Retention target | 90 days of backups (SRS); daily incremental plus weekly full plus continuous failover in the architecture brief |
| Recovery objectives | RPO 15 minutes to 1 hour depending on source; RTO 2 to 4 hours |
| Restore | Restore into a scratch database first, run integrity checks, then promote; document every restore drill |

### Restore checklist

1. Identify the archive by timestamp and verify its checksum.
2. Create a scratch database and restore with `pg_restore` in a single transaction.
3. Run row counts on the spine tables (customers, vehicles, job cards, invoices, payments) and compare with the last known metrics.
4. Replay any migrations newer than the backup.
5. Point a staging app at the scratch database and run the health endpoints and the cross-role acceptance scenario.
6. Promote by swapping `DATABASE_URL` during a maintenance window; announce per the incident procedure.

## Routine monitoring

| Check | Query or tool |
|---|---|
| Long-running queries | `pg_stat_activity` for anything older than 5 minutes |
| Slowest statements | `pg_stat_statements` ordered by mean time, top 10 |
| Connection pressure | Active connections vs `max_connections` from `pg_stat_activity` |
| Bloat and vacuum | `pg_stat_user_tables` dead tuples; confirm autovacuum on high-churn tables (audit log, inventory movements, sessions) |
| Index use | `pg_stat_user_indexes` for unused indexes after each release |
| Readiness | `GET /api/health/ready` proves the app can reach the database |

Retention jobs: purge expired sessions (30-day refresh TTL in the prototype, one week in production sessions), archive application logs after one year, keep financial records for 7 years and the audit log indefinitely.

## Seed and demo data

The demo environment is backed by 6,250+ seeded records and 70 staff users. Seed scripts must never contain real customer data or real credentials, and default demo passwords must be rotated on any environment reachable from the internet.

## Open items

- Confirm that `db:migrate` exists in `package.json` for the production image `[to confirm]`.
- Decide the canonical backup schedule (sidecar vs host cron) and the S3 bucket region for KSA residency `[to confirm]`.
- Schedule and record the first full restore drill against a production-sized backup `[to confirm]`.
