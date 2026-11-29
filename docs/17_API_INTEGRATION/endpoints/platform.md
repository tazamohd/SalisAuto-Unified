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

**Status:** GENERATED · **Sources as of:** 2026-11-29 · 87 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/auth/2fa` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/confirm` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/disable` | — | token | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/enrol` | — | public | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/recovery-codes` | — | token | — | — | — | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/verify` | — | public | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/challenge` | — | public | — | — | 2 | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/auth/biometric/credentials` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| DELETE | `/api/v1/auth/biometric/credentials/:id` | — | token | — | — | — | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol` | — | public | — | — | 2 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol/verify` | — | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/punch-challenge` | — | token | — | — | — | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/verify` | — | public | — | — | 1 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/impersonation/end` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| POST | `/api/v1/auth/sso/callback` | — | public | — | — | 3 | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/sso/start` | — | public | — | — | 4 | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/branded-documents` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents` | (dynamic: MODULE_FOR_KIND[input.kind]):c | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| GET | `/api/v1/branded-documents/:id/file` | (dynamic: MODULE_FOR_KIND[row.kind as BrandedKind]):? | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/:id/send` | (dynamic: MODULE_FOR_KIND[row.kind as BrandedKind]):? | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/preview` | (dynamic: MODULE_FOR_KIND[input.kind]):v | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| PATCH | `/api/v1/customer-app/catalogue/canned-jobs/:id` | (dynamic: module):e | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| PATCH | `/api/v1/customer-app/catalogue/parts/:id` | (dynamic: module):e | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/devices/push-token` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/feature-flags` | — | token | — | — | 4 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/notification-preferences` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| DELETE | `/api/v1/org-decisions/:key` | — | token | — | — | 2 | `server/src/routes/org-decisions.ts` |
| PUT | `/api/v1/org-decisions/:key` | (dynamic: def.module):e | token | — | — | 12 | `server/src/routes/org-decisions.ts` |
| GET | `/api/v1/org-settings/effective` | — | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 5 | `server/src/routes/organization.ts` |
| GET | `/api/v1/platform/audit` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/impersonation` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| POST | `/api/v1/platform/impersonation` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| DELETE | `/api/v1/platform/impersonation/:id` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 3 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations/:id` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/activate` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/admin-ip-allowlist/disable` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/registrations` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/platform/registrations/:id` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/registry-check` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/verification/:state` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/portal/customer/claims/:id` | (persona: CUSTOMER):v | token | — | — | 1 | `server/src/routes/insurance-flow.ts` |
| POST | `/api/v1/portal/customer/claims/:id/pay-deductible` | (persona: CUSTOMER):x | token | — | — | 1 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/portal/customer/job-cards/:id/gate-pass` | (persona: CUSTOMER):v | token | — | — | 2 | `server/src/routes/gate-pass.ts` |
| GET | `/api/v1/portal/fleet/approvals` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/approvals/:versionId` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/approvals/:versionId/decision` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/estimates/:id/decision` | (persona: CUSTOMER):e | token | — | — | 1 | `server/src/routes/fleet-portal.ts` |
| GET | `/api/v1/portal/fleet/garages` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/home` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/invoices/:id/disputes` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/overview` | (persona: CUSTOMER):v | token | — | — | 1 | `server/src/routes/fleet-portal.ts` |
| POST | `/api/v1/portal/fleet/payments` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| PUT | `/api/v1/portal/fleet/pickup-code` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/service-requests` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/service-requests` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/service-requests/:id/cancel` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/settings` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| PUT | `/api/v1/portal/fleet/settings` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/statements` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/statements/:id` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/vehicles` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/walk-ins/:jobCardId/decision` | — | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/insurer/claims` | — | token | — | — | 1 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/portal/insurer/claims/:id` | — | token | — | — | 1 | `server/src/routes/insurance-flow.ts` |
| POST | `/api/v1/portal/insurer/claims/:id/decision` | — | token | — | — | 2 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/portal/insurer/claims/:id/photos/:mediaId` | — | token | — | — | 1 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/public/estimates/:token` | — | public | — | — | 7 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/quote` | — | public | — | — | 1 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | public | — | — | 4 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | public | — | — | 4 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 3 | `server/src/routes/public.ts` |
| GET | `/api/v1/public/vehicle-history/:token` | — | public | — | — | 1 | `server/src/routes/public-vehicle-history.ts` |
| GET | `/api/v1/public/waiting-room/:token` | — | public | — | — | 1 | `server/src/routes/public-waiting-room.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 3 | `server/src/routes/security.ts` |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | public | — | — | 2 | `server/src/routes/messaging.ts` |
| POST | `/api/v1/webhooks/payments/moyasar` | — | public | — | — | 3 | `server/src/routes/payments.ts` |
| POST | `/api/v1/workshop/qc/:jobId/photos` | — | token | — | — | 1 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| POST | `/api/v1/workshop/qc/photos/:id/vision-score` | — | token | — | — | 1 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/health` | — | public | — | — | 5 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 3 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
