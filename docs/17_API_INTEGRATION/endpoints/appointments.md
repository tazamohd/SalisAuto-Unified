<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — appointments

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 41 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/appointments` | appointments:v | token | `appointments` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments` | appointments:c | token | `appointments` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/appointments/:id` | appointments:d | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/:id` | appointments:v | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/appointments/:id` | appointments:e | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/appointments/:id/reminders` | — | token | — | — | — | `server/src/routes/workshop-ops.ts` |
| POST | `/api/v1/appointments/bulk-delete` | appointments:d | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments/bulk-update` | appointments:e | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/export` | appointments:x | token | `appointments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/reminders` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/predictive/scheduling` | appointments:v | token | — | — | — | `server/src/routes/predictive.ts` |
| GET | `/api/v1/towing/providers` | appointments:v | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers` | appointments:c | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/providers/:id` | appointments:d | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id` | appointments:v | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/providers/:id` | appointments:e | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/providers/bulk-delete` | appointments:d | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers/bulk-update` | appointments:e | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/export` | appointments:x | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests` | appointments:v | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests` | appointments:c | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/requests/:id` | appointments:d | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id` | appointments:v | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/requests/:id` | appointments:e | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/requests/bulk-delete` | appointments:d | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests/bulk-update` | appointments:e | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/export` | appointments:x | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/summary` | appointments:v | token | — | — | 1 | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/workshop/bays` | appointments:v | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop/bays` | appointments:c | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/workshop/bays/:id` | appointments:d | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/bays/:id` | appointments:v | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/workshop/bays/:id` | appointments:e | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/bays/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/workshop/bays/board` | — | token | — | — | 1 | `server/src/routes/workshop-ops.ts` |
| POST | `/api/v1/workshop/bays/bulk-delete` | appointments:d | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop/bays/bulk-update` | appointments:e | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/bays/export` | appointments:x | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| appointments | `/appointments` | `customerName`, `vehicleLabel`, `plate`, `serviceLabel`, `technicianName` | `scheduledDate`, `startMinute`, `bay`, `status`, `createdAt` | `status`, `bay`, `scheduledDate`, `technicianId` | startMinute asc | yes |
| towProviders | `/towing/providers` | `name`, `phone`, `serviceArea` | `name`, `active`, `createdAt` | `active` | name asc | yes |
| towRequests | `/towing/requests` | `code`, `customerName`, `vehicleLabel`, `plate`, `pickupLocation`, `providerName`, `providerRef` | `code`, `status`, `createdAt`, `deliveredAt` | `status`, `providerId`, `destinationBranchId` | createdAt desc | yes |
| serviceBays | `/workshop/bays` | `code`, `name` | `code`, `status`, `createdAt` | `status` | code asc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
