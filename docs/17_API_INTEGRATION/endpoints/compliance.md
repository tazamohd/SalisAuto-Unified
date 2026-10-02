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

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 36 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/compliance/environmental` | compliance:v | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/environmental` | compliance:c | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/environmental/:id` | compliance:d | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/:id` | compliance:v | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/environmental/:id` | compliance:e | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/environmental/bulk-delete` | compliance:d | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/environmental/bulk-update` | compliance:e | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/export` | compliance:x | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration` | compliance:v | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/equipment-calibration` | compliance:c | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/equipment-calibration/:id` | compliance:d | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/:id` | compliance:v | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/equipment-calibration/:id` | compliance:e | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/equipment-calibration/bulk-delete` | compliance:d | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/equipment-calibration/bulk-update` | compliance:e | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/export` | compliance:x | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management` | compliance:v | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/management` | compliance:c | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/management/:id` | compliance:d | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/:id` | compliance:v | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/management/:id` | compliance:e | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/management/bulk-delete` | compliance:d | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/management/bulk-update` | compliance:e | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/export` | compliance:x | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents` | compliance:v | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/safety-incidents` | compliance:c | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/safety-incidents/:id` | compliance:d | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/:id` | compliance:v | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/safety-incidents/:id` | compliance:e | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/:id/history` | compliance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/safety-incidents/bulk-delete` | compliance:d | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/safety-incidents/bulk-update` | compliance:e | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/export` | compliance:x | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| complianceManagement | `/compliance/management` | `regulation`, `requirement`, `owner` | `regulation`, `category`, `status`, `dueDate`, `createdAt` | `status`, `category` | createdAt desc | yes |
| environmentalCompliance | `/compliance/environmental` | `regulation`, `metric`, `category` | `regulation`, `category`, `status`, `lastInspection`, `createdAt` | `status`, `category` | createdAt desc | yes |
| equipmentCalibration | `/compliance/equipment-calibration` | `equipmentName`, `equipmentCode`, `calibratedBy` | `equipmentName`, `equipmentCode`, `status`, `nextCalibration`, `createdAt` | `status` | createdAt desc | yes |
| safetyIncidents | `/compliance/safety-incidents` | `location`, `reportedBy`, `description` | `incidentDate`, `location`, `incidentType`, `severity`, `status`, `createdAt` | `incidentType`, `severity`, `status` | incidentDate desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
