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

**Status:** GENERATED · **Sources as of:** 2026-10-25 · 64 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/document-expiries` | vehicles:v | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/document-expiries/:id/acknowledge` | vehicles:e | token | — | — | — | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/document-expiry/settings` | vehicles:v | token | — | — | — | `server/src/routes/document-expiry.ts` |
| PUT | `/api/v1/document-expiry/settings` | vehicles:e | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/document-expiry/sweep` | vehicles:e | token | — | — | — | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/drivers` | vehicles:v | token | `drivers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/drivers` | vehicles:c | token | `drivers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/drivers/:id` | vehicles:d | token | `drivers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/:id` | vehicles:v | token | `drivers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/drivers/:id` | vehicles:e | token | `drivers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/drivers/bulk-delete` | vehicles:d | token | `drivers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/drivers/bulk-update` | vehicles:e | token | `drivers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/export` | vehicles:x | token | `drivers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fuel-logs` | vehicles:c | token | — | — | 1 | `server/src/routes/fuel-logs.ts` |
| POST | `/api/v1/fuel-logs/import` | vehicles:c | token | — | — | — | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/fuel-logs/reconciliation` | vehicles:v | token | — | — | 1 | `server/src/routes/fuel-logs.ts` |
| POST | `/api/v1/maintenance-schedules/:id/serviced` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/snooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/unsnooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/remind` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/maintenance-templates` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-templates` | vehicles:c | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| PATCH | `/api/v1/maintenance-templates/:id` | vehicles:e | token | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/vehicle-costs` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-costs.ts` |
| GET | `/api/v1/vehicle-costs/export` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-costs.ts` |
| GET | `/api/v1/vehicle-documents` | vehicles:v | token | — | — | — | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/vehicle-documents` | vehicles:c | token | — | — | — | `server/src/routes/document-expiry.ts` |
| DELETE | `/api/v1/vehicle-documents/:id` | vehicles:d | token | — | — | — | `server/src/routes/document-expiry.ts` |
| PATCH | `/api/v1/vehicle-documents/:id` | vehicles:e | token | — | — | — | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/vehicle-driver-documents` | vehicles:v | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents` | vehicles:c | token | — | — | 2 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify` | vehicles:e | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify-official` | vehicles:e | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| GET | `/api/v1/vehicle-health` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-health.ts` |
| GET | `/api/v1/vehicle-parties` | vehicles:v | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-parties` | vehicles:c | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicle-parties/:id` | vehicles:d | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/:id` | vehicles:v | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicle-parties/:id` | vehicles:e | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-parties/bulk-delete` | vehicles:d | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-parties/bulk-update` | vehicles:e | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/export` | vehicles:x | token | `vehicleParties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles` | vehicles:v | token | `vehicles` | — | 17 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles` | vehicles:c | token | `vehicles` | — | 18 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicles/:id` | vehicles:d | token | `vehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id` | vehicles:v | token | `vehicles` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicles/:id` | vehicles:e | token | `vehicles` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/vehicles/:id/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/:id/maintenance` | vehicles:c | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| PUT | `/api/v1/vehicles/:id/vehicle-type` | vehicles:e | token | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:d | token | `vehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:e | token | `vehicles` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/export` | vehicles:x | token | `vehicles` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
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
| vehicleParties | `/vehicle-parties` | `partyName` | `role`, `startDate`, `createdAt` | `vehicleId`, `role`, `partyType`, `partyId`, `active` | createdAt asc | yes |
| drivers | `/drivers` | `name`, `licenceNumber`, `vehicleLabel`, `vehiclePlate` | `name`, `licenceExpiresOn`, `status`, `createdAt` | `status`, `vehicleId` | name asc | yes |
| vinDecodes | `/vin/decodes` | `vin`, `manufacturer`, `make` | `createdAt`, `vin` | `matched`, `valid`, `checkDigit` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
