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

**Status:** GENERATED · **Source of truth:** the route files · **Sources as of:** 2026-10-05

917 endpoints under `/api/v1`, plus the two unauthenticated probes.

## How the surface is built

**577 of them are generated.** `server/src/registry.ts` describes each of the 104 collections once — its table, the permission module that gates it, the columns `?q=` searches and `?sort=`/`?filter[]=` accept, and how a row is presented — and `server/src/routes/collections.ts` produces the uniform routes from that description. The alternative, 104 hand-written routers, guarantees that one of them forgets the soft-delete filter or the permission check.

**340 are written out.** Anything with behaviour of its own: estimates and invoices carry line items, derived money and idempotency; procurement carries approval ceilings; authentication is its own surface.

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
| POST | `/api/v1/auth/verify-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/register` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/resend-otp` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/verify-otp` | `server/src/auth/routes.ts` |
| GET | `/api/v1/public/estimates/:token` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | `server/src/routes/public-approval.ts` |
| GET | `/api/v1/public/garages` | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/leads` | `server/src/routes/public.ts` |
| GET | `/health` | `server/src/routes/health.ts` |
| GET | `/ready` | `server/src/routes/health.ts` |

## Endpoints by domain

| Domain | Endpoints | Generated | Explicit | With a stated permission guard |
| --- | --- | --- | --- | --- |
| accounting | 59 | 39 | 20 | 59 |
| admin | 45 | 24 | 21 | 38 |
| ai | 22 | 12 | 10 | 22 |
| aiadmin | 12 | 3 | 9 | 12 |
| appointments | 12 | 8 | 4 | 12 |
| approvals | 4 | 3 | 1 | 4 |
| audit | 2 | 0 | 2 | 2 |
| auth | 24 | 0 | 24 | 0 |
| callcenter | 18 | 11 | 7 | 18 |
| compliance | 17 | 16 | 1 | 17 |
| crm | 75 | 51 | 24 | 75 |
| customers | 18 | 16 | 2 | 18 |
| dashboard | 19 | 17 | 2 | 19 |
| departments | 8 | 8 | 0 | 8 |
| estimates | 36 | 17 | 19 | 36 |
| execreports | 4 | 0 | 4 | 4 |
| hr | 69 | 64 | 5 | 69 |
| insurance | 50 | 35 | 15 | 50 |
| inventory | 48 | 35 | 13 | 48 |
| invoices | 29 | 6 | 23 | 29 |
| jobcards | 113 | 89 | 24 | 113 |
| network | 34 | 32 | 2 | 34 |
| payments | 19 | 6 | 13 | 18 |
| performance | 11 | 8 | 3 | 9 |
| platform | 41 | 0 | 41 | 0 |
| portalcustomer | 4 | 0 | 4 | 4 |
| portaltech | 2 | 0 | 2 | 2 |
| procurement | 28 | 14 | 14 | 28 |
| quality | 26 | 24 | 2 | 26 |
| safety | 9 | 8 | 1 | 9 |
| settings | 18 | 6 | 12 | 18 |
| superadmin | 2 | 0 | 2 | 2 |
| technicians | 11 | 11 | 0 | 11 |
| timeclock | 12 | 3 | 9 | 12 |
| vehicles | 16 | 11 | 5 | 16 |
