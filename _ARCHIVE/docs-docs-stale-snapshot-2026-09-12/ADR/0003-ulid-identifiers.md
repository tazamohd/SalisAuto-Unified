# ADR-0003: ULIDs, not serial integers, as primary keys

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 05 Backend & Data
- **Source:** `packages/contract/src/primitives.ts`, `server/src/db/schema.ts`

## Context

Primary keys in a multi-tenant system are visible: they appear in URLs, in API
responses and in client caches. A sequential integer key leaks the row count of
a shared table to every tenant that can see one of its own rows, and lets a
caller guess neighbouring identifiers. It also requires a round trip to the
database before the inserting code knows the identifier it just created.

## Decision

Primary keys are **ULIDs**: 26 characters, Crockford base32, validated by a
regex that rejects the ambiguous letters I, L, O and U. They are generated
outside the database.

Human-facing business codes (INV-2026-0142, SUP-0001) exist **in addition to**
the ULID, are assigned by the server rather than the client, and are labels —
never keys. Detail routes accept either, via `resourceRef`.

## Alternatives considered

- **Serial integers.** Leak volume, are guessable, and require a round trip.
- **UUID v4.** Solves the leak but is not sortable, so it fragments B-tree
  index locality on insert-heavy tables.
- **UUID v7.** Time-sortable like ULID and now standardised; ULID was chosen
  before that was settled and the difference does not justify a migration.

## Consequences

- An insert knows its own identifier before it reaches the database, so a
  mutation and the audit row that references it can be built in one pass.
- Keys sort by creation time, which keeps index locality reasonable.
- There is no sequence to reset after a restore — see
  [Backup and Restore](../BACKUP_RESTORE.md).
- Keys are 26-character text rather than 8-byte integers: wider indexes and
  wider rows, accepted as the cost.
- Two clients cannot mint the same human-facing code, because the server
  assigns it.

## Related

[ADR-0004](0004-rls-tenant-isolation.md) · [Data Model](../DATA_MODEL.md)
