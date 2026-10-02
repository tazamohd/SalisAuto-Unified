<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — customer

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 36 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer/ltv` | customer:v | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/ltv` | customer:c | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/ltv/:id` | customer:d | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/:id` | customer:v | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/ltv/:id` | customer:e | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/:id/history` | customer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/ltv/bulk-delete` | customer:d | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/ltv/bulk-update` | customer:e | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/export` | customer:x | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles` | customer:v | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles` | customer:c | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/profiles/:id` | customer:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id` | customer:v | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/profiles/:id` | customer:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id/history` | customer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/profiles/bulk-delete` | customer:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles/bulk-update` | customer:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/export` | customer:x | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders` | customer:v | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders` | customer:c | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reminders/:id` | customer:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id` | customer:v | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reminders/:id` | customer:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id/history` | customer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reminders/bulk-delete` | customer:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders/bulk-update` | customer:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/export` | customer:x | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews` | customer:v | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews` | customer:c | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reviews/:id` | customer:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id` | customer:v | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reviews/:id` | customer:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id/history` | customer:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reviews/bulk-delete` | customer:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews/bulk-update` | customer:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/export` | customer:x | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| clientProfiles | `/customer/profiles` | `fullName`, `email`, `phone`, `customerId` | `fullName`, `customerId`, `vehicleCount`, `createdAt` | `preferredLanguage` | createdAt desc | yes |
| clientReminders | `/customer/reminders` | `title`, `message`, `customerId` | `title`, `reminderDate`, `status`, `channel`, `createdAt` | `status`, `channel` | reminderDate desc | yes |
| clientReviewChat | `/customer/reviews` | `comment`, `customerId`, `repliedBy` | `rating`, `status`, `createdAt` | `status` | createdAt desc | yes |
| customerLtv | `/customer/ltv` | `customerName`, `customerId` | `customerName`, `totalRevenueHalalas`, `visitCount`, `ltvSegment`, `churnRisk`, `createdAt` | `ltvSegment`, `churnRisk` | totalRevenueHalalas desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
