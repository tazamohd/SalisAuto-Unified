# Release plan — backup, rollback, first-24h monitoring and alerts

**Status:** draft for the repository owner's review. This plan is written from the
repository only: no server was contacted and no database was queried to produce
it. Every step below names the file or command it relies on. Steps that depend
on a host, a provider, credentials or a decision that is not recorded in the
repository are marked **to confirm**.

**Scope:** one production release of SALIS AUTO — the API (`server/`), the web
app (`app/`) and any migration in the release. It assumes the procedures
already documented in `docs/29_OPERATIONS_DEVOPS/` are the source of truth;
this plan sequences them for a single release and links to them rather than
copying them.

---

## 0. Before you start — what is confirmed and what is to confirm

| Item | State | Where it lives |
| --- | --- | --- |
| Pre-migration backup taken automatically by the guarded migrator | Confirmed in code | `server/scripts/deploy-migrate.ts`; `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §7 |
| Nightly backup + off-host copy | Confirmed as tooling; **actual schedule, off-host target and key are host configuration — to confirm** | `deploy/stack/backup.sh`, `deploy/stack/systemd/salis-backup@.*`, `deploy/stack/README.md` §9.4, `docs/BACKUP_RESTORE.md` |
| Restore drill record used by release gate RB-12 | Confirmed as a gate; **the current record's date/source is to confirm before release** | `project-control/BACKUP_RESTORE_DRILL.json`, `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §5, `docs/30_RELEASE_CERTIFICATION/RELEASE_GATES.md` |
| Guarded application rollback with schema-compatibility check | Confirmed in tooling | `deploy/stack/rollback.sh`, `server/scripts/check-schema-compat.mjs`, `deploy/stack/README.md` §6, `docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md` |
| No down migrations; restore-from-backup is the only migration rollback | Confirmed in code | `server/drizzle/`, `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §8, `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md` §9.3 |
| Health/readiness probes, structured logs, audit trail, Prometheus metrics | Confirmed in code; **whether anything is scraping them or delivering pages is host configuration — to confirm** | `docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md` §1–§5 |
| Alert rules and routing | Confirmed as files; **the sink and on-call roster are the operator's — to confirm** | `deploy/monitoring/rules/alerts.yml`, `deploy/monitoring/alertmanager/alertmanager.yml`, `deploy/monitoring/README.md`, `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5 |
| Named on-call rota, phone numbers, escalation contacts | **To confirm** — not in the repository (by design) | `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §4 |
| Response-time targets | **To confirm** — `[D] proposed`, owner has not ratified them | `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §3 |

---

## 1. Backup before the release

Two backups matter: the **pre-migration dump** the deploy takes automatically,
and the **nightly off-host backup** that must already be running before you
release anything.

### 1.1 Prove the existing backups before release day

1. **Nightly backup is enabled and passing.**
   - Tooling: `deploy/stack/backup.sh` runs `npm run ops:backup -- run` for one
     environment (encrypted database dump plus media/documents, sent to
     `BACKUP_OFFHOST`, pruned by retention). It refuses, and backs up nothing,
     until the host `.env` names an off-host target and a key.
   - Install / check: `deploy/stack/README.md` §9.4 (systemd timer
     `salis-backup@<env>.timer`, first run, journal check).
   - Freshness check: `npm run ops:backup -- check` (exits 1 when the last good
     backup is late; see `server/scripts/backup-scheduled.ts`).
   - Integrity check: `npm run ops:backup -- verify-latest` (downloads what is
     stored and verifies it).
   - Reference: `docs/BACKUP_RESTORE.md`.
   - **To confirm:** the host actually has the timer enabled, a real off-host
     target is configured, `check` exits 0, and `verify-latest` passes on the
     day before release.
2. **Restore drill is current (release gate RB-12).** Run
   `npm run ops:restore-drill` against production or a production-restored
   staging database at least every 30 days and after any change to backup
   tooling, roles or PostgreSQL major version; commit the record through a PR.
   - Procedure: `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §4–§6.
   - Gate: RB-12 reads `project-control/BACKUP_RESTORE_DRILL.json` and fails
     when the record is absent, malformed, failed, inconsistent or older than
     30 days (`docs/30_RELEASE_CERTIFICATION/RELEASE_GATES.md`).
   - **To confirm:** the record in the repository names production (or a
     production copy) and is less than 30 days old at release time; a CI/seed
     drill proves the tooling only (`BACKUP_RESTORE_DRILL.md` §1).
3. **Decide the restore owner and the restore point.** Restoring the database
   rewinds every write accepted since the backup, including ZATCA-cleared
   invoices; that decision belongs to the repository owner (`ON_CALL.md` §4,
   `GO_LIVE_RUNBOOK.md` §9.3). **To confirm:** who gives that approval during
   the release window and how they are reached.

### 1.2 The release itself takes a pre-migration backup

`npm run db:migrate:deploy` (`server/scripts/deploy-migrate.ts`, the only
supported way to migrate a database holding real data) always takes a backup
before migrating — even when nothing is pending, with no skip flag:

- custom format, to `<DEPLOY_BACKUP_DIR>/<db>-pre-migrate-<UTC stamp>.dump`
  (directory `0700`, file `0600`), validated with `pg_restore --list`;
- then it migrates as the owner and verifies journal parity, `FORCE ROW LEVEL
  SECURITY` on every tenant table, and that the application role is neither
  superuser nor `BYPASSRLS` and reads zero cross-tenant rows;
- on failure it prints the backup path and the exact `pg_restore` command before
  the error.

Full procedure and refusal rules: `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` §7
and `GO_LIVE_RUNBOOK.md` §6.4.

**Copy the pre-migrate dump off the host and record its checksum** before
starting the new version (`GO_LIVE_RUNBOOK.md` §6.4 step 10; the off-host copy
and retention of deploy dumps are the operator's responsibility —
`BACKUP_RESTORE_DRILL.md` §7). **To confirm:** where the off-host copy of the
pre-migrate dump is stored, who has access, and that `sha256sum` is recorded in
the release log.

On the deploy-stack path (`deploy/stack/deploy.sh`) the same protected
migrator runs first; the workflow that drives it is
`.github/workflows/deploy-api.yml` (called by `deploy-api-production.yml` for
release tags, `deploy-api-delivery.yml` for release-candidate tags,
`deploy-api-stage.yml` for `main`).

---

## 2. Rollback

Migrations are forward-only. Decide **before** release day which rollback path a
failure takes, using the symptom table in `GO_LIVE_RUNBOOK.md` §9 and the
recovery decision tree in `DEPLOY_ROLLBACK_REHEARSAL.md` §4:

| What failed | First line | Reference |
| --- | --- | --- |
| Web app broken, API healthy | Promote the previous known-good app deployment | `GO_LIVE_RUNBOOK.md` §9.1 |
| API broken, release applied **no** migrations (or the previous code runs on the new schema) | Roll the API back to the previous verified build/commit | `GO_LIVE_RUNBOOK.md` §9.2; `deploy/stack/README.md` §6; `DEPLOY_ROLLBACK_REHEARSAL.md` §2–§3 |
| API broken **and** the previous code cannot run against the migrated schema | Restore the pre-migration backup into a recreated database, then deploy the previous version | `GO_LIVE_RUNBOOK.md` §9.3; `BACKUP_RESTORE_DRILL.md` §8 |
| Host/name unreachable | DNS / repoint | `GO_LIVE_RUNBOOK.md` §9.4 |
| Suspected cross-tenant exposure | Not a rollback: stop the API and follow the security-breach-response runbook | `GO_LIVE_RUNBOOK.md` §9; `ON_CALL.md` P0 playbooks |

### 2.1 Application rollback (deploy stack)

Before rolling the API back, establish that the older code can run on the schema
the newer code left behind — `server/scripts/check-schema-compat.mjs` gives the
static verdict for the release range (`DEPLOY_ROLLBACK_REHEARSAL.md` §2), and
the guarded command refuses without schema-compatibility evidence:

```bash
SALIS_ENV=<env> bash <root>/src/deploy/stack/rollback.sh \
  --reason "what failed, and the check that showed it" \
  --assume-additive "rehearsal record <stamp> phase C"
# --to previous when :verified itself is the broken one; --dry-run to rehearse
```

- `rollback.sh` refuses to roll back onto the image already running, refuses
  without schema-compatibility evidence, and writes the rollback event to
  `ROLLBACK_LOG`.
- Only an image that passed the workflow's external HTTPS verification becomes a
  rollback target (`mark-verified.sh` keeps `<image>:verified` and
  `<image>:previous`).
- Alternative: redeploy an older commit/tag through **Deploy API**
  (`deploy/stack/README.md` §6).
- Host-side state to read during an incident: `<root>/DEPLOYED_REVISION`,
  `<root>/VERIFIED_REVISION`, `ROLLBACK_LOG`, and
  `docker compose --env-file <root>/.env ps` / `logs -f api`
  (`deploy/stack/README.md` §5).

### 2.2 Migration rollback (restore)

There are no down migrations; the only rollback is the pre-migration backup
(`GO_LIVE_RUNBOOK.md` §9.3, `BACKUP_RESTORE_DRILL.md` §8):

1. **Owner approves** losing every write accepted since the backup (and any
   ZATCA-cleared document rewritten by it); a forward fix is often cheaper.
2. Stop the API so nothing writes (its ZATCA queue worker stops with it).
3. Restore into a **recreated** database as the owner with the matching client
   major version (16). Do **not** use `pg_restore --clean` over the live
   database. Terminate connections, drop and create the database, then
   `pg_restore --exit-on-error --single-transaction --dbname=<db> <dump>`.
   Connection parameters come from `PG*` environment variables, never flags.
4. Deploy the previous application version and start the API.
5. Re-run the smoke checks (`GO_LIVE_RUNBOOK.md` §8) before declaring the
   service back.

**To confirm:** the person who runs the restore has owner/superuser access and
the PostgreSQL 16 client (`PG_BIN`) on the host; the backup file and its
`pg_restore --list` validation are available at that moment; and the restore
has been rehearsed on the current release (see `DEPLOY_ROLLBACK_REHEARSAL.md` §5).

---

## 3. First-24h monitoring

The repository ships probes, logs, an audit trail and (behind a token) metrics;
nothing is polling or paging by itself. What is observable today, and its
limits, is `docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md`:

- `GET /health` — liveness, never touches the database;
- `GET /ready` — readiness, runs `select 1`, answers 503 when the database is
  unreachable;
- JSON logs to stdout (redacted; query strings stripped; correlate with
  `x-request-id`);
- append-only `audit_log` for mutations;
- `GET /metrics` — Prometheus text behind `METRICS_TOKEN` (404 when off or
  mistokened; `GET /diagnostics/observability` says whether metrics are enabled
  and whether paging is configured).

During the first 24 hours after the release:

| Watch | Signal / check | Reference |
| --- | --- | --- |
| Availability | `/health` and `/ready` externally (and Prometheus `up{job="salis-api"}` if the monitoring stack is running) | `OBSERVABILITY.md` §1, §4; `deploy/monitoring/prometheus.yml` |
| Error rate and latency | `http_requests_total` 5xx ratio and p95 from `http_request_duration_seconds` — against the `ON_CALL.md` §5 thresholds and the `project-control/LOAD_TEST.json` baseline | `ON_CALL.md` §3.1a, §5; `GO_LIVE_RUNBOOK.md` §11.2 |
| Restarts / resources | `process_start_time_seconds`, `nodejs_eventloop_lag_seconds`, `process_resident_memory_bytes` | `ON_CALL.md` §5 A-09–A-11 |
| Which build is live | `<root>/DEPLOYED_REVISION`, `<root>/VERIFIED_REVISION`, `ROLLBACK_LOG` on the host (no probe reports the running version) | `deploy/stack/README.md` §5; `OBSERVABILITY.md` §1, §4 |
| Smoke checks | Run `GO_LIVE_RUNBOOK.md` §8 S-01…S-14 applicable subset (S-01/S-02 liveness/readiness, S-05 login, S-06 golden path, S-11/S-12 metrics scrape and non-public check) | `GO_LIVE_RUNBOOK.md` §8 |
| Backups | The pre-migrate dump is off-host; the nightly backup succeeded; free space on `DEPLOY_BACKUP_DIR` and the media volume | `GO_LIVE_RUNBOOK.md` §11.2; `ON_CALL.md` §5 A-17, A-19 |
| Audit trail | Spot-check `audit_log` rows exist for the day's mutations with `request_id` set | `GO_LIVE_RUNBOOK.md` §11.2; `OBSERVABILITY.md` §3 |
| ZATCA / payments / messaging | `GET /api/v1/zatca/status` queue and the API log's `zatca drain pass` lines; gateway `initiated`/`processing`/`unapplied` rows; message ledger and OTP 503s | `GO_LIVE_RUNBOOK.md` §11.2; `ON_CALL.md` §5 |
| Daily cadence | Two daily checks (09:00 and 17:00 AST proposed), daily triage and note, hyper-care exit criteria | `GO_LIVE_RUNBOOK.md` §11.2–§11.4; `ON_CALL.md` §3 |

**To confirm:** whether the monitoring stack from `deploy/monitoring/` is
deployed for this environment, whether a blackbox uptime check is configured
against `/ready`, whether logs are shipped/retained anywhere (none is configured
in the repository), and who is watching the signals during the first 24 hours
(`ON_CALL.md` §4 rota is `[H]`).

---

## 4. Alerts

The alert rules, thresholds, routing and runbooks are already defined; what is
missing in the repository is a configured delivery sink and a named roster.

- **Catalogue and rules:** `server/src/ops/monitoring/catalogue.ts` (code, kept
  in step with `deploy/monitoring/rules/alerts.yml` by a test) and
  `deploy/monitoring/rules/alerts.yml` — A-01…A-19 in `ON_CALL.md` §5.
- **Routing:** `deploy/monitoring/alertmanager/alertmanager.yml`; the named
  roster is `deploy/monitoring/oncall-roster.json` (operator's file, template
  beside it). Checklist: `deploy/monitoring/README.md` §3.
- **Readiness drill:** `npm run ops:alert-drill` reports `refused` with the keys
  that would turn paging on until the roster and transport are filled. It is
  the check to run before relying on alerts.
- **Semantics:** `SalisPagingDeliveryFailing` watches the delivery path and
  `SalisMetricsScrapeAbsent` separates "scrape gone" from "code gone"
  (`OBSERVABILITY.md` §4).
- **Dashboard:** `deploy/monitoring/grafana/dashboards/salis-service-health.json`
  is a definition only; it needs Grafana and Prometheus running.

**To confirm:** the receiver addresses, who receives P0/P1 pages (phone,
incident channel), the escalation ladder contacts (`ON_CALL.md` §4), whether
the `ops:alert-drill` now reports a delivered page rather than `refused`, and
that `ops:backup -- check` is wired to alert A-17 on the backup host.

> Until the sink and roster are configured, detection of a production problem is
> a human noticing (`OBSERVABILITY.md` §4, `ON_CALL.md` preamble). That is a
> configuration gap to close before relying on this section during the first 24
> hours — treat it as **to confirm**, not as done.

---

## 5. Release-day checklist (summary)

- [ ] **T-1d:** nightly backup `check` and `verify-latest` pass; RB-12 drill
      record is current and names production (or a production copy).
- [ ] **T-1d:** rollback path chosen for this release; schema-compat verdict
      recorded; restore approver and PostgreSQL 16 client access confirmed.
- [ ] **T-0:** deploy runs the guarded migrator; pre-migrate dump path and
      `sha256sum` recorded; dump copied off-host.
- [ ] **T-0:** `/health` and `/ready` 200; smoke checks pass; deployed revision
      verified.
- [ ] **T+0…24h:** monitoring checklist above; alerts verified (`ops:alert-drill`
      not `refused`); backups and free space checked; audit trail spot-checked.
- [ ] **If something breaks:** follow the §2 table; never force-push or edit
      history; migration rollback is the pre-migration backup restore only.

## 6. Related documents

| Document | Relationship |
| --- | --- |
| [`docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`](../29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md) | Cutover steps (§6.4 migrate, §8 smoke checks, §9 rollback per component, §11 hyper-care) |
| [`docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md`](../29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md) | Deploy migrate procedure (§7), restore (§8), drill and RB-12 (§4–§6) |
| [`docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md`](../29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md) | Schema compatibility (§2), application rollback (§3), recovery decision tree (§4) |
| [`docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md`](../29_OPERATIONS_DEVOPS/OBSERVABILITY.md) | Probes, logs, audit log, metrics, what is not instrumented |
| [`docs/29_OPERATIONS_DEVOPS/ON_CALL.md`](../29_OPERATIONS_DEVOPS/ON_CALL.md) | Severity, response targets (§3), escalation (§4), alert routes (§5), playbooks |
| [`docs/BACKUP_RESTORE.md`](../BACKUP_RESTORE.md) | Backup subsystem reference (`ops:backup`, encryption, off-host) |
| [`docs/30_RELEASE_CERTIFICATION/RELEASE_GATES.md`](../30_RELEASE_CERTIFICATION/RELEASE_GATES.md) | Release gates including RB-12 |
| [`deploy/stack/README.md`](../../deploy/stack/README.md) | Host stack: day-to-day (§5), rollback (§6), nightly backup (§9.4) |
| [`deploy/monitoring/README.md`](../../deploy/monitoring/README.md) | Alerting stack setup checklist |
| [`server/scripts/deploy-migrate.ts`](../../server/scripts/deploy-migrate.ts) | Guarded migration with mandatory pre-migrate backup |
| [`server/scripts/check-schema-compat.mjs`](../../server/scripts/check-schema-compat.mjs) | Static schema-compatibility verdict for an application rollback |
| [`server/scripts/backup-scheduled.ts`](../../server/scripts/backup-scheduled.ts) | `ops:backup -- run` / `check` / `verify-latest` |
| [`server/scripts/backup-restore-drill.ts`](../../server/scripts/backup-restore-drill.ts) | `ops:restore-drill` producing the RB-12 record |
| [`server/scripts/alert-drill.ts`](../../server/scripts/alert-drill.ts) | `ops:alert-drill` paging readiness check |
