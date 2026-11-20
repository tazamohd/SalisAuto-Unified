# 05 — Security, permissions and government-access audit

**Target:** tree A, `C:\Users\Salisco\SalisAuto-Fix-Integration`, branch `fix/local-integration` at `36ae25d80` with the integration merge uncommitted (1,373 working-tree entries). Read-only audit: nothing in tree A was modified.
**Date:** 2026-11-10. **Method:** source reading with line citations, `git ls-files`, ripgrep over `server/src`, `server/drizzle`, `packages/contract/src` and `docs/gov-access`. No database was reachable, so no test suite, migration run or `EXPLAIN` was executed; every claim below is either read from source or explicitly marked as inference.

## Verdict

The boundary is real, not decorative. Tenant isolation is RLS-first (`FORCE ROW LEVEL SECURITY`, fail-closed `app_org()`), the API refuses to boot on a superuser/BYPASSRLS DSN, authorization is resolved server-side at **527 `requirePermission(...)` call sites** across 135 route files, and every request-supplied `orgId`/`branchId` is either rejected (`SERVER_OWNED_KEYS`) or re-resolved inside RLS. I found **no cross-tenant read or write path**, no unauthenticated route that reaches tenant data, and no guessed government endpoint: `server/src/gov/` contains zero `http(s)://` literals.

Three things should be fixed before a pilot: bearer tokens are written to the request log because they sit in URL *paths*; the rate limiter is keyed `anon:<ip>` for every request because it runs before the authentication hook; and the government register contradicts itself and cites a doc file that does not exist. The rest are narrower: PDPL coverage gaps for driver identifiers and stored files, a fail-open edge in per-user grants, and one RLS predicate that cannot use an index (inference, unmeasured).

Nothing here is a demonstrated exploit against a live system. I separate "verified in code" from "smells like" throughout, and the two findings that need a running system to confirm (index behaviour under load, and whether an office really trips the shared rate-limit bucket) are labelled as such.

---

## 1. AuthN / AuthZ

### 1.1 What exists, and where

| Control | Where | What I verified |
|---|---|---|
| Access token | `server/src/security/principal.ts:43-64` | HS256 JWT verified with issuer + audience; `scope` is **derived** from the role, never read from the token (`:79-80`), so a tampered claim cannot widen data scope. |
| Refresh token | `server/src/auth/tokens.ts:17-30`, `:221-230` | Random 32-byte secret on first issue, HMAC-derived successor secret on rotation; only the SHA-256 is stored. Reuse/rotation grace is server-side, not client-trusted. |
| Refresh cookie | `server/src/auth/cookies.ts:60-69` | `HttpOnly; SameSite=Strict; Secure` (except loopback in dev), `Path=/api/v1/auth` so no data route ever sees it (`:13-17`). CSRF second layer is `x-salis-csrf` (`auth/routes.ts:12-16`). |
| Password | `server/src/auth/password.ts:37,58-61` | argon2id, parameters from env; min length 12; dummy hash for enumeration timing (`:83`). |
| Lockout | `server/src/auth/service.ts:322-445` | DB-backed (`login_throttle`), separate account and IP budgets, shared across instances. |
| OTP | `server/src/auth/otp.ts:171-185,295-320` | SHA-256 at rest, constant-time compare, attempt cap on the row, expiry. |
| TOTP / passkeys / SSO | `server/src/auth/mfa.ts`, `webauthn.ts`, `sso.ts:198-320` | SSO: hashed `state`, PKCE S256, `nonce`, `jwtVerify` against issuer+audience, `email_verified`, redirect allow-list, SSRF guard on per-org issuers (`:123-147`). |
| Break-glass | `packages/contract/src/rbac.ts:439-441` | The platform operator is the only role exempt from a tenant's IP allow-list; that exemption is derived from `platform` scope, which no tenant role holds. |
| Impersonation | `server/src/security/impersonation.ts:53-64,83-89`; `app.ts:781-783` | Two independent gates (scope + `impersonation` grant), a central `DELETE` refusal, and blocked groups for credentials, payments, account lifecycle and SSO config. |
| Forced password change | `server/src/app.ts:739-805` | A reset password reaches exactly `POST /auth/change-password` and `GET /auth/me`. |

`/auth/switch-role` exists and is documented as `test`-only (`rbac.ts:163-168`); `test` is tenant-scoped, so the QA account cannot leave its org.

### 1.2 The RBAC matrix, quantified

`packages/contract/src/rbac.ts:194-281` — 38 modules × 15 roles = **570 cells, 260 granted**. Letters: `v` 260, `e` 128, `d` 105, `x` 137, `c` 126, `a` 97.

| Role | Cells | Notes |
|---|---:|---|
| owner | 37/38 | everything except `impersonation` |
| superadmin | 37/38 | read-only on tenant modules, full on `admin`/`aiadmin`/`settings`/`superadmin`, `impersonation: vcd` |
| manager | 35/38 | `settings: ve`, `admin: v`, branch-scoped |
| accountant | 19/38 | `vcedax` on invoices, payments, accounting, insurance; scope `all` |
| advisor | 18/38 | branch-scoped, no finance write |
| frontdesk | 12/38 | `kiosk: vcex` |
| callcenter | 11/38 | `crm: vced` |
| technician | 10/38 | `timeclock: vc`, `portaltech: vx` |
| parts | 10/38 | `inventory: vcedax` |
| hr | 9/38 | `vcedax` on hr and performance |
| procurement | 8/38 | `inventory: vcex`, `network: vcedax` |
| qc | 7/38 | `quality: vce` |
| customer | 6/38 | own rows only, via `self` scope |
| supplier | 3/38 | `procurement: v`, `portal: vx`, `network: vce` |
| test | 38/38 | all-access QA, scope `all` |

**Grants a reader might not expect, and whether they are contained:**

- `owner` holds `superadmin: vcedax` (`rbac.ts:248`). Contained: `isPlatformOperator()` requires `platform` scope **and** the module grant (`rbac.ts:399-401`), and `owner.scope` is `all` (`:290`). Every `/platform/*` route calls that guard (`routes/platform.ts:334,406,487,...`).
- `test` holds `impersonation: vcedax` (`rbac.ts:279`). Contained: `canImpersonate()` also requires `platform` scope (`rbac.ts:457-459`), and `requireImpersonationOperator` re-checks `principal.scope` (`security/impersonation.ts:54`). Verified: the QA account cannot impersonate.
- `accountant` can **delete** invoices and payments (`payments/invoices: vcedax`) and has org-wide scope. Deletes are soft (`collections.ts:515+` sets `deleted_at`), so this is recoverable by an administrator, but it is the only non-owner role with `d` on the money tables. Deliberate per the matrix; flagging it because "accountant" reads narrower than it is.
- `manager` can edit tenant `settings` (`settings: ve`) but **cannot** write the admin IP allow-list: that route is gated on static `admin:e` (`routes/security.ts:261-263`) and `manager` holds `admin: v` only.
- `supplier` holds `network: vce` — a counterparty with write on the parts-network register. I did not find a route that lets a supplier write another tenant's row (RLS + `external` scope), so this is a design question, not a hole.

### 1.3 Five sensitive routes, cross-checked

| Route | Gate (file:line) | Matrix cell | Verdict |
|---|---|---|---|
| `POST /credit-notes/:id/card-refund` | `routes/payments.ts:490-495` — `payments:c` **and** `invoices:e` **and** `assertNotImpersonating('payments')` | manager `vcax`+`vceax` ✓; accountant `vcedax`+`vcedax` ✓; advisor `vc`+`vc` ✗ | Correct, and the double grant is the right shape for money leaving. |
| `POST /payroll/runs/:id/post` | `routes/payroll.ts:50-52` — `hr:e` | owner, hr only. Accountant (`hr: vx`) cannot post payroll | Enforced as written. **Observation:** the role that owns the ledger cannot post payroll; confirm that is intended segregation. |
| `PUT /admin/user-access-grants` | `routes/access-policy.ts:217-219` — `requireStaticPermission('admin','e')` | owner/superadmin/test only | Correct: the grant editor is deliberately gated on the *static* table so an edited matrix cannot buy the power to edit grants (`security/permissions.ts:56-75`). |
| `POST /platform/organizations/:id/suspend` | `routes/platform.ts:485-487` — `requirePlatformOperator('e')` | superadmin only | Correct; refusal is 403 before any id lookup, so no tenant-id oracle. |
| `POST /erasure-requests/:id/verify-identity-official` | `routes/erasure-requests.ts:508-511` — `requireStaff` + `admin:e` | owner/superadmin/test | Correct; unconfigured adapter answers 503 with both languages (`:546-553`). |
| `GET /documents/:id/file` | `routes/documents.ts:138-153` — `admin:v`, row loaded under `withTenant` | owner/superadmin/manager/test | Correct; a foreign id is a 404 from RLS, and the file is read by the row's `storageKey`, never by request input. |
| `DELETE /<collection>/:id` | `routes/collections.ts:515-521` — `d`, not `x` | letter misuse fixed | Correct; the header comment records the earlier `x`-on-DELETE bug. |

**Route files with no `requirePermission` (13 of 135), all accounted for:** `health.ts` (public liveness), `public*.ts` (token-authenticated by design), `platform.ts` / `platform-impersonation.ts` (`requirePlatformOperator` / `requireImpersonationOperator`), `rbac-matrix.ts`, `access-policy.ts`, `feature-flags.ts` (`requireStaticPermission`), `stage-gates.ts` and `workshop-ops/index.ts` (no routes — barrels/helpers), `crm-loyalty-common.ts` (helpers), `public-approval.ts` / `public-vehicle-history.ts` / `public-waiting-room.ts`. No ungated tenant route found.
---

## 2. Tenant isolation

### 2.1 The layer that actually holds

- `server/drizzle/0001_rls.sql:19-33` — `app_org()/app_branch()/app_user()/app_scope()` return `NULL` when the setting is unset, and every policy compares against them, so a connection with no context sees nothing.
- `0001_rls.sql:86-89` — `ENABLE` **and** `FORCE ROW LEVEL SECURITY` per table. 252 `force row level security` / 898 `create policy` statements across 150 migrations.
- `0001_rls.sql:92-95` — `p_tenant` PERMISSIVE: `app_scope() = 'platform' OR org_id = app_org()`.
- `0001_rls.sql:97-108` — `r_branch` RESTRICTIVE, the reason `branch`/`own`/`self`/`assigned`/`external` narrow rather than widen.
- `server/src/db/tenant.ts:90-99` — one `set_config(..., true)` per request inside the transaction; `withTenant` (`:106-115`) is transaction + context in one boundary, so a mutation and its audit row share the tenant.
- `server/src/db/client.ts:38-49` — boot refuses a `rolsuper` or `rolbypassrls` role. This is the check that stops "RLS enabled but silently bypassed by the owner".

### 2.2 Request-supplied tenant keys

Search: `(body|query|params).(orgId|org_id|branchId|branch_id)` across `server/src/routes` returns **five** hits, none of which reaches a query unchecked:

| Site | Handling | Verdict |
|---|---|---|
| `routes/workshop-floor.ts:115-131` `resolveBranch` | If the principal has a branch, a different id is `forbidden`; if not, the branch is looked up inside `tx` (RLS), so a foreign branch is `notFound`. | Safe |
| `routes/workshop-floor.ts:444,498,703` | All call `resolveBranch`. | Safe |
| `routes/org-settings.ts:265-272` | `assertOwnBranch` + `assertBranch(tx, principal.orgId, asked)` before any read. | Safe |
| `routes/platform.ts:585` | Platform console audit filter under `requirePlatformOperator('v')`. | Safe |

Writes are protected twice: `SERVER_OWNED_KEYS` (`packages/contract/src/common.ts:37-50`) contains `orgId/org_id/branchId/branch_id`, rejected at `routes/collections.ts:159-167`, and the insert sets `...tenantColumns(def, principal)` from the principal, never from the body (`collections.ts:406-412`). I found no route that spreads a request value into a `Principal.orgId`.

### 2.3 Where a principal's `orgId` is *not* used

681 `withTenant(` call sites in 148 files; **41 files never reference `principal.orgId`**, of which 31 are route files: `ai-reports, approval-links, approvals, audit-log, bank, call-center, crm-reports, debit-notes, declined-jobs-report, diagnostics-hub, expenses, finance-reports, history, hr-reports, leave, payroll, performance-reviews, procurement-reports, product-reports, public, public-approval, public-vehicle-history, service-bays, service-templates, support-reports, technician-leaderboard, towing, vehicle-costs, vehicle-health, vehicle-history-shares, workshop-reports`. That is by design — the house rule says isolation is RLS, not a `WHERE` clause — and the sampled ones (`payroll.ts:55-77`, `documents.ts:143`, `public-approval.ts:246-257`) reach rows only by id or by a join through a scoped parent. **I did not read all 31 in full**; the residual risk is an unscoped aggregate that reads a whole tenant table for a branch-scoped user, which RLS narrows by branch but not by "the rows this report should show".

### 2.4 InitPlan pattern (0085 / 0086 / 0107 / 0145)

The per-row function-call problem is real and has been fixed three times: `0078` wrapped every `app_*()` in `(SELECT app_*())`; `0086` rewrote all policies in `public` generically; `0107` re-ran it and added the missing `r_self`/`r_external` policies; `0145` fixed the last straggler (`vehicle_history_shares.r_external`, `0145:30-38`). `server/tests/rls-initplan.test.ts` exists to catch the next regression.

What none of them fixes is **sargability**. `p_tenant`'s `app_scope() = 'platform' OR org_id = (SELECT app_org())` puts a non-indexable disjunct beside the column comparison, so the planner cannot use the `(org_id, …)` index for the org branch and falls back to a sequential scan on every tenant table under ordinary scopes. `0086` makes the function call cheap; it does not make the predicate indexable. **Inference, not measured** — no database was reachable, and the honest next step is `EXPLAIN (ANALYZE)` on a multi-tenant table under an `all`-scope principal. If confirmed, the shape is a policy pair (`p_platform` PERMISSIVE `app_scope()='platform'`, `p_tenant` PERMISSIVE `org_id = (SELECT app_org())`), which ORs the same way but lets each side plan on its own.

### 2.5 Isolation attacks I tried and could not make work

- Foreign id on a tenant collection (`GET /customers/:id`): `findOne` runs inside `withTenant`, so the row is invisible and the answer is 404 (`routes/collections.ts:368-374`).
- `branchId` in a body to move a write into another branch: rejected as a server-owned key; `resolveBranch` refuses a mismatch.
- Path traversal on documents/media: `safePath` resolves and rejects `..`/absolute escapes with a separator-agnostic check (`storage/documents.ts:118-124`), keys are server-generated ULIDs (`:136`), and downloads read `row.storageKey`, not a request path (`routes/documents.ts:144`).
- Public link token reuse across tenants: the token is looked up by hash under an `external` lookup principal, then the context is re-applied to the link's own org before the estimate is read (`routes/public-approval.ts` `loadAndContext`), and expiry/used/version are checked there.

---

## 3. Secrets and crypto

| Item | Evidence | Assessment |
|---|---|---|
| Env validation | `server/src/env.ts:239-274,295-297` | Production refuses: `JWT_SECRET` missing or <32 bytes, `FIELD_ENCRYPTION_KEYS` missing, `PUBLIC_LEAD_ORG_ID` unset or still the demo org, link bases not https/public. A malformed keyring fails boot. |
| Field encryption | `security/field-crypto.ts:264-290` | AES-256-GCM, fresh 96-bit IV per value, HKDF subkeys for encryption and blind index, **AAD = column context** so a ciphertext cannot be moved between columns, versioned keyring, `reencrypt-fields` for rotation. |
| Secret box (TOTP/OIDC secrets) | `security/secretbox.ts:37-57` | AES-256-GCM, versioned. No AAD, so a DB writer could swap two users' sealed values; DB write is already game over, so this is hardening, not a hole. |
| Backup envelope | `ops/backup/crypto.ts:1-90` | AES-256-GCM, authenticated header as AAD, key fingerprint (hash, not key), tag at the end so truncation is detected. Key custody is explicitly an operator duty (`:26-29`): the encrypted dump and `BACKUP_ENCRYPTION_KEY` live on the same host, so this protects the bucket, not a compromised host. |
| JWT | `auth/tokens.ts:206-209` | HS256, issuer + audience set; refresh and MFA tickets use separate audiences (`:36-41`), so an MFA ticket is not an access token. |
| Logging | `logger.ts:10-28,39-54` | Redacts authorization, cookie, password/OTP/token/refresh fields; `req.url` is stripped of its query string (`:50`). |
| Hard-coded secrets | ripgrep over `server/src` for key shapes, credential literals and `process.env.X || '<literal>'` | **No matches.** The only `sk_live_`/`sk_test_` strings are test fixtures (`server/tests/*`), and `git ls-files` shows only `.env.example` files tracked, never a `.env`. |

**The one secret that does reach a log: link tokens in URL paths.** `logger.ts:50` keeps `request.url` minus the query string, but approval, waiting-room, vehicle-history and invite tokens are *path* segments (`routes/public-approval.ts:204,246,360,410,456`; `app.ts:285`; `auth/routes.ts:113-114`). Every page view therefore writes a working bearer token to the request log at `info`. Approval links are single-use and expiring (`LinkUsed`, `LinkExpired`), which bounds the replay window; invite and vehicle-history tokens are not obviously single-use. `observability/plugin.ts:47` already states the correct pattern ("the template, never `request.url`"), so this is an inconsistency rather than a design choice.

---

## 4. HTTP surface

| Control | Evidence | Verdict |
|---|---|---|
| Headers | `app.ts:471-482` | helmet with `useDefaults:false`, CSP `default-src 'none'`, `frame-ancestors 'none'`, `frameGuard: deny`. Right for a JSON-only API. |
| CORS | `app.ts:483-498` | `origin` = configured list or `false`; `credentials:true` is safe because the origin is an allow-list, not a reflection. |
| Rate limit | `app.ts:510-522` | **Defect — see F-2.** 300/min, Draft-spec headers, keyGenerator uses `request.principal?.orgId`, which is always undefined at that point. `@fastify/rate-limit` 10.3.0 defaults to the `onRequest` hook (`node_modules/@fastify/rate-limit/index.js:11`), registered before the auth hook at `app.ts:744`. |
| Body / upload limits | `app.ts:504-509`; `routes/documents.ts:68`; `storage/documents.ts:59-68`; `storage/media.ts:41-59` | Multipart: one file, per-kind ceiling; documents are **type-proved by magic bytes** (PDF/PNG/JPEG/WebP) not by the declared MIME; media has a MIME allow-list and server-generated storage keys. JSON body falls back to Fastify's 1 MiB default. |
| Path traversal | `storage/documents.ts:118-124`, `storage/media.ts:51` | `relative()`-based escape check plus a `KEY_SHAPE` regex on read. |
| Download headers | `routes/documents.ts:146-152` | `content-disposition: attachment`, `x-content-type-options: nosniff`, `cache-control: private, no-store`. |
| Webhook signatures | `routes/payments.ts:767-770` + `integrations/payments.ts:306-319`; `routes/messaging.ts:50-54` | Both verify HMAC-SHA256 over the **raw** body, constant-time, and fail closed when the secret is unset (`verifyHmacSignature` returns false on empty secret). Payment capture then re-reads the payment from the gateway (`payments.ts:806`) — a forged event cannot mark an invoice paid. |
| Public prefixes | `app.ts:285` | Anchored `startsWith` on three prefixes; no route exists outside them that the prefix could shadow. |
| Unauthenticated surfaces | `app.ts:257-267`, `auth/routes.ts:84-124` | Short and explicit; `/metrics` authenticates itself, webhooks verify signatures, the rest are token flows and tokenised public links. |
