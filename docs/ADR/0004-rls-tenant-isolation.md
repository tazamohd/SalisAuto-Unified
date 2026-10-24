# ADR-0004: Tenant isolation lives in the database, not in query code

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 06 Auth & Security
- **Source:** `server/src/db/tenant.ts`, `server/drizzle/0001_rls.sql`

## Context

Multi-tenant isolation implemented as a tenant predicate in every query is
correct exactly as often as every developer remembers to write it. One
forgotten clause in one handler is a cross-tenant data disclosure, and the
failure is silent — the query succeeds and returns more than it should.

## Decision

Isolation is enforced by PostgreSQL **row-level security**. Every request runs
inside a transaction that first sets four transaction-local settings via
`set_config(..., true)`: `app.org_id`, `app.branch_id`, `app.user_id` and
`app.scope`. The RLS policies read them.

A handler that forgets its tenant predicate therefore still cannot see another
organization's rows, and a handler that adds one is writing a second, redundant
defence rather than the only one.

The setting readers — `app_org()`, `app_branch()`, `app_user()`, `app_scope()`
— return NULL when unset, and every policy compares against them. **A
connection with no context set sees nothing at all.** Failing closed is the
only safe default for an isolation primitive.

RLS is FORCE-d, so even the table owner is subject to it. Migration and seed
paths run under a system principal rather than bypassing policy.

## Alternatives considered

- **A tenant predicate in every query.** One omission is a breach, and nothing
  detects the omission.
- **A database per tenant.** Strong isolation, but migrations, connection
  pooling and cross-tenant platform reporting all become substantially harder.
- **A repository layer that injects the predicate.** Better than raw queries,
  but it is still application code, and anything that bypasses the layer — a
  script, a migration, a report — bypasses the isolation.

## Consequences

- The transaction is both the isolation boundary and the atomicity boundary: a
  mutation and its audit row either both land or neither does.
- Transaction-local settings cannot leak between requests sharing a pooled
  connection.
- Every data access path must go through `withTenant()`. A raw pool query with
  no context returns nothing — the correct failure, but an opaque one.
- Policies are schema, so an isolation change is a migration and is reviewable
  as one.
- `npm run rbac-lab` exercises the policies against a live database. It is not
  part of the static gate run, which is a gap.

## Related

[ADR-0005](0005-restrictive-rls-policies.md) · [ADR-0006](0006-not-found-for-cross-tenant.md) · [Database](../DATABASE.md)
