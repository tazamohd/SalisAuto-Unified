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

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 30 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/auth/2fa/enrol` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/2fa/verify` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/biometric/challenge` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/biometric/enrol` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/change-password` | — | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/delete-account` | — | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/forgot-password` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/invite/:token` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/invite/:token/accept` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/login` | — | public | — | — | 11 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/logout` | — | public | — | — | 3 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/me` | — | token | — | — | 6 | `server/src/auth/routes.ts` |
| PATCH | `/api/v1/auth/me` | — | token | — | — | 2 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/providers` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/refresh` | — | public | — | — | 9 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/register` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/request-otp` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/reset-password` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/sessions` | — | token | — | — | 1 | `server/src/auth/routes.ts` |
| DELETE | `/api/v1/auth/sessions/:id` | — | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sessions/revoke-all` | — | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/social/:provider` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sso/callback` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sso/start` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/switch-role` | — | token | — | — | 4 | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/verify-otp` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/register` | — | public | — | — | 2 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/resend-otp` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/public/customers/verify-otp` | — | public | — | — | 1 | `server/src/auth/routes.ts` |
| GET | `/api/v1/public/garages` | — | public | — | — | 1 | `server/src/auth/routes.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
