# Security

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-SEC-001 |
| Type | Normative — entry point |
| Owner | 06 Auth & Security / 21 Security Audit |
| Detail source of truth | [`system/security/`](system/security/security-architecture.md) |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

> The required documentation set names one `docs/SECURITY.md`. The detail lives
> in four documents under `system/security/` and is not restated here. This
> page routes to them and states the properties that hold system-wide.

---

## 1. The four detail documents

| Document | Covers |
|----------|--------|
| [Security architecture](system/security/security-architecture.md) | Threat model, defence-in-depth layers, segregation of duties, OWASP Top 10 mapping, security testing |
| [Authentication guide](system/security/authentication-guide.md) | Login, token refresh, request authentication, OTP, password handling, sessions |
| [Authorization matrix](system/security/authorization-matrix.md) | Roles, grant actions, permission matrix, screen-to-module mapping, approval authority, field-level redaction |
| [Data protection](system/security/data-protection.md) | Data classification, credentials, transit, redaction, logs, tenant isolation |

Related: [RBAC matrix](MASTER_RBAC_MATRIX.md) · [Security report](99_ARCHIVE/security-report.md) · [Web security rules](system/security/security-architecture.md)

---

## 2. Properties that hold system-wide

Each of these is enforced somewhere specific and has an architecture decision
record explaining why it is the way it is. Read the record before changing the
behaviour.

| Property | Where enforced | Record |
|----------|----------------|--------|
| Tenant isolation is a database policy, not a query predicate | `0001_rls.sql`, `db/tenant.ts` | [ADR-0004](ADR/0004-rls-tenant-isolation.md) |
| Narrowing policies are RESTRICTIVE, so a new one cannot widen access | `0001_rls.sql` | [ADR-0005](ADR/0005-restrictive-rls-policies.md) |
| A cross-tenant read is 404, never 403 | `http/errors.ts` | [ADR-0006](ADR/0006-not-found-for-cross-tenant.md) |
| The audit log refuses UPDATE and DELETE at statement level | `0011_*.sql` | [ADR-0007](ADR/0007-statement-level-audit-immutability.md) |
| Access tokens are short and unrevocable; refresh tokens name a revocable session row | `auth/tokens.ts` | [ADR-0008](ADR/0008-two-token-authentication.md) |
| The database stores a digest of a refresh token, never a usable one | `auth/tokens.ts` | [ADR-0008](ADR/0008-two-token-authentication.md) |
| OTP codes are stored as SHA-256, attempts are capped | `auth/otp.ts` | [Notifications](NOTIFICATIONS.md) |
| No secret has a default literal; production refuses to boot without `JWT_SECRET` | `env.ts` | [ADR-0012](ADR/0012-fail-fast-configuration.md) |
| Credentials and personal data are redacted at the log serialiser | `logger.ts` | [ADR-0013](ADR/0013-json-logs-with-redaction.md) |
| A public lead is pinned to one configured organization and cannot escalate | `env.ts`, `routes/public.ts` | [Operations](OPERATIONS.md) |
| Replay protection on money and stock endpoints | `http/idempotency.ts` | [ADR-0010](ADR/0010-idempotency-keys.md) |
| Lost-update protection via a claimed row version | contract envelope | [ADR-0009](ADR/0009-optimistic-concurrency.md) |

---

## 3. Pre-commit checklist

Before any commit touching authentication, authorization, user input, database
queries, file paths, external calls or money:

- [ ] No hardcoded secret, key, password or token
- [ ] Input validated at the boundary against a contract schema
- [ ] Queries parameterised — never string-concatenated
- [ ] No unescaped user input rendered as HTML
- [ ] Tenant and branch scope enforced, and verified by a test that asserts
      **404** for cross-tenant access, not 403
- [ ] Rate limiting present on any new public endpoint
- [ ] New sensitive fields added to `REDACT_PATHS` in the same change
- [ ] Error messages leak no internals — only code, message, field, request id

---

## 4. Known gaps

| Gap | Detail |
|-----|--------|
| Container path ships no security headers | `nginx.conf` sets none; `docker compose` serves the app with no CSP, HSTS or frame protection — [ADR-0018](ADR/0018-generated-security-headers.md) |
| Header set is unverified | The generator named in the `netlify.toml` / `vercel.json` marker does not exist, and no check compares the two hosts |
| `rbac-lab` is not in CI | Isolation is exercised only when someone runs it against a live database |
| No redaction gate | Adding a sensitive field without adding it to `REDACT_PATHS` is caught by review or not at all |
| No alerting | Nothing pages on an authentication-failure spike or a readiness failure — [Observability](OBSERVABILITY.md) |
| No dependency or secret scanning documented | Neither is wired into the gate run |
| A moved employee's own HR view | The `employees` policy shows a branch-held login no record from another branch, so moving `employees.branch_id` without `users.branch_id` leaves `/certifications/mine` answering `linked: false` until both agree. The certificate scan, training enrolment and any raised expiry alert also keep the old branch. No app path changes `employees.branch_id` today; a transfer feature must move both and re-file those three (`drizzle/0208`) |
| Erasure conflicts with immutability | Soft deletes plus an append-only audit log leave no application path to erase personal data — [ADR-0020](ADR/0020-soft-deletes.md) |

## 5. If a security issue is found

Stop. Fix critical issues before continuing. Rotate anything exposed, then look
for the same class of exposure elsewhere. A suspected data-isolation failure is
a P0: preserve the audit log and do not attempt a cleanup that writes to it —
it is append-only and the write will be refused. See
[Operations](OPERATIONS.md) §7 and
[`system/incident-response.md`](system/incident-response.md).
