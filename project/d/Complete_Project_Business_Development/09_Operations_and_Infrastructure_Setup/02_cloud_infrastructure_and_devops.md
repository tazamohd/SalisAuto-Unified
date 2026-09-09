# Cloud Infrastructure and DevOps

| | |
|---|---|
| **Audience** | DevOps, tech lead, engineers, enterprise security reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_operations_plan.md](01_operations_plan.md), [../08_Product_or_Service_Development/03_engineering_handbook_summary.md](../08_Product_or_Service_Development/03_engineering_handbook_summary.md), [../14_Scaling_and_Growth/03_platform_scaling_and_capacity.md](../14_Scaling_and_Growth/03_platform_scaling_and_capacity.md), <../../Lettered_Project_Structure/I Operations and Infrastructure/> |

## Summary

This document describes how SALIS AUTO is hosted and operated: the hosting history from early platform hosting to a KSA-resident production stack, the reference Docker Compose deployment, the first-deploy procedure, health checks, migrations, backups, monitoring and the availability and recovery targets. Environment variables are referred to by name only.

## Hosting history

The hosting bet (stage 03, Bet 2) chose a platform-as-a-service environment for the early phase so that a three-person team could iterate and demo without weeks of cloud account, network, pipeline and observability setup, while planning a migration to a KSA-resident production environment for PDPL, NCA-ECC and public-sector reasons. The migration ran through 2024 into Q1 2025 in three steps: managed PostgreSQL in a KSA region, container orchestration for the application, then a CDN and load balancer. The production stack was in place by the 100-customer mark in November 2024, and the 99.7% uptime reported for 2025 reflects it. Lessons recorded: start two months earlier, and build observability in parallel rather than during the move.

Platform hosting options that remain documented in the codebase: Replit as the original primary, Railway (verified live) and Render, each with its own configuration file alongside the Dockerfile and compose files.

## The reference production stack

The reference target is a self-hosted VPS running Docker Compose with Caddy in front of Express, backed by Postgres and Redis and probed by Uptime Kuma.

| Service | Image | Role |
|---|---|---|
| `migrate` | Built from the repository | One-shot migration runner; the app waits for it to exit successfully, so a broken migration blocks the rollout rather than booting a half-migrated app |
| `app` | Built from the repository | Express on port 5000; no published ports; reached only through Caddy; readiness health check |
| `postgres` | postgres:16-alpine | Database; no published ports, so data never leaves the compose network (KSA data residency); mounts backup and script directories |
| `redis` | redis:7-alpine | Append-only persistence; multi-process rate limiting and BullMQ queues; no published ports |
| `caddy` | caddy:2-alpine | Automatic HTTPS via Let's Encrypt; publishes 80 and 443 (plus 443/udp for HTTP/3); the only public entry point |
| `uptime-kuma` | louislam/uptime-kuma:1 | Self-hosted uptime monitoring and alerting; deliberately not dependent on the app so it keeps alerting when the app is down |
| `backup` | postgres:16-alpine | Optional daily database backup sidecar enabled with a profile |

Named volumes hold Postgres data, Redis data, Caddy certificates and configuration, and Uptime Kuma data. Startup order is enforced by health conditions: Postgres healthy, migration complete, app healthy, then Caddy.

The image is a two-stage Alpine build: a builder stage installs dependencies and runs the Vite client build and the esbuild server bundle; a runner stage copies the build output, dependencies, migrations and scripts and exposes port 5000. The entrypoint runs migrations and then starts the server.

## First deploy

1. Point DNS A and AAAA records for the domain and the status sub-domain at the VPS before first start, or certificate issuance fails.
2. Copy the production environment template, restrict its permissions, and fill in `DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET` and the other variables by name. `DATABASE_URL` must point at the compose Postgres service host, and its password must match `POSTGRES_PASSWORD` because environment files do not interpolate.
3. Bring the stack up with the compose file and the environment file passed explicitly, building images.
4. Optionally enable the backup sidecar with its profile.

The deployment guide flags one discrepancy to resolve before building: the image and the migrate service call a database-migrate script that the package manifest did not define at the time (only a schema-push script existed), while a migration runner script exists in the server scripts directory. Add the script or the container exits at startup.

## Health checks

| Endpoint | Use |
|---|---|
| General health | Liveness and readiness probe registered at server start |
| Readiness | Verifies database connectivity; used by the app container health check every 30 seconds with three retries and a 30-second start period |
| Liveness | Process is up; used by Uptime Kuma |

## Migrations, backups and monitoring

- **Migrations.** Replayed from SQL migration files by the one-shot service before the app starts; schema is defined in Drizzle and split across a shared schema directory.
- **Backups.** Daily Postgres dumps via the sidecar into the mounted backups directory; a quarterly backup-restore drill sits on the compliance calendar; every cloud account is verified to have automated backups.
- **Monitoring.** Uptime Kuma for availability alerts; Prometheus-format metrics, structured logs with trace IDs and OpenTelemetry traces per the engineering handbook; a Grafana stack is the planned dashboard layer; PostHog (self-hosted, in-Kingdom) for product analytics.

## Availability and recovery targets

| Target | Value |
|---|---|
| Uptime baseline | 99.5% (99.7% achieved); 99.9% and 99.95% on higher tiers |
| Throughput | 10K transactions a minute |
| Recovery time objective | 2 hours (DevOps theme cites 1 to 2 hours) |
| Recovery point objective | 15 minutes (DevOps theme cites under 60 seconds with point-in-time recovery) |
| API latency | Under 200 ms average; 95th percentile under 500 ms |
| Initial load | Under 3 seconds; PWA under 2 seconds on 3G |

Sources differ on RPO; the tighter figure describes the target with point-in-time recovery enabled and the looser one the contractual SLA. Drills: quarterly backup restore and tabletop, annual region-failover tabletop and ransomware tabletop.

## Security baseline in the stack

Only Caddy is exposed; database and cache have no published ports; TLS is automatic; the app applies security headers, session authentication, rate limits and RBAC; secrets live in the environment file with restricted permissions and are never committed. Quarterly access reviews and an annual penetration test complete the baseline.

## Open items

- Confirm the production hosting provider and region for the KSA-resident stack (AWS KSA and Oracle Cloud KSA are both named as candidates) `[to confirm]`.
- Confirm the migrate-script discrepancy in the package manifest has been fixed.
- Reconcile the RPO stated in the SLA (15 minutes) with the point-in-time-recovery target (under 60 seconds).
