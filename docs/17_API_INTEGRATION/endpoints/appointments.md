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

**Status:** GENERATED · **Sources as of:** 2026-10-25 · 29 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/recommend/schedule` | appointments:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/appointment-reminders` | appointments:v | token | — | — | 1 | `server/src/routes/appointment-reminders.ts` |
| POST | `/api/v1/appointment-reminders/:id/send` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-reminders.ts` |
| GET | `/api/v1/appointment-series` | appointments:v | token | `appointmentSeries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointment-series` | appointments:c | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/:id` | appointments:v | token | `appointmentSeries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointment-series/:id/end` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/:id/history` | appointments:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/appointment-series/:id/occurrences` | appointments:v | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| POST | `/api/v1/appointment-series/:id/occurrences/cancel` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| POST | `/api/v1/appointment-series/:id/occurrences/skip` | appointments:e | token | — | — | 1 | `server/src/routes/appointment-series.ts` |
| GET | `/api/v1/appointment-series/export` | appointments:x | token | `appointmentSeries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments` | appointments:v | token | `appointments` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments` | appointments:c | token | `appointments` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/appointments/:id` | appointments:d | token | `appointments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/:id` | appointments:v | token | `appointments` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/appointments/:id` | appointments:e | token | `appointments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments/:id/arrive` | appointments:c | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/appointments/:id/history` | appointments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/appointments/:id/reminders` | appointments:c | token | — | — | 1 | `server/src/routes/appointment-reminders.ts` |
| POST | `/api/v1/appointments/bulk-delete` | appointments:d | token | `appointments` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/appointments/bulk-update` | appointments:e | token | `appointments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/appointments/export` | appointments:x | token | `appointments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reception/queue` | appointments:v | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/reception/queue` | appointments:c | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/reception/queue/:id/transition` | appointments:e | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/waiting-room/displays` | appointments:v | token | — | — | — | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/waiting-room/displays` | appointments:e | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/waiting-room/displays/:id/revoke` | appointments:e | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| appointments | `/appointments` | `customerName`, `vehicleLabel`, `plate`, `serviceLabel`, `technicianName` | `scheduledDate`, `startMinute`, `bay`, `status`, `createdAt` | `status`, `bay`, `scheduledDate`, `technicianId` | startMinute asc | yes |
| appointmentSeries | `/appointment-series` | `customerName`, `vehicleLabel`, `plate`, `serviceLabel`, `technicianName` | `scheduledDate`, `endDate`, `status`, `createdAt` | `status`, `frequency`, `bay`, `technicianId` | scheduledDate asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
