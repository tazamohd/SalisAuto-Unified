# Deployment and Release Procedure

| | |
|---|---|
| **Audience** | Release managers, DevOps, on-call engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_runbook_index_and_on_call.md](01_runbook_index_and_on_call.md) · [03_monitoring_and_incident_response.md](03_monitoring_and_incident_response.md) · `../03_Architecture/04_deployment_and_infrastructure.md` · `/c/DOCWRITR/DEPLOYMENT.md` |

## Summary

This document is the step-by-step procedure for releasing SALIS AUTO to production: pre-release gates, the Docker Compose rollout, PaaS alternatives, post-release verification, rollback, and the release-notes and versioning discipline. It turns the deployment architecture into an executable checklist.

## Release cadence and versioning

- Versions ship roughly monthly; the current line is v14.0.0 (March 2026), with 30+ versions tracked since v0.1.0 (October 2024). The production milestone was v10.0.0 / v1.0.0 in November 2025.
- Semantic versioning: major for breaking API or schema changes, minor for features, patch for fixes.
- Every release has a chronological entry in the release notes naming modules added, migrations included and known issues.
- Hotfixes follow the same gates with a reduced test scope agreed by the release manager.

## Pre-release gates

| Gate | Check |
|---|---|
| Code | Pull request reviewed; `npm run check` reports 0 TypeScript errors; lint clean; unit coverage at or above 80% |
| Tests | Unit, integration and the cross-role end-to-end scenario pass in CI; visual regression passes in both themes and both directions |
| Schema | New migration present under `migrations/` with journal and snapshot updated; tested against a restored production backup; `db:migrate` script confirmed |
| Security | No secrets in the diff; dependency audit clean or exceptions recorded; rate limits and RBAC unchanged unless intended |
| Compliance | ZATCA conformance suite passes for any change touching invoices, VAT or QR |
| Ops | Release notes drafted; rollback plan written; maintenance window announced for schema changes that lock tables |

## Docker Compose rollout (reference target)

1. Tag the release in git and build the image.

```
docker build -t salis-gms:<version> .
```

2. Confirm `.env.production` contains every required variable (`DOMAIN`, `DATABASE_URL`, `POSTGRES_PASSWORD`, `SESSION_SECRET`, `REDIS_URL`, gateway and API keys). Never edit values in the shell history; edit the file.
3. Take a pre-release backup and verify it.

```
./scripts/backup-db.sh
```

4. Deploy with the compose file; the startup order is enforced by health conditions: postgres healthy, migrate completes, app healthy, caddy starts.

```
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

5. Watch the `migrate` service until it exits 0. A failing migration blocks the app from starting; do not force-start the app.
6. Confirm readiness through Caddy.

```
curl -fsS https://<DOMAIN>/api/health/ready
```

7. Run the post-release verification below.
8. Announce completion in the release channel and close the maintenance window.

## PaaS rollout

| Platform | Steps |
|---|---|
| Railway | Push the tagged commit; Nixpacks builds; healthcheck on `/api/health`; confirm environment variables in the project settings |
| Render | Blueprint deploy from `render.yaml` provisions the web service and the PostgreSQL instance; set variables in the dashboard |
| Replit (legacy) | Publish as Reserved VM or Autoscale with always-on; custom domain via A and TXT records; certificate auto-issued within 30 minutes of DNS propagation |

Vercel is not supported because the platform needs a long-running Express process with WebSockets.

## Post-release verification

| Check | Expected |
|---|---|
| Health endpoints | `/api/health`, `/ready`, `/live` return 200 |
| Login | Session established; role dashboard renders in English and Arabic |
| Job card lifecycle | Create, transition to In Progress, QC, Complete; WebSocket status events observed |
| Invoice | Issue a test invoice in a sandbox tenant; QR decodes; ZATCA sandbox clearance succeeds |
| Payments | Gateway test transaction succeeds and webhook is received |
| Notifications | SMS and email test messages delivered |
| Metrics | Error rate under 1%, p95 latency under 500 ms for 30 minutes after release |
| Uptime monitor | Uptime Kuma shows green for all probes |

## Rollback

1. Declare rollback in the release channel; if users are affected, open a P2 incident.
2. Redeploy the previous image tag with the same compose command; the `migrate` service is idempotent for already-applied migrations.
3. If the release included a migration that cannot be reversed by code alone, restore the pre-release backup into a scratch database, verify, and promote by swapping `DATABASE_URL` during the maintenance window (see the DR document).
4. Re-run post-release verification.
5. Record the rollback and root cause in the release notes and schedule a fix-forward.

Rule: never hand-edit a shipped migration to "undo" it; write a new migration.

## Change management for schema and configuration

- Additive migrations first; destructive changes only after the code no longer reads the old column and one release has passed.
- Configuration changes (rate limits, feature flags, tier settings) go through the same pull-request review and are logged in the release notes.
- Secrets rotate through the environment file and a rolling restart; rotation is recorded in the security log without the value.

## Open items

- Confirm CI provider and the exact job names that implement the gates above `[to confirm]`.
- Confirm whether blue-green or rolling deployment is available on the VPS or whether releases require a short maintenance window `[to confirm]`.
