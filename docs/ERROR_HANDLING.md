# Error Handling

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-ERR-001 |
| Type | Normative |
| Owner | 05 Backend & Data (facts) / 24 Documentation (structure) |
| Source of truth | `packages/contract/src/envelope.ts`, `server/src/http/errors.ts` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [API](17_API_INTEGRATION/API_OVERVIEW.md) · [Observability](OBSERVABILITY.md) · [State Machines](STATE_MACHINES.md) · [Security](system/security/security-architecture.md)

---

## 1. Principle

A failure has exactly one shape on the wire. Handlers do not invent status
codes, and no handler serialises a driver message, a stack trace or a SQL
fragment to a client. The taxonomy lives in the shared contract so the client
and the server agree on it at compile time.

Two rules override convenience:

1. **A cross-tenant read is `404`, never `403`.** A `403` confirms the record
   exists, which is precisely the disclosure tenant isolation exists to
   prevent. A record in another organization and a record that was never
   created are indistinguishable to the caller, on purpose.
2. **An unexpected error never reaches the client as detail.** It is logged
   with a request id; the client receives that request id and nothing else.

---

## 2. Response envelope

Every failure serialises as:

```json
{
  "error": {
    "code": "rule_violated",
    "message": "Reserved quantity cannot exceed available quantity.",
    "field": "reservedQty",
    "requestId": "req-01JB2C..."
  }
}
```

| Key | Presence | Meaning |
|-----|----------|---------|
| `code` | always | Machine-readable member of `ErrorCode` |
| `message` | always | Human-readable, safe to display, no internals |
| `field` | when the failure is attributable to one input | Field path for form binding |
| `requestId` | when the request has an id | The only handle a user should quote in a support report |

`ApiError.detail` exists for the log line only. It is never serialised.

---

## 3. The taxonomy

Defined once in `HTTP_STATUS_FOR_CODE`; the status is derived from the code,
never chosen at the call site.

| Code | HTTP | Use it when |
|------|------|-------------|
| `bad_request` | 400 | The request is malformed before any rule applies |
| `unauthenticated` | 401 | No valid credential was presented |
| `forbidden` | 403 | Authenticated, but the role or scope does not permit it |
| `approval_required` | 403 | Permitted in principle, but the action needs an approval that has not been granted |
| `not_found` | 404 | Absent — **or** present in another tenant |
| `conflict` | 409 | The request contradicts current state |
| `version_conflict` | 409 | The row changed since the caller read it (`If-Match-Version`) |
| `idempotency_conflict` | 409 | The same `Idempotency-Key` was reused with a different body |
| `validation_failed` | 422 | Shape is valid, values are not |
| `rule_violated` | 422 | A business invariant refuses the operation |
| `rate_limited` | 429 | Per-IP or per-principal budget exhausted |
| `external_dependency_unavailable` | 503 | An integration is unconfigured or down |
| `internal` | 500 | Unexpected. Logged, never explained to the client |

### Why `503` and not `500` for an unconfigured integration

The service is healthy; the integration is not wired. A client should tell the
user the feature is unavailable in this deployment, not that something broke.
This is the code an unconfigured OTP transport or OBD bridge returns — see
[Notifications](NOTIFICATIONS.md) and `server/src/integrations/config.ts`.

---

## 4. Constructors

Use the helpers in `server/src/http/errors.ts` rather than constructing
`ApiError` directly, so the taxonomy stays greppable:

```ts
throw notFound('Job card')
throw ruleViolated('Consumption cannot exceed the reservation.', 'qty')
throw versionConflict()
throw forbidden()
```

`notFound(what)` is deliberately the same call for "absent" and "another
tenant's". Do not add a variant that distinguishes them.

---

## 5. Concurrency and replay

| Header | Direction | Effect |
|--------|-----------|--------|
| `If-Match-Version` | request | Caller claims the row version it read. A mismatch is `version_conflict` (409), not a silent overwrite |
| `Idempotency-Key` | request | Required on mutations that move money or stock. A replay returns the original response and creates no second effect |

A repeated `Idempotency-Key` with a **different** request body is a caller bug
and is refused with `idempotency_conflict`, not replayed. Replaying it would
let a client that reuses a key by accident silently lose the second payment.
Implementation: `server/src/http/idempotency.ts`.

---

## 6. Client obligations

- Surface `message` to the user; never surface `code` alone.
- Bind `field` to the offending input when present.
- Show `requestId` on `internal` and `external_dependency_unavailable` so a
  user's report can be correlated with the log.
- Treat `version_conflict` as "reload and re-apply", not as a hard failure.
- Treat `approval_required` as a workflow branch, not as a permission error.

---

## 7. What is not covered yet

- There is no client-side retry policy document. Retry semantics for `429` and
  `503` are currently per-call-site.
- Error messages are English-only at the server boundary; Arabic presentation
  is a client concern. See [I18N and RTL](I18N_RTL.md).
