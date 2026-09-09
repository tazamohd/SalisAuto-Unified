# Deployment Guide

| | |
|---|---|
| **Audience** | DevOps engineers, on-call engineers, implementation partners hosting a self-managed instance |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_maintenance_schedule_and_runbooks.md](./02_maintenance_schedule_and_runbooks.md), [03_backup_and_recovery.md](./03_backup_and_recovery.md), `../07_Testing & Quality Assurance/03_qa_checklists_and_release_gates.md`, `../05_Architecture & Design/` |

## Summary

This guide describes how SALIS AUTO is built and deployed. The reference production target is a self-hosted VPS running the Docker Compose stack (Caddy in front of Express, with PostgreSQL and Redis behind it and Uptime Kuma probing health). Managed platforms (Railway, Render, Neon serverless Postgres, Replit) remain supported alternatives. Environment variables are referenced by name only; values live in the environment file, never in documentation.

## Runtime requirements

| Item | Requirement |
|---|---|
| Node.js | 20 or later (Alpine image in the container build) |
| npm | 9 or later |
| PostgreSQL | 15 or later; the compose stack pins 16 |
| Redis | 7 (rate limiting, queues) |
| Default application port | 5000 |
| Process model | Single Node process serving the Express API and the Vite-built React client |
| Mandatory environment variables | `DATABASE_URL`, `SESSION_SECRET` (32 characters minimum, 64 preferred) |
| Optional integrations (by variable family) | Stripe, PayPal, Twilio, OpenAI, Google Calendar and Gmail, GetResponse, TecDoc, ZATCA (`ZATCA_CSID`, `ZATCA_API_URL`), Sentry (`SENTRY_DSN`, `VITE_SENTRY_DSN`) |

## Container build

The image is a two-stage Alpine build.

1. **builder** installs dependencies with `npm ci` and runs the production build (Vite client plus esbuild server bundle into `dist/`).
2. **runner** copies `dist/`, `node_modules`, the migrations folder, and server scripts, sets `NODE_ENV=production`, and exposes port 5000.

The container entrypoint runs database migrations and then starts the server:

```
npm run db:migrate && node dist/index.js
```

Known discrepancy: the image and the compose migrate service both call `db:migrate`, but the package manifest historically defined only `db:push` (drizzle-kit push). A migration runner exists under the server scripts folder. Add the `db:migrate` script before building a production image or the container exits at startup. Status `[to confirm]`.

## Production stack topology

```
Internet
  |
caddy  (80, 443, 443/udp)   <- only public entrypoint, automatic HTTPS
  |
app    (Express :5000, no published ports)
  |            |
postgres:16    redis:7        uptime-kuma (probes app health; UI at status.<DOMAIN>)
(no ports)     (no ports)
```

| Service | Role |
|---|---|
| `migrate` | One-shot; replays versioned SQL in `migrations/` and exits 0. The app waits for it, so a broken migration blocks rollout instead of booting a half-migrated app |
| `app` | Express on 5000, reached only through Caddy; healthcheck hits the readiness endpoint |
| `postgres` | Database `slis_gms`; no published ports, so data never leaves the compose network (supports KSA data residency) |
| `redis` | Append-only persistence; multi-process rate limiting and queues |
| `caddy` | Let's Encrypt certificates, HTTP/3, config in `infra/Caddyfile`, certificates persisted in a named volume |
| `uptime-kuma` | Self-hosted monitoring; deliberately has no dependency on `app` so it keeps alerting while the app is down |
| `backup` | Optional daily `pg_dump` sidecar enabled with a compose profile |

Named volumes: `pgdata`, `redisdata`, `caddy_data`, `caddy_config`, `kuma_data`.

## First deploy procedure

1. **DNS.** Point A and AAAA records for the domain and for `status.<DOMAIN>` at the VPS before first start, or certificate issuance fails.
2. **Environment file.** Copy the production example file to `.env.production`, restrict permissions to the owner, and fill in `DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET`, and any integration variables. `DATABASE_URL` must point at the compose `postgres` host, not localhost, and its password must match `POSTGRES_PASSWORD` (env files do not interpolate).
3. **Bring the stack up.** The `--env-file` flag is required so the domain and password interpolate into the compose file:

   ```
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```

   Startup order is enforced by health conditions: postgres healthy, migrate complete, app healthy, caddy up.
4. **Optional backup sidecar.** Re-run the same command with `--profile backup`.
5. **Post-deploy smoke.** Run the checklist in the QA folder: health endpoints, one login per portal, one job card, one sandbox invoice.

## Health endpoints

| Endpoint | Use |
|---|---|
| `GET /api/health` | General liveness and readiness probe |
| `GET /api/health/ready` | Readiness; verifies database connectivity; used by the container healthcheck (every 30 s, 3 retries, 30 s start period) |
| `GET /api/health/live` | Liveness; process is up; used by Uptime Kuma |
| `GET /openapi.json` | Server-up check that also proves the API catalog is served |

## Migrations

- Schema source of truth: the Drizzle schema under `shared/`.
- Local and dev sync: `db:push`.
- Production: the `migrate` one-shot service replays versioned SQL before the app starts.
- Versioned migrations at last count: 0001 to 0009, covering the schema baseline through ZATCA clearance, performance indexes, payment-gateway columns, tax configuration, and gate passes.

## Routine release procedure

1. Confirm the release gate in the QA folder is fully ticked.
2. Pull the release tag on the VPS.
3. Rebuild and restart with the same compose command as first deploy; the migrate service runs automatically.
4. Watch the app healthcheck turn healthy and Uptime Kuma stay green.
5. Run the post-deploy smoke checklist.
6. If any smoke step fails, roll back (see the maintenance runbooks) rather than patching live.

## Managed-platform alternatives

| Platform | Repo config | Notes |
|---|---|---|
| Railway | `railway.json` | Nixpacks builder with `/api/health` healthcheck |
| Render | `render.yaml` | Blueprint auto-provisions a web service and a Postgres instance |
| Neon | none needed | Serverless Postgres; the database module auto-detects Neon URLs and uses the WebSocket driver; continuous point-in-time recovery |
| Replit | Publish flow | Earlier docs treat Replit as primary; Reserved VM or Autoscale, always-on, custom domain with free SSL |
| Vercel | not supported | No long-running Express support |

Discrepancy note: the older operations runbook names Replit as the primary target; the codebase deployment guide names the self-hosted Docker Compose stack. This document follows the codebase guide and treats Replit as an alternative.

## Custom domain and sub-domains

Add an A record and a TXT verification record at the registrar. DNS propagation takes 15 minutes to 48 hours, then certificate issuance takes a further 15 to 30 minutes. The subdomain pattern used for portals is `app.`, `customers.`, `tech.`, and `admin.` under the main domain, with `status.` reserved for the uptime monitor.

## Open items

- Confirm the `db:migrate` script is present in the package manifest.
- Confirm which environment (VPS or Replit) is the live production target today.
- Confirm whether HTTP/3 (443/udp) is open on the VPS firewall.
- Document the WAF or reverse-proxy rate-limit settings applied at Caddy `[to confirm]`.
