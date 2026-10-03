<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — quality

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 18 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/quality/control` | quality:v | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/control` | quality:c | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/control/:id` | quality:d | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/:id` | quality:v | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/control/:id` | quality:e | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/:id/history` | quality:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/control/bulk-delete` | quality:d | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/control/bulk-update` | quality:e | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/export` | quality:x | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso` | quality:v | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/iso` | quality:c | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/iso/:id` | quality:d | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/:id` | quality:v | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/iso/:id` | quality:e | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/:id/history` | quality:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/iso/bulk-delete` | quality:d | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/iso/bulk-update` | quality:e | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/export` | quality:x | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| isoQuality | `/quality/iso` | `standardCode`, `title`, `owner` | `standardCode`, `title`, `status`, `category`, `createdAt` | `status`, `category` | createdAt desc | yes |
| qualityControl | `/quality/control` | `inspectionType`, `inspector`, `jobCardId` | `inspectionType`, `inspector`, `status`, `checkedAt`, `createdAt` | `status` | checkedAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
