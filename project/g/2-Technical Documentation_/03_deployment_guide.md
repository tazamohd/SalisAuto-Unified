# Deployment Guide

| | |
|---|---|
| **Audience** | DevOps, platform engineers, on-call operators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_architecture_summary.md](01_architecture_summary.md) · [02_database_and_api_reference_guide.md](02_database_and_api_reference_guide.md) · `../1-Core Project Documents/03_execution_plan_summary.md` |

## Summary

This guide describes how SALIS AUTO is built and deployed. The reference target is a self-hosted VPS running the Docker Compose production stack (Caddy in front of Express, with Postgres, Redis and Uptime Kuma). Managed platforms (Railway, Render, Replit) are supported alternatives. Environment variables are referred to by name only; values live in the untracked `.env.production` file and must never be written into documentation.

## Build image

The `Dockerfile` is a two-stage Alpine build.

| Stage | Base | Steps |
|---|---|---|
| builder | `node:20-alpine` | `npm ci`, then `npm run build` (Vite client plus esbuild server bundle into `dist/`) |
| runner | `node:20-alpine`, `NODE_ENV=production` | Copies `dist/`, `node_modules`, `package.json`, `migrations/`, `server/scripts/`, `server/config.ts`; exposes port 5000 |

The container entrypoint runs the migration script and then starts `dist/index.js`. Known discrepancy: the entrypoint and the compose `migrate` service call `npm run db:migrate`, but `package.json` historically defined only `db:push`. A `db:migrate` script that executes `server/scripts/migrate.ts` must exist before the production image is built, or the container exits at startup.

Build locally with:

```bash
docker build -t salis-gms .
```

## Production stack

`docker-compose.prod.yml` defines the following services.

| Service | Image | Role |
|---|---|---|
| `migrate` | repo build | One-shot; replays `migrations/*.sql`, exits 0. The app waits for success, so a broken migration blocks rollout instead of booting a half-migrated app |
| `app` | repo build | Express on 5000, **no published ports**; healthcheck hits `/api/health/ready` |
| `postgres` | `postgres:16-alpine` | Database `slis_gms`; no published ports so data never leaves the compose network (KSA data residency); mounts `./backups` and `./scripts` |
| `redis` | `redis:7-alpine` | Append-only persistence; multi-process rate limiting and queues; no published ports |
| `caddy` | `caddy:2-alpine` | Only public entrypoint; automatic HTTPS via Let's Encrypt on 80/443 plus 443/udp for HTTP/3; config in `infra/Caddyfile`; certificates in `caddy_data` |
| `uptime-kuma` | `louislam/uptime-kuma:1` | Self-hosted monitoring at `status.<DOMAIN>`; deliberately not dependent on `app` so it keeps alerting during outages |
| `backup` | `postgres:16-alpine` | Optional daily `pg_dump` sidecar enabled with `--profile backup` |

Named volumes: `pgdata`, `redisdata`, `caddy_data`, `caddy_config`, `kuma_data`.

Startup order is enforced by health conditions: postgres healthy → migrate complete → app healthy → caddy up.

## First deploy procedure

1. **DNS.** Point A/AAAA records for `<DOMAIN>` and `status.<DOMAIN>` at the VPS before first start, otherwise certificate issuance fails.
2. **Environment file.** Copy `.env.production.example` to `.env.production`, set permissions to owner-only, and fill in at least `DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL` and `SESSION_SECRET`. `DATABASE_URL` must point at the compose service host `postgres:5432`, not localhost, and its password must match `POSTGRES_PASSWORD` (env files do not interpolate).
3. **Start the stack.** The `--env-file` flag is required so `${DOMAIN}` and `${POSTGRES_PASSWORD}` interpolate into the compose file:

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```

4. **Optional backup sidecar.**

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production --profile backup up -d
   ```

5. **Verify.** Confirm the health endpoints respond, open `https://status.<DOMAIN>` and create the Uptime Kuma admin account on first visit.

## Required environment variables (names only)

| Variable | Purpose |
|---|---|
| `DOMAIN` | Public hostname used by Caddy |
| `DATABASE_URL` | Postgres connection string; a `neon.tech` host selects the Neon driver |
| `POSTGRES_PASSWORD` | Database password used by the compose Postgres service |
| `SESSION_SECRET` | Session signing secret; must be at least 32 characters or the app refuses to start in production |
| `NODE_ENV` | `production` in the runner image |
| `BACKUP_HOUR_UTC`, `BACKUP_*` | Backup schedule and retention (default 02:00 UTC, about 05:00 KSA) |
| `AWS_S3_BUCKET` | Optional off-site backup copy |
| `SENTRY_DSN`, `VITE_SENTRY_DSN` | Optional error tracking |
| `OPENAI_API_KEY` and integration keys | AI, SMS, WhatsApp, payment gateways `[confirm full list in SETUP.md]` |

## Health checks

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness and readiness |
| `GET /api/health/ready` | Verifies database connectivity; used by the `app` container healthcheck every 30 s with 3 retries and a 30 s start period |
| `GET /api/health/live` | Process is up; used by Uptime Kuma |

## Migrations, backups and monitoring

- **Migrations.** Schema source of truth is `shared/schema.ts`. Development syncs with `npm run db:push`; production replays versioned SQL 0001 to 0009 through the `migrate` service. Never hand-edit a shipped migration.
- **Backups.** `scripts/backup-db.sh` writes custom-format `pg_dump` archives to `./backups` on the host. The sidecar runs once daily; host cron is preferred for stricter scheduling. Restore drills are part of the release gate (see the execution plan summary).
- **Monitoring.** Uptime Kuma probes health endpoints directly; Sentry is optional; every response carries `x-request-id` and request logs include method, path, status, id and duration.
- **Recovery targets.** RTO 2 hours, RPO 15 minutes (architecture brief).

## PaaS alternatives

| File | Platform |
|---|---|
| `railway.json` | Railway (verified live per the architecture brief) |
| `render.yaml` | Render |
| `salisauto.yaml` | Project deployment descriptor |

On a managed platform set the same variables in the provider dashboard, provision managed Postgres, and use `npm run build` and `npm run start`. The single-port model maps cleanly to one web service.

## Operational rules

1. Only Caddy is public; app, Postgres and Redis publish no host ports.
2. Do not delete the `caddy_data` volume between restarts, or certificates are re-issued and rate limits may be hit.
3. The app trusts one upstream proxy hop so HTTPS redirects behave behind Caddy.
4. Keep Postgres inside the compose network for KSA data residency.
5. Keep `.env.production` out of git and out of documentation.

## Open items

- Confirm the `db:migrate` script is present in `package.json` on the release branch.
- Confirm the complete environment variable list against `SETUP.md` in the code repository.
- Schedule and record the first production restore drill.
