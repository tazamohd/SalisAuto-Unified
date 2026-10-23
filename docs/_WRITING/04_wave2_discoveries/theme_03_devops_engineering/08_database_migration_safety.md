# Database Migration Safety — Zero-Downtime Schema Changes, Backwards Compatibility, and Rollback Patterns

**Document type:** Engineering practice deep dive
**Audience:** Backend engineers, platform engineers, database administrators, SRE, on-call engineers, security engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Database migrations are the highest-risk routine engineering activity at SalisAuto. A bad migration can lock the primary table during business hours, corrupt customer data, or leave the application incompatible with its own schema. This document specifies the zero-downtime migration practice — the expand/contract pattern that makes every schema change backwards-compatible, the migration testing harness that runs every migration against a production-shaped staging database, the locking and timing rules that prevent business-hours impact, the rollback patterns that distinguish "revertable" from "forward-only" changes, and the operational discipline that keeps the ZATCA-regulated tables auditable. It is written for the backend engineer who will author migrations and for the on-call SRE who must intervene when something goes wrong.

---

## Table of Contents

1. Why Database Migrations Demand a Distinct Discipline
2. The Expand/Contract Pattern as the Default
3. Migration Authoring Standards
4. Locking, Timing, and the Business-Hours Rule
5. Migration Testing in Staging
6. Rollback Patterns and Forward-Only Migrations
7. Operational Runbook for Migration Incidents
8. Compliance and the ZATCA-Regulated Tables
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Database Migrations Demand a Distinct Discipline

A normal application change is small, local, and reversible. A bad change is rolled back with a `git revert` and a redeploy. A database migration breaks every assumption of that pattern:

- **The change is permanent in a stronger sense.** Once a column is dropped, the data in it is gone. Once a column type is changed, the original values may no longer round-trip.
- **The change happens at one instant for all customers.** There is no canary, no 10% rollout, no per-tenant gating — the schema is shared.
- **The change can lock production.** A naive `ALTER TABLE` on a table with 50 million rows blocks every read and write for the duration. At SalisAuto's busiest hour, that means 200 garages cannot create job cards.
- **The change is coupled to application code.** The application expects the schema. A mismatch between deployed code and database schema is a crash loop.

The discipline that follows from these constraints is the expand/contract pattern, ruthless backwards compatibility, exhaustive staging testing, and a no-migrations-during-business-hours rule for anything risky.

The SalisAuto principles:

- **Every migration is backwards-compatible with the previous application version.** A deploy in progress can have both the new and old code running simultaneously; both must work against the new schema.
- **Every migration is forwards-compatible with the next application version.** The application version that runs before the migration must still work after the migration starts.
- **Migrations are reviewed by a DBA-tier reviewer.** Every migration PR requires approval from a CODEOWNER on `migrations/`.
- **Migrations are timed.** A migration that takes more than 30 seconds in staging requires a written plan.
- **Production migrations are scheduled.** Outside the business-hours window unless the migration is explicitly safe.

## 2. The Expand/Contract Pattern as the Default

### 2.1 The Pattern

The expand/contract (also called "parallel change") pattern decomposes any schema change into three steps that can each be deployed independently:

1. **Expand.** Add the new schema. The old schema remains. The application can read and write both.
2. **Migrate.** Backfill data from the old schema to the new schema. Switch reads to the new schema.
3. **Contract.** Remove the old schema once nothing reads or writes to it.

Each step is a separately-shipped change. Between steps, the system is in a stable, releasable state.

### 2.2 Worked Example — Renaming a Column

Renaming `customer_phone` to `customer_phone_e164` (because the application now stores phone numbers in E.164 format).

**Step 1 (Expand) — Add the new column.**

```sql
ALTER TABLE customers ADD COLUMN customer_phone_e164 TEXT;
```

Application code is updated to write to both columns. Reads still go from `customer_phone`.

Deploy. The system runs with both columns.

**Step 2a (Migrate) — Backfill.**

```sql
UPDATE customers
SET customer_phone_e164 = normalize_to_e164(customer_phone)
WHERE customer_phone_e164 IS NULL;
```

Run in batches (10k rows per batch, with `pg_sleep(0.1)` between batches) to avoid lock contention.

**Step 2b (Migrate) — Switch reads.**

Application code is updated to read from `customer_phone_e164`. The write-to-both behaviour persists.

Deploy. The system runs reading from the new column and writing to both.

**Step 3 (Contract) — Drop the old column.**

```sql
ALTER TABLE customers DROP COLUMN customer_phone;
```

Application code stops writing to `customer_phone`. Deploy. Then drop the column.

What just happened: three deploys, each backwards-compatible with the one before, no downtime. At no point was the application incompatible with the database.

### 2.3 The Anti-Pattern — The Single-Deploy Rename

The naive approach: rename the column in one migration, update the application code in one deploy. During the rollout window — even a 30-second blue/green cutover — half the application instances see the new column and half see the old. Every instance crashes when it hits the column it doesn't know about. This is how database migrations cause outages.

### 2.4 The Patterns Library

The migration runbook documents the canonical pattern for every common change:

| Change | Pattern | Steps |
|---|---|---|
| Add column (nullable) | Direct | 1 |
| Add column (NOT NULL with default) | Expand/contract | 3 |
| Drop column | Stop writing → drop | 2 |
| Rename column | Expand/contract | 3 |
| Change column type | Expand/contract | 3 |
| Add index | Concurrent | 1 |
| Drop index | Direct | 1 |
| Add table | Direct | 1 |
| Drop table | Stop writing → drop | 2 |
| Add NOT NULL constraint | Validate, then constrain | 2 |
| Add foreign key | NOT VALID, validate, validate constraint | 3 |
| Rename table | Expand/contract via view | 3 |

The PR template requires the author to state which pattern they used.

## 3. Migration Authoring Standards

### 3.1 The Tool — Drizzle Kit

SalisAuto uses Drizzle ORM with Drizzle Kit for schema management. Migrations are generated from the TypeScript schema definitions but the generated SQL is reviewed and edited by hand for production-readiness.

The team rejected the "auto-apply Drizzle generated migrations" model — the generated SQL must be reviewed because:

- The generator does not know the production data volume.
- The generator does not choose between `CREATE INDEX` and `CREATE INDEX CONCURRENTLY`.
- The generator can produce `DROP COLUMN` statements that destroy data; these must be staged.

### 3.2 The Migration File

A migration lives at `migrations/0042_rename_customer_phone.sql` with a paired `0042_rename_customer_phone.meta.json`:

```sql
-- migrations/0042_rename_customer_phone.sql
-- Pattern: expand/contract step 1 of 3
-- Estimated duration in production: 100ms (DDL only)
-- Lock acquisition risk: low (only momentary ACCESS EXCLUSIVE)
-- Author: maria@salisauto.com
-- Ticket: ENG-4213

ALTER TABLE customers
  ADD COLUMN customer_phone_e164 TEXT;
```

### 3.3 The Migration Metadata

```json
{
  "id": "0042",
  "name": "rename_customer_phone_expand",
  "pattern": "expand_contract_step_1_of_3",
  "estimated_duration_ms": 100,
  "lock_severity": "momentary",
  "rollback_safe": true,
  "rollback_sql": "ALTER TABLE customers DROP COLUMN customer_phone_e164;",
  "production_window": "any",
  "data_changes": false,
  "regulated_tables": [],
  "review_required": ["database-team"]
}
```

The metadata is consumed by:

- The CI staging runner (to set expectations).
- The production deploy gate (to enforce the production window).
- The on-call dashboard (to surface the migration's expected impact).
- The rollback automation (to know whether a rollback is safe).

### 3.4 Forbidden Patterns

The migration linter rejects:

- `DROP TABLE` without an accompanying "stopped writing" check.
- `DROP COLUMN` without an accompanying "stopped writing" check.
- `ALTER TABLE ... ALTER COLUMN ... TYPE` (replace with expand/contract).
- `CREATE INDEX` (without `CONCURRENTLY`) on tables larger than 1M rows.
- `ALTER TABLE ... ADD CONSTRAINT` without `NOT VALID` for foreign keys.
- `ALTER TABLE ... SET NOT NULL` without prior validation.
- `UPDATE` statements that touch more than 100k rows in a single transaction.

Each rejection includes a link to the correct pattern.

### 3.5 The Migration PR Template

Every migration PR uses an extended template:

```markdown
## Migration Summary
Name: [migration_name]
Pattern: [expand_contract / direct / forward_only]
Step: [1 of 3 / standalone / etc.]

## Estimated Impact
Duration in staging: [Xms / Xs / Xm]
Estimated production duration (with row count): [estimate]
Tables affected: [list]
Lock type acquired: [ACCESS EXCLUSIVE / SHARE / NONE]
Read impact during migration: [yes/no]
Write impact during migration: [yes/no]

## Rollback Plan
Rollback SQL: [inline or "forward-only — see plan"]
Rollback safety: [safe / requires data restore / forward-only]
Forward-only justification (if applicable): [text]

## Application Compatibility
Compatible with previous application version: [yes/no]
Compatible with next application version: [yes/no]
Deploy ordering: [migration before deploy / deploy before migration]

## Testing
Tested in staging: [yes/no, with date]
Tested with production-shaped data: [yes/no]
Tested rollback: [yes/no]
```

## 4. Locking, Timing, and the Business-Hours Rule

### 4.1 The Locking Model

Postgres uses MVCC and row-level locks for normal queries, but DDL statements acquire table-level locks. Understanding which DDL takes which lock is the difference between a benign migration and an outage.

| DDL | Lock | Blocks reads? | Blocks writes? |
|---|---|---|---|
| `ALTER TABLE ... ADD COLUMN (nullable)` | ACCESS EXCLUSIVE (brief) | momentarily | momentarily |
| `ALTER TABLE ... ADD COLUMN (NOT NULL with non-volatile default)` | ACCESS EXCLUSIVE (brief, PG 11+) | momentarily | momentarily |
| `ALTER TABLE ... ADD COLUMN (NOT NULL with volatile default)` | ACCESS EXCLUSIVE (rewrites table) | DURATION | DURATION |
| `ALTER TABLE ... DROP COLUMN` | ACCESS EXCLUSIVE (brief) | momentarily | momentarily |
| `ALTER TABLE ... ALTER COLUMN ... TYPE` | ACCESS EXCLUSIVE (rewrites if size changes) | DURATION (potentially) | DURATION |
| `CREATE INDEX` | SHARE (blocks writes) | no | DURATION |
| `CREATE INDEX CONCURRENTLY` | SHARE UPDATE EXCLUSIVE | no | no |
| `DROP INDEX` | ACCESS EXCLUSIVE (brief) | momentarily | momentarily |
| `DROP INDEX CONCURRENTLY` | SHARE UPDATE EXCLUSIVE | no | no |
| `ALTER TABLE ... ADD CONSTRAINT FK NOT VALID` | ACCESS EXCLUSIVE (brief) | momentarily | momentarily |
| `ALTER TABLE ... VALIDATE CONSTRAINT` | SHARE UPDATE EXCLUSIVE | no | no |

The migration linter enforces the team's preferred forms.

### 4.2 The Lock Timeout

Every migration session sets a lock timeout:

```sql
SET lock_timeout = '5s';
SET statement_timeout = '30s';
```

If a migration cannot acquire its lock within 5 seconds (because a long-running query is in the way), it fails and is retried rather than waiting and blocking subsequent queries.

The retry is automatic up to 3 attempts with exponential backoff. If all retries fail, the migration is paused and the on-call is paged.

### 4.3 The Business-Hours Rule

The team's "business hours" rule:

- **KSA business hours (08:00-20:00 KSA Sunday-Thursday):** no risky migrations. "Risky" = anything that locks for more than 1 second, any data backfill, any index creation on a large table.
- **KSA off-hours and weekends:** risky migrations are allowed. Pre-scheduled in the on-call calendar; the on-call engineer is awake (paid as on-call) for the duration.
- **Anytime:** safe migrations are allowed. "Safe" = nullable column add, index creation with CONCURRENTLY on small tables, dropping unreferenced columns or tables.

The metadata field `production_window` enforces this in the deploy pipeline.

### 4.4 The Maintenance Window Discipline

For genuinely risky migrations (a 4-hour backfill on the invoice table), the team schedules an explicit maintenance window:

- Announced to customers 7 days in advance via in-app banner and email.
- Scheduled Friday 22:00-Saturday 02:00 KSA (lowest business activity).
- The on-call engineer plus the migration author are awake for the window.
- A rollback decision point is built into the schedule (e.g. "if not at 50% by 23:30, abort").

These windows are rare — under 4 per year — because expand/contract migrations are nearly always possible.

## 5. Migration Testing in Staging

### 5.1 The Staging Database

The staging database is restored from a sanitised production snapshot weekly. It contains:

- The full production schema.
- A production-shaped data volume (all rows from production, PII redacted).
- Production-realistic distribution of NULLs, edge cases, and anomalies.

The sanitisation pipeline:

```
Production read-replica
    │
    ▼
Snapshot to S3 (encrypted)
    │
    ▼
Restore to sanitisation Postgres
    │
    ▼
Run sanitisation SQL (mask PII, anonymise emails/phones, scramble names)
    │
    ▼
Snapshot to S3 (sanitised)
    │
    ▼
Restore to staging Postgres
```

The sanitisation SQL is itself reviewed quarterly to ensure no PII leaks into staging.

### 5.2 The Migration Test Harness

Every PR that touches `migrations/` triggers a CI job:

```
1. Restore staging from latest sanitised snapshot.
2. Apply all migrations from main up to the PR's base commit.
3. Time-record the snapshot state.
4. Apply the PR's migrations.
5. Record: duration, lock acquisitions, errors.
6. Run the staging application's integration test suite against the new schema.
7. (For expand step) Verify the application still works with the previous version of the application code, against the new schema.
8. (If rollback SQL provided) Apply rollback, re-apply migration, verify idempotency.
9. Report all of the above to the PR.
```

A migration that takes 90 minutes in CI is a migration that will take 90 minutes (or more) in production, and the team plans accordingly.

### 5.3 The "Production-Shaped" Requirement

Migrations behave differently on production-shaped data than on the empty schema used in unit tests. A `CREATE INDEX` on an empty table is instantaneous; on 50M rows, it is 20 minutes. A `UPDATE` that touches "all rows" is meaningless on an empty table.

The staging snapshot's age (up to 7 days old) is tolerable for most migrations. For migrations that depend on very recent data shape (e.g. a backfill driven by a newly-introduced row), the team triggers an on-demand snapshot refresh.

### 5.4 The Long-Running-Migration Drill

Before any migration that is expected to run for more than 5 minutes in production, the author runs a "drill" in staging:

- Apply the migration.
- During the migration, run the integration test suite simultaneously to verify the application continues to function.
- Capture the lock waits, the query rejections (from lock_timeout), and the user-visible latency.

The drill output is attached to the PR and reviewed.

## 6. Rollback Patterns and Forward-Only Migrations

### 6.1 The Rollback Categories

Not all migrations can be rolled back the same way:

- **Trivially reversible.** Adding a nullable column, creating an index. The rollback is the inverse DDL.
- **Reversible with data loss.** Dropping a column. The rollback re-adds the column but the data is gone.
- **Forward-only.** A migration that changes data in a way the inverse cannot recover (e.g. normalising phone numbers loses the original formatting).

The metadata's `rollback_safe` flag tags each migration. The deploy pipeline treats them differently.

### 6.2 The Rollback Decision Tree

When a migration goes wrong in production:

```
Is the migration still running?
├── Yes ──> Can the migration be cancelled?
│           ├── Yes ──> Cancel it (the lock releases).
│           └── No ──> Wait for it to complete or kill the
│                     session and accept the consequences.
└── No ──> Was the migration rollback_safe?
            ├── Yes ──> Apply the rollback SQL.
            │           Verify application health.
            └── No ──> Forward-fix:
                      Write a new migration that corrects
                      the problem; do NOT attempt to revert.
```

### 6.3 The "Code Before Migration" Rule for Drops

When the migration is a drop (column, table, index), the application must already have stopped using the dropped object. The deploy ordering for these is:

1. Deploy the code that does not reference the to-be-dropped object.
2. Wait. Verify no logs reference the object.
3. Run the drop migration.

The reverse (drop, then deploy code that doesn't use it) creates a window where the running application crashes on every request that touched the dropped object.

### 6.4 The Forward-Only Plan

Forward-only migrations are explicit. The PR includes a "forward-only justification" — what was considered, why rollback is impossible, what the contingency is if the migration fails.

For one specific case (the ZATCA phase 2 invoice migration), the forward-only justification is the regulatory data shape — once invoices are stored in the new schema, the regulator cares about that schema, and reverting would create a compliance gap. The contingency is a snapshot-based restore plus a re-application of business-day transactions from the audit log.

### 6.5 The Point-in-Time Recovery Last Resort

For catastrophic migration failures, the team's last resort is Postgres PITR via the WAL archive. The team practises this quarterly in staging — a deliberately bad migration is applied, the database is restored to a point 30 minutes prior, and the team measures the time to recovery (target: under 60 minutes, current: 45 minutes).

PITR is not a routine rollback; it is the "the lights have gone out" option.

## 7. Operational Runbook for Migration Incidents

### 7.1 The Migration Incident Categories

| Category | Symptom | Response |
|---|---|---|
| Lock contention | Migration is waiting for a lock; application requests are queueing | Identify the blocker; consider cancelling the migration |
| Slow migration | Migration is running but taking much longer than estimate | Decide whether to wait or cancel based on the impact |
| Migration failed mid-flight | Migration errored; partial state | Apply rollback or forward-fix per the metadata |
| Application incompatibility | Migration succeeded but the application is crashing | Roll back the application; the schema can remain |
| Data corruption | Migration succeeded but data integrity is violated | Stop writes; assess scope; consider PITR |

### 7.2 The Incident Response

The migration on-call runbook:

> **Step 1.** Identify the migration in progress.
> `SELECT * FROM pg_stat_activity WHERE query LIKE '%ALTER TABLE%' OR query LIKE '%CREATE INDEX%';`
>
> **Step 2.** Identify the blockers.
> `SELECT blocking.pid AS blocking_pid, blocked.pid AS blocked_pid, blocked.query, blocking.query FROM pg_locks blocked JOIN pg_locks blocking ON ...;`
>
> **Step 3.** Decide.
>  - Cancel the migration: `SELECT pg_cancel_backend(<pid>);`
>  - Cancel the blocker: only if it is a runaway query.
>  - Wait: only if the estimate is short.
>
> **Step 4.** Communicate.
>  Post to `#incident-channel` with the decision and the ETA.
>
> **Step 5.** Recover.
>  Apply rollback or wait. Verify application health metrics.
>
> **Step 6.** Postmortem.
>  Within 48 hours.

### 7.3 The Migration Dashboard

The platform's migration dashboard surfaces:

- Migrations applied in the last 24 hours with duration.
- Migrations applied in the last 7 days with deployer.
- Pending migrations in the pipeline.
- Long-running query alerts during the last migration window.

The dashboard is the on-call's first reference during a migration incident.

## 8. Compliance and the ZATCA-Regulated Tables

### 8.1 The Regulated Tables

A subset of tables fall under ZATCA Phase 2 retention and audit requirements:

- `invoices`
- `invoice_lines`
- `invoice_submissions` (the ZATCA submission record)
- `invoice_audit_log` (every change to the above)

Migrations on these tables face additional constraints:

- The schema must remain compatible with the ZATCA-required JSON projection.
- No data may be permanently deleted (records older than 6 years go to a cold archive, not deletion).
- Every migration is reviewed by the regulatory CODEOWNER in addition to the database CODEOWNER.
- The audit log must capture the migration itself: the regulated-tables migration runner logs to `invoice_audit_log` with `change_type = 'schema_migration'`.

### 8.2 The Append-Only Discipline

The regulated tables are effectively append-only. Updates are tolerated but tracked; deletes are prohibited; truncations are catastrophic events.

Migrations that would violate the discipline (e.g. dropping a column from `invoices`) require sign-off from legal/compliance, not just engineering review. In practice, the team avoids these migrations entirely — the expand/contract pattern allows new columns to be added without removing old ones.

### 8.3 The Cold Archive Migration

Annually, invoices older than 6 years are moved from the primary table to a cold archive (`invoices_archive`). The migration is run in a dedicated maintenance window with explicit sign-off; the cold archive is on a separate Postgres instance with read-only access.

The archive migration is itself an expand/contract: copy to archive, verify, switch reads of historical data to archive, then delete from primary.

## 9. Use Cases

### Use Case 1 — The Phone Number Format Migration

The team needed to normalise customer phone numbers to E.164 format. The migration was authored as three steps (expand/contract): add `customer_phone_e164` column, backfill in 10k-row batches with sleeps between batches, switch reads, deploy the dual-write code, then drop `customer_phone` once no code referenced it. Total elapsed: 11 days from first deploy to final drop, with zero customer-visible downtime. The backfill took 3.5 hours, run on a Friday night with the on-call engineer awake.

### Use Case 2 — The Botched Index Creation

A new engineer authored a migration that included `CREATE INDEX` (not `CONCURRENTLY`) on the `jobs` table (12M rows). The migration linter caught the missing `CONCURRENTLY` and rejected the PR with a link to the pattern doc. The engineer fixed it. The migration applied in production over 40 minutes with zero impact on application writes. Counterfactual: the original PR would have locked `jobs` for write for ~30 minutes, freezing every garage's job creation.

### Use Case 3 — Forward-Fix on a Failed Backfill

A backfill migration on `invoices` ran for 90 minutes (estimate was 30) and then errored on a NULL constraint violation introduced by an in-flight customer migration. The migration partially applied — some rows had the new value, some had NULL. The team did not attempt to roll back (the partial state was forward-only). Instead, the author wrote a forward-fix migration that re-ran the backfill with the corrected logic. Applied 2 hours later. The lesson: the original PR's testing did not include the case where new rows arrived during the migration; the test harness was updated to include this scenario.

### Use Case 4 — The Maintenance Window That Wasn't Needed

The team initially planned a maintenance window for the ZATCA Phase 2 invoice schema migration. The author worked through the schema change as expand/contract over four PRs and three weeks. The maintenance window was cancelled — the migration was applied with zero customer-visible impact. The customer-comms email was reworded to "we're moving to ZATCA Phase 2" without mentioning maintenance.

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (theme 03) — Flags to gate the application-layer side of a migration.
- `06_developer_experience_dx.md` (this theme) — The dev experience around migrations.
- `09_test_pyramid_strategy.md` (this theme) — Migration testing as a tier of the pyramid.
- `10_incident_postmortems_culture.md` (this theme) — Migration incidents and postmortems.
- `_TOPIC_FULL/04_platform_architecture.md` — The database layer in context.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering and migration coordination.

## 11. Sources

- Postgres documentation. *ALTER TABLE / CREATE INDEX locking semantics.* postgresql.org, 2025.
- Strong Migrations. *Safe Postgres migrations.* GitHub: ankane/strong_migrations, 2025.
- GoCardless Engineering. "Zero-downtime Postgres migrations." 2017.
- Pythian. "PostgreSQL DDL and the locking they require." 2024.
- Sam Newman. *Building Microservices, 2nd ed.* O'Reilly, 2021 (parallel change pattern).
- Drizzle Team. *Drizzle Kit documentation.* orm.drizzle.team, 2025.
- Crunchy Data Postgres operational guides, 2024-2025.
- Charity Majors. "Database migrations don't have to be scary." Honeycomb blog, 2022.
- ZATCA. *Phase 2 e-invoicing implementation regulations.* zatca.gov.sa, 2024.
- Internal: SalisAuto migration runbook and postmortems.

## 12. Audiences

- **Backend engineers** — primary authors of migrations.
- **Platform engineers** — owners of the migration tooling and harness.
- **Database administrators** — reviewers and operational owners.
- **SRE / on-call** — responders to migration incidents.
- **Security engineers** — reviewers for migrations touching auth/PII.
- **Compliance / regulatory team** — reviewers for ZATCA-regulated tables.
- **Engineering managers** — scheduling and risk owners for maintenance windows.
