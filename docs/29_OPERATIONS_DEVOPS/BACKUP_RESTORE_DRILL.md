**Status:** NORMATIVE · **Owner:** Operations architect

# Backup, restore drill and deploy migration

How a SALIS AUTO database is backed up, how a backup is proven to restore, and how a schema migration is applied to a live database without losing either the data or the tenant boundary. This is a procedure: each section says what to run, what it checks, and what to do when it fails.

Three pieces of tooling implement it, all in `server/`:

| Command | Script | What it does |
| --- | --- | --- |
| `npm run ops:restore-drill` | `server/scripts/backup-restore-drill.ts` | Dump → restore into a scratch database → verify → write the drill record release gate RB-12 reads. |
| `npm run db:migrate:deploy` | `server/scripts/deploy-migrate.ts` | Refuse unsafe configurations → back up → migrate as the owner → verify isolation. |
| `GET /metrics` | `server/src/observability/` | Prometheus scrape endpoint, off unless `METRICS_TOKEN` is set (§9). |

---

## 1. Purpose and scope

A backup that has never been restored is a hope. The drill restores one and checks the four properties a plausible-looking restore can silently lose:

| Check | Record field | What it proves |
| --- | --- | --- |
| Row counts | `rowCountsMatch` | Every table — `public.*` and `drizzle.__drizzle_migrations` — has the same number of rows in the restored copy as in the source. The source counts are taken in the same snapshot `pg_dump` dumps, so the comparison is exact even while the source takes writes. |
| FORCE RLS | `rlsForced` | Every tenant table (every table with an `org_id`, plus `organizations`) is `ENABLE` and `FORCE ROW LEVEL SECURITY` in the copy; the set of forced tables equals the source's; every table carries the same number of policies. |
| Enforcement | `rlsEnforced` | The non-superuser application role connects to the copy and reads **zero** rows belonging to any other tenant, and zero rows at all under a tenant id that exists nowhere. This is independent of the catalog: a `USING (true)` policy leaves every flag above unchanged and is caught only here. |
| Migration journal | `journalIntact` | `drizzle.__drizzle_migrations` is row-for-row identical, so the next migration run neither re-applies nor skips anything. |

**Scope caveat.** The drill record names the database it drilled in `source`, and RB-12 quotes it. A drill of the CI or seed database proves the *procedure and tooling* — that the roles, flags and checks work against the current schema. It does not prove that *production* backups restore. Only a drill against production (or a staging copy of it), recorded as in §5, says that.

---

## 2. Roles

Three roles take part. They are cluster-global, so create them once per cluster, not per database.

| Role | Attributes | Used by |
| --- | --- | --- |
| Owner (`DATABASE_ADMIN_URL`) | Owns the schema. Runs migrations. | `migrate.ts`, `deploy-migrate.ts`, the drill's scratch create/restore/drop. |
| Application (`DATABASE_URL`) | `LOGIN`, **not** superuser, **no** `BYPASSRLS`. Created and granted by `migrate.ts`. | The API. The drill and deploy-migrate probe as it. |
| Backup (`BACKUP_DATABASE_URL`, optional) | `LOGIN BYPASSRLS`, read-only. | `pg_dump` in both scripts. Defaults to the owner. |

**Why a backup role must bypass RLS.** `pg_dump` sets `row_security = off` and aborts on any table row-level security applies to ("query would be affected by row-level security policy"). Every tenant table here is `FORCE ROW LEVEL SECURITY`, which applies the policies even to the table owner. A plain owner therefore **cannot** back the database up; only a superuser or a `BYPASSRLS` role can. Locally and in CI the owner is the bootstrap superuser, which hides this — in a managed production database it appears as a failed backup. Both scripts check the dump role up front and refuse with a message naming `BYPASSRLS`.

Create a dedicated backup role rather than giving the owner `BYPASSRLS`:

```sql
CREATE ROLE salis_backup LOGIN BYPASSRLS PASSWORD '<generate one>';
GRANT pg_read_all_data TO salis_backup;
```

`pg_read_all_data` (PostgreSQL 14+) gives `SELECT` on every table and `USAGE` on every schema without owning anything. Some managed services restrict `BYPASSRLS`; there, run backups as the service's administrative role and record that in the drill's `source`.

**Never** work around a refusal with `pg_dump --enable-row-security`. It does not fail; it dumps only the rows the policies let the connected role see — for a role with no tenant context, none. The result is a partial backup that looks complete and restores cleanly.

---

## 3. Prerequisites

- A PostgreSQL client whose major version equals the server's. `pg_dump` refuses a server newer than itself, and a newer `pg_dump` emits settings (for example `transaction_timeout` from 17) that an older server rejects on restore. Point `PG_BIN` at the right client directory — on Debian and Ubuntu `/usr/lib/postgresql/16/bin`. When `PG_BIN` is set and lacks the binary the scripts stop rather than fall back to `PATH`. Both scripts compare versions and refuse skew.
- Node and `npm ci` in `packages/contract` and `server`.
- Environment:

| Variable | Used by | Meaning |
| --- | --- | --- |
| `DATABASE_ADMIN_URL` | both | Owner connection. Required by deploy-migrate. |
| `DATABASE_URL` | both | Application role connection. Its user and password are reused against the restored copy. |
| `BACKUP_DATABASE_URL` | deploy-migrate | Dump role (§2). Defaults to `DATABASE_ADMIN_URL`. |
| `DRILL_SOURCE_URL` | drill | Database to drill. Defaults to `DATABASE_ADMIN_URL`. Must be superuser or `BYPASSRLS`. |
| `DRILL_TARGET_ADMIN_URL` | drill | Where the scratch database is created, restored and dropped (via the maintenance database `postgres`). Defaults to the source. Needs `CREATEDB`. |
| `DRILL_OUTPUT` | drill | Record path. Default `project-control/BACKUP_RESTORE_DRILL.json`; `--out <path>` overrides. |
| `DRILL_WORK_DIR` | drill | Parent of the temporary dump directory. Default: the OS temp directory. |
| `DEPLOY_BACKUP_DIR` | deploy-migrate | Backup directory. Default `server/var/backups/` (git-ignored). |
| `PG_BIN` | both | Client binary directory (above). |

Credentials are accepted only from the environment, never as flags: a command line is readable by every user on the host through `ps`. For the same reason the scripts hand passwords to `pg_dump` and `pg_restore` through `PGPASSWORD` in the child environment, and every URL that reaches a log or the record is reduced to `user@host:port/db`.

**Restoring into a separate cluster.** `pg_dump` does not carry roles. Recreate them on the target first — `pg_dumpall --roles-only` from the source, reviewed and applied — or the restore fails at the first `ALTER … OWNER TO` or `GRANT`. The restore deliberately keeps owners and privileges: a restored database without the application role's grants cannot serve the API, and the enforcement check fails on it.

**Connection poolers.** The drill exports a snapshot from an open transaction and hands its id to `pg_dump`; both must reach the same server session context. A transaction-pooling PgBouncer breaks that. Point the drill and backups at the database directly, not through the pooler.

---

## 4. Running the drill

```bash
cd server
PG_BIN=/usr/lib/postgresql/16/bin \
DATABASE_ADMIN_URL='postgresql://salis_backup:…@db:5432/salis' \
DATABASE_URL='postgresql://salis_app:…@db:5432/salis' \
npm run ops:restore-drill
```

Flags: `--out <path>`, `--keep-scratch` (leave the restored database for inspection; drop it by hand afterwards), `--keep-dump` (leave the dump file). Any other flag is a usage error (exit 2).

Sequence:

1. **Preflight** — resolve `pg_dump` and `pg_restore`, read their versions and both servers', refuse skew, refuse a dump role that cannot bypass RLS.
2. **Dump** — open a `REPEATABLE READ READ ONLY` transaction on the source with `row_security = off`, export its snapshot, run `pg_dump --format=custom --snapshot=<id>`, and inside the same transaction list tables, count rows and read the migration journal. The dump file is `0600` in a `0700` temporary directory.
3. **Restore** — create a scratch database named `<source>_drill_<timestamp>_<pid>` from `template0` and run `pg_restore --exit-on-error --single-transaction` into it. Any restore error fails the drill.
4. **Verify** — counts, catalog, probe and journal as in §1.
5. **Clean up** — always, including on failure: drop the scratch database (only one this run created, never one named like the source) and delete the dump directory.
6. **Record** — write the JSON record, exit 0 if `passed`, else 1.

The record (`schemaVersion: 1`) carries `ranAt`, `source`, `target` (both redacted), `durationMs`, `tableCount`, a per-table `tables` array of counts, the four check booleans, `passed`, `failures`, and `evidence` (tool and server versions, dump size, the forced-table count and any mismatches, the probe's result including the application role's name and attributes, and the journal comparison). It contains no row data and no password. `evidence.journal.matchesRepo` says whether the journal equals the migrations in this checkout; it is informational, because production may lag the repository.

---

## 5. Cadence and the release gate

Release gate RB-12 (`project-control/release-gates.mjs`) reads `project-control/BACKUP_RESTORE_DRILL.json`:

| Record | RB-12 |
| --- | --- |
| Absent | UNCHECKABLE, naming the command to run. |
| Unparseable, or no ISO `ranAt`, or no boolean `passed` | FAIL — malformed. |
| `passed: false` | FAIL, quoting the record's failures. |
| `passed: true` but any check field not `true` | FAIL — inconsistent (the record was edited, not produced). |
| `ranAt` more than five minutes in the future | FAIL. |
| Older than 30 days | FAIL — drill overdue. |
| Otherwise | PASS, quoting `source` and the scope caveat from §1. |

Run the drill against production or a production-restored staging database **at least every 30 days**, and after any change to backup tooling, roles or PostgreSQL major version. Commit the resulting record through a pull request, so the drill's date, source and result are reviewed like any other change. Never edit a record by hand.

CI runs the same drill on every push and pull request (job *Backup and restore drill* in `.github/workflows/ci.yml`) against a freshly migrated and seeded database, and uploads the record as the `backup-restore-drill` artifact. That run keeps the procedure working as the schema changes; its record is never committed, and the dump itself is never uploaded.

---

## 6. When a check fails

| Failure | Likely cause | Action |
| --- | --- | --- |
| `… neither superuser nor BYPASSRLS` | The dump role is a plain owner or the app role. | Use a backup role (§2). Do not add `--enable-row-security`. |
| `PG_BIN=… has no executable …` | Wrong client path. | Install the matching client (`postgresql-client-16`) or fix `PG_BIN`. |
| `pg_dump N is older than the source server` / `newer than the restore target` | Client and server majors differ. | Set `PG_BIN` to the server's major version. |
| `pg_restore exited 1: … role "…" does not exist` | Target cluster lacks the roles. | Recreate roles first (§3). |
| Row count mismatch on a table | Restore was partial, a trigger or rule rewrote rows on restore, or the dump was taken outside the snapshot. | Keep the scratch (`--keep-scratch`) and compare. Treat as a failed backup until explained. |
| `rls not forced: public.<table>` | A migration or a manual change dropped `FORCE` on the source, or the restore lost it. | Check the source with `select relname from pg_class where relrowsecurity and not relforcerowsecurity`. A source-side loss is a security incident; restore FORCE through a migration. |
| `rls policies: … N policies in source, M restored` | Policies differ between source and copy. | Compare `pg_policies` on both. |
| `isolation probe: application role saw N cross-tenant … rows` | A permissive policy, a missing restrictive one, or grants to `PUBLIC` let the app role read across tenants. | Security incident on whichever side shows it. Do not certify. |
| `isolation probe: … is a superuser or has BYPASSRLS` | `DATABASE_URL` names a privileged role. | Fix the application role; the API refuses to boot on it too. |
| `isolation probe: app role lacks grants in restored DB` | The restore dropped privileges (`--no-privileges`, or roles missing on the target). | Restore with privileges; recreate roles. |
| `isolation probe: vacuous: no tenant rows to probe` | The drilled database is empty. | Drill a database with data. An empty database proves nothing about enforcement. |
| `migration journal differs` | `drizzle.__drizzle_migrations` did not restore intact. | Do not migrate the restored copy until explained; the next run would re-apply or skip migrations. |
| `could not drop scratch database` | Connections still open, or missing privilege. | Drop it by hand: `drop database "<name>" with (force)`. |

---

## 7. Deploy migration procedure

`npm run db:migrate:deploy` is the only supported way to migrate a database that holds real data. `npm run db:migrate` remains the development tool.

It refuses, **before connecting to anything**:

- without `DATABASE_ADMIN_URL`. `migrate.ts` would otherwise fall back to `DATABASE_URL` and migrate as the application role;
- when `DATABASE_ADMIN_URL` and `DATABASE_URL` name the same user. `migrate.ts` then silently skips every grant and revoke, including the OTP column narrowing and the audit-log revoke;
- when given `--reset` in any form. There is no reset path; `migrate.ts --reset` is for disposable databases only;
- when given any unknown argument.

Like every server entry point it loads `server/.env` and validates the environment, so in production `JWT_SECRET` (32+ bytes) and `PUBLIC_LEAD_ORG_ID` must be set even though no request is served.

Then, in order, stopping with a non-zero exit at the first failure:

1. **Lock.** `pg_try_advisory_lock` on an owner connection held for the whole run. A second concurrent deploy exits with "another deploy-migrate is running".
2. **Pending.** Logs the committed migrations newer than the newest one recorded in the database.
3. **Backup — always, even with nothing pending; there is no skip flag.** As `BACKUP_DATABASE_URL` (default the owner), which must bypass RLS (§2). Custom format, to `<DEPLOY_BACKUP_DIR>/<db>-pre-migrate-<UTC timestamp>.dump`. The directory is created `0700` (an existing one that is group- or world-readable is reported), and the file is `0600` because it contains password hashes and personal data. The backup is validated with `pg_restore --list` before anything is migrated.
4. **Migrate** with `runMigrations()` from `server/scripts/migrate.ts`, as the owner. On failure the backup path and the restore command (§8) are printed before the error. An upgrade is one transaction, so a failed one leaves the schema as it was. A first install into an empty database commits one migration at a time, because creating the whole schema at once takes more locks than a default PostgreSQL server can spare; if it stops, run the same command again and it carries on from the last migration that finished.
5. **Verify.** The journal table holds exactly the committed migrations; every tenant table is `FORCE ROW LEVEL SECURITY`; the application role is neither superuser nor `BYPASSRLS` and reads zero cross-tenant rows. On an empty database (a first deploy) the read check has nothing to observe and reports a warning instead of failing.

**Off-host copy and retention are the operator's responsibility.** The backup stays on the host that ran the deploy; nothing in this repository ships it elsewhere, encrypts it at rest, or prunes old ones. Copy it to separate storage before starting the application on the new schema, and keep it at least until the next successful deploy and drill.

---

## 8. Rollback

There are no down migrations: every file in `server/drizzle/` is forward-only. Rolling back a failed or unwanted migration means restoring the pre-migration backup.

1. Stop the API, so nothing writes during or after the restore.
2. Restore into a **recreated** database, as the owner (or a superuser), with the matching client. Do not `pg_restore --clean` over the live database: `--clean` drops only what the dump knows, so objects a failed release *added* (0138's foreign keys, for example) survive it and then block the drops the restore depends on — the 2026-10-27 deploy rehearsal hit exactly that (`cannot drop constraint users_org_id_key … because other objects depend on it`):

```bash
psql … -c 'select pg_terminate_backend(pid) from pg_stat_activity
           where datname = ''<db>'' and pid <> pg_backend_pid();'
psql … -c 'drop database "<db>"' -c 'create database "<db>"'
"$PG_BIN/pg_restore" --exit-on-error --single-transaction \
  --dbname=<database> <DEPLOY_BACKUP_DIR>/<db>-pre-migrate-<timestamp>.dump
```

   `--single-transaction` makes the restore all-or-nothing; `--exit-on-error` stops at the first error rather than continuing with a half-restored schema. Connection parameters come from `PGHOST`, `PGUSER`, `PGPASSWORD` and so on, not the command line.
3. Deploy the previous application version, whose code matches the restored schema.
4. Start the API, confirm `/ready`, and run the drill against the restored database before declaring the rollback complete.

Writes accepted between the backup and the rollback are lost. Weigh that before rolling back; a forward fix is often cheaper.

---

## 9. Metrics endpoint

`GET /metrics` serves Prometheus text format 0.0.4: `http_requests_total` and the `http_request_duration_seconds` histogram by `method`, `route` and `status_class`, plus process and Node.js runtime gauges (CPU, resident memory, heap, event-loop lag, start time, version).

- **Off by default.** It exists only when `METRICS_TOKEN` is set. In production the token must be at least 32 bytes (`openssl rand -base64 48`), or the API refuses to boot.
- **Not public.** A scrape must send `Authorization: Bearer <METRICS_TOKEN>`. Disabled, a missing header, a wrong token and a valid user access token all get the same `404` not-found envelope, so the endpoint's existence is not disclosed. The path sits in the API's public-path list only so that the user-token check does not answer first; the endpoint checks its own token.
- **Scrape config:**

```yaml
scrape_configs:
  - job_name: salis-api
    metrics_path: /metrics
    authorization:
      type: Bearer
      credentials_file: /etc/prometheus/salis-metrics-token
    static_configs:
      - targets: ['api.internal:3001']
```

- **Label policy.** `route` is the route template (`/api/v1/customers/:id`) or `unmatched`, never the request URL, so no record id, query string or phone number reaches a label. `method` is one of seven verbs or `OTHER`; status is a class (`2xx`), not a code. No tenant, organization or user id appears in any label: per-tenant metrics would disclose which tenants exist, and how busy they are, to anyone holding an operations token. Scrapes do not count themselves.
- Counters are per process and reset on restart; Prometheus's `rate()` handles that. Scrape each instance directly, not through the load balancer.
