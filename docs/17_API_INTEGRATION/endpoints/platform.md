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

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 35 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/crm/loyalty/entries` | — | token | — | — | 1 | `server/src/routes/crm-channels.ts` |
| GET | `/api/v1/diagnostics/hub` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 2 | `server/src/routes/organization.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/subscription-requests` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/portal/customer/marketplace` | — | token | — | — | 1 | `server/src/routes/portal-channels.ts` |
| GET | `/api/v1/portal/customer/messages` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/notifications` | — | token | — | — | 3 | `server/src/routes/portal-channels.ts` |
| GET | `/api/v1/portal/customer/profile` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| PATCH | `/api/v1/portal/customer/profile` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reminders` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/summary` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/wallet` | — | token | — | — | 2 | `server/src/routes/portal-channels.ts` |
| GET | `/api/v1/portal/supplier/overview` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/technician/clock-in` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/technician/clock-out` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/documentation` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/parts` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/profile` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| PATCH | `/api/v1/portal/technician/profile` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/software` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/timesheets` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/predictive/assignment` | — | token | — | — | 1 | `server/src/routes/predictive.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 2 | `server/src/routes/public.ts` |
| GET | `/api/v1/scan/resolve` | — | token | — | — | — | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| GET | `/api/v1/workshop/checklists` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/workshop/live-tracking` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/workshop/qc/summary` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/workshop/video-estimates` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/workshop/walkarounds` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/health` | — | public | — | — | 2 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 1 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
