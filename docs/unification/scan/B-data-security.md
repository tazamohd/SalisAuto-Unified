# Agent B — Data model, multi-tenancy, security, Saudi compliance

Read-only scan. Repo root `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`.
Provenance per root `README.md`: `server/` + `packages/contract` = SlClNe main (the line to build on);
`legacy/salis-gms/` = Replit-era GMS (richest domain, 73 route files); `apps-v2/` = Prisma rewrite.

---

## 1. SCHEMA COMPARISON

### Table counts

| Side | Source of truth | Tables | Tenant column | RLS in DB | Domain richness |
|---|---|---|---|---|---|
| Root | `server/drizzle/0000_init.sql` … `0013_*.sql` (14 migrations) | **68** | `org_id` (+ `branch_id`) | **Yes — 65/68 FORCE RLS** | Narrow, deep, invariant-enforced |
| Root ORM | `server/src/db/schema.ts` (1443 L) | same 68 | same | — | — |
| Legacy | `legacy/salis-gms/migrations/0000_baseline.sql` (+3) | **430** | `garage_id` (+ `branch_id`, one `company_id`) | **None — 0 occurrences of `ROW LEVEL SECURITY`** | Very wide, shallow |
| Legacy ORM | `legacy/salis-gms/shared/schema.ts` (11 681 L) | same 430 | same | — | — |
| apps-v2 | `apps-v2/apps/api/prisma/schema.prisma` | **57 models** | `orgId` (123 refs), `branchId` (18), stray `garageId` (2) | `apps-v2/apps/api/prisma/rls.sql` present | Mirror of root, incomplete |

**Richer domain model: legacy `salis-gms` by 6.3×** (430 vs 68). Richer *security* model: root, by an
order of magnitude. Unification must port legacy's domain surface onto root's tenancy primitives —
not the reverse.

### Root tenancy-column coverage

| Group | Count | Notes |
|---|---|---|
| Root tables with `org_id` | 64 | 329 `org_id` occurrences, 165 `branch_id` |
| Root tables under FORCE RLS | 65 | `0001_rls.sql:61-124` (43-table loop) + `organizations`, `audit_log`, `idempotency_keys`, `subscription_requests`, `public_leads`, and the 17 tables added by `0004`–`0010`, each with its own `ENABLE`+`FORCE`+2 policies |
| Root tables **not** RLS-enabled | 4 | `garage_applications`, `supplier_applications`, `system_health`, `otp_challenges` — pre-tenant control plane, documented at `server/drizzle/0001_rls.sql:169-171` |

### Legacy tenancy-column coverage

| Group | Count |
|---|---|
| Legacy tables **with** `garage_id` | **211** |
| Legacy tables **without any tenant column** | **216** |

Legacy tables with **no** tenant key (sample, from `0000_baseline.sql`):
`activity_logs, ai_chat_messages, biometric_logs, biometric_profiles, chat_messages, chat_participants,
customer_notes, customer_portal_sessions, customer_profiles, customer_vehicles, diagnostic_reports,
estimate_items, fleet_vehicles, fleet_contracts, franchise_contracts, franchise_kpis, gosi_config,
hr_contracts, hr_documents, hr_leave_requests, hr_performance_reviews, invoice_items, job_card_parts,
payroll_entries, permission_overrides, role_permissions, sessions, user_consents, user_role_branch,
user_settings` (+186 more). Many are child rows reachable only through a parent — but `sessions`,
`biometric_profiles`, `user_role_branch` and `permission_overrides` are identity/authz tables.

### Domains present on ONE side only

| Only in root (`server/drizzle`) | Only in legacy (`salis-gms/migrations`) |
|---|---|
| `organizations`, `idempotency_keys`, `audit_log` (append-only), `approval_lines`, `diag_stages / diag_findings / diag_parts / diag_labour / diag_copies`, `chart_of_accounts`, `journal_entries`, `bank_statements`, `saved_reports`, `obd_dtc_readings`, `insurance_policies` / `insurance_claims`, `loan_contracts` / `loan_repayments`, `requisitions` / `requisition_lines`, `public_leads`, `otp_challenges`, `user_sessions`, `segments`, `kb_procedures`, `oem_tools`, `system_health` | ~370 tables. Whole domains absent from root: ZATCA/`saudi_tax_compliance`/`vat_config`/`tax_regions`, HR suite (`hr_*` ×20, `payroll_*`, `gosi_config`, `time_clock_entries`), loyalty (`loyalty_*` ×8), marketing (`marketing_*` ×15), call centre (`call_*` ×8), franchise (`franchise_*` ×5), telematics/IoT/geofence (`telematics_*`, `iot_*`, `geofence_*`), AR/drone/metaverse/quantum/holographic (~30 speculative), licensing (`licenses`, `license_activations`, `subscription_licenses`, `entitlement_assignments`), `two_factor_auth`, `biometric_profiles`, `gdpr_data_requests`, `user_consents`, `compliance_*`, `warranties`/`warranty_claims`, `tire_*`, `towing_*`, `kiosk_*` |

---

## 2. TENANCY

### Root — database-enforced, correct

Tenant key: **`org_id`** (`varchar(26)` ULID) on every domain table; secondary **`branch_id`**.

Scoping is **not** ad hoc `where` clauses. It is PostgreSQL RLS:

- `server/src/db/tenant.ts:33-41` — every request runs inside a transaction that first executes
  `set_config('app.org_id' …, 'app.branch_id' …, 'app.user_id' …, 'app.scope' …, true)`.
- `server/src/db/tenant.ts:48-57` — `withTenant()` is the only handler entry point (99 references across `server/src`).
- `server/drizzle/0001_rls.sql:17-32` — `app_org()/app_branch()/app_user()/app_scope()` return `NULL` when unset, so a
  context-less connection **sees nothing**. Fails closed.
- `server/drizzle/0001_rls.sql:91-107` — `p_tenant` PERMISSIVE (`org_id = app_org()`) plus `r_branch` **RESTRICTIVE**
  (AND-ed, so branch scope narrows rather than widens). This is the correct policy algebra and the file
  says so explicitly at lines 7-12.
- `server/drizzle/0001_rls.sql:86-88` — `FORCE ROW LEVEL SECURITY`, so the migration/table owner is also subject.
- `server/src/db/client.ts:38-50` — `assertNotSuperuser()` refuses to boot on a `rolsuper`/`rolbypassrls` DSN,
  which would silently disable isolation while every test still passed.
- `server/src/security/principal.ts:9-10` — the `scope` claim in the JWT is **not trusted**; scope is re-derived
  from the role, so a tampered token cannot widen visibility.

**Cross-tenant leakage on root: not currently possible** through the ORM path. Even a handler that forgets a
`where org_id` returns zero rows. Residual risk is limited to the 4 non-RLS control-plane tables above.

### Legacy — middleware-enforced, partial, leaky

Tenant key: **`garage_id`** (628 occurrences), on only 211 of 427 tables. **Zero** RLS.

Defence is three Express middlewares, all registered in `legacy/salis-gms/server/routes/index.ts:206`:

| Layer | File:line | What it covers | Gap |
|---|---|---|---|
| Query pinning | `middleware/garageScope.ts:55-71` (`enforceGarageScopeOnQuery`) | Injects `req.query.garage_id = user.garageId` for non-admin, non-customer users | Only the query string |
| Body pinning | `middleware/garageScope.ts:73-100+` (`enforceTenantOnBody`) | POST pins `body.garageId`; PUT/PATCH strips it | Only the body |
| Path-param ownership | `middleware/resourceOwnership.ts:1-27` (`requireResourceOwnership`) | Loads the row's tenant before the handler runs, 404s on mismatch | **Opt-in per route.** 398 call sites, but across only **8 of 73** route files |
| Helper | `middleware/garageScope.ts:20-32` (`resolveGarageScope`) | Ignores client `?garage_id` for non-admins | Used in only **6 of 73** route files |

**Cross-tenant leakage on legacy: YES, currently possible.** `legacy/salis-gms/server/storage.ts` is 15 341 lines
with 711 `.from(…)` calls; **490 have no `garageId` anywhere in the surrounding statement**. Any route in the
65 files that do *not* mount `requireResourceOwnership` and take a `:id` path param reaches an
id-only lookup. Concrete unscoped queries (all `legacy/salis-gms/server/storage.ts`):

| # | Line | Query |
|---|---|---|
| 1 | 2250 | `db.select().from(users).where(eq(users.id, id))` |
| 2 | 2307 | `db.select().from(users).where(eq(users.userType,'technician'))` — **all tenants' technicians** |
| 3 | 2331 | `db.select().from(garages)` — **every garage, unfiltered** |
| 4 | 2356 | `db.select().from(roles)` — no scope |
| 5 | 2407 | `db.select().from(jobCards).orderBy(...)` — **no `where` at all when no filter is passed** |
| 6 | 2411 | `db.select().from(jobCards).where(eq(jobCards.id, id))` |
| 7 | 2857 | `db.select().from(appointments).where(eq(appointments.id, id))` |
| 8 | 2959 | `db.select().from(vehicles).where(eq(vehicles.id, id))` |
| 9 | 3155 | `db.select().from(suppliers).where(eq(suppliers.id, id))` |
| 10 | 4341 | `db.select().from(invoices).where(eq(invoices.id, id))` |
| 11 | 4753 | `db.select().from(estimates).where(eq(estimates.id, id))` |
| 12 | 6537 | `db.select().from(taxConfigurations).where(eq(...id))` |
| 13 | 7134 | `db.select().from(employeeAttendance).where(eq(...id))` — HR/PDPL |
| 14 | 7324 | `db.select().from(commissions).where(eq(...id))` — payroll |
| 15 | 7400 | `db.select().from(performanceReviews).where(eq(...id))` — HR/PDPL |
| 16 | 8012 | `db.select().from(chatConversations).where(eq(...id))` |
| 17 | 8042 | `db.select().from(chatMessages).where(eq(...id))` |
| 18 | 9778 | `db.select().from(franchiseContracts).where(eq(...id))` |
| 19 | 15021 | `db.select().from(expenses).where(eq(...id))` |
| 20 | 15106 | `db.select().from(payrollRuns).where(eq(...id))` — payroll |

Legacy does have real isolation tests (`server/__tests__/tenant-isolation.test.ts`,
`tenant-isolation-writes.test.ts`, `b11-modular-read-scope.test.ts`, `b16-write-scope*.test.ts` ×7,
`h1-refunds-warranties-scope.test.ts`, `dashboard-garage-scope.test.ts`) — 163 test files total — but they
pin behaviour route-by-route, which is exactly the coverage shape that leaves 65 route files unproven.

### apps-v2

`orgId` on 123 fields; an `rls.sql` and `roles.sql` exist beside `schema.prisma`, so the intent matches
root. Not scanned further — it is not the line to build on.

---

## 3. AUTH & RBAC

### Root (`server/src/auth`, `server/src/security`, `packages/contract/src/rbac.ts`)

| Aspect | State | Evidence |
|---|---|---|
| Identity | `users` + `user_sessions`, org-scoped, ULID ids | `server/drizzle/0000_init.sql` |
| Access token | JOSE-verified JWT, issuer+audience checked, claims `{sub, role, org_id, branch_id}` | `server/src/security/principal.ts:34-49` |
| Refresh token | Opaque 32-byte random, server-stored, revocable | `server/src/auth/jwt.ts:25-30`, `server/src/auth/sessions.ts` |
| Password | **argon2id** (`@node-rs/argon2`), tuned params, dummy-hash timing equaliser, rehash-on-param-change | `server/src/auth/password.ts:1-18,58,73,104` |
| OTP | `otp_challenges` with `code_hash`, `expires_at`, `attempts` counter | `server/drizzle/0000_init.sql:691-700`, `server/src/auth/otp.ts` |
| Roles (14) | `owner, superadmin, manager, advisor, technician, qc, parts, accountant, hr, frontdesk, callcenter, procurement, supplier, customer` | `packages/contract/src/rbac.ts:55-78` |
| Permission matrix | 24 modules × 14 roles, grant alphabet `v c e d a x` | `packages/contract/src/rbac.ts:87-113` |
| Enforcement | **Server-side**, `requirePermission()` throws 403; UI matrix asserted *identical* to server matrix by `server/tests/authz-matrix.test.ts` | `server/src/security/permissions.ts:1-35` |
| SoD / approvals | Separate authority + ceiling check, self-approval blocked | `server/src/security/sod.ts`, `server/src/security/approvals.ts` |
| Default-deny | Every non-allowlisted path requires a verified bearer | `server/src/app.ts:232-238` |
| **Dev bypass** | **None — deliberately.** "This module deliberately has no development bypass header" | `server/src/security/principal.ts:5-7` |

Root bypass search (`AUTH_BYPASS|DEV_LOGIN|SKIP_AUTH|MOCK_AUTH|TEST_MODE|devLogin`) over `server/src`,
`packages/`, `apps-v2/apps`: **zero hits.** Only two `NODE_ENV` references exist
(`server/src/env.ts:32`, `:80`), neither a bypass.

Root weaknesses found:

| Finding | File:line | Prod-reachable |
|---|---|---|
| `JWT_SECRET` has **no minimum length** — a 1-character HMAC key passes validation in production | `server/src/env.ts:41` (`z.string().optional()`), guard at `:80-82` only checks presence | **Yes** |
| `options.env.JWT_SECRET ?? ''` — empty-string HMAC key if unset | `server/src/auth/index.ts:48` | No (`app.ts:215-217` throws first) — but the fallback should not exist |
| Dead second password path: `bcrypt.hashSync(plain, 10)` alongside the argon2 module; used by the seeder | `server/src/auth/jwt.ts:31-33`, imported at `server/src/db/seed.ts:9` | Seeded accounts get bcrypt-10, not argon2id |

### Legacy (`legacy/salis-gms/server`)

| Aspect | State | Evidence |
|---|---|---|
| Identity | Passport session + `express-session`, `sessions` table | `legacy/salis-gms/server/auth.ts` |
| Password | **bcrypt, 10 rounds** | `legacy/salis-gms/server/auth.ts:26,52,56`; second path `storage.ts:2279-2280` |
| 2FA | TOTP + backup codes + lockout | `legacy/salis-gms/server/twoFactorAuth.ts:8-69` |
| Roles | Two parallel systems: 25 `USER_ROLES` (`shared/rbac.ts:1-30`) **and** a 5-value `users.role` guard set (`ADMIN/MANAGER/ADVISOR/TECHNICIAN/ACCOUNTANT`) | `legacy/salis-gms/server/demo-config.ts:5-22` describes the split |
| Enforcement | Server-side via `middleware/requireRole.ts`, `rbac.ts`, `routePolicy.ts`, `managementAccess.ts` | — |
| Default-deny | `requireAuthByDefault` on `/api/*` with 20 public-route exemptions incl. `/api/marketplace/*`, `/api/kiosk/*`, `/api/demo/*`, three webhooks | `legacy/salis-gms/server/middleware/defaultAuth.ts:3-38,51-67` |

**Bypasses found (every hit):**

| # | Bypass | File:line | Production-reachable? |
|---|---|---|---|
| B1 | `AUTH_BYPASS=true` → `isAuthenticated` calls `next()` for **every** request | `legacy/salis-gms/server/auth.ts:168,182-185` | **No when `NODE_ENV==='production'`** — hard `throw` at `auth.ts:169-174` and `process.exit(1)` at `config.ts:63-66`. **YES on staging/preview/unset NODE_ENV**, where the flag disables all authentication with only a `console.warn`. |
| B2 | Hardcoded session secret fallback `'dev-only-insecure-secret-do-not-use-in-production'` when `SESSION_SECRET` is unset | `legacy/salis-gms/server/auth.ts:37-40` | **No** when `NODE_ENV==='production'` (fatal at `:33`). **YES on staging/preview/unset NODE_ENV** — forgeable sessions. |
| B3 | `POST /api/demo/login` — one-click **passwordless** session as ADMIN, anonymous route | `legacy/salis-gms/server/routes/demo.ts:67-68`, allowlisted `middleware/defaultAuth.ts:26`, CSRF-exempt `middleware/csrf.ts:37` | **YES.** `isDemoModeEnabled()` (`demo-config.ts:164-173`) returns true whenever `DEMO_MODE=true|1` — with **no production hard-fail**, unlike B1. One env var in prod = anonymous admin. |
| B4 | Shared demo password `"Demo123!"` hardcoded as the default | `legacy/salis-gms/server/demo-config.ts:185` | Only reachable with demo mode on / demo seed run; see B3. |
| B5 | Hardcoded cross-tenant role allowlist `["PLATFORM_ADMIN","SUPER_ADMIN","SUPERADMIN"]` compared against a **string from `req.user.role`** in two places, bypassing all tenant pinning | `middleware/garageScope.ts:18,26-29,59`; `middleware/resourceOwnership.ts:32` | Yes by design, but the role names do not exist in `shared/rbac.ts` `USER_ROLES` — a silent-drift hazard |
| B6 | Webhook routes anonymous by design; signature verification is left to each handler | `middleware/defaultAuth.ts:33-38` | Yes — unverified handlers are unauthenticated write paths |

---

## 4. SECRETS

`git ls-files` over the whole repo returns **no tracked live secret**. Only templates:

| Path | Kind |
|---|---|
| `server/.env.example` | template |
| `app/.env.example` | template |
| `apps-v2/apps/api/.env.example` | template |
| `legacy/salis-gms/.env.example` | template |
| `legacy/erp-scaffold/.env.example` | template |
| `legacy/gms-design-system/.env.example`, `.env.production.example` | templates |
| `platform/super-app/.claude/skills/security-reviewer/references/secret-scanning.md` | documentation |

**However — `git log --all --name-only` still lists `.env` and `user_credentials.csv` in history.**
The root `README.md` states these were excluded from the working tree "and must be rotated". They remain
in reachable git objects. No secret value is reproduced here.

Hardcoded credential-shaped literals in source (path + name only): `legacy/salis-gms/server/auth.ts:40`
(session-secret fallback string) and `legacy/salis-gms/server/demo-config.ts:185` (`DEMO_SEED_PASSWORD` default).

Variable names that must be present-and-validated at boot: `JWT_SECRET`, `DATABASE_URL`,
`SESSION_SECRET`, `SESSION_COOKIE_SECURE`, `AUTH_BYPASS`, `DEMO_MODE`, `DEMO_SEED_PASSWORD`,
`OPENAI_API_KEY` / `AI_INTEGRATIONS_OPENAI_API_KEY` (`legacy/salis-gms/server/config.ts:69-70`).

---

## 5. COMPLIANCE

### ZATCA / VAT / Saudi invoice fields

| Capability | Root `server/` | Legacy `salis-gms` |
|---|---|---|
| VAT rate config | `VAT_RATE_BPS` default 1500 (15%) — `server/src/env.ts:65` | `vat_config`, `tax_configurations`, `tax_regions`, `saudi_tax_compliance` tables |
| Seller/buyer VAT no. | `invoices.seller_vat_number`, `buyer_vat_number` varchar(20) — `0000_init.sql:519-520` | `garages.vat_number`, `saudi_tax_compliance` |
| CR number | `cr_number` on orgs/suppliers/branches — `0000_init.sql:413,681,847` | present |
| Phase 1 QR (TLV) | `invoices.qr_code text` column exists — `0000_init.sql:521` — **no generator anywhere in `server/src`** | **Implemented**: `legacy/salis-gms/shared/zatcaUtils.ts:27+` (`generateZATCAQRCode`, TLV tags 1-5) with tests `zatcaUtils.test.ts` |
| **Phase 2 (clearance)** | **Absent.** No UBL, XAdES, CSID, invoice hash chain to ZATCA, or Fatoora client | **Implemented**: `legacy/salis-gms/server/services/zatca-phase2.ts` (531 L; standard/simplified/debit/credit, tax categories S/Z/E/O, sandbox·simulation·core environments at `:117`) + `services/zatca-signing.ts`; route wiring `server/routes/saudi.ts:218,275,424-429`; columns `zatca_clearance_status/_id/_invoice_hash/_qr_code/_cleared_at` at `migrations/0000_baseline.sql:3216-3220` and `zatca_certificate_id/_compliance_status/_last_sync` at `:5449-5451` |
| Phase 2 caveats | — | Fails **closed**: unsigned config yields a stub clearance, not a false "cleared" (`zatca-phase2.ts:85,284,330`) — correct, but production needs real CSID keys provisioned |
| Invoice hash chain | Root has `hash_prev` / `hash_self` varchar(64) — `0000_init.sql:522-523` (Phase-2-shaped, unpopulated) | via `zatca_invoice_hash` |
| Per-garage invoice numbering | — | `migrations/0002_invoice_number_per_garage.sql` |
| Hijri dates | absent | `legacy/salis-gms/shared/hijriUtils.ts` (+ tests) |
| Money representation | **integer halalas** (`subtotal_halalas`, `tax_halalas`, `total_halalas`, bigint) + `0013_money_and_quantity_invariants.sql` | `numeric(10,2)` |

**Net:** root has the correct money model and the ZATCA *column shape*; legacy has the only working
ZATCA implementation. Neither side alone is Phase-2 compliant.

### PDPL-sensitive columns

| Root (`server/drizzle`) | Legacy (`salis-gms/migrations`) |
|---|---|
| `email` ×6, `phone` ×5, `salary_halalas` ×1, `bank_account` ×1 | `email` ×8, `phone` ×7, `national_id` ×2, `passport_number`, `passport_expiry`, `iban`, `bank_account_number`, `bank_account`, `gosi_number`, `salary`/`salary_range_min`/`salary_range_max`/`salary_frequency`/`salary_payment_method`, plus **biometrics**: `biometric_profiles.face_embedding`, `biometric_profiles.fingerprint_hash`, `biometric_logs` |

Legacy carries `gdpr_data_requests` and `user_consents` tables; root has neither. **No column-level
encryption or field-level masking on either side.** `biometric_profiles` and `biometric_logs` are among the
216 legacy tables with **no tenant column** — biometric templates in a table with no `garage_id` and no RLS
is the single sharpest PDPL exposure in the repo.

Root does redact credentials from audit payloads (`server/src/audit/audit.ts:46-49`).

### Audit log

| | Root | Legacy |
|---|---|---|
| Table | `audit_log` | `audit_logs`, `activity_logs`, `license_audit_logs`, `inventory_audit_trail`, `document_access_log` |
| Write path | Same transaction as the mutation — atomic (`server/src/audit/audit.ts:1-6`, `server/src/db/tenant.ts:43-47`) | Express middleware, best-effort (`legacy/salis-gms/server/auditMiddleware.ts:103`) |
| Immutability | **DB-enforced append-only** — `BEFORE UPDATE`/`BEFORE DELETE` triggers raise `insufficient_privilege`, `FORCE RLS`, plus `0011_audit_log_statement_immutability.sql` | Convention only |
| Actions | 20 typed verbs incl. `approve/reject/post/issue/pay` (`server/src/audit/audit.ts:13-32`) | free-form |
| Credential redaction | Yes (`audit.ts:46-49`) | Not found |

### Rate limiting & security headers

| | Root | Legacy |
|---|---|---|
| Global rate limit | `@fastify/rate-limit`, `RATE_LIMIT_MAX` default 300 — `server/src/app.ts:201-208`, `env.ts:46` | `express-rate-limit` global + auth limiters — `server/index.ts:44,52` |
| Auth-specific | `AUTH_RATE_LIMIT_PER_MINUTE` 20, `LOGIN_RATE_LIMIT_PER_MINUTE` 10 — `auth/config.ts:39-40`, applied at `auth/routes.ts:129,132` | `authLimiter` (`index.ts:44`), customer-portal login limiter (`routes.ts:6210`), uploads limiter (`routes/uploads.ts:92`), call-centre limiter |
| Public intake | `PUBLIC_LEAD_RATE_LIMIT` 5 — `env.ts:58` | — |
| Headers | `@fastify/helmet` with `useDefaults:false` and an explicit CSP — `server/src/app.ts:10,173` | `helmet()` + hand-built CSP — `server/index.ts:32`, `server/csp.ts` (supports `CSP_REPORT_ONLY`) |
| Standard `RateLimit-*` headers | Yes, IETF spelling — `app.ts:196-205` | Default `X-RateLimit-*` |
| CSRF | Not applicable (bearer tokens) | `middleware/csrf.ts` — with `/api/demo/login` exempted at `:37` |

Both sides are adequately covered here. This is not where the risk is.

---

## 6. P0 BLOCKERS

Ranked. Each names the exact test that proves it fixed.

### P0-1 — Legacy demo login is anonymous admin, gated only by an env var with no production hard-fail
**Evidence:** `legacy/salis-gms/server/routes/demo.ts:67-68`; gate `legacy/salis-gms/server/demo-config.ts:164-173`
(`DEMO_MODE=true` wins unconditionally — contrast `AUTH_BYPASS`, which hard-fails in prod at `auth.ts:169-174`);
allowlisted anonymous at `middleware/defaultAuth.ts:26`; CSRF-exempt at `middleware/csrf.ts:37`;
default password `"Demo123!"` at `demo-config.ts:185`.
**Impact:** one env var in a production deploy yields passwordless ADMIN sessions on any garage.
**Proving test:** `legacy/salis-gms/server/__tests__/demo-prod-guard.test.ts` — with
`NODE_ENV='production'` and `DEMO_MODE='true'`, `isDemoModeEnabled()` returns `false` **and** module load
throws; `POST /api/demo/login` returns 404/403; `GET /api/demo/accounts` returns 404.

### P0-2 — Legacy has zero database-level tenant isolation; 490 of 711 storage queries are unscoped
**Evidence:** `grep -c "ROW LEVEL SECURITY" legacy/salis-gms/migrations/*.sql` → **0** on all four files.
216 of 427 tables have no tenant column. Unscoped queries: `legacy/salis-gms/server/storage.ts:2250, 2307,
2331, 2356, 2407, 2411, 2857, 2959, 3155, 4341, 4753, 6537, 7134, 7324, 7400, 8012, 8042, 9778, 15021, 15106`
(full list §2). `requireResourceOwnership` covers only 8 of 73 route files
(`middleware/resourceOwnership.ts:1-27`), `resolveGarageScope` only 6.
**Impact:** any authenticated staff user reads/mutates another garage's invoices, payroll, HR records and
chat by UUID. This is the blocker for reusing legacy's 430-table domain model at all.
**Proving test:** `server/tests/isolation.test.ts` extended to the ported legacy tables — seed org A and org B,
authenticate as a non-admin of A, and for **every** table with a tenant column assert that a direct
`GET /:id` on a B-owned row returns 404 and that a list endpoint with `?garage_id=<B>` returns only A's rows.
Plus a schema test asserting `pg_class.relrowsecurity AND relforcerowsecurity` is true for every ported
domain table.

### P0-3 — Legacy session-secret and auth-bypass fallbacks are reachable on any non-`production` NODE_ENV
**Evidence:** `legacy/salis-gms/server/auth.ts:37-40` (hardcoded `'dev-only-insecure-secret-do-not-use-in-production'`
when `SESSION_SECRET` is unset); `legacy/salis-gms/server/auth.ts:168,182-185` + `config.ts:47-48,59-66`
(`AUTH_BYPASS` disables `isAuthenticated` entirely; the fatal check is `NODE_ENV === 'production'` only).
**Impact:** a staging/preview/unset-NODE_ENV deploy holding real tenant data has forgeable sessions and,
with one flag, no authentication at all.
**Proving test:** `legacy/salis-gms/server/__tests__/security-config.test.ts` extended — for
`NODE_ENV ∈ {undefined, 'staging', 'preview', 'production'}`, `assessSecurityConfig` puts
`AUTH_BYPASS` and a missing/short `SESSION_SECRET` in `errors` (not `warnings`), and boot exits non-zero;
the session-secret resolver throws rather than returning the literal fallback.

### P0-4 — Biometric and identity tables have no tenant column and no RLS (PDPL)
**Evidence:** `biometric_profiles` (`face_embedding`, `fingerprint_hash`), `biometric_logs`, `sessions`,
`user_role_branch`, `permission_overrides`, `user_consents`, `customer_portal_sessions` all appear in the
216-table no-tenant-column set derived from `legacy/salis-gms/migrations/0000_baseline.sql`; zero RLS repo-wide
on that side. Root has no consent/DSAR model at all (`gdpr_data_requests` and `user_consents` exist only on legacy).
**Impact:** biometric templates — special-category data under PDPL — are cross-tenant readable, unencrypted
and unauditable; no data-subject-request mechanism on the line being built on.
**Proving test:** `server/tests/pdpl.test.ts` — every column in a declared sensitive-column manifest lives on a
table with `org_id` + FORCE RLS; biometric and bank/IBAN columns are encrypted at rest or absent; a DSAR
export for a customer returns rows only from that customer's org; audit redaction (`server/src/audit/audit.ts:46-49`)
covers `national_id`, `iban`, `face_embedding`, `fingerprint_hash`.

### P0-5 — No ZATCA Phase 2 on the line being built on
**Evidence:** root has the columns (`server/drizzle/0000_init.sql:519-523` — `seller_vat_number`,
`buyer_vat_number`, `qr_code`, `hash_prev`, `hash_self`) and **no generator**: no `UBL`, `XAdES`, `CSID`,
`Fatoora` or `clearance` symbol anywhere in `server/src`. The only working implementation is
`legacy/salis-gms/server/services/zatca-phase2.ts` (531 L) + `services/zatca-signing.ts` +
`legacy/salis-gms/shared/zatcaUtils.ts`, wired at `legacy/salis-gms/server/routes/saudi.ts:218,275,424-429`.
**Impact:** the unified product cannot legally issue a tax invoice in KSA.
**Proving test:** `server/tests/zatca.test.ts` — issuing an invoice populates `qr_code` with a valid base64
TLV (tags 1-5 decode to seller name, 15-digit VAT number, ISO-8601 timestamp, total-with-VAT, VAT amount);
`hash_self` chains to the previous invoice's `hash_self` per org; a simplified invoice reports cleared
**only** when a real signing config is present, and the fail-closed stub path
(`zatca-phase2.ts:85,284,330`) never sets `zatca_clearance_status='cleared'`.

### P0-6 — `.env` and `user_credentials.csv` remain in reachable git history
**Evidence:** `git log --all --name-only` lists both paths; root `README.md` says they were excluded from the
tree "and must be rotated". Working tree is clean (`git ls-files` shows only `*.env.example`).
**Impact:** every credential in those objects is compromised for anyone who has ever cloned.
**Proving test:** CI job running `gitleaks detect --log-opts="--all"` (or `trufflehog git file://.`) exits 0,
**and** `git log --all --name-only -- '**/.env' '**/user_credentials.csv'` returns empty after history rewrite.

### P0-7 — `JWT_SECRET` accepts any non-empty string in production
**Evidence:** `server/src/env.ts:41` — `JWT_SECRET: z.string().optional()`, with the only guard at `:80-82`
checking presence, not strength. Empty-string fallback at `server/src/auth/index.ts:48`.
**Impact:** a 1-character HMAC key passes boot; token forgery becomes trivial. Low likelihood, catastrophic
impact, one-line fix.
**Proving test:** `server/tests/env.test.ts` — `loadEnv()` throws for `JWT_SECRET` shorter than 32 chars in
**every** `NODE_ENV`, and `buildAuth` has no `?? ''` fallback (a missing secret throws, never yields a key).

### P0-8 — Two password-hashing paths on the root line; the seeder uses the weak one
**Evidence:** `server/src/auth/password.ts:1-18` is argon2id (correct); `server/src/auth/jwt.ts:31-33` is
`bcrypt.hashSync(plain, 10)` and is imported by `server/src/db/seed.ts:9`. Legacy is bcrypt-10 throughout
(`legacy/salis-gms/server/auth.ts:26,52`; second path `storage.ts:2279-2280`).
**Impact:** seeded and migrated accounts carry bcrypt-10 hashes while the login path advertises argon2id;
a legacy-user migration silently downgrades every credential.
**Proving test:** `server/tests/auth.test.ts` — every row in `users.password_hash` after `seed` matches
`/^\$argon2id\$/`; `server/src/auth/jwt.ts` exports no `hashPassword`/`verifyPassword`; a login with a
bcrypt-format stored hash triggers rehash-to-argon2id on success.

---

### Recommended unification stance

Build the schema on **root's `org_id` + FORCE RLS + halalas + append-only audit** primitives, and port the
legacy domain surface *into* that shape table by table — never the reverse. Port ZATCA Phase 2, Hijri
utilities, 2FA, and the consent/DSAR model out of legacy; leave the ~30 speculative tables
(metaverse, quantum, holographic, drone, satellite) behind. Every ported table needs `org_id` +
`ENABLE`/`FORCE ROW LEVEL SECURITY` + the `p_tenant`/`r_branch` policy pair before it carries a row.
