<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — workshop

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 36 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/technician/docs` | workshop:v | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/docs` | workshop:c | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/docs/:id` | workshop:d | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/:id` | workshop:v | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/docs/:id` | workshop:e | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/:id/history` | workshop:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/docs/bulk-delete` | workshop:d | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/docs/bulk-update` | workshop:e | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/docs/export` | workshop:x | token | `technicianDocs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts` | workshop:v | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/parts` | workshop:c | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/parts/:id` | workshop:d | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/:id` | workshop:v | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/parts/:id` | workshop:e | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/:id/history` | workshop:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/parts/bulk-delete` | workshop:d | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/parts/bulk-update` | workshop:e | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/parts/export` | workshop:x | token | `technicianParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance` | workshop:v | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/performance` | workshop:c | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/performance/:id` | workshop:d | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/:id` | workshop:v | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/performance/:id` | workshop:e | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/:id/history` | workshop:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/performance/bulk-delete` | workshop:d | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/performance/bulk-update` | workshop:e | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/performance/export` | workshop:x | token | `technicianPerformance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software` | workshop:v | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/software` | workshop:c | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/technician/software/:id` | workshop:d | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/:id` | workshop:v | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/technician/software/:id` | workshop:e | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/:id/history` | workshop:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/technician/software/bulk-delete` | workshop:d | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/technician/software/bulk-update` | workshop:e | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/technician/software/export` | workshop:x | token | `technicianSoftware` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| technicianPerformance | `/technician/performance` | `technicianName`, `technicianId` | `technicianName`, `period`, `jobsCompleted`, `reworkRate`, `createdAt` | `period` | createdAt desc | yes |
| technicianDocs | `/technician/docs` | `title`, `category`, `technicianId` | `title`, `category`, `status`, `createdAt` | `status`, `category` | createdAt desc | yes |
| technicianParts | `/technician/parts` | `partName`, `partNumber`, `technicianId` | `partName`, `partNumber`, `status`, `createdAt` | `status` | createdAt desc | yes |
| technicianSoftware | `/technician/software` | `toolName`, `category` | `toolName`, `toolVersion`, `licenseStatus`, `deviceCount`, `createdAt` | `licenseStatus`, `category` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
