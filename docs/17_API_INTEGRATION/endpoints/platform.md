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

**Status:** GENERATED · **Sources as of:** 2026-10-19 · 50 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/access-policy` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PATCH | `/api/v1/admin/access-policy` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| GET | `/api/v1/admin/feature-flags` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| DELETE | `/api/v1/admin/feature-flags/:key` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| PUT | `/api/v1/admin/feature-flags/:key` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/admin/user-access-grants` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PUT | `/api/v1/admin/user-access-grants` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| DELETE | `/api/v1/admin/user-access-grants/:id` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| GET | `/api/v1/customer-app/insurance` | — | token | — | — | 3 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/insurance/incidents` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/notifications` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/:id/read` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/read-all` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/wallet` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/wallet/tokens` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/devices/push-token` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/feature-flags` | — | token | — | — | 3 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/notification-preferences` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/org-settings/effective` | — | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 5 | `server/src/routes/organization.ts` |
| GET | `/api/v1/platform/audit` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations/:id` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/activate` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/portal/customer/messages` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/profile` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| PATCH | `/api/v1/portal/customer/profile` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reminders` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/summary` | — | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/supplier/overview` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/documentation` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/parts` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/software` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/public/estimates/:token` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | public | — | — | 2 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | — | public | — | — | 1 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | public | — | — | 2 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 3 | `server/src/routes/public.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 2 | `server/src/routes/security.ts` |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | token | — | — | 2 | `server/src/routes/messaging.ts` |
| POST | `/api/v1/webhooks/payments/moyasar` | — | token | — | — | 2 | `server/src/routes/payments.ts` |
| GET | `/health` | — | public | — | — | 3 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 1 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
