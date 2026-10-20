# ADR-0009: Optimistic concurrency via a claimed row version

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 05 Backend & Data
- **Source:** `packages/contract/src/envelope.ts`, `server/drizzle/0001_rls.sql`

## Context

Two service advisors open the same job card. Both edit. Both save. With no
concurrency control the second write wins and the first advisor's change
disappears with no error and no trace — the classic lost update. In a workshop
where the two edits might be "parts approved" and "customer declined", the lost
update is a business failure, not a UI annoyance.

## Decision

Rows carry a version. A client sends the version it read in the
`If-Match-Version` header when updating. If the stored version differs, the
write is refused with `version_conflict` (409).

The client's job is then to reload, show the user what changed, and let them
re-apply — not to retry automatically.

## Alternatives considered

- **Last writer wins.** Silent data loss.
- **Pessimistic row locks held across a user's think time.** A lock held while
  someone answers a phone call blocks the branch. Unworkable for human-paced
  editing.
- **Field-level merge.** Plausible for text, wrong for state and money: merging
  two edits to an invoice total produces a number neither party approved.
- **Timestamps instead of a version counter.** Clock skew and same-millisecond
  writes both defeat it.

## Consequences

- Every update path must read a version, send it, and handle 409. A client that
  omits the header is not protected.
- 409 is a normal outcome, not an error state — the UI should treat it as
  "reload and re-apply", per [Error Handling](../ERROR_HANDLING.md).
- Combined with [ADR-0010](0010-idempotency-keys.md), the API distinguishes
  three situations a naive design conflates: a stale write, a duplicate
  submission, and a genuine second operation.
- Bulk and background writes need the same discipline; a job that reads once
  and writes many times later will collide legitimately.

## Related

[ADR-0010](0010-idempotency-keys.md) · [Database](../DATABASE.md)
