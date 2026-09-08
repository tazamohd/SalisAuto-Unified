# Errors, Pagination, and Versioning

| | |
|---|---|
| **Audience** | Engineers and integration partners building resilient clients |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_openapi_conventions_and_authentication.md`, `04_client_examples.md` |

## Summary

How the API reports failure, how it returns large collections, and how change is managed. A client that handles these three correctly will not break in production.

## Status codes

| Status | Meaning | What the client should do |
|---|---|---|
| 200 | Success with a body | Read the envelope |
| 201 | Created | Read the created resource from the body |
| 204 | Success with no body | Proceed |
| 400 | Validation failure | Show the per-field errors; do not retry unchanged |
| 401 | No valid session | Re-authenticate, then retry once |
| 403 | Authenticated but not permitted | Do not retry; surface a permissions message |
| 404 | Not found within the caller's tenant | Do not retry; the record may exist in another tenant, which is deliberately indistinguishable |
| 409 | State conflict | Re-read the resource and reconcile before retrying |
| 422 | Semantically invalid despite a well-formed body | Correct the business condition |
| 429 | Rate limit exceeded | Back off exponentially with jitter |
| 500 | Unhandled server error | Retry once with backoff, then escalate |
| 503 | Temporarily unavailable, for example during maintenance | Retry with backoff |

## Error bodies

Errors return the standard envelope with a null data payload and a message. Validation errors add a field-level list, so a client can highlight the offending inputs rather than showing a single banner. Server errors never carry internal detail: no stack traces, no query text, no file paths. That is deliberate, and a client should not attempt to parse meaning out of a 500 message.

## Conflicts worth expecting

| Conflict | Cause |
|---|---|
| Invalid invoice status transition | Attempting to edit a sent invoice, or to move from a terminal state |
| Job card already closed | Writing to work that has passed quality control |
| Stock insufficient | Consuming more of a part than is on hand |
| Duplicate clearance submission | Submitting an invoice that has already cleared |
| Concurrent edit | Two users changing the same record; re-read and reapply |

## Pagination

Collections are paginated. The metadata object in the envelope carries total, page, and limit, so a client knows how many pages remain without probing.

| Parameter | Behaviour |
|---|---|
| `page` | One-based page number |
| `limit` | Page size, with a server-enforced maximum |
| Default | A sensible page size applies when neither is supplied |

Clients should never assume an unpaginated collection. An endpoint that returns few records today may return many for a large tenant.

## Filtering and sorting

Filtering is by query parameter on the fields a collection documents as filterable, typically status, date range, branch, and the owning entity. Sorting is by a field name with a direction. Both are server-side; do not fetch a full collection to filter it in the client, particularly on tenants with years of job history.

Date-range filters are the single most important habit for performance. A report query without a date range on a mature tenant is the most common cause of a slow response.

## Rate limits

Limits apply per session and per endpoint class. Authentication, messaging dispatch, and clearance submission are limited more tightly than ordinary reads; bulk exports are limited separately. On 429, back off exponentially with jitter rather than retrying immediately, which is what turns a brief limit into a sustained one.

## Idempotency and retries

Payment and clearance operations are safe to retry, because the platform recognises a repeated submission rather than duplicating it. Other writes are not idempotent by default. A client that times out on a create should re-read to determine whether the record exists before retrying, rather than creating a duplicate.

## Versioning and deprecation

The surface is evolving through the decomposition of the legacy route file into modular domain routes. Paths are preserved where possible, so most of that work is invisible to clients. When a breaking change is unavoidable:

1. The replacement ships alongside the existing endpoint.
2. The old endpoint is marked deprecated in the documentation with the replacement named.
3. A migration window runs before removal.
4. Partners on the affected endpoint are notified directly rather than by documentation change alone.

Clients should tolerate unknown fields appearing in responses. Additive changes are not treated as breaking.

## Open items

- Confirm the default and maximum page sizes per collection class. `[to confirm]`
- Confirm the published deprecation window length for partner-facing endpoints. `[to confirm]`
