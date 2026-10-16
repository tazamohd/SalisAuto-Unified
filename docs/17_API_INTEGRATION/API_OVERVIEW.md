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

**Status:** GENERATED · **Source of truth:** the route files · **Sources as of:** 2026-10-16

1025 endpoints under `/api/v1`, plus the two unauthenticated probes.

## How the surface is built

**577 of them are generated.** `server/src/registry.ts` describes each of the 104 collections once — its table, the permission module that gates it, the columns `?q=` searches and `?sort=`/`?filter[]=` accept, and how a row is presented — and `server/src/routes/collections.ts` produces the uniform routes from that description. The alternative, 104 hand-written routers, guarantees that one of them forgets the soft-delete filter or the permission check.

**448 are written out.** Anything with behaviour of its own: estimates and invoices carry line items, derived money and idempotency; procurement carries approval ceilings; authentication is its own surface.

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
| accounting | 67 | 39 | 28 | 67 |
| admin | 49 | 24 | 25 | 42 |
| ai | 26 | 12 | 14 | 26 |
| aiadmin | 13 | 3 | 10 | 13 |
| appointments | 13 | 8 | 5 | 13 |
| approvals | 5 | 3 | 2 | 5 |
| audit | 2 | 0 | 2 | 2 |
| auth | 24 | 0 | 24 | 0 |
| callcenter | 20 | 11 | 9 | 20 |
| compliance | 19 | 16 | 3 | 19 |
| crm | 82 | 51 | 31 | 82 |
| customers | 20 | 16 | 4 | 20 |
| dashboard | 22 | 17 | 5 | 22 |
| departments | 9 | 8 | 1 | 9 |
| estimates | 39 | 17 | 22 | 39 |
| execreports | 4 | 0 | 4 | 4 |
| hr | 77 | 64 | 13 | 77 |
| insurance | 60 | 35 | 25 | 60 |
| inventory | 53 | 35 | 18 | 53 |
| invoices | 31 | 6 | 25 | 31 |
| jobcards | 131 | 89 | 42 | 131 |
| network | 38 | 32 | 6 | 38 |
| payments | 21 | 6 | 15 | 20 |
| performance | 12 | 8 | 4 | 10 |
| platform | 46 | 0 | 46 | 0 |
| portalcustomer | 4 | 0 | 4 | 4 |
| portaltech | 2 | 0 | 2 | 2 |
| procurement | 31 | 14 | 17 | 31 |
| quality | 29 | 24 | 5 | 29 |
| safety | 10 | 8 | 2 | 10 |
| settings | 20 | 6 | 14 | 20 |
| superadmin | 2 | 0 | 2 | 2 |
| technicians | 13 | 11 | 2 | 13 |
| timeclock | 13 | 3 | 10 | 13 |
| vehicles | 18 | 11 | 7 | 18 |
