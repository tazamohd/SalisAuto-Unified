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

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 49 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/staff-schedules` | technicians:v | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules` | technicians:c | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/staff-schedules/:id` | technicians:d | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id` | technicians:v | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/staff-schedules/:id` | technicians:e | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/staff-schedules/bulk-delete` | technicians:d | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/staff-schedules/bulk-update` | technicians:e | token | `staffSchedules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/staff-schedules/export` | technicians:x | token | `staffSchedules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs` | technicians:v | token | `technicianDocs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/docs` | technicians:c | token | `technicianDocs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/docs/:id` | technicians:d | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/:id` | technicians:v | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/docs/:id` | technicians:e | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/docs/bulk-delete` | technicians:d | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/docs/bulk-update` | technicians:e | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/export` | technicians:x | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts` | technicians:v | token | `technicianParts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/parts` | technicians:c | token | `technicianParts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/parts/:id` | technicians:d | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/:id` | technicians:v | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/parts/:id` | technicians:e | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/parts/bulk-delete` | technicians:d | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/parts/bulk-update` | technicians:e | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/export` | technicians:x | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance` | technicians:v | token | `technicianPerformance` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/performance` | technicians:c | token | `technicianPerformance` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/performance/:id` | technicians:d | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/:id` | technicians:v | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/performance/:id` | technicians:e | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/performance/bulk-delete` | technicians:d | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/performance/bulk-update` | technicians:e | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/export` | technicians:x | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software` | technicians:v | token | `technicianSoftware` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/software` | technicians:c | token | `technicianSoftware` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/software/:id` | technicians:d | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/:id` | technicians:v | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/software/:id` | technicians:e | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/software/bulk-delete` | technicians:d | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/software/bulk-update` | technicians:e | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/export` | technicians:x | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians` | technicians:v | token | `technicians` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id` | technicians:v | token | `technicians` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technicians/:id/history` | technicians:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/technicians/export` | technicians:x | token | `technicians` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| technicians | `/technicians` | `name`, `specialty` | `name`, `activeJobs`, `rating`, `createdAt` | — | createdAt asc | read-only |
| staffSchedules | `/staff-schedules` | `employeeName`, `roleLabel`, `bay` | `workDate`, `startMinute`, `employeeName`, `createdAt` | `workDate`, `employeeId`, `published` | workDate desc | yes |
| technicianPerformance | `/technician/performance` | `technicianName`, `technicianId` | `technicianName`, `period`, `jobsCompleted`, `reworkRate`, `createdAt` | `period` | createdAt desc | yes |
| technicianDocs | `/technician/docs` | `title`, `category`, `technicianId` | `title`, `category`, `status`, `createdAt` | `status`, `category` | createdAt desc | yes |
| technicianParts | `/technician/parts` | `partName`, `partNumber`, `technicianId` | `partName`, `partNumber`, `status`, `createdAt` | `status` | createdAt desc | yes |
| technicianSoftware | `/technician/software` | `toolName`, `category` | `toolName`, `toolVersion`, `licenseStatus`, `deviceCount`, `createdAt` | `licenseStatus`, `category` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
