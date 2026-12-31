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

**Status:** GENERATED · **Sources as of:** 2026-12-31 · 57 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/branded-documents` | (dynamic: MODULE_FOR_KIND[kind]):? | token | — | — | 2 | `server/src/routes/branded-documents.ts` |
| GET | `/api/v1/branded-documents/:id/file` | (dynamic: MODULE_FOR_KIND[kind]):? | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/:id/send` | (dynamic: MODULE_FOR_KIND[kind]):? | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/preview` | (dynamic: MODULE_FOR_KIND[kind]):? | token | — | — | 2 | `server/src/routes/branded-documents.ts` |
| GET | `/api/v1/certifications/mine` | — | token | — | — | 1 | `server/src/routes/certifications.ts` |
| PATCH | `/api/v1/customer-app/catalogue/canned-jobs/:id` | (dynamic: module):e | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| PATCH | `/api/v1/customer-app/catalogue/parts/:id` | (dynamic: module):e | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/devices/push-token` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/feature-flags` | — | token | — | — | 6 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/inbox/conversations/:channel/:id` | — | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/conversations/:channel/:id/take` | — | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/customers/:id/pay-link` | (dynamic: kind === 'photos' ? 'jobcards' : 'invoices'):? | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/customers/:id/photos` | (dynamic: kind === 'photos' ? 'jobcards' : 'invoices'):? | token | — | — | 1 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/notification-preferences` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| DELETE | `/api/v1/org-decisions/:key` | (dynamic: def.module):? | token | — | — | 3 | `server/src/routes/org-decisions.ts` |
| PUT | `/api/v1/org-decisions/:key` | (dynamic: def.module):? | token | — | — | 17 | `server/src/routes/org-decisions.ts` |
| GET | `/api/v1/org-settings/effective` | — | token | — | — | 2 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 6 | `server/src/routes/organization.ts` |
| GET | `/api/v1/platform/audit` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/impersonation` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| POST | `/api/v1/platform/impersonation` | — | token | — | — | 3 | `server/src/routes/platform-impersonation.ts` |
| DELETE | `/api/v1/platform/impersonation/:id` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 3 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations/:id` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/activate` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/admin-ip-allowlist/disable` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/registrations` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/platform/registrations/:id` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/cr-dispute` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/cr-number/release` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/registry-check` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/verification/:state` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/portal/customer/job-cards/:id/gate-pass` | (persona: CUSTOMER):v | token | — | — | 2 | `server/src/routes/gate-pass.ts` |
| POST | `/api/v1/portal/fleet/estimates/:id/decision` | (persona: CUSTOMER):e | token | — | — | 2 | `server/src/routes/fleet-portal.ts` |
| GET | `/api/v1/portal/fleet/overview` | (persona: CUSTOMER):v | token | — | — | 2 | `server/src/routes/fleet-portal.ts` |
| GET | `/api/v1/portal/fleet/photos/:id/file` | (persona: CUSTOMER):v | token | — | — | 1 | `server/src/routes/fleet-portal.ts` |
| GET | `/api/v1/public/estimates/:token` | — | public | — | — | 14 | `server/src/routes/public-approval.ts` |
| GET | `/api/v1/public/estimates/:token/photos/:photoId` | — | public | — | — | 1 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/quote` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | public | — | — | 7 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | — | public | — | — | 8 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | public | — | — | 7 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 5 | `server/src/routes/public.ts` |
| GET | `/api/v1/public/vehicle-history/:token` | — | public | — | — | 2 | `server/src/routes/public-vehicle-history.ts` |
| GET | `/api/v1/public/waiting-room/:token` | — | public | — | — | 2 | `server/src/routes/public-waiting-room.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 3 | `server/src/routes/security.ts` |
| GET | `/api/v1/training/mine` | — | token | — | — | 1 | `server/src/routes/training-sessions.ts` |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | public | — | — | 2 | `server/src/routes/messaging.ts` |
| POST | `/api/v1/webhooks/payments/moyasar/:workshop/:account` | — | public | — | — | 4 | `server/src/routes/payments.ts` |
| POST | `/api/v1/workshop/qc/:jobId/photos` | — | token | — | — | 1 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| POST | `/api/v1/workshop/qc/photos/:id/vision-score` | — | token | — | — | 1 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/health` | — | public | — | — | 5 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 3 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
