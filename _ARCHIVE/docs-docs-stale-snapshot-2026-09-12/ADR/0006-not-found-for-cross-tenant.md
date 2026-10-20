# ADR-0006: A cross-tenant read is 404, never 403

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 06 Auth & Security
- **Source:** `server/src/http/errors.ts`

## Context

When an authenticated user requests a record belonging to another
organization, the intuitive response is 403 Forbidden: the record exists, and
the user may not have it.

That response discloses the one fact tenant isolation exists to protect. A
caller who receives 403 for one identifier and 404 for another has learned
which identifiers are real in other tenants. Iterated, that is an enumeration
oracle over the entire platform — customer counts, invoice volumes, whether a
particular competitor is a customer at all.

## Decision

A record that is absent and a record that exists in another tenant return the
**same** response: 404, with the same message. They are indistinguishable to
the caller on purpose.

`notFound(what)` is deliberately a single constructor covering both cases. No
variant distinguishes them, and none should be added.

403 remains correct for its actual meaning: the caller may see the resource
class but lacks the permission for this operation *within their own tenant*.

## Alternatives considered

- **403 for cross-tenant.** Honest to the caller, and an enumeration oracle.
- **403 with a generic message.** The status code alone is the disclosure; the
  message does not matter.
- **A random delay to mask the difference.** Timing is not the channel here;
  the status code is.

## Consequences

- A genuine permission bug and a genuine tenancy bug look identical from the
  client. Diagnosis is done from the server log and the request id, which is
  why every error response carries one.
- Support staff must not read "not found" as proof a record does not exist.
  Recorded in [Operations](../OPERATIONS.md) §7.
- Tests must assert 404, not 403, for cross-tenant access. A test asserting 403
  is asserting the vulnerability.
- Row-level security produces this behaviour naturally: the row is not visible,
  so the query returns nothing and the handler's own not-found path runs. The
  rule and the mechanism agree.

## Related

[ADR-0004](0004-rls-tenant-isolation.md) · [Error Handling](../ERROR_HANDLING.md)
