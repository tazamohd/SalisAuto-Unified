# 06 — Security, tenancy and delivery-pipeline security

**Tree:** `SalisAuto-Unified`, branch `feature/port-16-boards` @ `1f32e00705` plus the uncommitted working tree.
**Date:** 2026-11-14. **Method:** source reading with line citations, read-only `git`, ripgrep, three small read-only scan scripts (kept in `audit-2026-11-14/_work/lane06/`), `npm audit --omit=dev`, and `node scripts/gen-headers.mjs --check`. No database, no Docker, no test suite, no live system. Nothing outside this report and `_work/lane06/` was written. `.env` files were not opened.

Status tags: **VERIFIED** = I read the code or ran the command; **INFERRED** = reasoned from partial evidence (stated); **NOT VERIFIED** = could not check (stated).

---

## 1. Verdict

The core boundary is still sound: forced RLS with a fail-closed context, an API that refuses a superuser DSN, server-derived data scope, 552 permission-guard calls, argon2id, rotating hashed refresh tokens, a careful SSRF guard, magic-byte checks on documents and a hardened server CSV writer. I found no SQL injection, no unauthenticated route reaching tenant data, and no tenant-to-tenant read path for an ordinary tenant principal.

It is not ready for a pilot as it stands. Five things matter most:

1. A platform `superadmin` can reset the password of **any user in any tenant** and is handed the new password, bypassing the whole impersonation control (`resetStaffPassword` has no org predicate; its sibling `setUserExpiry` was fixed for exactly this).
2. Password-reset and staff-invite links carry a **six-digit** secret. Their safety rests on a row id the system otherwise treats as non-secret (it is written to the tenant audit log).
3. Any tenant owner can **lock another tenant's user out of sign-in** by creating a staff account with the same email, because email is unique per organization and the app never sends the disambiguating `orgSlug`.
4. The 2026-09 database dump (369 bcrypt-shaped hashes, 371 distinct emails) is **still reachable** from local branches and three `origin/rescue/*` refs, contrary to `.gitleaks.toml`.
5. The demo-account removal is correct on the login screen but **incomplete around it**: the root `.env.example` still turns demo seeding on, the README and 14 public training pages still print the login, and the revoke script disarms passwords only (sessions, passkeys and TOTP survive).

Of the 2026-11-10 security items, **none is closed**: A4 (RB-09, RB-10), B4, B5, B7 and C5's four endpoints are all still open; B7 moved from three missing documents to two. One prior finding was mis-described: the rate limiter does see the principal (§7, B4).

---

## 2. Scoreboard

| Measure | Value | Source |
|---|---:|---|
| Literal route declarations under `server/src` | 629 in 137 files | `node _work/lane06/routes-scan.mjs server/src` (regex over `x.get/post/put/patch/delete('/…')`; the generic collection router's loop-registered routes are not counted) |
| …with a guard call between it and the next route | 564 | same; remaining 65 hand-classified in §4.3 |
| `requirePermission(` / `requireStaticPermission(` call sites | 532 / 20, in 137 files | `grep -rhoE "require(Static)?Permission\(" src \| sort \| uniq -c` |
| Unauthenticated routes | 35 (+ `/metrics`, self-authenticating) | `app.ts:264-292`, `auth/routes.ts:80-114`; equals `SECURITY_REGISTRY.json.authenticationSurface` (35) |
| RBAC matrix | 38 modules × 15 roles = 570 cells, 260 granted; letters v260 c126 e128 d105 a97 x137 | `node _work/lane06/matrix.mjs` |
| Client matrix vs contract matrix | 0 cell differences | `node _work/lane06/parity.mjs` (`app/src/data/generated/rbac.ts` vs `packages/contract/src/rbac.ts`) |
| `pgTable` definitions / tenant-shaped | 277 / 254 | `grep -c "= pgTable(" schema.ts`; `grep -c "^\s*\.\.\.tenant,"` |
| Distinct tables with a literal `ENABLE` / `FORCE ROW LEVEL SECURITY` | 253 / 253 | grep over `server/drizzle/*.sql` (loop-generated statements not counted) |
| Tables with no RLS at tip `0155` | 7 named by the unapplied draft | `server/drizzle/drafts/0156_rls_gap_tables.sql:1-20,88-104` |
| `withTenant(` call sites | 694 in 152 files | grep |
| `withAuthPlane` users in `src/` outside `src/auth/**` | 0 (one comment mention) | grep; `tests/isolation.test.ts:348` |
| `sql.raw(` sites | 8, all fed by constants | grep; §6 |
| Field-encrypted columns | 3 | `security/encrypted-fields.ts:64-89` |
| Workflows / `uses:` pinned to a commit SHA | 11 / 0 of 79 | grep over `.github/workflows` |
| `npm audit --omit=dev` — app | 0 critical, 1 high, 6 moderate | run 2026-11-14, `_work/lane06/npm-audit-app.json` |
| `npm audit --omit=dev` — server | 0 critical, 2 high, 8 moderate | `_work/lane06/npm-audit-server.json` |
| `npm audit --omit=dev` — contract | 0 | `_work/lane06/npm-audit-contract.json` |
| Header drift check | "OK — 8 headers, all 4 deploy configs in sync" | `node scripts/gen-headers.mjs --check` (does not cover root `netlify.toml`) |
| Secret-shaped strings in tracked files | 75 hits: 72 Postgres URLs with a password part (CI services, local defaults, placeholders), 1 `sk_live`-shaped, 2 private-key headers | `git grep` with 12 patterns; locations in `_work/lane06/secret-shapes.txt` |
| Tests touching C5's four endpoints | 0 / 0 / 0 / 0 | grep over `server/tests` |

---

## 3. What is done and working

All VERIFIED by reading the cited code unless marked.

**Authentication**
- Passwords: argon2id, OWASP defaults from env, minimum 12 characters, dummy-hash verification for unknown users, rehash on login (`auth/password.ts:37-122`, `auth/config.ts:15-18`).
- Lockout: database-backed, reserve-before-verify, separate account and IP budgets, keys stored hashed (`auth/service.ts:357-502`).
- Tokens: HS256 access token (15 min default) with issuer and audience; refresh and MFA tickets on separate audiences; refresh secret random 32 bytes, only its SHA-256 stored; rotation with reuse detection (`auth/tokens.ts`, `auth/service.ts:2115+`). Data scope is derived from the role, never read from the token (`security/principal.ts:79-83`).
- Refresh cookie mode exists: `HttpOnly; SameSite=Strict; Secure`, path-scoped, plus a custom CSRF header (`auth/cookies.ts:60-69`, `auth/routes.ts:338-350`).
- TOTP: RFC 6238, ±1 step, replay refused via `lastUsedStep`, secret sealed with AES-GCM, ten hashed recovery codes, throttled redemption (`auth/totp.ts`, `auth/mfa.ts`).
- Passkeys: challenge single-use and expiring, origin and RP id pinned, user verification required on sign-in (`auth/webauthn.ts:134,164-169`).
- SSO: hashed `state`, PKCE, nonce, `email_verified`, redirect allow-list, existing-user-only binding inside the IdP's own org, guarded outbound agent (`auth/sso.ts:153-290`).
- Role switching is `test`-only, refuses platform-scope targets, and is off in production (`auth/service.ts:2043-2112`, `auth/index.ts:91`).
- Impersonation: platform scope plus grant, time-boxed, live-row and operator checks on every request, central `DELETE` refusal, 23 `assertNotImpersonating` call sites (`app.ts:670-702,788-790`, `security/impersonation.ts`).
- Forced password change confines a session to two routes (`app.ts:746-812`).
- Staff role assignment is limited to ten staff roles; no route changes an existing user's role; only `src/auth/**` writes `users` (`auth/service.ts:272-283`; grep for `update(users)`/`insert(users)` outside `src/auth` returns nothing).

**Authorisation and tenancy**
- No route reads or writes through the pool outside a tenant transaction except two `select 1` probes (grep `deps.db.(select|insert|update|delete|execute)` in `src/routes`).
- Client and contract matrices are identical (0 of 570 cells differ).
- `GET /organization` is tenant-pinned to `principal.orgId` (`routes/organization.ts:77-90`).
- Public token flows resolve the tenant from the token's own row, then re-enter under that org (`routes/public-approval.ts:88-160`); the RLS exceptions are keyed on reserved, non-ULID user ids (`drizzle/0075:31-33`, `0145:30-34`, `0134:296-298`).

**Input, output, transport**
- 8 `sql.raw` sites, all constants (`retention/erasers/index.ts:79,115,138`; `retention/erasure-request-service.ts:98,104`; `routes/vehicle-costs.ts:691,711`; `routes/workshop-ops/service-bays.ts:36`). Eraser table names come from the static registry — INFERRED from the registry's shape, I did not trace every entry.
- Outbound HTTP: provider URLs come from deployment env; the only tenant-supplied URL (per-org OIDC issuer) passes `assertPublicUrl` and a connect-time lookup guard (`security/outbound-url.ts`).
- Documents are type-proved by magic bytes and served as attachments with `nosniff` (`storage/documents.ts:59-74`, `routes/documents.ts:146-152`).
- Server CSV export neutralises formula-leading cells (`routes/collections.ts:58-85`).
- API headers: helmet, `default-src 'none'`, `frame-ancestors 'none'`; CORS is an allow-list (`app.ts:478-505`).
- SPA headers are generated from one source and in sync across `nginx.conf`, both `vercel.json` files and `app/public/.htaccess` (check output above).
- Webhooks verify an HMAC over the raw body and re-read the payment from the gateway (`routes/payments.ts:759-806`).

**Secrets**
- `.env`, `firebase-debug.log` and `audits/slsdb.sql` are untracked and ignored (`git ls-files` returns none; `git check-ignore -v` names `.gitignore:28`, `.gitignore:15`, `audits/.gitignore:11`).
- No credential-shaped assignment in any tracked agent-config directory (`.agents`, `.claude`, `.codex`, `.commandcode`, `.delegate`, `.swarm`, `.work`, `.zcode`): `git grep` returned nothing. The three tracked `.mcp.json` files hold no literal token (one uses `${…}` substitution).
- Production boot refuses a missing or short `JWT_SECRET`, missing `FIELD_ENCRYPTION_KEYS`, and non-public link bases (`env.ts:239-340`).

**Privacy**
- Consent register, data-subject requests, erasure requests with identity verification, retention policies that act only after counsel confirmation is recorded (`routes/pdpl.ts`, `routes/erasure-requests.ts`, `retention/service.ts:108`). 20 non-exempt data classes with 20 registered erasers; 3 exempt classes (`audit_trail`, `tax_invoice`, `accounting_ledger`).
- Audit log refuses UPDATE, DELETE and TRUNCATE at statement level (`drizzle/0011*.sql:18-33`).

---

## 4. What is incomplete, missing or unproven

### 4.1 Demo-account removal (uncommitted work)

What the working tree gets right (VERIFIED from `git diff HEAD`): the role cards, the shared password and the `localStorage` identity store are gone from `Login.tsx`, `Register.tsx` and `SessionProvider.tsx`; `app/src/data/auth.ts`, `auth.test.ts`, `demo-accounts.ts` and `tests/login-demo-password.test.tsx` are deleted; `docker-compose.yml` now defaults `SALIS_SEED_DEMO` to `false`; `app/vercel.json` bakes `VITE_API_URL=/api/v1`. No file under `app/src` imports `DEMO_PASSWORD` any more.

What is left:

| # | Leftover | Location | Tag |
|---|---|---|---|
| a | Root `.env.example` still sets `SALIS_SEED_DEMO=true` with the comment "seed the demo tenant and set the shared demo password on start". The compose header says "Copy .env.example to .env", which re-enables what the compose default just turned off. | `.env.example:17-20`; `docker-compose.yml:6-7,67` | VERIFIED |
| b | README still prints the demo login and password. | `README.md:25` | VERIFIED |
| c | 14 training pages on the marketing site print the shared password (34 occurrences). | `sites/salisauto/resources/training/*.html` | VERIFIED (count from ripgrep) |
| d | `DEMO_PASSWORD` is still exported from the contract package the app bundles. No app source imports it, so tree-shaking should drop it from the bundle. | `packages/contract/src/demo.ts:13` | export VERIFIED; bundle content NOT VERIFIED (no build run) |
| e | `set-demo-passwords.ts`, `seed.ts`, the `db:seed:passwords` script and the entrypoint branch that runs both are unchanged. They refuse `NODE_ENV=production` only. | `server/scripts/set-demo-passwords.ts:40-48`; `server/package.json:16`; `server/docker-entrypoint.sh:21-35` | VERIFIED |
| f | Staging seeds the same 15 identities — including the platform-scope `superadmin` and the all-access `test` — into a database the compose file describes as holding real data, and sets their password from `STAGING_DEMO_PASSWORD` when that secret exists. The removal does not reach it. | `.github/workflows/staging-db-setup.yml:98-127`; `deploy/staging/docker-compose.yml:49-52` | workflow VERIFIED; state of the staging database NOT VERIFIED |
| g | A build with no `VITE_API_URL` still treats a `localStorage` role key as a signed-in session over fixture data. No server data is reachable that way. The root `Dockerfile` still defaults `VITE_API_URL` to empty. | `app/src/providers/SessionProvider.tsx:303,359,565-580,892`; `Dockerfile:14-15` | VERIFIED |
| h | Dead legacy seed that hashes `env.DEMO_PASSWORD` (a key `env.ts` no longer defines) and imports modules that do not exist. | `server/src/db/seed.ts:9-10,32`; `server/src/db/migrate.ts:4` | VERIFIED |

**The revoke script** (`server/scripts/revoke-demo-passwords.ts`, untracked) — is it correct and safe?

- Safe by default: dry run unless `--yes`; refuses `NODE_ENV=production` before `loadEnv()` (`:44-55`). VERIFIED.
- It nulls `password_hash` only. Live refresh sessions, passkeys, TOTP enrolments and SSO identities of those accounts are untouched, so a demo account with an open session keeps rotating its token for up to 30 days. The closing message "can no longer sign in" is therefore too strong. `:80-85,101-104`. VERIFIED.
- It matches by email alone under platform scope, while email is unique per organization (`schema.ts:282`). Any user in any tenant with one of the 15 addresses is disarmed too. `:67,84`. VERIFIED.
- The read uses `limit(1)`; if the first row found is already hash-less the loop `continue`s and a second armed row with the same email is neither reported nor revoked. `:64-75`. VERIFIED (requires a duplicate email across orgs; the seed itself creates none).
- It writes no audit row.
- The only guard is `NODE_ENV`. Pointed at a staging or production DSN from a developer shell it will run. Same weakness as `set-demo-passwords.ts`.
- It uses `withAuthPlane` from `scripts/`. The confinement test scans `src/` only (`tests/isolation.test.ts:359`), so this does not fail it; the written rule ("only `src/auth/**`") is broader than the fence.

**Does anything still authenticate a demo user in production?** No code path sets a demo password under `NODE_ENV=production`. A production database is exposed only if it was seeded and armed while running under another `NODE_ENV`, or restored from such a database — NOT VERIFIED, no database was reachable.

### 4.2 Authentication gaps

- No email verification on `POST /auth/register`; the organization is created `active` and the owner is signed in at once (`auth/service.ts:1123-1182`). No bot control beyond 10 requests/minute per IP.
- No organization-level MFA requirement; TOTP is opt-in per user and is unconfigured without `AUTH_ENCRYPTION_KEY`, which production does not require (`auth/config.ts:77-81`; no check in `env.ts`).
- Production does not refuse `OTP_TRANSPORT=log` or `memory` (`auth/otp.ts:158-169`; no check in `env.ts` or `auth/index.ts`). The `log` transport writes codes and whole reset/invite links to the server log.
- Refresh transport defaults to `body`, so the 30-day refresh token and the access token live in `localStorage` (`auth/config.ts:72`; `app/src/lib/storage.ts:68-71`). Nothing in production config enforces `cookie`.
- A disabled or deleted account keeps a working access token until it expires: the per-request check reads `expires_at` only (`app.ts:625-642`). A suspended organization's tokens likewise (`app.ts:621-624`, documented decision).
- One symmetric `JWT_SECRET` signs access, refresh and MFA tokens; no key id, no rotation path short of signing everyone out (`auth/tokens.ts`).
- Admin IP allow-list is checked at login and refresh, not per request (`auth/service.ts:642-696`, `2147`).

### 4.3 The 65 routes with no guard call in their own body

Classified by reading each (VERIFIED):

- 35 are the unauthenticated surface (list in §5).
- 9 authenticated self-service auth routes (`/auth/me` ×2, `/auth/switch-role`, `/auth/sessions` ×3, `/auth/2fa`, `/auth/biometric/credentials`, `/auth/biometric/punch-challenge`) plus `POST /auth/impersonation/end` — act on the caller's own rows.
- 14 gate through a shared helper: branded-documents ×2 (`archived()` → `requirePermission`, `routes/branded-documents.ts:253-266`), document-verification ×2, integration-center ×5 (`write()` → `requireStaff` + `requirePermission`, `routes/integration-center.ts:96-135`), job-work-lines ×2, maintenance-schedules ×3.
- 5 push/notification-preference routes — own device tokens (`routes/push.ts`).
- Deliberately ungated for any authenticated principal: `GET /organization`, `GET /feature-flags`, `GET /security/summary` (narrows itself by `settings:v`), `GET /performance-reviews/mine` (staff only).

No tenant route without a decision was found. I did not read all 564 guarded routes to confirm each guard names the right module; the sample in the 2026-11-10 report was not repeated.

### 4.4 Unproven

- RLS behaviour at runtime (no database). Registry says 302 forced tables; migrations name 253 literally; schema defines 277 tables. The difference is not reconciled here.
- Whether the seven no-RLS tables are reachable from a tenant route: readers found are all in the auth plane, the messaging ledger and the webhook handlers (`integrations/messaging.ts:208-264`, `routes/messaging.ts:64-102`, `routes/payments.ts:776-802`). `message_deliveries` stores hashed and masked recipients only (`schema.ts:5570-5571`).
- Cookie flags, CORS and header behaviour on a running host.
- Whether the dump commits exist on the live remote (my evidence is remote-tracking refs as of the last fetch).

---

## 5. Unauthenticated endpoints — the full list (35 + 1)

| Route | Exposes / does | Protection |
|---|---|---|
| `GET /health`, `GET /ready` | status, uptime | none needed |
| `GET /metrics` | metrics | own bearer token; 404 without it |
| `POST /auth/login`, `/register`, `/forgot-password`, `/reset-password`, `/request-otp`, `/verify-otp` | credential flows | 10/min per IP per route; DB lockout on login |
| `POST /auth/refresh`, `/logout` | token rotation, revoke | 20/min per IP |
| `GET /auth/invite/:token`, `POST /auth/invite/:token/accept` | invitee name and email; sets first password | 10/min per IP; see S-02 |
| `POST /auth/2fa/enrol`, `/2fa/verify`, `/biometric/enrol`, `/biometric/challenge`, `/biometric/verify`, `/sso/start`, `/sso/callback`, `/social/:provider` | factor flows; enrol routes need a principal in the handler | 10/min per IP |
| `GET /auth/providers` | which sign-in providers are configured | global limit |
| `POST /public/customers/register`, `/verify-otp`, `/resend-otp` | creates a pending customer in a named tenant | 10/min per IP; OTP |
| `GET /public/garages` | every active organization with coordinates: **org id, branch id**, names, city, address, phone, lat/lng (up to 1,000) | 60/min per IP |
| `POST /public/leads` | writes a lead into one configured org | own limit |
| `GET /public/estimates/:token`, `POST …/quote`, `…/request-otp`, `…/verify-otp`, `…/sign` | one estimate; customer approval | 256-bit token, hashed, expiring |
| `GET /public/waiting-room/:token` | one branch's board | hashed display token |
| `GET /public/vehicle-history/:token` | one vehicle's service history | hashed share token |
| `POST /webhooks/payments/moyasar`, `/webhooks/messaging/unifonic` | provider callbacks | HMAC over raw body |

---

## 6. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Suggested fix |
|---|---|---|---|---|---|
| S-01 | HIGH | **Cross-tenant account takeover by the platform operator.** `resetStaffPassword` updates `users` by id with no `org_id` predicate and no role filter. `superadmin` holds `admin:e` and platform scope, under which `p_tenant` admits every organization. So `POST /admin/staff/:id/reset-password` resets any user in any tenant — owners and portal customers included — and returns the temporary password. This is the credential move impersonation is built to forbid (`routes.ts:933-943`), reachable without impersonating. The audit row is written under the operator's context. | `auth/service.ts:2612-2643` (predicate `:2625`); route `auth/routes.ts:931-970`; contrast `setUserExpiry` `auth/service.ts:1545-1560`; matrix `rbac.ts` `admin.superadmin = 'vcedax'` | VERIFIED (code); not executed | Add `eq(users.orgId, actor.orgId)` and `ne(users.role,'customer')`; add a test that a superadmin gets 404 on another tenant's user. Then sweep every `admin`/`settings`/`departments`/`ai`/`aiadmin` write for the same missing predicate (the modules where `superadmin` holds write letters). |
| S-02 | HIGH | **Reset and invite links carry a 6-digit secret.** `recoveryToken` is `<challengeId>.<code>` and `code` is `generateCode()` — 10⁶ values. The only other protection is the challenge ULID, which is (a) written to the tenant audit log as `entityId` for every reset request, readable with `audit:v`, and (b) not designed as a secret. `peekRecoveryToken`, behind the public `GET /auth/invite/:token`, compares the code **without counting an attempt**, so with an invite id the code can be searched at the route limit for the invite's 7-day life. Reset attempts are capped at 5 per challenge but a new challenge can be requested every 60 s. | `auth/otp.ts:28,184-186,395-401,440-462`; `auth/service.ts:2470-2486,1826-1828,1847-1858`; `auth/config.ts:38-43` | code VERIFIED; exploit needs the id — practical only for a same-tenant insider with audit access (reset) or someone holding an invite id; external guessing of the ULID is not practical | Use 32 random bytes for `reset` and `invite` channels; stop writing the challenge id to audit; count attempts in the preview path. |
| S-03 | HIGH | **Cross-tenant sign-in denial and user enumeration.** Email is unique per org. Staff creation checks the address only inside the caller's org. Login with an address present in two orgs throws a distinct "exists in more than one organization" error before any password check, and the app never sends `orgSlug`. Forgot-password silently does nothing for such an address. So an owner in tenant A who creates a staff account with a tenant-B user's email stops that user signing in or recovering, and learns from the changed login message that the address exists elsewhere. | `schema.ts:282`; `auth/service.ts:972-981,1676-1690,2467`; `grep orgSlug app/src` → no hits | VERIFIED | Short term: make the multi-match branch verify the password against each candidate and return the same error as a wrong password; let the login screen collect an organization hint. Proper fix: decide whether email is globally unique for staff. |
| S-04 | HIGH | **The published database dump is still in reachable history.** `audits/slsdb.sql` is in two commits reachable from at least 8 local branches and 3 remote-tracking refs (`origin/rescue/2026-11-08/feat-rbac-matrix`, `…/mvp-p0-certification`, `origin/rescue/2026-11-09/autopilot-report-tab`). The on-disk copy (4.4 MB, ignored) holds 369 bcrypt-shaped hashes and 371 distinct email-shaped strings, and sits in a OneDrive-synced folder. `.gitleaks.toml` states the path "was purged from history". | `git log --all -- audits/slsdb.sql` → `c6e7641865`, `bf9b7d9b4d`; `git branch -r --contains c6e7641865`; `.gitleaks.toml:44-48`; counts by `grep -c` | local refs VERIFIED; live remote NOT VERIFIED | Delete the rescue branches or rewrite them, expire reflogs, confirm with a fresh clone; remove the on-disk copy from the synced folder; correct the gitleaks comment. |
| S-05 | HIGH | **Per-IP limits collapse behind the Vercel rewrite.** `app/vercel.json` proxies `/api/*` to `api.salisauto.app`, and the uncommitted change makes that the production path. The API then sees Vercel's egress address as the client unless `TRUST_PROXY` covers Vercel, which it cannot do by CIDR; `true` would trust a header anyone can forge against the public API host. With one shared IP, 40 failed logins lock sign-in for every user for 5 minutes (`LOGIN_IP_MAX_ATTEMPTS`), and all anonymous callers share 10 logins/minute. | `app/vercel.json:6-14`; `env.ts:87-104`; `auth/config.ts:49-50,61`; `auth/service.ts:371-379`; `app.ts:469,528` | INFERRED from config; deployed `TRUST_PROXY` and network path NOT VERIFIED | Decide the production topology. Either serve the API only behind a proxy you control (as `deploy/staging` does with Caddy and `TRUST_PROXY: uniquelocal`), or authenticate the forwarded-for header from Vercel with a shared secret. |
| S-06 | MEDIUM | **Bearer link tokens are written to the request log** (unchanged since 2026-11-10). The serializer drops the query string but approval, waiting-room, vehicle-history and invite tokens are path segments. Two warn lines also log the raw `request.url`. | `logger.ts:50`; `app.ts:292`; `auth/routes.ts:114,264,480,495`; `routes/payments.ts:768` | VERIFIED | Log `request.routeOptions.url` (the template) instead of the path. |
| S-07 | MEDIUM | **Unhandled database errors log the SQL and its parameters.** drizzle 0.45.2 builds the error message as `Failed query: … params: …`; the 500 branch logs the whole error. Redaction paths do not cover `err.message`. Parameters include whatever the failing statement carried (contact data, hashes). | `app.ts:1021`; `node_modules/drizzle-orm/errors.js:12`; `logger.ts:10-28` | VERIFIED (source); no log captured | Log the driver SQLSTATE, constraint and query text without `params`. |
| S-08 | MEDIUM | **Demo-credential leftovers** — items a, b, c, e, f in §4.1. | as cited | VERIFIED / f NOT VERIFIED | Set `SALIS_SEED_DEMO=false` in `.env.example`; rewrite the README paragraph; pull the password from the training pages; remove the demo `superadmin` and `test` users from staging or confirm they hold no credential, session or passkey. |
| S-09 | MEDIUM | **Revoke script leaves sessions and factors alive, matches by email across tenants, has a `limit(1)` blind spot and writes no audit row** — §4.1. | `server/scripts/revoke-demo-passwords.ts:63-86` | VERIFIED | Scope to the seed org id; also revoke `user_sessions`, delete `webauthn_credentials`, `user_mfa`, `user_identities` for those users; iterate all matches; require an explicit `--database-is-disposable` style flag rather than relying on `NODE_ENV`. |
| S-10 | MEDIUM | **Unauthenticated OTP sender.** `POST /auth/request-otp` sends a code by SMS or email to any destination the caller names. Bounds are 10/min per IP, 60 s per destination and the per-number hourly ledger. Verification binds to nothing server-side. With `OTP_TRANSPORT=live` this is an SMS-cost and harassment vector, and because the resend cooldown and "latest challenge" lookup are keyed on destination alone, a third party can keep a victim's phone in cooldown or supersede the code of their customer registration. | `auth/routes.ts:507-528`; `auth/service.ts:2646-2675`; `auth/otp.ts:196-213,300-321` | VERIFIED (code); cost depends on provider config | Remove the generic endpoint if nothing needs it (the only client caller is `VerificationScreens.tsx:104`), or bind challenges to a purpose and a pending account. |
| S-11 | MEDIUM | **Production does not refuse development OTP transports**, and does not require `AUTH_ENCRYPTION_KEY` or cookie refresh transport. | `auth/config.ts:29-36,72,77-81`; `env.ts:239-340` | VERIFIED | Add three production assertions beside the existing ones. |
| S-12 | MEDIUM | **Tokens in `localStorage` by default.** | `auth/config.ts:72`; `app/src/lib/storage.ts:68-71`; `auth/cookies.ts:1-8` | VERIFIED | Make `cookie` the production default; keep the access token in memory. |
| S-13 | MEDIUM | **Open registration with no address verification** creates an active tenant that can then send invite and portal-access mail to arbitrary addresses through the platform's sender. | `auth/service.ts:1081-1182,1826-1828`; `auth/routes.ts:380` | VERIFIED | Verify the owner's email before the org can send mail or go `active`. |
| S-14 | MEDIUM | **Client-side CSV exports do not neutralise formula cells.** The shared client `csvCell` only handles quoting; four screens build CSV by hand. Customer names and lead fields are attacker-writable through the public routes. The server's writer is correct. | `app/src/screens/accounting/reporting.ts:84-87`; `screens/feature/InventoryReports.tsx:143-145`; `screens/network/procurement/requisitions.tsx:113`; `screens/workshop/JobCards.tsx:227-229`; `screens/crm/CustomerSegmentsLive.tsx:523-524` | VERIFIED | Port the server's `CSV_FORMULA_LEAD` rule into the client helper and route the four ad-hoc builders through it. |
| S-15 | MEDIUM | **Seven tables have no RLS and the fix is an unapplied draft**: `plans`, `supplier_applications`, `system_health`, `otp_challenges`, `auth_challenges`, `webhook_events`, `message_deliveries`. The working-tree change to `system-status.ts` already assumes the draft's policy. | `server/drizzle/drafts/0156_rls_gap_tables.sql`; `routes/system-status.ts:48-54` (uncommitted) | draft VERIFIED; live grants NOT VERIFIED | Land the migration (database lane owns the detail). |
| S-16 | MEDIUM | **No GitHub Action is pinned to a commit SHA** (79 `uses:`, all tags), including third-party `gitleaks/gitleaks-action@v2` and `SamKirkland/FTP-Deploy-Action@v4.3.5`, which receives deploy credentials. `ci.yml` and `restore-drill-quarterly.yml` set no top-level `permissions`; only 3 CI jobs declare their own. | `.github/workflows/*`; `ci.yml:1242,1444,1493` | VERIFIED | Pin by SHA; add `permissions: contents: read` at the top of both files. |
| S-17 | MEDIUM | **Production dependency advisories.** zod `<4.6.6` high in app and server (memory exhaustion on oversized constrained collections; Fastify's 1 MiB body limit bounds it), `@anthropic-ai/sdk` high via zod, fastify `>=5.12.2 <5.12.6` header-validation bypass (installed 5.12.5), nodemailer `<10.1.4` address-parser recipient injection — relevant because `POST /branded-documents/:id/send` accepts a caller-supplied `to`. CI gates `app/` only. | `_work/lane06/npm-audit-*.json`; `routes/branded-documents.ts:282-293`; `release-gates.mjs:1421` | VERIFIED (audit output) | Bump fastify and nodemailer now; plan the zod major; audit `server/` in CI. |
| S-18 | LOW | **Stale and over-broad CSP script host.** `script-src` allows all of `cdnjs.cloudflare.com`; the file the generator cites as the reason (`screens/public/landing/scenes.ts`) no longer exists and nothing under `app/` references cdnjs except the policy and its test. | `app/security-headers.mjs:124-134`; ripgrep `cdnjs` over `app/` → 4 files | VERIFIED | Drop the host. |
| S-19 | LOW | **Root `netlify.toml` is tracked, says "generated", and has drifted** (`style-src 'unsafe-inline'`, `geolocation=()`, no map-tile host). It is not one of the four files `gen-headers --check` covers. | `netlify.toml:11-20`; `app/scripts/gen-headers.mjs:12-14` | VERIFIED | Delete it or add it to the generator. |
| S-20 | LOW | **Only three columns are field-encrypted.** Supplier/partner `iban` and `bank_statements.bank_account` are plaintext. | `security/encrypted-fields.ts:64-89`; `schema.ts:3384,3527` | VERIFIED | Decide per column; `FIELD_RULES` hides bank details by role but not at rest. |
| S-21 | LOW | **Audit log is immutable by trigger only** — no hash chain, and the migration role can drop the trigger. | `drizzle/0011*.sql:18-33`; `audit/audit.ts` (no chaining) | VERIFIED | Accept and record, or add a chained digest. |
| S-22 | LOW | **`GET /public/garages` publishes tenant ids** for every active org that has branch coordinates; no explicit opt-in flag. | `auth/service.ts:3198-3230` | VERIFIED | Add a listing flag; return an opaque public id. |
| S-23 | LOW | **TOTP second step** allows about 8 guesses per 5-minute lock (shared `LOGIN_MAX_ATTEMPTS`); recovery codes use `byte % 31` (slight bias); `2fa/disable` needs a code but not the password. | `auth/mfa.ts:185-200`; `auth/totp.ts:106-112` | VERIFIED | Tighten the MFA budget; rejection-sample the alphabet. |
| S-24 | LOW | **Inspection/delivery media are accepted on declared MIME only** and served `inline`; mitigated by the fixed allow-list, helmet's `nosniff` and the API CSP. | `storage/media.ts:41-59`; `routes/inspection.ts:204` | VERIFIED | Sniff magic bytes as documents do. |
| S-25 | LOW | **Web image runs nginx as root on unpinned tags** (`nginx:alpine`, `node:22-alpine`). The API image runs as `node`. | `Dockerfile:8,18`; `server/Dockerfile:28` | VERIFIED | Use `nginxinc/nginx-unprivileged` and digest pins. |
| S-26 | LOW | **Repository hygiene**: a tracked SQLite store (`.swarm/memory.db`, 172 KB), a tracked `.pyc`, and about a dozen shell-fragment files at the root (`{const`, `'`, `22`, …). No secret found in them. | `git ls-files .swarm .claude/hooks`; `git status --short` | VERIFIED | Untrack. |

Not defects (documented decisions I checked and accept): `GET /organization` ungated (`routes/organization.ts:38-50`); account lockout usable as a short denial (`auth/service.ts:345-348`); registration reveals a taken address (`auth/service.ts:1075-1079`); access tokens unrevocable for their lifetime (ADR-0008).

---

## 7. Record versus code

| Record | Says | Code |
|---|---|---|
| `.gitleaks.toml:44-48` | `audits/slsdb.sql` "was purged from history" | Two commits still reachable from local and remote-tracking branches (S-04). |
| `project-control/SECRET_ROTATION_LOG.json` | all rotations confirmed, `pending: []` | Cannot be checked from the repository; the dump itself remains reachable. |
| `audit-2026-11-10/05-security-governance.md` §4 (F-2) | the limiter runs before authentication, so every request is keyed `anon:<ip>` | Fastify 5.12.5 runs instance `onRequest` hooks before route-level ones (`node_modules/fastify/lib/route.js:391-396`); `@fastify/rate-limit` 10.3.0 attaches per route (`index.js:202-209`). The auth hook (`app.ts:751`) therefore runs first and authenticated requests are keyed `<orgId>:<ip>`. Read from source, not executed. Consequences: requests refused with 401 are never counted, and the bucket is still one per organization per address. |
| `app.ts:526-527` comment | "one noisy branch behind a NAT must not exhaust the budget for the whole organization's office" | The key `orgId:ip` is exactly one bucket for the whole organization at that address. |
| `docs/SECURITY.md` §4 (last verified 2026-09-06) | `nginx.conf` sets no headers; the header generator does not exist; no dependency or secret scanning | `nginx.conf:7-14` sets all eight; `app/scripts/gen-headers.mjs` exists and passes; CI runs gitleaks and `npm audit` (`ci.yml:1252,1285`). |
| `SECURITY_FIXES_SUMMARY.md` §2 | new file `app/scripts/validate-csp-origin.mjs` | File does not exist; `app/package.json` does not reference it. |
| `docs/SECURITY.md` §2, `packages/contract/src/demo.ts:11` | "`scripts/seed.ts` ships no password hash" | True for `server/scripts/seed.ts`; the dead `server/src/db/seed.ts:32` still hashes a demo password. |
| `server/src/auth/context.ts:12-13` | "Only `src/auth/**` may call" `withAuthPlane`; the test "fails if another module imports it" | Three files under `server/scripts/` import it; the test scans `src/` only. |
| `server/src/db/tenant.ts:123-139` | `publicPrincipal(orgId, branchId, customerId)` — "No route uses this yet — there is no public approval-token flow" | The flow exists and uses a second, different `publicPrincipal` in `services/approval-link-service.ts:387`. |
| `project-control/SECURITY_REGISTRY.json` (2026-11-07) | 302 RLS tables, 302 forced, 968 policies | Schema defines 277 tables; migrations name 253 literally. Not reconciled without a database. |
| `README.md:25`, `.env.example:17-20` | demo login and seeding on by default | Uncommitted `docker-compose.yml` says no accounts are seeded. |
| `app/security-headers.mjs:124` | cdnjs is allowed because `screens/public/landing/scenes.ts` loads three.js | That file does not exist. |
| `docs/19_SECURITY/RBAC_MATRIX.md:12` | 570 cells, 260 granted | Matches. |
| `SECURITY_REGISTRY.json.authenticationSurface` | 35 unauthenticated routes | Matches my enumeration. |

---

## 8. Status of the 2026-11-10 items in this lane

| Item | Status | Evidence |
|---|---|---|
| **A4 / RB-10** — two key-shaped strings in `docs/_WRITING` | **Open.** Both still present: `docs/_WRITING/02_full_topics/10_integrations.md:265` (a 34-character `sk_live`-shaped string whose 26-character tail is one repeated character) and `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442` (BEGIN/END private-key markers on one 83-byte line). Both read as placeholders, but the gate matches on shape and still fails. | `git grep`; `RELEASE_GATES.json:81-85` |
| **A4 / RB-09** — zod advisory | **Open.** Still high in `app/` and `server/`; server now also reports fastify and nodemailer moderates. No decision recorded. | `npm audit` output, §2 |
| **B4** — redact tokens from logs | **Open, unchanged.** | S-06 |
| **B4** — key the rate limiter by principal | **Changed description, still open.** It is already keyed by org and IP for authenticated requests; it is not keyed by user, so one office shares 300/min. | §7 row 3; `app.ts:528`; `env.ts:73` |
| **B5** — gate or delete `GET /organization` | **Open as a documented decision.** Still readable by every authenticated principal including portal customers and suppliers; fields are name, kind, VAT and CR numbers and the VAT rate. | `routes/organization.ts:68-112` |
| **B5** — dedupe `publicPrincipal` | **Open.** Two definitions remain. | `db/tenant.ts:138`; `services/approval-link-service.ts:387` |
| **B7** — three missing gov docs | **Changed: two still missing.** `docs/gov-access/labour-systems.md` and `docs/gov-access/zatca-discount-treatment.md` are cited by `REGISTER.md` and absent. | loop over paths cited in `REGISTER.md` |
| **B7** — PDPL classes for driver IDs and stored files | **Open.** The 23 data classes include none for the `drivers` table, `vehicle_driver_documents`, or files in document/media storage. Staff (employee) records also have none. | `packages/contract/src/entities/retention.ts`; `retention/erasers/index.ts` — INFERRED from class ids, I did not read each eraser's column list |
| **C5** — `POST /auth/2fa/recovery-codes` | **Open.** 0 references in `server/tests`. | grep |
| **C5** — `DELETE /auth/biometric/credentials/:id` | **Open.** Only the `GET` is exercised (`tests/mfa-sso.test.ts:342`). | grep |
| **C5** — `DELETE /invoices/:id/apply-discount-code` | **Open.** 0 references. | grep |
| **C5** — repair-case consent/sign-off OTP | **Open.** 0 references to `consent-otp` or `signoff-otp`. | grep |

---

## 9. What remains — in order

| # | Work | Size | Blocks |
|---|---|---|---|
| 1 | S-01: org predicate on `resetStaffPassword`, test, and a sweep of every write in modules where `superadmin` holds write letters | S | any pilot with a platform operator account |
| 2 | S-04: remove the dump from every ref, fresh-clone proof, delete the synced on-disk copy | S | public trust; PDPL breach posture |
| 3 | S-02: 256-bit reset and invite tokens; stop auditing the challenge id; count preview attempts | S | pilot |
| 4 | S-03: resolve duplicate-email sign-in (uniform error now; uniqueness decision after) | M | multi-tenant pilot |
| 5 | S-05: fix the production network path and `TRUST_PROXY`; prove per-client keys on the deployed host | M | production |
| 6 | S-08, S-09: finish the demo removal (`.env.example`, README, training pages, staging identities, script scope and session revocation) before committing it | S | the uncommitted change itself |
| 7 | S-06, S-07: route-template logging; strip params from logged DB errors | S | PDPL log hygiene |
| 8 | S-11, S-12: production assertions for OTP transport, encryption key, cookie refresh | S | production |
| 9 | S-15: land the RLS-gap migration | M | isolation claim |
| 10 | S-10, S-13: bind or remove the open OTP sender; verify the owner's email | M | live messaging |
| 11 | S-17, S-16: dependency bumps, server audit in CI, SHA-pin actions, workflow permissions | S | RB-09 |
| 12 | S-14: client CSV hardening | S | — |
| 13 | C5 tests for the four endpoints; a test for S-01 and S-03 | M | proof |
| 14 | B7: two gov docs; PDPL classes for drivers, driver documents, stored files, staff | M | legal review |
| 15 | S-18 to S-26 | S each | — |
| 16 | An external penetration test once 1–9 are done; none has been run (`release-gates.mjs:1423-1424`) | L | go-live |

---

## 10. Coverage statement

**Read in full:** `00-BRIEFING.md`; `AGENTS.md`; `docs/SECURITY.md`; `docs/19_SECURITY/README.md`; `DAST_TRIAGE.json`; `SECRET_ROTATION_LOG.json`; `audit-2026-11-10/05-security-governance.md` (the file on disk is 151 lines and ends at its §4); `server/src/app.ts:180-1370`; `auth/routes.ts`; `auth/config.ts`, `password.ts`, `cookies.ts`, `context.ts`; `auth/tokens.ts`, `totp.ts`, `mfa.ts`, `otp.ts` (code, comments stripped for three of them); `security/principal.ts`, `impersonation.ts`, `platform.ts`, `outbound-url.ts`; `db/tenant.ts`, `db/client.ts`; `logger.ts`; `routes/organization.ts`, `health.ts`; the uncommitted diffs of all 15 changed files in my lane; `scripts/revoke-demo-passwords.ts`, `set-demo-passwords.ts`; `packages/contract/src/demo.ts`; the PERMS table and `ROLE_META` in `rbac.ts`; `app/vercel.json`, root `vercel.json`, `nginx.conf`, `.gitleaks.toml`, `.gitleaksignore`; `drafts/0156_rls_gap_tables.sql`.

**Read in part or by targeted search:** `auth/service.ts` (login, register, staff creation, role switch, refresh start, forgot/reset, reset-by-admin, OTP, garage directory, throttle — roughly 1,100 of 3,277 lines); `auth/webauthn.ts`, `sso.ts`, `factor-routes.ts` (validation points by grep); `security/admin-ip-allowlist.ts`; `routes/public.ts`, `public-approval.ts`, `branded-documents.ts`, `document-verification.ts`, `integration-center.ts`, `security.ts`, `feature-flags.ts`, `payments.ts` (webhook); `env.ts` (production checks); `schema.ts` (users, message_deliveries, sensitive columns); the 11 workflows (triggers, permissions, pinning, interpolation — by grep, not line by line); `LEGAL_REVIEW_REQUIRED.md` (headings and sub-processor table); `docs/gov-access/pdpl-retention.md` §7; `SECURITY_FIXES_SUMMARY.md`, `SECURITY_DEVELOPER_GUIDE.md` (headings); the two registries (shape and totals).

**Not examined, and why:**
- `.claude/agents/salis.md`, `docs/19_SECURITY/RBAC_MATRIX.md` beyond its totals, `TENANT_ISOLATION.md` (1,358 generated lines), `SECURITY_ARCHITECTURE.md`, `PENTEST_SCOPE.md`, `PERMISSIONS_POLICY.md`, `INCIDENT_2026-09-25…`, `REGISTRATION_LEVELS…`, the bodies of `SECURITY_REGISTRY.json` and `PERMISSION_REGISTRY.json` — time; I prioritised code over generated views.
- The module and letter on each of the 564 guarded routes; per-route IDOR review of the ~130 bespoke route files. Only the unguarded 65 were read one by one.
- `auth/impersonation.ts`, `auth/sessions.ts`, `auth/devices.ts`, `auth/alerts.ts`, `auth/providers.ts`, `auth/rbac-data.ts`; `security/permissions.ts`, `permission-matrix.ts`, `user-access.ts`, `sod.ts`, `field-crypto.ts`, `secretbox.ts`; the RBAC-matrix and access-policy editors as escalation paths; branch-scoping logic (`confineScope`).
- RLS policies table by table (database lane), the isolation tests' assertions beyond their size (21 cases in `isolation.test.ts`), and anything needing a database.
- The app's auth screens other than `Login`, `Register` and `SessionProvider`; Capacitor native storage; the marketing sites (`site/`, `sites/`) beyond the demo-password count; `legacy/`, `platform/`, `apps-v2/`, `_ARCHIVE/`.
- AI provider calls (`server/src/ai/**`) for prompt-injection or data-egress controls; `server/src/gov/**`; the OBD bridge adapter beyond its URL source; ZATCA key handling.
- Git history for secrets (no gitleaks binary here); untracked worktree directories (`.fleet-worktrees`, `.blitz-worktree`, `.claude/worktrees`) beyond noting they contain copies of the same placeholder hits.
- Dev-dependency advisories; lockfile integrity; licence audit; the ZAP job's actual results.
- Anything on a running host: cookies, CORS, headers, rate-limit behaviour, log output, the staging database's contents.
