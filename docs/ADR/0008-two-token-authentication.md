# ADR-0008: Short bearer access token, database-backed refresh session

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 06 Auth & Security
- **Source:** `server/src/auth/tokens.ts`, `server/src/auth/sessions.ts`

## Context

A self-contained JWT is fast to verify and needs no database round trip, which
is what makes it attractive for a per-request credential. It is also
irrevocable: once signed, it is valid until it expires, and nothing can take it
back. A long-lived self-contained token means a stolen credential stays usable
for its whole lifetime, and a fired employee keeps access until it lapses.

## Decision

Two tokens, deliberately different in kind.

**Access token** — a 15-minute JWT carrying `sub`, `role`, `org_id`,
`branch_id` and `scope`. It is a bearer credential and it is *not* revocable,
which is precisely why it is short. Every request verifies it locally.

**Refresh token** — a 30-day JWT that names a **session row**. The JWT only
identifies the session and proves the server issued it; the row in the database
decides whether it is still valid. That is what makes revocation and reuse
detection possible at all — a self-contained refresh token cannot be taken
back.

The refresh token carries a random `jti` whose SHA-256 is stored on the session
row. **The database never holds a usable token, only a digest of one**, so a
leaked table dump cannot be replayed.

The refresh token is issued for a different audience than the API
(`-refresh` suffix), so a refresh token presented as `Authorization: Bearer`
fails verification instead of being accepted as an access token that never
expires.

## Alternatives considered

- **One long-lived JWT.** Simple, unrevocable, and unacceptable for a system
  holding financial and personal data.
- **Opaque session tokens for both.** Fully revocable, but puts a database read
  on every request, on the hot path, for every route.
- **Storing the refresh token itself.** A dump of the sessions table would then
  be a set of working credentials.

## Consequences

- Revocation takes effect within one access-token lifetime — up to 15 minutes.
  That window is the accepted cost of local verification.
- Logout, session listing and reuse detection are all possible because the
  session row exists.
- `JWT_SECRET` has no default literal; the process refuses to boot in
  production without it — see [ADR-0012](0012-fail-fast-configuration.md).
- Token TTLs are configuration (`ACCESS_TOKEN_TTL_MINUTES`,
  `REFRESH_TOKEN_TTL_DAYS`), so the trade-off can be tuned per deployment
  without a code change.
- Tokens, hashes and authorization headers are redacted from logs at the
  serialiser — see [ADR-0013](0013-json-logs-with-redaction.md).

## Related

[ADR-0012](0012-fail-fast-configuration.md) · [RBAC Matrix](../MASTER_RBAC_MATRIX.md) · [Security architecture](../system/security/security-architecture.md)
