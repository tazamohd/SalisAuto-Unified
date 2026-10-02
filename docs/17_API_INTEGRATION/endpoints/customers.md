<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — customers

**Status:** GENERATED · **Sources as of:** 2026-10-02 · 56 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer/ltv` | customers:v | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/ltv` | customers:c | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/ltv/:id` | customers:d | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/:id` | customers:v | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/ltv/:id` | customers:e | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/ltv/bulk-delete` | customers:d | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/ltv/bulk-update` | customers:e | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/ltv/export` | customers:x | token | `customerLtv` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles` | customers:v | token | `clientProfiles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles` | customers:c | token | `clientProfiles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/profiles/:id` | customers:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id` | customers:v | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/profiles/:id` | customers:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/profiles/bulk-delete` | customers:d | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/profiles/bulk-update` | customers:e | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/profiles/export` | customers:x | token | `clientProfiles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders` | customers:v | token | `clientReminders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders` | customers:c | token | `clientReminders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reminders/:id` | customers:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id` | customers:v | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reminders/:id` | customers:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reminders/bulk-delete` | customers:d | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reminders/bulk-update` | customers:e | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reminders/export` | customers:x | token | `clientReminders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews` | customers:v | token | `clientReviewChat` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews` | customers:c | token | `clientReviewChat` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer/reviews/:id` | customers:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id` | customers:v | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer/reviews/:id` | customers:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customer/reviews/bulk-delete` | customers:d | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer/reviews/bulk-update` | customers:e | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer/reviews/export` | customers:x | token | `clientReviewChat` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers` | customers:v | token | `customers` | — | 18 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customers` | customers:c | token | `customers` | — | 18 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customers/:id` | customers:d | token | `customers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/:id` | customers:v | token | `customers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customers/:id` | customers:e | token | `customers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/customers/:id/portal-access` | customers:e | token | — | — | — | `server/src/auth/routes.ts` |
| POST | `/api/v1/customers/bulk-delete` | customers:d | token | `customers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customers/bulk-update` | customers:e | token | `customers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/export` | customers:x | token | `customers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets` | customers:v | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fleets` | customers:c | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/fleets/:id` | customers:d | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/:id` | customers:v | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/fleets/:id` | customers:e | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/:id/history` | customers:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/fleets/:id/renew` | customers:e | token | — | — | — | `server/src/routes/fleets.ts` |
| POST | `/api/v1/fleets/bulk-delete` | customers:d | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fleets/bulk-update` | customers:e | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/export` | customers:x | token | `fleets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| customers | `/customers` | `name`, `phone`, `email` | `name`, `phone`, `totalSpentHalalas`, `vehicleCount`, `createdAt` | `type`, `fleetId` | createdAt asc | yes |
| fleets | `/fleets` | `name`, `contactName` | `name`, `vehicleCount`, `contractValueHalalas`, `renewalDate`, `createdAt` | `contractStatus`, `contractType` | createdAt asc | yes |
| clientProfiles | `/customer/profiles` | `fullName`, `email`, `phone`, `customerId` | `fullName`, `customerId`, `vehicleCount`, `createdAt` | `preferredLanguage` | createdAt desc | yes |
| clientReminders | `/customer/reminders` | `title`, `message`, `customerId` | `title`, `reminderDate`, `status`, `channel`, `createdAt` | `status`, `channel` | reminderDate desc | yes |
| clientReviewChat | `/customer/reviews` | `comment`, `customerId`, `repliedBy` | `rating`, `status`, `createdAt` | `status` | createdAt desc | yes |
| customerLtv | `/customer/ltv` | `customerName`, `customerId` | `customerName`, `totalRevenueHalalas`, `visitCount`, `ltvSegment`, `churnRisk`, `createdAt` | `ltvSegment`, `churnRisk` | totalRevenueHalalas desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
