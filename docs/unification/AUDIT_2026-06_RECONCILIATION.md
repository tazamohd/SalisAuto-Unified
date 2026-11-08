# AUDIT 2026-06 RECONCILIATION — the Manus findings against the root server

Source: `audits/FULL_AUDIT_REPORT.md` (Manus AI, 9 June 2026) and its remediation package
under `audits/fixes/` with `audits/fixes/docs/INTEGRATION_GUIDE.md`. That audit was written
against the **legacy Replit-era Express app** (`tazamohd/mnus`: Express + Passport sessions +
a `garageId` column). None of the fix package was ever applied to the root `server/`, which
is a different codebase: Fastify 5, signed JWT access tokens, PostgreSQL row-level security
FORCEd on every tenant table, and the permission matrix in `packages/contract/src/rbac.ts`.

> **2026-10-31:** the `audits/fixes/` package was deleted from the tree. It was never applied, and it carried an `AUTH_BYPASS` path. The rows below still name its files; read them from git history (any commit before the deletion).

This document reconciles every row of the audit's issue tracker against the root server as
of `main` on 2026-09-21. The audit's headline says "33 critical issues"; its tracker has
**38 rows** (S1–S9, B1–B8, F1–F6, C1–C6, D1–D5, R1–R4) and its own completion table sums to
38. All 38 rows are reconciled here so nothing is lost to the miscount.

Verdicts:

- **Addressed** — the root server already closes the finding; evidence is a `file:line` and,
  where one exists, the test that proves it.
- **Not applicable** — the mechanism the finding is about does not exist in the root
  (Express middleware, cookie sessions, a `garageId` column, Stripe, the legacy React client).
- **Still open** — the root does not close it. Small, safe items were fixed in this change;
  anything larger has its exact patch described below instead of widening the change.

Paths are repository-relative. Line numbers are against `main` at `d39ac291`.

## Summary

| Verdict | Count | Findings |
|---|---|---|
| Addressed | 28 | S1 S2 S3 S4 S5 S6 S7 S8 B1 B2 B3 B4 B5 B6 B8 F1 F3 F4 F5 F6 C2 D1 D2 D4 R1 R2 R3 R4 |
| Not applicable | 3 | S9 B7 F2 |
| Still open | 7 | C1 C3 C4 C5 C6 D3 D5 |

Of the seven still open, none is a security finding. Five (C1/C5 ZATCA Phase 2 clearance,
C3 GOSI, C4 invoice PDF, C6 rate-change audit) are compliance features whose right home is
`packages/contract` rules plus new routes, and two (D3 backups, D5 session purge) are
operational. Each has its patch described in §"Still open" below; none was small enough to
land safely inside this reconciliation without a design decision the report should not make
on its own.

What this change adds to the code: one test file, `server/tests/env.test.ts`, which pins S1
and B8 — a production process without `JWT_SECRET` refuses to start, an `AUTH_BYPASS`
variable is dropped by the closed environment schema rather than honoured, and `buildApp`
refuses to build without a signing secret regardless of `NODE_ENV`. No `server/src` or
`packages/contract` file changed.

## The 38 findings

| ID | Title (from the audit) | Sev. | Verdict | Evidence in the root | Changed here |
|---|---|---|---|---|---|
| S1 | `AUTH_BYPASS=true` allowed in production | CRITICAL | Addressed | No bypass knob exists. `server/src/env.ts:31-72` is a closed Zod schema (unknown keys dropped); `server/src/env.ts:86-88` refuses production without `JWT_SECRET`; `server/src/app.ts:243-245` refuses to build without it in any env; `server/src/security/principal.ts:5-7` states the rule ("no development bypass header"). Tests: `server/tests/auth.test.ts:144-157` (bad/blank token → 401), new `server/tests/env.test.ts`. | Added `server/tests/env.test.ts` |
| S2 | No `requireRole()` guards on route files | CRITICAL | Addressed | Authentication is an `onRequest` hook on everything not in `PUBLIC_PATHS` (`server/src/app.ts:57-63, 265-270`), so a new route is authenticated by default. Authorization is `requirePermission(principal, module, action)` (`server/src/security/permissions.ts:28-36`) called on every generic collection route (`server/src/routes/collections.ts:186, 190, 236, 240, 316, 328`) and on each domain route. Test: `server/tests/authz-matrix.test.ts:72-89, 136-191`. | — |
| S3 | Missing `garageId` returns ALL tenants' data | CRITICAL | Addressed | There is no caller-supplied tenant id. `org_id` comes only from the signed token (`server/src/security/principal.ts:57`) and is pushed into the transaction as `app.org_id` (`server/src/db/tenant.ts:41-49`); RLS is FORCEd with `org_id = app_org()` on every tenant table (`server/drizzle/0001_rls.sql:89-94`), so a handler that forgets a `WHERE` still cannot see another tenant. Tests: `server/tests/isolation.test.ts:145-222`, `server/tests/customer-self-scope.test.ts:261` (every RLS table covered). | — |
| S4 | `PATCH /api/users/:id` accepts `role` (self-escalation) | HIGH | Addressed | No such route exists; `users` is not a writable collection (no entry in `server/src/registry.ts` or `server/src/writers.ts`). Role assignment happens only in `POST /admin/staff`, gated `admin:c` (`server/src/auth/routes.ts:620-625`, body role limited to `STAFF_ROLES` at `:139`), and `POST /auth/switch-role`, which the service refuses for any account whose **base** role is not the demo `test` account (`server/src/auth/service.ts:1132-1138`) and audits (`:1150-1157`). Test: `server/tests/auth-test-account.test.ts:135-170`. | — |
| S5 | Duplicate `isAuthenticated` implementations | MEDIUM | Addressed | One verifier, one hook: `server/src/security/principal.ts:30-51` and `server/src/app.ts:265-270`. The public-path list is written once beside its handlers (`server/src/auth/routes.ts:13-16`, `isPublicAuthPath`). | — |
| S6 | No rate limiting on login endpoint | HIGH | Addressed | Global limiter `server/src/app.ts:229-241`; per-route login budget `server/src/auth/routes.ts:191-200` (`LOGIN_RATE_LIMIT_PER_MINUTE`, default 10, `server/src/auth/config.ts:44-45`); in-process lockout after `LOGIN_MAX_ATTEMPTS` (`server/src/auth/config.ts:49-50`, `server/src/auth/service.ts:188`). Tests: `server/tests/security.test.ts:40-46`, `server/tests/auth.test.ts:178-195` (429 + `retry-after`). | — |
| S7 | No security headers (Helmet) | MEDIUM | Addressed | `@fastify/helmet` with `default-src 'none'`, `frame-ancestors 'none'`, frameguard DENY (`server/src/app.ts:190-201`). Test: `server/tests/security.test.ts:8-37` (nosniff, DENY, HSTS, CSP, Referrer-Policy, no `x-powered-by`). | — |
| S8 | Password hash leaked in login response | HIGH | Addressed | Login returns `presentUser(user)` — id, email, name, role, baseRole, orgId, branchId only (`server/src/auth/routes.ts:200-210, 695-716`). Logger also redacts `*.passwordHash` (`server/src/logger.ts:156-157`). Test: `server/tests/auth.test.ts:134-138`. | — |
| S9 | No CSRF protection | MEDIUM | Not applicable | The API has no cookie session to forge: authentication is a bearer token read from the `Authorization` header (`server/src/security/principal.ts:81-86`); no `set-cookie` is issued anywhere in `server/src`. CORS is an explicit allow-list (`server/src/app.ts:202-217`). A browser cannot make a credentialed cross-site request that carries the token. | — |
| B1 | All routes in a single monolithic file | HIGH | Addressed | 33 route modules under `server/src/routes/`, registered in `server/src/app.ts:381-416`; the auth surface in `server/src/auth/routes.ts`. | — |
| B2 | No global error handler | HIGH | Addressed | `app.setErrorHandler` (`server/src/app.ts:277-372`) maps `ApiError`, Zod, SQLSTATE 23505/23503 and framework 4xx to the shared taxonomy; 500s carry only a request id (`:361-371`). Test: `server/tests/errors.test.ts:103-140`. | — |
| B3 | WebSocket notifications not persisted | MEDIUM | Addressed | Notifications are a persisted, RLS-protected collection (`server/drizzle/0023_notifications.sql`). Test: `server/tests/notifications.test.ts:66-120`. | — |
| B4 | No pagination on list endpoints | HIGH | Addressed | Every list goes through `listRows` with `page`/`pageSize` and a total (`server/src/query.ts:111-128`); `pageSize` is clamped to 1..200 in the contract (`packages/contract/src/envelope.ts:12`). Test: `server/tests/api.test.ts:94-170`. | — |
| B5 | No request correlation IDs | LOW | Addressed | `x-request-id` on every response (`server/src/app.ts:272-275`), exposed through CORS (`:210-216`), in every error body (`server/src/http/errors.ts:221-230`) and in the log serializer (`server/src/logger.ts:172-186`). | — |
| B6 | No health check endpoint | MEDIUM | Addressed | `/health` (no DB) and `/ready` (DB probe, 503 when down) — `server/src/routes/health.ts:12-25`. Test: `server/tests/api.test.ts:32-45`. | — |
| B7 | No Stripe webhook handler | MEDIUM | Not applicable | No payment gateway exists in the root; payments are recorded by staff against an invoice (`packages/contract/src/entities/payment.ts`, `server/src/routes/invoices.ts`). If a gateway is ever added it must land as a signature-verified public path in `PUBLIC_PATHS` with its own rate budget, like `/api/v1/public/leads` (`server/src/routes/public.ts`). | — |
| B8 | No environment validation at boot | MEDIUM | Addressed | `server/src/env.ts:31-95` (Zod schema, fail-fast, no default secret) and `server/src/auth/config.ts:14-83`. Test: new `server/tests/env.test.ts`. | Added `server/tests/env.test.ts` |
| F1 | No ErrorBoundary (white-screen crashes) | CRITICAL | Addressed | `app/src/components/ui/ErrorBoundary.tsx`, wrapping the router in `app/src/routes/index.tsx:531-646`. | — |
| F2 | Appointments page crash (object as React child) | CRITICAL | Not applicable | The defect and its `safeRender` fix belong to the legacy client. The root client renders contract-typed rows (`packages/contract/src/entities/appointment.ts`) through `DataTable`; there is no untyped `appointment.vehicle` object path to crash on. | — |
| F3 | Raw "Loading..." text instead of skeletons | LOW | Addressed | `Skeleton`, `TableSkeleton`, `CardSkeleton` in `app/src/components/ui/States.tsx:72-110`; `DataTable` takes a `loading` state (`app/src/components/ui/DataTable.tsx:43`). | — |
| F4 | 7.3 MB single bundle (no code splitting) | HIGH | Addressed | Every screen is `React.lazy` (`app/src/routes/index.tsx:23-63`); vendor `manualChunks` and a 600 kB warning limit in `app/vite.config.ts:29-44`. | — |
| F5 | No centralized API client | MEDIUM | Addressed | `app/src/data/http/client.ts` (one transport, the shared envelope and error shape) behind the repository seam `app/src/data/repository.ts`; tested in `app/src/data/http/client.test.ts`. | — |
| F6 | No frontend pagination controls | MEDIUM | Addressed | `app/src/components/ui/Pagination.tsx`, used by `DataTable.tsx`; the server's `page` meta drives it. | — |
| C1 | ZATCA Phase 2 not implemented | HIGH | Still open | Partially present: per-invoice SHA-256 hash chain (`server/drizzle/0016_document_chain.sql`, `server/src/routes/invoices.ts:776-800`), seller-identity QR (`:810-823`), immutability on issue. Missing: cryptographic stamp, UBL XML, clearance/reporting API. Patch described below. | — |
| C2 | VAT rate hardcoded (not configurable) | MEDIUM | Addressed | The rate is a named contract constant in basis points (`packages/contract/src/rules/money.ts:8, 34`) and the return endpoint reports the configured `VAT_RATE_BPS` (`server/src/env.ts:71`, `server/src/routes/finance-reports.ts:208`). A rate change is a deployment setting, not a hunt for the literal `0.15`. | — |
| C3 | GOSI rate hardcoded at 5% | HIGH | Still open | The root has no GOSI computation at all: payroll lines carry free-form `deductionsHalalas` (`packages/contract/src/entities/hr.ts:99-137`, `packages/contract/src/rules/hr.ts:12-30`) and posting sums them (`server/src/routes/payroll.ts:1-19`). Nothing is wrong, but nothing computes the statutory contribution either. Patch described below. | — |
| C4 | No invoice PDF generation | MEDIUM | Still open | No PDF code in `server/src`. The client prints the invoice view. Patch described below. | — |
| C5 | QR code missing Phase 2 fields | MEDIUM | Still open | The TLV QR carries tags 1–5 (seller, VAT number, timestamp, total, VAT) — `server/src/routes/invoices.ts:810-823`. Tags 6–9 (invoice hash, ECDSA signature, public key, stamp signature) need the C1 cryptographic stamp first. Same patch as C1. | — |
| C6 | No audit trail for rate changes | LOW | Still open | The audit log itself is append-only by trigger (`server/drizzle/0011_audit_log_statement_immutability.sql`), but a VAT rate change is an environment change, so nothing records it. Patch described below. | — |
| D1 | No database indexes on frequently queried columns | MEDIUM | Addressed | 36 indexes in `server/drizzle/0000_init.sql:1230-1265`, all leading with `org_id` (e.g. `appointments_date_idx`, `customers_org_idx`, `estimates_org_idx`), plus per-domain indexes in every later migration (0004–0026). | — |
| D2 | Service tracking uses static steps | LOW | Addressed | Job-card status and its timeline are real data: the per-entity audit trail is served by `server/src/routes/history.ts` and the workshop transitions by `server/src/routes/workshop.ts`. Tests: `server/tests/history-read.test.ts`, `server/tests/workshop-qc.test.ts`. | — |
| D3 | No database backup automation | LOW | Still open | Operational, outside `server/src`. `docs/BACKUP_RESTORE.md` documents the strategy and honestly records that no restore has been verified. Patch described below. | — |
| D4 | Photo upload has no backend storage | MEDIUM | Addressed | Inspection media is stored on disk under `<MEDIA_STORAGE_DIR>/<orgId>/<ulid>.<ext>` with a MIME allow-list and per-kind size ceilings (`server/src/storage/media.ts`), served through a gated route (`server/src/routes/inspection.ts`). Test: `server/tests/inspection-findings.test.ts`. | — |
| D5 | Expired sessions not cleaned up | LOW | Still open | `user_sessions` rows are judged expired at use (`server/src/auth/sessions.ts:97`) and the device list hides them (`:203`), but no job removes them. Patch described below. | — |
| R1 | RBAC enforced only on frontend | CRITICAL | Addressed | Server-side `requirePermission` (`server/src/security/permissions.ts:28-36`) is the boundary; the client copy only hides. Test: `server/tests/authz-matrix.test.ts:57-70` asserts the server and client matrices are identical cell for cell; `server/tests/rbac-parity.test.ts` guards the generated copy. | — |
| R2 | Customer can access any other customer's data | CRITICAL | Addressed | The `self` scope is a RESTRICTIVE RLS policy comparing `customer_id` to `app_customer()` (`server/drizzle/0014_customer_id_link.sql:22-25, 43, 111`), fed from the token's `customer_id` (`server/src/security/principal.ts:74-76`, `server/src/db/tenant.ts:48`). Tests: `server/tests/customer-self-scope.test.ts:159-177` (neighbour's rows: not listed, 404 by id, nothing at all without a link). | — |
| R3 | Technician can access finance endpoints | HIGH | Addressed | The matrix gives `technician` no grant on `invoices`, `payments`, `accounting`, `hr` or `reports` (`packages/contract/src/rbac.ts:150-153, 157`), and the server reads that same table. Tests: `server/tests/authz-matrix.test.ts:72-89`, `server/tests/rbac-lab.test.ts`. | — |
| R4 | No ownership scoping for customer endpoints | CRITICAL | Addressed | Same mechanism as R2: scope is derived from the role, never read from the token (`server/src/security/principal.ts:9-11, 66`), and `own`/`self` narrowing is enforced in the database (`server/drizzle/0002_own_scope_tech.sql`, `0014_customer_id_link.sql`). Test: `server/tests/customer-self-scope.test.ts:109-150`. | — |

## Still open — the patches, described

None of these is a header, a guard or a redaction; each is a feature with a design decision
in it, so it is described here rather than half-landed.

### C1 + C5 — ZATCA Phase 2 clearance and QR tags 6–9

What exists: hash chain, immutability on issue, seller VAT number, five-tag TLV QR.

What is missing, in order:

1. **Cryptographic stamp.** A per-organization ECDSA (secp256k1) key pair and a ZATCA-issued
   compliance CSID. Store the key encrypted at rest (a new `organization_signing_keys` table,
   RLS like every other tenant table; the private key column never selected by any route).
2. **UBL 2.1 XML** for each issued invoice, hashed with SHA-256 over the canonical XML; today's
   `invoiceHash` (`server/src/routes/invoices.ts:788-800`) hashes a pipe-joined field list and
   would be replaced by the XML hash so the chain is the one ZATCA verifies.
3. **QR tags 6–9**: tag 6 = the XML hash, tag 7 = ECDSA signature over it, tag 8 = the public
   key, tag 9 = the stamp signature (simplified invoices). Extend `zatcaQr`'s `fields` array
   at `server/src/routes/invoices.ts:811-817`; the TLV encoder needs no change.
4. **Clearance / reporting** as an `EXTERNAL_DEPENDENCY` adapter under
   `server/src/integrations/` following the OBD and messaging pattern (defaults to refusing;
   the test suite injects a mock), called from the issue transition and recording the ZATCA
   response on the invoice row.

Contract change: add `zatcaStatus` (`pending | cleared | reported | rejected`) and
`zatcaResponse` to `packages/contract/src/entities/invoice.ts`. Permission semantics unchanged.

### C3 — GOSI contribution

Add a pure rule to `packages/contract/src/rules/hr.ts`:

```ts
gosiContribution(input: { basisHalalas: number; saudi: boolean; rates: GosiRatesBps })
  -> { employeeHalalas: number; employerHalalas: number }
```

with rates in basis points (Saudi employee 975 / employer 1175; non-Saudi employer 200,
employee 0 as of the 2025 GOSI schedule) supplied from configuration (`GOSI_*_BPS` in
`server/src/env.ts`, same shape as `VAT_RATE_BPS`) so a schedule change is a setting.
Payroll lines gain `gosiEmployeeHalalas` / `gosiEmployerHalalas` (contract entity + a
migration), computed on the server at posting time in `server/src/routes/payroll.ts` and
folded into `deductionsHalalas`; the existing `netPay` identity is unchanged. Tests: a
`rules.test.ts` case per nationality and a `hr.test.ts` posting case.

### C4 — Invoice PDF

A `GET /api/v1/invoices/:id/pdf` route gated `invoices:v` and `self`-scoped like the JSON
read, rendering the same fields the client's print view uses (seller/buyer VAT numbers, lines,
totals in halalas → SAR, the QR from `zatcaQr`) with a server-side renderer (`pdfkit` or
`@react-pdf/renderer`; both are pure JS and need no headless browser). Arabic shaping requires
bundling a font with Arabic glyphs (Noto Naskh Arabic) — that font-file decision is why this is
not landed here.

### C6 — Audit trail for rate changes

Two small pieces: (a) log the effective `VAT_RATE_BPS` once at boot in `server/src/index.ts`
so a rate change is visible in the deployment's log stream; (b) persist `vatRateBps` on every
issued invoice (a migration adding the column, written in the issue transition) so a historic
invoice always names the rate it was computed under, independent of the current setting.
The audit log's immutability (`0011`) then covers it for free, because issue already writes
an audit row.

### D3 — Backup automation

Outside the server process. `docs/BACKUP_RESTORE.md` is the source of truth; the missing
piece is a scheduled `pg_dump -Fc` of the production database to object storage plus a
periodic restore drill into a scratch database that then runs `server/tests/db-invariants.test.ts`
against it. The release gate should stay honest until a restore has actually been exercised.

### D5 — Expired session purge

`user_sessions` needs a scheduled statement, run as the migration owner (RLS is FORCEd, so the
application role cannot see other users' rows and should not be the one purging them):

```sql
DELETE FROM user_sessions
WHERE expires_at < now() - interval '30 days'
   OR (revoked_at IS NOT NULL AND revoked_at < now() - interval '30 days');
```

The 30-day grace keeps retired rows long enough for the reuse-detection signal
(`server/src/auth/sessions.ts:91-96`) and for security-event forensics; rows past it can no
longer be presented as a valid token. Wire it as a `server/scripts/purge-sessions.ts` invoked
from the deployment's cron, and add a `db-invariants` test asserting no live row is ever
selected by that predicate.

## Verification

- `cd server && npm run typecheck` — clean (tests are in the `include` list of
  `server/tsconfig.json:25`, so the new test file is type-checked).
- Server suite: `server/tests/env.test.ts` is the only addition. The suite needs a reachable
  PostgreSQL (`server/tests/global-setup.ts` refuses to run without one), and none was
  reachable from the sandbox this reconciliation was written in, so the run result is
  recorded by the branch's CI (`.github/workflows/ci.yml`, server job) rather than here. The
  new file is pure unit tests over `loadEnv` and `buildApp` and touches no table.
- `node tools/docs/generate.mjs && node tools/docs/check.mjs` — PASSED.

## Method

Each audit row was checked against `server/src/**`, `packages/contract/src/**`,
`server/drizzle/**` and `server/tests/**` on `main`, and against `app/src/**` for the F rows.
No test was weakened or skipped, no `packages/contract` permission semantics changed, and no
file under `audits/` was modified: that directory stays as the historical record of what the
legacy app looked like in June 2026.
