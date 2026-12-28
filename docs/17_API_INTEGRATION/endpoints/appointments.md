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

**Status:** GENERATED · **Sources as of:** 2026-12-28 · 39 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/recommend/schedule` | appointments:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/appointment-reminders` | appointments:v | token | — | — | 2 | `server/src/routes/appointment-reminders.ts` |
| POST | `/api/v1/appointment-reminders/:id/send` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-reminders.ts` |
| GET | `/api/v1/appointment-series` | appointments:? | token | `appointmentSeries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointment-series` | appointments:c | token | — | — | 6 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/:id` | appointments:? | token | `appointmentSeries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointment-series/:id/end` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/:id/history` | appointments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/appointment-series/:id/occurrences` | appointments:v | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| POST | `/api/v1/appointment-series/:id/occurrences/cancel` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| POST | `/api/v1/appointment-series/:id/occurrences/skip` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/export` | appointments:? | token | `appointmentSeries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments` | appointments:? | token | `appointments` | — | 26 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments` | appointments:? | token | `appointments` | — | 31 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/appointments/:id` | appointments:? | token | `appointments` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/:id` | appointments:? | token | `appointments` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/appointments/:id` | appointments:? | token | `appointments` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments/:id/arrive` | appointments:c | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/appointments/:id/history` | appointments:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/appointments/:id/reminders` | appointments:c | token | — | — | 1 | `server/src/routes/appointment-reminders.ts` |
| POST | `/api/v1/appointments/bulk-delete` | appointments:? | token | `appointments` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments/bulk-update` | appointments:? | token | `appointments` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/counts` | appointments:v | token | — | — | 14 | `server/src/routes/appointment-list.ts` |
| GET | `/api/v1/appointments/export` | appointments:? | token | `appointments` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reception/queue` | appointments:v | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/reception/queue` | appointments:c | token | — | — | 3 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/reception/queue/:id/transition` | appointments:e | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/service-catalog` | appointments:? | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-catalog` | appointments:? | token | `services` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/service-catalog/:id` | appointments:? | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-catalog/:id` | appointments:? | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/service-catalog/:id` | appointments:? | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-catalog/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/service-catalog/bulk-delete` | appointments:? | token | `services` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-catalog/bulk-update` | appointments:? | token | `services` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-catalog/export` | appointments:? | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/waiting-room/displays` | appointments:v | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/waiting-room/displays` | appointments:e | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/waiting-room/displays/:id/revoke` | appointments:e | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| appointments | `/appointments` | `number`, `customerName`, `vehicleLabel`, `plate`, `serviceLabel`, `technicianName` | `scheduledDate`, `startMinute`, `bay`, `status`, `createdAt` | `status`, `bay`, `scheduledDate`, `technicianId` | scheduledDate asc | yes |
| serviceCatalog | `/service-catalog` | `label`, `labelAr` | `label`, `createdAt` | — | createdAt asc | yes |
| appointmentSeries | `/appointment-series` | `customerName`, `vehicleLabel`, `plate`, `serviceLabel`, `technicianName` | `scheduledDate`, `endDate`, `status`, `createdAt` | `status`, `frequency`, `bay`, `technicianId` | scheduledDate asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
