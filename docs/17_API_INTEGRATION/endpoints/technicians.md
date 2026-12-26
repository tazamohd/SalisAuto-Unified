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

**Status:** GENERATED · **Sources as of:** 2026-12-26 · 33 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/reports/technician-kpis/day-lengths` | technicians:v | token | — | — | 1 | `server/src/routes/technician-kpis.ts` |
| GET | `/api/v1/rotation` | technicians:v | token | — | — | 1 | `server/src/routes/rotation.ts` |
| POST | `/api/v1/rotation-assignments` | technicians:c | token | — | — | 1 | `server/src/routes/rotation.ts` |
| DELETE | `/api/v1/rotation-assignments/:id` | technicians:d | token | — | — | 1 | `server/src/routes/rotation.ts` |
| PATCH | `/api/v1/rotation-assignments/:id` | technicians:e | token | — | — | 1 | `server/src/routes/rotation.ts` |
| POST | `/api/v1/rotation-patterns` | technicians:c | token | — | — | 1 | `server/src/routes/rotation.ts` |
| DELETE | `/api/v1/rotation-patterns/:id` | technicians:d | token | — | — | 1 | `server/src/routes/rotation.ts` |
| PATCH | `/api/v1/rotation-patterns/:id` | technicians:e | token | — | — | 1 | `server/src/routes/rotation.ts` |
| POST | `/api/v1/rotation/generate` | technicians:c | token | — | — | 1 | `server/src/routes/rotation.ts` |
| POST | `/api/v1/rotation/preview` | technicians:c | token | — | — | 1 | `server/src/routes/rotation.ts` |
| POST | `/api/v1/shift-templates` | technicians:c | token | — | — | 1 | `server/src/routes/rotation.ts` |
| DELETE | `/api/v1/shift-templates/:id` | technicians:d | token | — | — | 1 | `server/src/routes/rotation.ts` |
| PATCH | `/api/v1/shift-templates/:id` | technicians:e | token | — | — | 1 | `server/src/routes/rotation.ts` |
| GET | `/api/v1/staff-schedules` | technicians:? | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules` | technicians:? | token | `staffSchedules` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/staff-schedules/:id` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/staff-schedules/:id` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id/history` | technicians:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/staff-schedules/bulk-delete` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules/bulk-update` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/export` | technicians:? | token | `staffSchedules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians` | technicians:? | token | `technicians` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technicians` | technicians:? | token | `technicians` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technicians/:id` | technicians:? | token | `technicians` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id` | technicians:? | token | `technicians` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technicians/:id` | technicians:? | token | `technicians` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id/history` | technicians:v | token | — | — | 1 | `server/src/routes/history.ts` |
| PUT | `/api/v1/technicians/:id/skills` | technicians:e | token | — | — | 1 | `server/src/routes/technician-skills.ts` |
| POST | `/api/v1/technicians/bulk-delete` | technicians:? | token | `technicians` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technicians/bulk-update` | technicians:? | token | `technicians` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/export` | technicians:? | token | `technicians` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/technicians/board` | technicians:v | token | — | — | 1 | `server/src/routes/workshop-ops/technician-board.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| technicians | `/technicians` | `name`, `specialty` | `name`, `rating`, `createdAt` | — | createdAt asc | yes |
| staffSchedules | `/staff-schedules` | `employeeName`, `roleLabel`, `bay` | `workDate`, `startMinute`, `employeeName`, `createdAt` | `workDate`, `employeeId`, `published` | workDate desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
