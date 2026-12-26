<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — portalcustomer

**Status:** GENERATED · **Sources as of:** 2026-12-26 · 38 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/booking` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-booking.ts` |
| GET | `/api/v1/customer-app/booking/slots` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-booking.ts` |
| POST | `/api/v1/customer-app/bookings` | portalcustomer:v | token | — | — | 2 | `server/src/routes/customer-booking.ts` |
| GET | `/api/v1/customer-app/card-payments` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-payments.ts` |
| POST | `/api/v1/customer-app/card-payments/:id/cancel` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-payments.ts` |
| POST | `/api/v1/customer-app/card-payments/:id/confirm` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-payments.ts` |
| POST | `/api/v1/customer-app/erasure-requests` | portalcustomer:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/customer-app/insurance` | portalcustomer:v | token | — | — | 4 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/insurance/incidents` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/invoices/:id/card-payment` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-payments.ts` |
| GET | `/api/v1/customer-app/loans` | portalcustomer:v | token | — | — | 5 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/marketplace` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/notification-preferences` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-notification-preferences.ts` |
| PUT | `/api/v1/customer-app/notification-preferences/:channel/:event` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-notification-preferences.ts` |
| POST | `/api/v1/customer-app/notification-preferences/marketing-consent` | portalcustomer:v | token | — | — | 2 | `server/src/routes/customer-notification-preferences.ts` |
| GET | `/api/v1/customer-app/notifications` | portalcustomer:v | token | — | — | 3 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/:id/read` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/notifications/read-all` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/privacy-requests` | portalcustomer:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| POST | `/api/v1/customer-app/privacy-requests` | portalcustomer:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| POST | `/api/v1/customer-app/privacy-requests/:id/withdraw` | portalcustomer:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/customer-app/wallet` | portalcustomer:v | token | — | — | 3 | `server/src/routes/customer-app.ts` |
| POST | `/api/v1/customer-app/wallet/tokens` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-app/work` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-work.ts` |
| GET | `/api/v1/customer-app/work/:id` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-work.ts` |
| POST | `/api/v1/customer-app/work/:id/approval-link` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-work.ts` |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/customer/messages` | portalcustomer:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/customer/messages` | portalcustomer:c | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/profile` | portalcustomer:v | token | — | — | 2 | `server/src/routes/portal.ts` |
| PATCH | `/api/v1/portal/customer/profile` | portalcustomer:e | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reminders` | portalcustomer:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/reviews` | portalcustomer:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/portal/customer/reviews` | portalcustomer:c | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/customer/summary` | portalcustomer:v | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
