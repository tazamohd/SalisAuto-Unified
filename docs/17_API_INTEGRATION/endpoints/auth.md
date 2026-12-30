<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — auth

**Status:** GENERATED · **Sources as of:** 2026-12-29 · 53 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/auth/2fa` | — | token | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/confirm` | — | token | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/disable` | — | token | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/enrol` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/recovery-codes` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/verify` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/challenge` | — | public | — | — | 4 | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/auth/biometric/credentials` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| DELETE | `/api/v1/auth/biometric/credentials/:id` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol/verify` | — | token | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/punch-challenge` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/verify` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/change-password` | — | token | — | — | 4 | `server/src/auth/routes.ts` |
| DELETE | `/api/v1/auth/customer/pin` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| GET | `/api/v1/auth/customer/pin` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| PUT | `/api/v1/auth/customer/pin` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| GET | `/api/v1/auth/customer/pin/devices` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/customer/pin/devices` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| DELETE | `/api/v1/auth/customer/pin/devices/:id` | — | token | — | — | 1 | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/customer/pin/request-otp` | — | token | — | — | 3 | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/customer/pin/sign-in` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/delete-account` | — | token | — | — | 3 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/forgot-password` | — | public | — | — | 3 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/impersonation/end` | — | token | — | — | 2 | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/auth/invite/:token` | — | public | — | — | 8 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/invite/:token/accept` | — | public | — | — | 10 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/login` | — | public | — | — | 29 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/logout` | — | public | — | — | 5 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/me` | — | token | — | — | 22 | `server/src/auth/routes.ts` |
| PATCH | `/api/v1/auth/me` | — | token | — | — | 12 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/providers` | — | public | — | — | 7 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/refresh` | — | public | — | — | 19 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/register` | — | public | — | — | 10 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/request-otp` | — | public | — | — | 13 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/reset-password` | — | public | — | — | 4 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/sessions` | — | token | — | — | 4 | `server/src/auth/routes.ts` |
| DELETE | `/api/v1/auth/sessions/:id` | — | token | — | — | 4 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sessions/revoke-all` | — | token | — | — | 3 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/sign-in-number` | — | token | — | — | 1 | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/confirm` | — | token | — | — | 2 | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/remove` | — | token | — | — | 1 | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/request-code` | — | token | — | — | 2 | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/social/:provider` | — | public | — | — | 3 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sso/callback` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/sso/start` | — | public | — | — | 4 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/switch-role` | — | token | — | — | 5 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/verify-otp` | — | public | — | — | 12 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/verify-otp/organization` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/register` | — | public | — | — | 5 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/resend-otp` | — | public | — | — | 3 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/verify-otp` | — | public | — | — | 3 | `server/src/auth/routes.ts` |
| GET | `/api/v1/public/garages` | — | public | — | — | 1 | `server/src/auth/routes.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
