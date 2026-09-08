# Deployment and Operations

| | |
|---|---|
| **Audience** | DevOps, site reliability, IT staff deploying self-hosted instances, on-call engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_architecture.md`, `03_database_reference.md`, `../08_Deployment & Maintenance/`, `../09_Security & Compliance/` |

## Summary

The reference deployment target for SALIS AUTO is a self-hosted VPS running a Docker Compose production stack in which Caddy is the only public entry point in front of the Express app, PostgreSQL, Redis, and Uptime Kuma. This document covers the image build, the stack topology, the first-deploy procedure, health checks, migrations, backups, monitoring, PaaS alternatives, and operational rules. Environment variables are referenced by name only.

## Build image

The Dockerfile is a two-stage Alpine build.

1. **builder** on `node:20-alpine`: install dependencies with `npm ci`, then `npm run build` (Vite client plus esbuild server bundle into `dist/`).
2. **runner** on `node:20-alpine` with `NODE_ENV=production`: copies `dist/`, `node_modules`, `package.json`, `migrations/`, `server/scripts/`, and the server config; exposes port 5000.

The entrypoint runs `npm run db:migrate && node dist/index.js`. Before building, confirm `package.json` defines `db:migrate` (executing `server/scripts/migrate.ts` to replay `migrations/*.sql`); the documentation records that only `db:push` existed at one point, which would make the container exit at startup.

```bash
docker build -t salis-gms .
```

## Production stack topology

```
Internet
   |
 caddy (80, 443, 443/udp)        only public entry point; automatic HTTPS
   |
 app (Express :5000)             no published ports
   |            |
 postgres:16    redis:7          uptime-kuma probes app health
 (slis_gms)     (rate limit,     reachable at status.<DOMAIN> through Caddy
 no ports       queues)
```

| Service | Image | Role |
|---|---|---|
| `migrate` | built from repo | One-shot: runs migrations and exits 0; the app waits for success so a broken migration blocks the rollout |
| `app` | built from repo | Express on 5000; reached only through Caddy; healthcheck on `/api/health/ready` |
| `postgres` | `postgres:16-alpine` | Database `slis_gms`; no published ports so data never leaves the Compose network (KSA data residency); mounts `./backups` and `./scripts` |
| `redis` | `redis:7-alpine` | Append-only persistence; multi-process rate limiting and queues |
| `caddy` | `caddy:2-alpine` | Let's Encrypt TLS, HTTP/3; config at `infra/Caddyfile`; certificates persist in the `caddy_data` volume |
| `uptime-kuma` | `louislam/uptime-kuma:1` | Self-hosted uptime monitoring and alerting; deliberately not dependent on the app so it keeps alerting during outages |
| `backup` (optional profile) | sidecar | Daily `pg_dump` at `BACKUP_HOUR_UTC` (default 02:00 UTC, about 05:00 KSA) |

## First deploy

1. **DNS.** Point A and AAAA records for `<DOMAIN>` and `status.<DOMAIN>` at the VPS before first start, or certificate issuance fails.
2. **Environment file.** Copy `.env.production.example` to `.env.production`, restrict permissions (`chmod 600`), and fill in `DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET`, and the rest. `DATABASE_URL` must point at the Compose `postgres` host, not localhost, and its password must equal `POSTGRES_PASSWORD` (env files do not interpolate). Keep the file out of git.
3. **Start the stack.** The `--env-file` flag is required for interpolation:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Startup order is enforced by health conditions: postgres healthy, then migrate completes, then app healthy, then caddy starts.

4. **Optional backup sidecar.**

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production --profile backup up -d
```

5. **Uptime Kuma.** Visit `https://status.<DOMAIN>` and create the admin account on first visit.

## Health checks

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness and readiness probe |
| `GET /api/health/ready` | Verifies database connectivity; used by the container healthcheck every 30 s (3 retries, 30 s start period) |
| `GET /api/health/live` | Process is up; used by Uptime Kuma |

## Migrations in operation

- Schema source of truth is the shared Drizzle schema.
- Development syncs with `npm run db:push`.
- Production replays versioned SQL 0001 to 0009 (baseline through ZATCA clearance, performance indexes, payment gateway columns, tax config, gate passes) through the `migrate` service before the app starts.
- Never hand-edit a shipped migration; add a new one.

## Backups and restore

- `scripts/backup-db.sh` produces custom-format `pg_dump` archives into the host-mounted `./backups` directory.
- The optional sidecar runs it daily; for stricter scheduling use host cron.
- Retention and optional off-site copy are controlled by variables named `BACKUP_*` and `AWS_S3_BUCKET`.
- The security brief's backup profile: daily incremental with one-year retention and monthly snapshots, weekly full archival, continuous failover; RTO 2 hours, RPO 24 hours maximum (15 minutes in the architecture brief).
- Restore drills and the step-by-step VPS runbook (DNS cutover, ZATCA onboarding, Uptime Kuma setup) live in the repository root deployment guide; see `../08_Deployment & Maintenance/`.

## Monitoring and observability

| Signal | Tool |
|---|---|
| Uptime and alerting | Uptime Kuma probing the health endpoints |
| Error tracking (optional) | Sentry, enabled by setting variables named `SENTRY_DSN` and `VITE_SENTRY_DSN` |
| Request tracing | `x-request-id` on every response; request logs with method, path, status, id, duration |
| Cloud monitoring (managed deployments) | AWS CloudWatch and GuardDuty per the security brief |

## PaaS alternatives

| File | Platform |
|---|---|
| `railway.json` | Railway (verified live) |
| `render.yaml` | Render |
| `salisauto.yaml` | Project deployment descriptor |
| Replit configuration | Replit (primary in earlier documentation) |

On a PaaS, set the same variables in the provider dashboard, provision managed Postgres (a Neon URL auto-selects the Neon driver), and use `npm run build` and `npm run start`. The single-port model maps cleanly to a PaaS web service.

## Operational rules

- Only Caddy is public; app, Postgres, and Redis publish no host ports.
- Do not delete the `caddy_data` volume between restarts or certificates are re-issued and rate limits may bite.
- The app trusts one upstream proxy hop so secure cookies and HTTPS redirects work behind Caddy.
- `SESSION_SECRET` must be at least 32 characters or the app refuses to start in production.
- Postgres data stays on the VPS Compose network; never expose database ports.
- Secrets (`DATABASE_URL`, `SESSION_SECRET`, the OpenAI key, `TWILIO_*`, `STRIPE_SECRET_KEY`, ZATCA credentials) live only in environment configuration.
- Suspected breach: revoke sessions by clearing the sessions table, rotate `SESSION_SECRET`, review audit logs, reset compromised passwords, notify affected users within 72 hours per PDPL, document root cause.

## Deployment checklist

- [ ] DNS records resolve for domain and status subdomain
- [ ] `.env.production` complete, permissions restricted, not committed
- [ ] `db:migrate` script present in `package.json`
- [ ] Stack up; all containers healthy in order
- [ ] `/api/health/ready` returns success through Caddy
- [ ] Uptime Kuma admin created and monitors configured
- [ ] First backup produced and a restore tested
- [ ] ZATCA live credentials set and a test invoice cleared (otherwise stub mode)
- [ ] Sentry DSN set if error tracking is wanted

## Open items

- RPO commitment (15 minutes vs 24 hours) should be aligned between the architecture and security documents and the SLA.
- Whether Replit remains a supported target or has been superseded by the VPS stack `[to confirm]`.
