# Migration checks — recorded result (P7 readiness, V5-25)

**Outcome: PASS.**

## What was run

```
cd server && npm run check-migrations
```

Output:

```
check-migrations OK — 90 migrations, journal and files in step,
tip snapshot 0089_snapshot.json present, generate reports no schema changes
```

And the migration guard suites, part of the run recorded in
[`AUTHZ_MATRIX.md`](AUTHZ_MATRIX.md):

- `tests/migrate-guard.test.ts` — the plain migrator's refusal paths.
- `tests/backup-restore-drill.test.ts` — journal comparison and RLS catalog
  verification used after a restore.

The full migration chain is also exercised end-to-end by every integration
suite (the harness rebuilds the database from the committed migrations on each
run) and by the restore drill
([`BACKUP_RESTORE_DRILL.json`](BACKUP_RESTORE_DRILL.json)), whose restored
journal matched the repository's 90 entries.

## What the checks cover

- **Journal ↔ files:** every `server/drizzle/*.sql` appears in
  `drizzle/meta/_journal.json` and vice versa, numbered without gaps.
- **Snapshot tip:** `drizzle/meta/0089_snapshot.json` exists and matches the
  tip (`npm run db:snapshot` regenerates it; CI fails when it is stale).
- **No drift:** `drizzle-kit generate` reports no schema changes, so
  `src/db/schema.ts` and the committed migrations agree.
- **Production path:** `npm run db:migrate:deploy`
  (`scripts/deploy-migrate.ts`) is the only supported migrator for a database
  holding real data — advisory lock, pre-migration `pg_dump`, distinct
  owner/app roles, post-migration FORCE-RLS verification. `deploy/staging/deploy.sh`
  runs it before the API container is touched.

## Rule for new migrations

Use the next free number after the highest file in `server/drizzle/` at the
moment you start, re-check just before committing, then run `npm run
db:snapshot` and `npm run check-migrations` in `server/`.
