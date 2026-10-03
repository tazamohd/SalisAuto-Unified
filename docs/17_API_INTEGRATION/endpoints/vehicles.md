<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — vehicles

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 18 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/vehicle-health` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-health.ts` |
| GET | `/api/v1/vehicles` | vehicles:v | token | `vehicles` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles` | vehicles:c | token | `vehicles` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicles/:id` | vehicles:d | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id` | vehicles:v | token | `vehicles` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicles/:id` | vehicles:e | token | `vehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:d | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:e | token | `vehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/export` | vehicles:x | token | `vehicles` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vin/decode` | vehicles:c | token | — | — | 1 | `server/src/routes/vin.ts` |
| GET | `/api/v1/vin/decodes` | vehicles:v | token | `vinDecodes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/:id` | vehicles:v | token | `vinDecodes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vin/decodes/:id/save-to-vehicle` | vehicles:e | token | — | — | 1 | `server/src/routes/vin.ts` |
| GET | `/api/v1/vin/decodes/export` | vehicles:x | token | `vinDecodes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/vin.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| vehicles | `/vehicles` | `plate`, `makeModel`, `ownerName`, `vin` | `plate`, `makeModel`, `mileageKm`, `status`, `createdAt` | `status`, `customerId` | createdAt asc | yes |
| vinDecodes | `/vin/decodes` | `vin`, `manufacturer`, `make` | `createdAt`, `vin` | `matched`, `valid`, `checkDigit` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
