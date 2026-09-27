<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — technicians

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 14 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/predictive/assignment/:jobId` | technicians:v | token | — | — | — | `server/src/routes/predictive.ts` |
| GET | `/api/v1/staff-schedules` | technicians:v | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules` | technicians:c | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/staff-schedules/:id` | technicians:d | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id` | technicians:v | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/staff-schedules/:id` | technicians:e | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/staff-schedules/bulk-delete` | technicians:d | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules/bulk-update` | technicians:e | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/export` | technicians:x | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians` | technicians:v | token | `technicians` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id` | technicians:v | token | `technicians` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/technicians/export` | technicians:x | token | `technicians` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| technicians | `/technicians` | `name`, `specialty` | `name`, `activeJobs`, `rating`, `createdAt` | — | createdAt asc | read-only |
| staffSchedules | `/staff-schedules` | `employeeName`, `roleLabel`, `bay` | `workDate`, `startMinute`, `employeeName`, `createdAt` | `workDate`, `employeeId`, `published` | workDate desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
