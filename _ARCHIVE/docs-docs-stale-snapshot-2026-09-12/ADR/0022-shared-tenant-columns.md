# ADR-0022: One shared column set on every tenant-owned table

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 05 Backend & Data
- **Source:** `server/src/db/schema.ts`

## Context

Sixty-eight tables need the same nine columns for tenancy, provenance,
concurrency and soft deletion. Declared per table, they drift: one table gets
`org_id` without the foreign key, another omits `version`, a third names it
`removed_at`. Every such variation is a table that silently opts out of a
platform-wide guarantee — and the guarantees in question are tenant isolation
and optimistic concurrency, where opting out is a defect rather than a
variation.

## Decision

One `tenant` object is spread into every tenant-owned table:

| Column | Purpose |
|--------|---------|
| `id` | ULID primary key ([ADR-0003](0003-ulid-identifiers.md)) |
| `org_id` | Tenant, `NOT NULL`, FK to `organizations` with `ON DELETE RESTRICT` |
| `branch_id` | Branch, **nullable** — null means owned by the organization rather than one branch |
| `created_at` / `updated_at` | Timestamps with time zone, defaulted |
| `created_by` / `updated_by` | Actor provenance |
| `deleted_at` | Soft deletion ([ADR-0020](0020-soft-deletes.md)) |
| `version` | Optimistic concurrency ([ADR-0009](0009-optimistic-concurrency.md)) |

Two details carry weight:

- **`ON DELETE RESTRICT` on `org_id`.** An organization cannot be deleted out
  from under its data. Deleting a tenant is an administrative procedure, not a
  cascade.
- **`branch_id` is nullable and that is meaningful**, not laziness. Some
  entities belong to the organization as a whole. A `NOT NULL` branch would
  force a sentinel branch, and every branch-scoped query would then have to
  special-case it.

## Alternatives considered

- **Declare the columns per table.** Drift, silently, per table.
- **PostgreSQL table inheritance.** Expresses the shape at the database level,
  but interacts badly with foreign keys, indexes and RLS.
- **A base table with a join.** Every query gains a join for columns that are
  read on every query.

## Consequences

- A table cannot accidentally omit `org_id` or `version`; the shape comes with
  the spread.
- The RLS policies in `0001_rls.sql` can assume the columns exist, which is
  what makes [ADR-0004](0004-rls-tenant-isolation.md) uniform rather than
  per-table.
- Adding a platform-wide column is one edit — and a migration touching all 68
  tables, which is a deployment event.
- **Reference tables must not use the spread.** `dtc_codes`, `oem_tools` and
  the platform control-plane tables such as `garage_applications` are not
  tenant-owned and declare their own columns. Whether a table is tenant-owned
  is therefore visible from whether it spreads `tenant` — a useful property,
  and one that makes a wrong choice easy to miss in review.
- Provenance is only as good as what writes it. `created_by` and `updated_by`
  are columns, not constraints; nothing forces a handler to populate them.

## Related

[ADR-0004](0004-rls-tenant-isolation.md) · [ADR-0020](0020-soft-deletes.md) · [Data Model](../DATA_MODEL.md)
