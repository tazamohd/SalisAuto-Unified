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

**Status:** GENERATED · **Sources as of:** 2026-10-24 · 90 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/access-policy` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PATCH | `/api/v1/admin/access-policy` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| GET | `/api/v1/admin/feature-flags` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| DELETE | `/api/v1/admin/feature-flags/:key` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| PUT | `/api/v1/admin/feature-flags/:key` | — | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/admin/user-access-grants` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PUT | `/api/v1/admin/user-access-grants` | — | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| DELETE | `/api/v1/admin/user-access-grants/:id` | — | token | — | — | 2 | `server/src/routes/access-policy.ts` |
| POST | `/api/v1/auth/impersonation/end` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/branded-documents` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| GET | `/api/v1/branded-documents/:id/file` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/:id/send` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/branded-documents/preview` | — | token | — | — | 1 | `server/src/routes/branded-documents.ts` |
| GET | `/api/v1/customer-app/insurance` | — | token | — | — | 3 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/insurance/incidents` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/notification-preferences` | — | token | — | — | 1 | `server/src/routes/customer-notification-preferences.ts` |
| PUT | `/api/v1/customer-app/notification-preferences/:channel/:event` | — | token | — | — | 1 | `server/src/routes/customer-notification-preferences.ts` |
| POST | `/api/v1/customer-app/notification-preferences/marketing-consent` | — | token | — | — | 2 | `server/src/routes/customer-notification-preferences.ts` |
| GET | `/api/v1/customer-app/notifications` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/:id/read` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/read-all` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/privacy-requests` | — | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| POST | `/api/v1/customer-app/privacy-requests` | — | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| POST | `/api/v1/customer-app/privacy-requests/:id/withdraw` | — | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/customer-app/wallet` | — | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/wallet/tokens` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | — | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/devices/push-token` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | — | token | — | — | 3 | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/discount-codes` | — | token | — | — | 1 | `server/src/routes/promotions.ts` |
| GET | `/api/v1/discount-codes/:id/redemptions` | — | token | — | — | 1 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/discount-codes/validate` | — | token | — | — | 1 | `server/src/routes/promotions.ts` |
| GET | `/api/v1/feature-flags` | — | token | — | — | 3 | `server/src/routes/feature-flags.ts` |
| DELETE | `/api/v1/integration-center/:key/credentials` | — | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| PUT | `/api/v1/integration-center/:key/credentials` | — | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| POST | `/api/v1/integration-center/:key/health-check` | — | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| POST | `/api/v1/integration-center/:key/sync` | — | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| PUT | `/api/v1/integration-center/:key/sync` | — | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| POST | `/api/v1/maintenance-schedules/:id/serviced` | — | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/snooze` | — | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/unsnooze` | — | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/notification-preferences` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | — | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/org-settings/effective` | — | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | — | token | — | — | 5 | `server/src/routes/organization.ts` |
| POST | `/api/v1/part-warranties/:id/photos` | — | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| POST | `/api/v1/part-warranty-claims/:id/transition` | — | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/platform/audit` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/impersonation` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| POST | `/api/v1/platform/impersonation` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| DELETE | `/api/v1/platform/impersonation/:id` | — | token | — | — | 1 | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/platform/organizations` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/organizations/:id` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/activate` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/admin-ip-allowlist/disable` | — | token | — | — | 2 | `server/src/routes/platform.ts` |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | token | — | — | 1 | `server/src/routes/platform.ts` |
| GET | `/api/v1/platform/registrations` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/platform/registrations/:id` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/registry-check` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/platform/registrations/:id/verification/:state` | — | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/portal/customer/messages` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/profile` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| PATCH | `/api/v1/portal/customer/profile` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reminders` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/customer/reviews` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/summary` | — | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/supplier/overview` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/documentation` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/parts` | — | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/technician/software` | — | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/public/estimates/:token` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/request-otp` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/sign` | — | public | — | — | 2 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/estimates/:token/verify-otp` | — | public | — | — | 3 | `server/src/routes/public-approval.ts` |
| POST | `/api/v1/public/leads` | — | public | — | — | 3 | `server/src/routes/public.ts` |
| GET | `/api/v1/public/waiting-room/:token` | — | public | — | — | 1 | `server/src/routes/public-waiting-room.ts` |
| GET | `/api/v1/security/admin-ip-allowlist` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| PUT | `/api/v1/security/admin-ip-allowlist` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| POST | `/api/v1/security/admin-ip-allowlist/rules` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| DELETE | `/api/v1/security/admin-ip-allowlist/rules/:id` | — | token | — | — | 1 | `server/src/routes/security.ts` |
| GET | `/api/v1/security/summary` | — | token | — | — | 3 | `server/src/routes/security.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify` | — | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify-official` | — | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/webhooks/messaging/unifonic` | — | token | — | — | 2 | `server/src/routes/messaging.ts` |
| POST | `/api/v1/webhooks/payments/moyasar` | — | token | — | — | 2 | `server/src/routes/payments.ts` |
| GET | `/health` | — | public | — | — | 3 | `server/src/routes/health.ts` |
| GET | `/ready` | — | public | — | — | 1 | `server/src/routes/health.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
