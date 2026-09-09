# Maintenance and Backup Procedures

| | |
|---|---|
| **Audience** | Platform operators and on-call engineers running the production stack; garage ADMIN users for the tenant-level backup section |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_platform_admin_guide.md](01_platform_admin_guide.md) · [02_system_settings_reference.md](02_system_settings_reference.md) · [../Best Practices/03_data_hygiene_best_practices.md](../Best%20Practices/03_data_hygiene_best_practices.md) |

## Summary
This document describes the production topology, health checks, migrations, backups, monitoring and routine maintenance for a self-hosted SALIS AUTO deployment. It condenses the engineering deployment guide and the admin training track. Environment variables are named, never valued; secrets live only in the environment file with restricted permissions.

## Production topology

The reference target is a VPS running the Docker Compose production stack. Only the reverse proxy is public.

| Service | Image | Role |
|---|---|---|
| `caddy` | caddy:2-alpine | Only public entry point; automatic HTTPS via Let's Encrypt; publishes 80 and 443 (plus 443/udp for HTTP/3); certificates persist in the `caddy_data` volume |
| `app` | Built from the repo | Express server on port 5000; no published ports; health check hits the readiness endpoint |
| `migrate` | Built from the repo | One-shot migration runner; the app waits for it to succeed so a broken migration blocks the rollout instead of booting a half-migrated app |
| `postgres` | postgres:16-alpine | Database; no published ports so data never leaves the compose network (KSA data-residency); mounts `./backups` and `./scripts` |
| `redis` | redis:7-alpine | Append-only persistence; multi-process rate limiting and queues; no published ports |
| `uptime-kuma` | louislam/uptime-kuma:1 | Self-hosted uptime monitoring reachable at `status.<DOMAIN>`; deliberately independent of the app so it keeps alerting during outages |
| `backup` | postgres:16-alpine | Optional daily backup sidecar, enabled with the `backup` profile |

Named volumes: `pgdata`, `redisdata`, `caddy_data`, `caddy_config`, `kuma_data`. The image is a two-stage Node 20 Alpine build; the runner copies the built bundle, migrations and server scripts and exposes port 5000.

## First deployment

1. Point DNS A/AAAA records for `<DOMAIN>` and `status.<DOMAIN>` at the VPS before first start, or certificate issuance fails.
2. Copy the example environment file to `.env.production`, restrict it to owner-only permissions, and fill `DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET` and the remaining variables. `DATABASE_URL` must point at the compose `postgres` host, and its password must equal `POSTGRES_PASSWORD` because env files do not interpolate.
3. Bring the stack up with the production compose file and the `--env-file` flag (required so `${DOMAIN}` and `${POSTGRES_PASSWORD}` interpolate).
4. Optionally enable the backup sidecar with `--profile backup`.
5. Visit `status.<DOMAIN>` and create the Uptime Kuma admin account on first visit.

The app refuses to start in production unless `SESSION_SECRET` is set and at least 32 characters. The app trusts one upstream proxy hop so HTTPS redirects behave behind Caddy.

## Health checks

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness/readiness probe with database latency |
| `GET /api/health/ready` | Readiness; verifies database connectivity; used by the container health check every 30 seconds (3 retries, 30-second start period) |
| `GET /api/health/live` | Liveness; process is up; used by Uptime Kuma |

Root-level `/health`, `/health/ready` and `/health/live` variants also exist. Every response carries an `x-request-id` header and API logs include method, path, status, request id and duration; quote the request id in incident tickets.

## Migrations

- Schema source of truth: the Drizzle schema in `shared/schema.ts`.
- Local sync uses `drizzle-kit push`; production replays versioned SQL in `migrations/` through the migrate service before the app starts.
- Known discrepancy: the image entrypoint and the migrate service call `npm run db:migrate`, but the package manifest may define only `db:push`. A migration runner exists under the server scripts. Confirm a `db:migrate` script exists before building a production image, or the container exits at start-up `[to confirm resolved]`.
- Versioned migrations present: 0001 to 0009 (baseline through ZATCA clearance, performance indexes, payment-gateway columns, tax configuration, gate passes).

## Backups

| Layer | Mechanism | Schedule | Notes |
|---|---|---|---|
| Server-side database | `scripts/backup-db.sh` producing custom-format `pg_dump` archives into `./backups` | Daily at `BACKUP_HOUR_UTC` (default 02:00 UTC, about 05:00 KSA) via the sidecar, or host cron for stricter scheduling | Retention and optional off-site copy controlled by the `BACKUP_*` and `AWS_S3_BUCKET` variables |
| Tenant-level export | Backup & Export page (`/data-backup`), ADMIN and MANAGER | On demand; recommended before big changes | Download and store away from the shop computer; never email to personal accounts |
| Admin data export | Export endpoints for CSV and JSON | On demand, admin only | Useful for migrations and audits |

Off-site copies must respect KSA data residency; confirm the bucket region before enabling `AWS_S3_BUCKET`.

## Restore drill

Run quarterly, on a staging stack, never on production first.

1. Provision a fresh compose stack with the same image version.
2. Restore the latest `pg_dump` archive into the `postgres` service.
3. Run migrations to confirm the archive matches the schema version.
4. Start the app and check `/api/health/ready`.
5. Log in as a test garage ADMIN and verify a recent invoice, job card and customer record.
6. Record duration and any gaps in the runbook; the DR/BCP plan expects documented recovery time.

## Monitoring and alerting

- Uptime Kuma probes the health endpoints from inside the compose network; alerts should route to the on-call channel.
- Optional error tracking activates when `SENTRY_DSN` and `VITE_SENTRY_DSN` are set.
- The Platform Administration System Health tab surfaces API latency, database connections, CPU, memory, disk, cache hit rate, WebSockets and per-service status (including the ZATCA e-invoice API); amber means outside the healthy band.
- Performance targets: initial page load under 3 seconds, API under 200 ms average with 95th percentile under 500 ms, uptime at or above 99.5% (99.9% and 99.95% on higher tiers).

## Routine maintenance calendar

| Cadence | Task |
|---|---|
| Daily | Confirm backup archive written; scan Uptime Kuma and System Health for amber; review Sev-1/Sev-2 queue |
| Weekly | Review disk usage on `pgdata` and `./backups`; prune per retention; check certificate renewal logs |
| Monthly | Apply image updates on staging, then production in a maintenance window announced to tenants (announced windows are excluded from SLA downtime); rotate any credentials due |
| Quarterly | Restore drill; access review of platform-admin accounts; penetration-test follow-up |
| Per release | Run migrations on staging first; verify health endpoints; post release notes to the customer update channel |

## Operational rules

- Never delete the `caddy_data` volume between restarts; re-issuing certificates risks Let's Encrypt rate limits.
- Never publish database or Redis ports.
- Keep `.env.production` out of version control.
- PaaS alternatives (Railway, Render) use the same variable names in the provider dashboard and a managed Postgres; a Neon connection string auto-selects the Neon driver.

## Open items
- Confirm the `db:migrate` script exists in the current package manifest.
- Confirm backup retention days and whether off-site copies are enabled in production.
- Confirm the on-call rotation and alert routing for Uptime Kuma.
