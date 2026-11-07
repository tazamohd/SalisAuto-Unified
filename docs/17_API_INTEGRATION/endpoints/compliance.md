<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — compliance

**Status:** GENERATED · **Sources as of:** 2026-10-27 · 25 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/compliance/obligations` | compliance:v | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/obligations` | compliance:c | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/obligations/:id` | compliance:d | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/obligations/:id` | compliance:v | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/obligations/:id` | compliance:e | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/obligations/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/obligations/bulk-delete` | compliance:d | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/obligations/bulk-update` | compliance:e | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/obligations/export` | compliance:x | token | `complianceObligations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/summary` | compliance:v | token | — | — | 1 | `server/src/routes/compliance-reports.ts` |
| GET | `/api/v1/environment/waste-disposals` | compliance:v | token | `wasteDisposals` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/environment/waste-disposals` | compliance:c | token | `wasteDisposals` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/environment/waste-disposals/:id` | compliance:d | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/environment/waste-disposals/:id` | compliance:v | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/environment/waste-disposals/:id` | compliance:e | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/environment/waste-disposals/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/environment/waste-disposals/bulk-delete` | compliance:d | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/environment/waste-disposals/bulk-update` | compliance:e | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/environment/waste-disposals/export` | compliance:x | token | `wasteDisposals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/pdpl/consent-records` | compliance:c | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/pdpl/consent-register` | compliance:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/pdpl/requests` | compliance:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| PATCH | `/api/v1/pdpl/requests/:id` | compliance:e | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| GET | `/api/v1/pdpl/settings` | compliance:v | token | — | — | 1 | `server/src/routes/pdpl.ts` |
| PATCH | `/api/v1/pdpl/settings` | compliance:c | token | — | — | 1 | `server/src/routes/pdpl.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| complianceObligations | `/compliance/obligations` | `code`, `title`, `regulator`, `reference`, `ownerName` | `code`, `title`, `regulator`, `dueDate`, `status`, `createdAt` | `status`, `category` | createdAt desc | yes |
| wasteDisposals | `/environment/waste-disposals` | `code`, `carrierName`, `manifestRef` | `code`, `wasteType`, `collectedOn`, `status`, `costHalalas`, `createdAt` | `status`, `wasteType`, `method`, `unit` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
