# Deployment procedure — recorded result (P7 readiness, V5-25)

**Outcome: recorded.** The API has a committed, gated deployment path to the
staging VPS; the frontend has two committed paths. Production go-live follows
`docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`. This page is the one-screen
procedure; the linked documents are normative.

## 1. Deployable units and their committed paths

| Unit | Path | How it deploys |
| --- | --- | --- |
| API server | `server/` | `deploy-api.yml` (via `deploy-api-stage.yml`) → `deploy/stack/deploy.sh` on the VPS (Docker, Caddy TLS, external PostgreSQL 16) |
| Web app (SPA) | `app/` | Vercel (production), Docker image |
| Shared contract | `packages/contract/` | Library — built into both, never deployed alone |
| Marketing site | `sites/` | `site.yml` / `deploy-hostinger.yml` |

## 2. API deploy, step by step (staging VPS)

Normative source: [`deploy/stack/README.md`](../../deploy/stack/README.md).

1. **Trigger.** Automatic after the `CI` workflow finishes **green on `main`**
   (only if the repository variable `STAGING_AUTO_DEPLOY=true`), deploying
   exactly the commit CI tested, when the API, app or stack changed since the
   last automatic stage deploy — or manual: *Actions → Deploy API to staging
   VPS → Run workflow* (also the rollback path: dispatch an older tag or sha).
2. **Migrate first, API untouched on failure.** `deploy.sh` runs
   `npm run db:migrate:deploy` (`server/scripts/deploy-migrate.ts`) on the VPS
   host: advisory lock, pre-migration `pg_dump` backup into
   `/opt/salis/staging/backups`, distinct owner/app roles, post-migration
   FORCE-RLS verification. The api container itself skips migration
   (`SALIS_SKIP_MIGRATE=true`).
3. **Build and start** the containers; Caddy terminates TLS and proxies to
   `api:3001`.
4. **Wait for `GET /ready`.** The deploy is not done until readiness answers
   200.
5. **Verify and mark.** After the workflow's external check passes,
   `mark-verified.sh` maintains the rollback tags.

Rollback: dispatch the previous tag/sha (step 1); the pre-migration dump from
step 2 is the restore point if a migration must be undone
(`docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §7).

## 3. Frontend deploy

`cd app && npm ci && npm run build` → Vercel for production. Security headers are generated (`app/scripts/gen-headers.mjs`).
See `docs/DEPLOYMENT.md` §2.

## 4. Preconditions the procedure assumes (verified where possible)

- CI green on the exact commit (the workflow enforces this; a manual dispatch
  is the owner explicitly deciding).
- Migrations pass the static checks:
  [`MIGRATION_CHECKS.md`](MIGRATION_CHECKS.md) — **PASS** on this run.
- A restore drill younger than 30 days (RB-12):
  [`BACKUP_RESTORE_DRILL.json`](BACKUP_RESTORE_DRILL.json) — **PASS** on this
  run (readiness evidence; the operational record lives at
  `project-control/BACKUP_RESTORE_DRILL.json`).
- The API refuses to connect as a superuser or BYPASSRLS role
  (`server/src/db/client.ts`), so a mis-wired `DATABASE_URL` cannot silently
  disable RLS.
- `METRICS_TOKEN` set if the environment is scraped
  ([`MONITORING_ALERTS.md`](MONITORING_ALERTS.md)).

## 5. Known limits, stated plainly

- The committed API path targets the **staging VPS**. Production hosting is a
  go-live decision (GO_LIVE P-xx items), not yet a committed manifest.
- Alert delivery is not provisioned ([`MONITORING_ALERTS.md`](MONITORING_ALERTS.md) §3).
