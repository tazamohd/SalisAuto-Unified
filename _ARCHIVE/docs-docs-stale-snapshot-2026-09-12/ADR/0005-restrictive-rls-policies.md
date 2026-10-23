# ADR-0005: Narrowing RLS policies are RESTRICTIVE, not PERMISSIVE

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 06 Auth & Security
- **Source:** `server/drizzle/0001_rls.sql`

## Context

The isolation model has three nested narrowings: an organization, a branch
within it, and a per-user "own records only" scope for roles such as
technician. The obvious implementation is three policies, one per narrowing.

PostgreSQL combines multiple PERMISSIVE policies with OR. Three permissive
policies therefore grant access to any row matching *any* of them. A
branch-scoped user would match the organization policy and read the entire
organization — the exact opposite of the intent, implemented in code that reads
as if it were correct.

This is not hypothetical. The illustrative snippet in
[`project/handoff/RBAC.md`](../../project/handoff/RBAC.md) shows three
permissive policies; taken literally it would widen access rather than narrow
it.

## Decision

The base tenant-read policy is PERMISSIVE. Every **narrowing** policy —
branch scope, own scope — is **RESTRICTIVE**, which PostgreSQL combines with
AND.

A row is visible only when the permissive tenant policy admits it *and* every
restrictive policy admits it.

## Alternatives considered

- **One permissive policy per scope.** Widens instead of narrows. Rejected as
  incorrect.
- **A single policy with a `CASE` on `app_scope()`.** Correct, but one
  expression carrying every scope rule is harder to review and harder to
  extend than separate named policies.
- **Enforce scope in application code, tenancy in the database.** Splits one
  security property across two layers, so a review of either layer alone is
  inconclusive.

## Consequences

- Adding a narrowing is safe by default: a new RESTRICTIVE policy can only
  reduce visibility.
- Adding a PERMISSIVE policy to this schema is a security-review event, because
  it can only widen.
- The handoff RBAC snippet is now known to be illustrative rather than
  normative. This is recorded in [Database](../DATABASE.md) so a future reader
  does not "fix" the migration to match the document.
- Policy behaviour is not obvious from reading one policy; the combination
  rule has to be known. That is why this record exists.

## Related

[ADR-0004](0004-rls-tenant-isolation.md) · [RBAC Matrix](../MASTER_RBAC_MATRIX.md)
