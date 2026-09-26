<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — platform

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 11 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/notifications` | — | token | — | — | 4 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/:id/read` | — | token | — | — | — | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/read-all` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/wallet` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/wallet/tokens` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | — | token | — | — | — | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 1 | `server/src/routes/organization.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 2 | `server/src/routes/public.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| GET | `/health` | — | public | — | — | 2 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 1 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
