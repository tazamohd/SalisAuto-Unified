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

**Status:** GENERATED · **Source of truth:** the route files · **Sources as of:** 2026-10-03

1220 endpoints under `/api/v1`, plus the two unauthenticated probes.

## How the surface is built

**816 of them are generated.** `server/src/registry.ts` describes each of the 131 collections once — its table, the permission module that gates it, the columns `?q=` searches and `?sort=`/`?filter[]=` accept, and how a row is presented — and `server/src/routes/collections.ts` produces the uniform routes from that description. The alternative, 131 hand-written routers, guarantees that one of them forgets the soft-delete filter or the permission check.

**404 are written out.** Anything with behaviour of its own: estimates and invoices carry line items, derived money and idempotency; procurement carries approval ceilings; authentication is its own surface.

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
| POST | `/api/v1/auth/2fa/enrol` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/2fa/verify` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/biometric/challenge` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/biometric/enrol` | `server/src/auth/routes.ts` |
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
| POST | `/api/v1/auth/sso/callback` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sso/start` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/verify-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/register` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/resend-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/verify-otp` | `server/src/auth/routes.ts` |
| GET | `/api/v1/public/garages` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/leads` | `server/src/routes/public.ts` |
| GET | `/health` | `server/src/routes/health.ts` |
| GET | `/ready` | `server/src/routes/health.ts` |

## Endpoints by domain

| Domain | Endpoints | Generated | Explicit | With a stated permission guard |
| --- | --- | --- | --- | --- |
| accounting | 104 | 79 | 25 | 104 |
| admin | 86 | 64 | 22 | 86 |
| ai | 45 | 30 | 15 | 45 |
| aiadmin | 9 | 0 | 9 | 9 |
| appointments | 13 | 8 | 5 | 13 |
| approvals | 5 | 3 | 2 | 5 |
| audit | 2 | 0 | 2 | 2 |
| auth | 29 | 0 | 29 | 0 |
| callcenter | 20 | 11 | 9 | 20 |
| crm | 78 | 51 | 27 | 78 |
| customers | 29 | 24 | 5 | 29 |
| dashboard | 39 | 33 | 6 | 39 |
| departments | 9 | 8 | 1 | 9 |
| estimates | 37 | 17 | 20 | 37 |
| execreports | 45 | 40 | 5 | 45 |
| hr | 77 | 64 | 13 | 77 |
| insurance | 60 | 35 | 25 | 60 |
| inventory | 75 | 59 | 16 | 75 |
| invoices | 31 | 6 | 25 | 31 |
| jobcards | 143 | 102 | 41 | 143 |
| network | 37 | 32 | 5 | 37 |
| payments | 14 | 6 | 8 | 14 |
| performance | 12 | 8 | 4 | 10 |
| platform | 19 | 0 | 19 | 0 |
| portalcustomer | 31 | 24 | 7 | 31 |
| portalsupplier | 4 | 3 | 1 | 4 |
| portaltech | 2 | 0 | 2 | 2 |
| procurement | 64 | 46 | 18 | 64 |
| settings | 19 | 6 | 13 | 19 |
| superadmin | 2 | 0 | 2 | 2 |
| technicians | 49 | 43 | 6 | 49 |
| timeclock | 13 | 3 | 10 | 13 |
| vehicles | 18 | 11 | 7 | 18 |
