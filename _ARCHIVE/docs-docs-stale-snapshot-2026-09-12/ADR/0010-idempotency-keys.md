# ADR-0010: A reused idempotency key with a different body is refused, not replayed

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 12 Accounting & Finance
- **Source:** `server/src/http/idempotency.ts`

## Context

A payment request times out. The advisor taps again. Without protection the
customer is charged twice. Endpoints that move money or stock therefore need
replay protection, and the standard mechanism is a caller-supplied
`Idempotency-Key`.

The subtle case is a key reused with a **different** body. Two readings are
possible: treat the key as authoritative and replay the first response, or
treat the mismatch as an error.

## Decision

Endpoints that create a business effect on money or stock require an
`Idempotency-Key`. The stored record holds the key, the endpoint, a SHA-256 of
the request body and the original response, scoped by organization.

- Same key, same body: the original response is replayed. No second effect.
- Same key, **different** body: refused with `idempotency_conflict` (409).

The mismatch is a caller bug. Replaying the first response would mean a client
that reuses a key by accident — a stale variable, a key generated per screen
instead of per operation — silently loses the second payment while receiving a
success for the first. Refusing makes the bug visible at the moment it occurs,
in the client that caused it.

## Alternatives considered

- **Replay on any key match.** Hides caller bugs behind a success response, and
  the lost operation is money.
- **Server-generated deduplication from a body hash alone.** Cannot distinguish
  a retry from a legitimate identical second payment — two customers paying the
  same amount for the same service minutes apart is normal.
- **No idempotency, rely on client discipline.** Networks time out regardless
  of client discipline.

## Consequences

- Clients must generate a key **per operation**, not per screen or per session.
  This is the single most common integration mistake and the 409 is what
  surfaces it.
- Keys are scoped by organization, so two tenants cannot collide.
- The stored response makes a replay indistinguishable from the original, which
  is the point.
- Retention of idempotency records bounds the replay window. Restoring to a
  point before a key was written re-opens it — noted in
  [Backup and Restore](../BACKUP_RESTORE.md).
- The key is redacted from logs; it is a request identifier under the caller's
  control and correlating it with a body in a log line would defeat the hash.

## Related

[ADR-0009](0009-optimistic-concurrency.md) · [ADR-0002](0002-money-as-integer-halalas.md) · [Error Handling](../ERROR_HANDLING.md)
