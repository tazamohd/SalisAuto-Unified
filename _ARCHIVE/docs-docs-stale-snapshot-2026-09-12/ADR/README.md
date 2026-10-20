# Architecture Decision Records

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-ADR-000 |
| Type | Normative — index |
| Owner | 01 Chief Architect |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

Related: [Engineering documentation index](../DOCS_INDEX.md) · [Master architecture](../MASTER_ARCHITECTURE.md)

---

## 1. Why these exist

Several of the load-bearing decisions in this system are counter-intuitive, and
each one is the sort a future contributor would reasonably try to "fix":

- returning 404 where 403 looks correct;
- RESTRICTIVE policies where PERMISSIVE looks natural;
- refusing a request where a stub would keep the demo flowing;
- refusing a replayed idempotency key instead of replaying it.

The arguments for all of them were previously recoverable only by reading
source comments. These records lift them where they can be found and cited.

**Records 0001–0022 were written retrospectively on 2026-09-06.** They document
decisions already implemented; the dates are the dates of the record, not of
the decision. Each names the source file it was reconstructed from, and each
was verified against that source rather than inferred.

---

## 2. Format

Per the release policy, every record carries: Context, Decision, Alternatives
considered, Consequences, Status and Date. Read the existing records before
proposing an architectural rewrite.

A new record takes the next number. A record that replaces an earlier one sets
the earlier one's status to Superseded and links forward; records are not
deleted or edited to say something different from what was decided.

---

## 3. Index

### Data and contracts

| # | Decision | Status |
|---|----------|--------|
| [0001](0001-shared-contract-package.md) | One package defines every shape | Accepted |
| [0002](0002-money-as-integer-halalas.md) | Money is an integer count of halalas | Accepted |
| [0003](0003-ulid-identifiers.md) | ULIDs, not serial integers, as primary keys | Accepted |
| [0020](0020-soft-deletes.md) | Records are soft-deleted, never physically removed | Accepted |
| [0022](0022-shared-tenant-columns.md) | One shared column set on every tenant-owned table | Accepted |

### Tenancy and security

| # | Decision | Status |
|---|----------|--------|
| [0004](0004-rls-tenant-isolation.md) | Tenant isolation lives in the database, not in query code | Accepted |
| [0005](0005-restrictive-rls-policies.md) | Narrowing RLS policies are RESTRICTIVE, not PERMISSIVE | Accepted |
| [0006](0006-not-found-for-cross-tenant.md) | A cross-tenant read is 404, never 403 | Accepted |
| [0007](0007-statement-level-audit-immutability.md) | Audit immutability is enforced by statement-level triggers | Accepted, supersedes row-level triggers |
| [0008](0008-two-token-authentication.md) | Short bearer access token, database-backed refresh session | Accepted |

### API behaviour

| # | Decision | Status |
|---|----------|--------|
| [0009](0009-optimistic-concurrency.md) | Optimistic concurrency via a claimed row version | Accepted |
| [0010](0010-idempotency-keys.md) | A reused idempotency key with a different body is refused | Accepted |
| [0011](0011-unconfigured-integrations-refuse.md) | An unconfigured integration refuses; it never simulates | Accepted |
| [0017](0017-job-card-status-and-stage.md) | A job card carries both a status and a stage | Accepted |

### Operations

| # | Decision | Status |
|---|----------|--------|
| [0012](0012-fail-fast-configuration.md) | Configuration validated once at boot; no secret has a default | Accepted |
| [0013](0013-json-logs-with-redaction.md) | JSON logs everywhere, redacted at the serialiser | Accepted |
| [0014](0014-liveness-and-readiness-are-separate.md) | Liveness and readiness are separate endpoints | Accepted |

### Frontend and quality gates

| # | Decision | Status |
|---|----------|--------|
| [0015](0015-ratcheting-static-gates.md) | Static gates ratchet against a baseline instead of demanding zero | Accepted |
| [0019](0019-repository-seam.md) | Screens reach data only through a repository seam | Accepted |
| [0021](0021-blue-and-orange-only-palette.md) | The palette permits blue and orange, enforced by hue band | Accepted |
| [0016](0016-arabic-from-the-same-markup.md) | Arabic renders from the same markup; the English literal is the key | Accepted, partially enforced |
| [0018](0018-generated-security-headers.md) | One security header set, replicated into every host config | Accepted, **implementation incomplete** |

---

## 4. Records whose implementation does not match the decision

Two records document a decision that is only partly realised. Both are stated
inside the record rather than quietly omitted:

| Record | Divergence |
|--------|-----------|
| [0018](0018-generated-security-headers.md) | The header generator named in the config marker comment does not exist and has never been tracked. Nothing verifies the block, and `nginx.conf` ships no security headers at all |
| [0016](0016-arabic-from-the-same-markup.md) | The decision assumes two gates; `check-logical-css` is not in `npm run gates`, so the RTL half is advisory |

A record is not a claim that the code matches it. Where they differ, the code
is the fact and the difference is a finding.

---

## 5. Decisions not yet recorded

Three remain. Each is a **tool selection** whose rationale is recorded nowhere
in the repository — no comment, no note, no commit message argues it. Writing
one would mean inventing the reasoning, so these need someone who was there:

- Drizzle over an alternative ORM or raw SQL.
- Fastify over the alternatives.
- Capacitor for the mobile shells rather than a native or React Native app.

The decisions previously listed here — the repository layering, the token
palette and soft deletes — are now [0019](0019-repository-seam.md),
[0021](0021-blue-and-orange-only-palette.md) and
[0020](0020-soft-deletes.md).
