# ADR-0020: Records are soft-deleted, never physically removed

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 05 Backend & Data
- **Source:** `server/src/db/schema.ts` (shared `tenant` columns), `app/src/data/repository.ts`

## Context

A workshop management system is operated under time pressure by people who are
also doing something else. Deletes happen by accident: the wrong job card, the
wrong customer, the wrong invoice line. A physical delete makes recovery a
restore-from-backup operation, which costs hours and loses everything written
since the backup.

There is also a referential problem. An invoice references a customer. Deleting
the customer either breaks the invoice or cascades into deleting financial
history, and neither is acceptable.

## Decision

Records are never physically removed. Every tenant-owned table carries a
`deleted_at` timestamp as part of the shared column set
([ADR-0022](0022-shared-tenant-columns.md)). Deleting sets it; the row remains.

Reads exclude soft-deleted rows by default. The repository query interface
carries an explicit `includeDeleted` flag for the cases that need them.

A `restore` audit action records when a soft-deleted record is brought back.

Physical deletion requires direct database access and is a separate
administrative act, not something the application can do.

## Alternatives considered

- **Physical deletes with backup recovery.** Recovery costs hours and loses
  recent work. Wrong trade for a routine mistake.
- **Physical deletes with `ON DELETE RESTRICT` everywhere.** Protects
  referential integrity but leaves the user unable to remove anything that has
  ever been referenced, with an opaque error.
- **An archive table per entity.** Doubles the schema and moves the referential
  problem rather than solving it.
- **Cascading deletes.** Would delete financial history as a side effect of
  tidying a customer list.

## Consequences

- An accidental delete is recoverable in seconds, by the application, without
  touching a backup.
- **Every query must respect `deleted_at`.** A query that forgets it returns
  deleted rows, and unlike the tenancy case there is no database-level policy
  backstopping the omission — [ADR-0004](0004-rls-tenant-isolation.md) protects
  tenancy this way, but nothing protects this. That asymmetry is a real risk.
- Unique constraints have to account for soft-deleted rows, or a user cannot
  re-create a record with a code they just deleted.
- Tables grow monotonically. There is no purge process, and none is defined.
- **This conflicts with bounded retention of personal data.** A customer record
  that must be erased cannot be erased through the application, and the audit
  log that records the deletion is itself immutable
  ([ADR-0007](0007-statement-level-audit-immutability.md)). The tension is
  unresolved and is noted in both records rather than papered over.

## Related

[ADR-0022](0022-shared-tenant-columns.md) · [ADR-0007](0007-statement-level-audit-immutability.md) · [Backup and Restore](../BACKUP_RESTORE.md)
