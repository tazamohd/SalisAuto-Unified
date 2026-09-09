# Deployment and Infrastructure

| | |
|---|---|
| **Audience** | DevOps, platform engineers, on-call staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_system_architecture_overview.md](01_system_architecture_overview.md) · `../06_Operations/02_deployment_and_release_procedure.md` · `../06_Operations/04_backup_recovery_and_dr.md` · `/c/DOCWRITR/DEPLOYMENT.md` |

## Summary

This document describes how SALIS AUTO is built and hosted: the two-stage Docker image, the Docker Compose production topology (Caddy, Express app, PostgreSQL, Redis, Uptime Kuma, optional backup sidecar), environment configuration by variable name, migrations, health checks and the PaaS alternatives. Step-by-step release and rollback procedures live in the Operations folder.

## Build image

The `Dockerfile` is a two-stage Alpine build:

| Stage | Base | Actions |
|---|---|---|
| builder | `node:20-alpine` | `npm ci`, then `npm run build` (Vite client plus esbuild server bundle into `dist/`) |
| runner | `node:20-alpine`, `NODE_ENV=production` | Copies `dist/`, `node_modules`, `package.json`, `migrations/`, `server/scripts/`, `server/config.ts`; exposes port 5000 |

Entrypoint runs migrations and then starts the server:

```
npm run db:migrate && node dist/index.js
```

Known discrepancy: the image and the compose `migrate` service call `npm run db:migrate`, but the package scripts historically defined only `db:push`. A migration runner exists at `server/scripts/migrate.ts`; the `db:migrate` script must exist before building a production image or the container exits at start.

## Production topology (Docker Compose)

```
Internet
   |
 caddy  80 / 443 / 443-udp        <- only published ports
   |
 app    Express :5000 (internal only)
   |            |
 postgres:16   redis:7           uptime-kuma (probes app, served at status.<DOMAIN>)
 (slis_gms)    (rate limits,
 no ports       queues)
```

| Service | Image | Role |
|---|---|---|
| `migrate` | built from repo | One-shot; replays versioned SQL, exits 0; app waits for success so a broken migration blocks the rollout |
| `app` | built from repo | Express on 5000, no published ports, healthcheck on `/api/health/ready` |
| `postgres` | `postgres:16-alpine` | Database `slis_gms`; no published ports so data never leaves the compose network (KSA data residency); mounts `./backups` and `./scripts` |
| `redis` | `redis:7-alpine` | Append-only persistence; multi-process rate limiting and queues |
| `caddy` | `caddy:2-alpine` | Automatic HTTPS via Let's Encrypt, HTTP/3; config in `infra/Caddyfile`; certificates persisted in `caddy_data` |
| `uptime-kuma` | `louislam/uptime-kuma:1` | Self-hosted monitoring and alerting; deliberately not dependent on `app` so it keeps alerting when the app is down |
| `backup` | `postgres:16-alpine` | Optional daily `pg_dump` sidecar enabled with `--profile backup` |

Named volumes: `pgdata`, `redisdata`, `caddy_data`, `caddy_config`, `kuma_data`. Startup order is enforced by health conditions: postgres healthy, then migrate completes, then app healthy, then caddy starts.

## Environment configuration

Configuration is supplied through `.env.production`, created from `.env.production.example`. Values are never committed. Variables referenced by name:

| Variable | Purpose |
|---|---|
| `DOMAIN` | Public hostname for Caddy and certificate issuance |
| `DATABASE_URL` | PostgreSQL connection for the app and migrations |
| `POSTGRES_PASSWORD` | Database superuser password for the compose service |
| `SESSION_SECRET` | Signs session cookies |
| `REDIS_URL` | Redis connection |
| `OPENAI_API_KEY` | AI features |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, PayPal keys | Payments |
| `TWILIO_*` | SMS and voice |
| `ZATCA_API_KEY`, `ZATCA_API_SECRET` | Fatoora integration |
| `SENTRY_DSN`, `VITE_SENTRY_DSN` | Optional error tracking |
| `BACKUP_HOUR_UTC`, `BACKUP_*`, `AWS_S3_BUCKET` | Backup schedule, retention and optional off-site copy |

Rule: required secrets are validated at startup; a missing value fails fast rather than degrading silently.

## First deploy checklist

1. Point A and AAAA records for `<DOMAIN>` and `status.<DOMAIN>` at the VPS before first start, or certificate issuance fails.
2. Create `.env.production` from the example and fill every required variable.
3. Bring the stack up:

```
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

4. Optionally enable the backup sidecar with `--profile backup`.
5. Open `https://status.<DOMAIN>` and create the Uptime Kuma admin account on first visit.
6. Verify `GET /api/health/ready` returns healthy through Caddy.

## Health checks and observability

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness and readiness probe |
| `GET /api/health/ready` | Readiness; verifies database connectivity; used by the container healthcheck every 30 s (3 retries, 30 s start period) |
| `GET /api/health/live` | Liveness; used by Uptime Kuma |

Every response carries `x-request-id`; request logs record method, path, status, request id and duration. Sentry is enabled when the DSN variables are set.

## Migrations

- Schema source of truth: the Drizzle schema in `shared/`.
- Local sync: `npm run db:push`.
- Production: the `migrate` one-shot service replays versioned SQL in `migrations/` (currently `0001` to `0009`, covering the baseline through ZATCA clearance, performance indexes, payment-gateway columns, tax configuration and gate passes).

## PaaS alternatives

| File | Platform | Notes |
|---|---|---|
| `railway.json` | Railway | Verified live deployment |
| `render.yaml` | Render | Blueprint deployment |
| Replit configuration | Replit | Original primary host; base URL pattern `https://<app>.replit.app/api` |

The self-hosted VPS with Docker Compose is the reference target because it keeps PostgreSQL unreachable from the public network, which supports KSA data-residency commitments under PDPL and NCA-ECC.

## Open items

- Confirm the `db:migrate` script is present in `package.json` before the next image build `[to confirm]`.
- Decide the canonical production host (VPS compose vs Railway) for the SLA-backed tiers `[to confirm]`.
