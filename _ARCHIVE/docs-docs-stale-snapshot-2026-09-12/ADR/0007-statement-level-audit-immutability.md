# ADR-0007: Audit immutability is enforced by statement-level triggers

- **Status:** Accepted — supersedes the row-level triggers in `0001_rls.sql`
- **Date:** 2026-09-06 (recorded retrospectively; implemented in `0011`)
- **Owner:** 06 Auth & Security
- **Source:** `server/drizzle/0011_audit_log_statement_immutability.sql`

## Context

`audit_log` is append-only. The original implementation used `FOR EACH ROW`
triggers named `audit_log_no_update` and `audit_log_no_delete`.

Row-level triggers fire once per affected row, and not at all when no rows are
affected. Row visibility is decided by row-level security *before* the trigger
is consulted. Outside a tenant context the read policy matches nothing, so:

```sql
update audit_log set action = 'tampered';
```

touched no rows, raised nothing, and returned success.

Nothing was tampered with — there was nothing to tamper with. But the caller
could not distinguish a refusal from a no-op, and the immutability guarantee
therefore read as *conditional on how much the caller could already see*. A
guarantee that holds only for callers who can see rows is not the guarantee the
audit log is supposed to provide.

## Decision

Replace both with **statement-level** triggers. They fire once per statement
whether or not any row matches, so the refusal no longer depends on RLS state,
on the grant table, or on whether the connected role happens to own the table.

Nothing in the application updates or deletes this table, so there is no
legitimate caller to break.

## Alternatives considered

- **Keep row-level triggers and accept the gap.** The gap is in exactly the
  situation that matters — an attacker operating without tenant context.
- **Revoke UPDATE and DELETE from the application role.** Sound, but it
  protects only against that role; a superuser session or a future role gains
  the ability back silently. Triggers refuse regardless of who is asking.
- **Enforce append-only in application code.** The audit log's value depends on
  it being untrue that application code decides what history says.

## Consequences

- An attempted mutation always raises, whether it would have matched rows or
  not. A refusal and a no-op are now distinguishable.
- Backups of the audit log are forensically reliable — see
  [Backup and Restore](../BACKUP_RESTORE.md).
- Any cleanup or migration script that tries to update or delete audit rows
  will fail. That is intended; do not drop the triggers to make one pass.
- Data-retention obligations that require deleting personal data cannot be met
  by editing this table. That tension is unresolved and is a real open
  question, not an oversight.

## Related

[ADR-0004](0004-rls-tenant-isolation.md) · [Database](../DATABASE.md) · [Observability](../OBSERVABILITY.md)
