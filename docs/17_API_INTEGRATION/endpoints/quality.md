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

**Status:** GENERATED · **Sources as of:** 2026-10-27 · 29 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/quality/calibration/equipment` | quality:v | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/calibration/equipment` | quality:c | token | `calibrationEquipment` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/calibration/equipment/:id` | quality:d | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/equipment/:id` | quality:v | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/calibration/equipment/:id` | quality:e | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/equipment/:id/history` | quality:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/calibration/equipment/bulk-delete` | quality:d | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/calibration/equipment/bulk-update` | quality:e | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/equipment/export` | quality:x | token | `calibrationEquipment` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/records` | quality:v | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/calibration/records` | quality:c | token | `calibrationRecords` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/calibration/records/:id` | quality:d | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/records/:id` | quality:v | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/calibration/records/:id` | quality:e | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/records/:id/history` | quality:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/calibration/records/bulk-delete` | quality:d | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/calibration/records/bulk-update` | quality:e | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/records/export` | quality:x | token | `calibrationRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/calibration/status` | quality:v | token | — | — | 1 | `server/src/routes/compliance-reports.ts` |
| GET | `/api/v1/quality/nonconformities` | quality:v | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/nonconformities` | quality:c | token | `qualityNonconformities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/nonconformities/:id` | quality:d | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/nonconformities/:id` | quality:v | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/nonconformities/:id` | quality:e | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/nonconformities/:id/history` | quality:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/nonconformities/bulk-delete` | quality:d | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/nonconformities/bulk-update` | quality:e | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/nonconformities/export` | quality:x | token | `qualityNonconformities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/summary` | quality:v | token | — | — | 1 | `server/src/routes/compliance-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| qualityNonconformities | `/quality/nonconformities` | `code`, `title`, `jobCardCode`, `raisedByName` | `code`, `title`, `severity`, `actionDueDate`, `status`, `createdAt` | `status`, `severity`, `source` | createdAt desc | yes |
| calibrationEquipment | `/quality/calibration/equipment` | `code`, `name`, `serialNumber`, `manufacturer`, `location` | `code`, `name`, `category`, `status`, `createdAt` | `status`, `category` | code asc | yes |
| calibrationRecords | `/quality/calibration/records` | `equipmentCode`, `performedBy`, `certificateRef` | `calibratedOn`, `equipmentCode`, `result`, `createdAt` | `equipmentId`, `result` | calibratedOn desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
