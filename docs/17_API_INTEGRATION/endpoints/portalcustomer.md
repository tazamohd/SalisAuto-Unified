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

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 31 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/marketplace` | portalcustomer:v | token | — | — | 1 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer/profiles` | portalcustomer:v | token | `clientProfiles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles` | portalcustomer:c | token | `clientProfiles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/profiles/:id` | portalcustomer:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id` | portalcustomer:v | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/profiles/:id` | portalcustomer:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id/history` | portalcustomer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/profiles/bulk-delete` | portalcustomer:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles/bulk-update` | portalcustomer:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/export` | portalcustomer:x | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders` | portalcustomer:v | token | `clientReminders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders` | portalcustomer:c | token | `clientReminders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reminders/:id` | portalcustomer:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id` | portalcustomer:v | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reminders/:id` | portalcustomer:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id/history` | portalcustomer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reminders/bulk-delete` | portalcustomer:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders/bulk-update` | portalcustomer:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/export` | portalcustomer:x | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews` | portalcustomer:v | token | `clientReviewChat` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews` | portalcustomer:c | token | `clientReviewChat` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reviews/:id` | portalcustomer:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id` | portalcustomer:v | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reviews/:id` | portalcustomer:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id/history` | portalcustomer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reviews/bulk-delete` | portalcustomer:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews/bulk-update` | portalcustomer:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/export` | portalcustomer:x | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| clientProfiles | `/customer/profiles` | `fullName`, `email`, `phone`, `customerId` | `fullName`, `customerId`, `vehicleCount`, `createdAt` | `preferredLanguage` | createdAt desc | yes |
| clientReminders | `/customer/reminders` | `title`, `message`, `customerId` | `title`, `reminderDate`, `status`, `channel`, `createdAt` | `status`, `channel` | reminderDate desc | yes |
| clientReviewChat | `/customer/reviews` | `comment`, `customerId`, `repliedBy` | `rating`, `status`, `createdAt` | `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
