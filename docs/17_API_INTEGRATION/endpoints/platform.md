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

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 22 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/notifications` | — | token | — | — | 4 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/:id/read` | — | token | — | — | — | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/read-all` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/wallet` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/wallet/tokens` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | — | token | — | — | — | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/notification-preferences` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | — | token | — | — | — | `server/src/routes/push.ts` |
| GET | `/api/v1/org-settings/effective` | — | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 4 | `server/src/routes/organization.ts` |
| GET | `/api/v1/platform/audit` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 4 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations/:id` | — | token | — | — | — | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/activate` | — | token | — | — | — | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | token | — | — | — | `server/src/routes/platform.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 3 | `server/src/routes/public.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 2 | `server/src/routes/security.ts` |
| GET | `/health` | — | public | — | — | 3 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 1 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
