<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API overview

**Status:** GENERATED · **Source of truth:** the route files · **Sources as of:** 2026-12-30

1790 endpoints under `/api/v1`, plus the two unauthenticated probes.

## How the surface is built

**773 of them are generated.** `server/src/registry.ts` describes each of the 140 collections once — its table, the permission module that gates it, the columns `?q=` searches and `?sort=`/`?filter[]=` accept, and how a row is presented — and `server/src/routes/collections.ts` produces the uniform routes from that description. The alternative, 140 hand-written routers, guarantees that one of them forgets the soft-delete filter or the permission check.

**1017 are written out.** Anything with behaviour of its own: estimates and invoices carry line items, derived money and idempotency; procurement carries approval ceilings; authentication is its own surface.

## Cross-cutting contract

| Concern | How it works | Where |
| --- | --- | --- |
| Authentication | Bearer access token, applied as an `onRequest` hook to everything except a named public list. A route added later is authenticated by default and must be named explicitly to be public. | `server/src/app.ts` |
| Authorization | Module + action grant checked server-side on every request. The frontend copy hides and disables only. | `server/src/security/permissions.ts` |
| Tenant isolation | Postgres row-level security keyed on `app.org_id`, set per transaction. A connection with no context set sees nothing. | `server/drizzle/0001_rls.sql` |
| Concurrency | Optimistic, on `version`. The database trigger bumps it, so a stale write is refused rather than silently applied. | `server/drizzle/0001_rls.sql` |
| Idempotency | An `Idempotency-Key` replay returns the stored response and creates no second business effect. A different body under the same key is refused, not replayed. | `server/src/http/idempotency.ts` |
| Audit | Append-only. The table rejects `UPDATE` and `DELETE` for everyone including the owner. | `server/drizzle/0011_audit_log_statement_immutability.sql` |
| Money | Integer halalas end to end. Totals are computed server-side; a client-sent total is never trusted. | `packages/contract/src/rules/money.ts` |

## Unauthenticated surface

Everything reachable without a token, in full. This list is short on purpose and every addition to it is a security decision.

| Method | Path | Declared in |
| --- | --- | --- |
| POST | `/api/v1/auth/2fa/enrol` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/verify` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/challenge` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/verify` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/customer/pin/sign-in` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/forgot-password` | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/invite/:token` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/invite/:token/accept` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/login` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/logout` | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/providers` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/refresh` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/register` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/request-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/reset-password` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/social/:provider` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sso/callback` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/sso/start` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/verify-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/verify-otp/organization` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/register` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/resend-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/verify-otp` | `server/src/auth/routes.ts` |
| GET | `/api/v1/public/estimates/:token` | `server/src/routes/public-approval.ts` |
| GET | `/api/v1/public/estimates/:token/photos/:photoId` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/quote` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | `server/src/routes/public-approval.ts` |
| GET | `/api/v1/public/garages` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/leads` | `server/src/routes/public.ts` |
| GET | `/api/v1/public/vehicle-history/:token` | `server/src/routes/public-vehicle-history.ts` |
| GET | `/api/v1/public/waiting-room/:token` | `server/src/routes/public-waiting-room.ts` |
| POST | `/api/v1/webhooks/messaging/unifonic` | `server/src/routes/messaging.ts` |
| POST | `/api/v1/webhooks/payments/moyasar/:workshop/:account` | `server/src/routes/payments.ts` |
| GET | `/health` | `server/src/routes/health.ts` |
| GET | `/ready` | `server/src/routes/health.ts` |

## Endpoints by domain

| Domain | Endpoints | Generated | Explicit | With a stated permission guard |
| --- | --- | --- | --- | --- |
| accounting | 144 | 85 | 59 | 143 |
| admin | 86 | 24 | 62 | 86 |
| ai | 35 | 20 | 15 | 35 |
| aiadmin | 16 | 6 | 10 | 16 |
| appointments | 39 | 19 | 20 | 39 |
| approvals | 5 | 3 | 2 | 5 |
| audit | 3 | 0 | 3 | 3 |
| auth | 53 | 0 | 53 | 0 |
| callcenter | 20 | 11 | 9 | 20 |
| compliance | 25 | 16 | 9 | 25 |
| crm | 103 | 51 | 52 | 103 |
| customers | 41 | 22 | 19 | 41 |
| dashboard | 23 | 16 | 7 | 23 |
| departments | 9 | 8 | 1 | 9 |
| estimates | 58 | 17 | 41 | 55 |
| execreports | 5 | 0 | 5 | 5 |
| expenses | 8 | 3 | 5 | 8 |
| hr | 102 | 64 | 38 | 102 |
| insurance | 103 | 47 | 56 | 103 |
| inventory | 78 | 38 | 40 | 78 |
| invoices | 56 | 6 | 50 | 56 |
| jobcards | 240 | 123 | 117 | 233 |
| network | 38 | 32 | 6 | 38 |
| payments | 37 | 6 | 31 | 37 |
| performance | 12 | 8 | 4 | 10 |
| platform | 80 | 0 | 80 | 0 |
| portalcustomer | 38 | 0 | 38 | 38 |
| portalsupplier | 1 | 0 | 1 | 1 |
| portaltech | 7 | 0 | 7 | 7 |
| procurement | 44 | 17 | 27 | 43 |
| quality | 29 | 24 | 5 | 29 |
| safety | 10 | 8 | 2 | 10 |
| settings | 43 | 6 | 37 | 43 |
| signonbehalf | 1 | 0 | 1 | 1 |
| superadmin | 2 | 0 | 2 | 2 |
| technicians | 33 | 16 | 17 | 33 |
| timeclock | 24 | 3 | 21 | 24 |
| vehicles | 139 | 74 | 65 | 138 |
