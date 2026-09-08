# Deployment Runbook

| | |
|---|---|
| **Audience** | DevOps, on-call engineers, implementation consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_cicd_pipeline.md](01_cicd_pipeline.md) · [03_observability_and_incident_response.md](03_observability_and_incident_response.md) · [04_maintenance_calendar.md](04_maintenance_calendar.md) · [../05_Product_Architecture_and_Design/03_data_model.md](../05_Product_Architecture_and_Design/03_data_model.md) |

## Summary

This runbook covers deploying SALIS AUTO to its reference target, a self-hosted VPS running the Docker Compose production stack (Caddy → Express → Postgres and Redis, with Uptime Kuma), plus the PaaS alternatives and the earlier Replit path. It lists prerequisites, the first-deploy procedure, health checks, migrations, backups and restore, custom domains, and operational rules. Environment variables are named, never valued.

## Runtime prerequisites

| Item | Requirement |
|---|---|
| Runtime | Node.js 20+, npm 9+ |
| Database | PostgreSQL 15+ (16 in the compose stack); Neon serverless supported |
| Port | Single process on 5000 serving the API and the built frontend |
| Required variables | `DATABASE_URL`, `SESSION_SECRET` (32 or more characters; 64 preferred; the app refuses to start in production without it) |
| Compose variables | `DOMAIN`, `POSTGRES_PASSWORD`, `BACKUP_*`, `AWS_S3_BUCKET` (optional off-site copy), `SENTRY_DSN` and `VITE_SENTRY_DSN` (optional) |
| Optional integrations | Stripe, PayPal, Twilio, OpenAI, Google Calendar and Gmail, GetResponse, TecDoc, ZATCA |

Local development: clone, `npm install`, copy the example env file, `npm run db:push`, `npm run db:seed`, `npm run dev`. An embedded Postgres allows zero-setup development.

## Production stack topology

```
Internet → caddy (80, 443, 443/udp) → app (Express :5000, no published ports)
                                        ├── postgres:16 (slis_gms, no published ports)
                                        ├── redis:7 (rate limiting, queues, no published ports)
                                        └── uptime-kuma (probes app health; UI at status.<DOMAIN> via Caddy)
```

| Service | Role |
|---|---|
| migrate | One-shot; runs the migration script and exits; the app waits for success |
| app | Express on 5000; healthcheck on the readiness endpoint every 30 s (3 retries, 30 s start period) |
| postgres | Database; mounts backups and scripts; data never leaves the compose network (KSA residency) |
| redis | Append-only persistence for multi-process rate limiting and queues |
| caddy | Automatic HTTPS via Let's Encrypt; the only public entry point; certificates persisted in a named volume |
| uptime-kuma | Self-hosted monitoring; deliberately independent of the app so it keeps alerting during outages |
| backup | Optional daily `pg_dump` sidecar enabled with the backup profile |

Named volumes: `pgdata`, `redisdata`, `caddy_data`, `caddy_config`, `kuma_data`.

## First deploy procedure

1. **DNS.** Point A and AAAA records for the domain and `status.<DOMAIN>` at the VPS before first start, or certificate issuance fails.
2. **Environment file.** Copy the production example, restrict permissions to the owner, and fill in the variables. `DATABASE_URL` must point at the compose Postgres host, not localhost, and its password must match `POSTGRES_PASSWORD` (env files do not interpolate).
3. **Bring the stack up.**

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

4. **Enable backups (optional).**

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production --profile backup up -d
```

5. **Verify.** Readiness endpoint returns success; Caddy serves HTTPS; Uptime Kuma admin created on first visit; first login with the seeded admin succeeds and the password is changed immediately.

## Health checks

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness and readiness probe |
| `GET /api/health/ready` | Readiness; verifies database connectivity; used by the container healthcheck |
| `GET /api/health/live` | Liveness; used by Uptime Kuma |
| `GET /openapi.json` | Server-up check and API document |

## Migrations

- Schema source of truth is the Drizzle schema file.
- Development syncs with `npm run db:push`.
- Production replays versioned SQL in `migrations/` (0001 to 0009 today) through the one-shot migrate service before the app starts.
- Never hand-edit a shipped migration; add a new one.

## Backups and restore

| Tier | Mechanism | Retention |
|---|---|---|
| Primary | Neon point-in-time recovery (when on Neon) or compose backup sidecar; encrypted at rest | 7 days free tier, 30 days paid; daily dumps 90 days |
| Secondary | Manual `pg_dump` custom-format archives copied to object storage | Weekly archive 1 year; monthly archive 3 years |
| Tertiary | Local encrypted storage | Per policy |

The sidecar runs at `BACKUP_HOUR_UTC` (default 02:00 UTC, about 05:00 KSA). Host cron is preferred for stricter scheduling. ZATCA requires 10-year retention of financial records.

**Recovery scenarios**

| Scenario | Procedure | RTO / RPO |
|---|---|---|
| Recent data loss | Point-in-time restore to a new branch; re-point `DATABASE_URL` | 15 to 30 min / under 1 min |
| Complete database failure | Provision new database; restore latest dump | 1 to 2 h |
| Partial corruption | Restore affected tables with `pg_restore -t` | 30 min to 1 h |
| Accidental deletion | Identify rows via audit log; re-import with COPY | Varies |
| Platform failure | Rebuild on alternate host from image and backup | 4 to 8 h |
| Region failure | Restore in alternate region | 2 to 4 h |

Quarterly restore drill on the first Monday of each quarter, timed against the documented RTO.

## PaaS alternatives and custom domains

| File | Platform |
|---|---|
| `railway.json` | Railway (Nixpacks builder, health check on the API health route) |
| `render.yaml` | Render blueprint (provisions web service and Postgres) |
| `salisauto.yaml` | Project deployment descriptor |

On a PaaS, set the same variables in the provider dashboard, provision managed Postgres (a Neon URL auto-selects the serverless driver), and use `npm run build` and `npm run start`. Vercel is not recommended. Earlier deployments used Replit with reserved VM or autoscale, always-on, and a custom domain with A and TXT records; DNS cutover takes 15 minutes to 48 hours and SSL issues automatically. Subdomain pattern: `app.`, `customers.`, `tech.`, `admin.`.

## Operational rules

- Only Caddy is public; app, Postgres, and Redis publish no host ports.
- Do not delete the Caddy data volume between restarts (certificate rate limits).
- The app trusts one upstream proxy hop so HTTPS redirects behave behind Caddy.
- Every response carries an `x-request-id`; request logs include method, path, status, request id, and duration.
- Change the seeded admin and technician passwords at first login; never publish them.
- Postgres data stays on the VPS network to satisfy KSA data-residency expectations.

## Open items

- Confirm the production `db:migrate` script is defined `[to confirm]`.
- Decide the primary target of record (VPS compose versus Neon-backed PaaS) for new tenants `[to confirm]`.
