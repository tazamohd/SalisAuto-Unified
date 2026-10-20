# ADR-0013: JSON logs in every environment, redacted at the serialiser

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 05 Backend & Data
- **Source:** `server/src/logger.ts`

## Context

A log line is a place personal data leaks to, and it leaks there with a long
retention period and a wide audience — anyone with log access, plus whatever
aggregation service receives them. Relying on developers to remember not to log
a phone number fails at the first convenient `log.info({ body })`.

Separately, a pretty-printer for local development is the usual convenience. It
is also a second formatting path through the process, and the second path is
the one that has not been audited for redaction.

## Decision

**JSON in every environment.** There is deliberately no pretty-printer, so
there is exactly one formatting path.

**Redaction at the serialiser**, not at the call site. `REDACT_PATHS` censors
credentials in transit (authorization, cookie, set-cookie, idempotency-key),
credentials in bodies (password, newPassword, otp, token, refreshToken),
personal data (phone, email, buyerVatNumber) and wildcard paths
(`*.password`, `*.passwordHash`, `*.refreshToken`, `*.accessToken`,
`*.codeHash`).

The request serialiser emits `{ id, method, url, ip }` and **strips the query
string** from `url`, because a query string carries filter values, search terms
and occasionally a token.

The request id is the only handle a user can safely be given for a failure: it
correlates their report with the log line and discloses nothing about the
system. It is returned on error responses.

## Alternatives considered

- **Pretty-print in development.** A second, unaudited formatting path for the
  sake of readability. `jq` solves the readability problem without it.
- **Redact at each call site.** Correct only while every author remembers.
- **Log full URLs.** Convenient for debugging, and a steady leak of search
  terms and filter values into log retention.

## Consequences

- Logs are machine-parseable everywhere, which is what a future aggregation
  pipeline will need.
- **Adding a field that carries a secret or personal data means adding it to
  `REDACT_PATHS` in the same change.** Nothing enforces this; it is a review
  obligation and a known weakness of the approach.
- Local debugging is slightly less pleasant. Accepted.
- Redaction limits exposure but says nothing about retention, which remains
  undefined — see [Observability](../OBSERVABILITY.md).

## Related

[Observability](../OBSERVABILITY.md) · [ADR-0008](0008-two-token-authentication.md) · [Error Handling](../ERROR_HANDLING.md)
