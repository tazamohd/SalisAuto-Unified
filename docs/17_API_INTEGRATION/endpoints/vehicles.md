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

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 60 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/loaners/loans` | vehicles:v | token | `loanerLoans` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/loans` | vehicles:c | token | `loanerLoans` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/loaners/loans/:id` | vehicles:d | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/loans/:id` | vehicles:v | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/loaners/loans/:id` | vehicles:e | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/loans/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/loaners/loans/bulk-delete` | vehicles:d | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/loans/bulk-update` | vehicles:e | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/loans/export` | vehicles:x | token | `loanerLoans` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/status` | vehicles:v | token | — | — | 1 | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/loaners/vehicles` | vehicles:v | token | `loanerVehicles` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/vehicles` | vehicles:c | token | `loanerVehicles` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/loaners/vehicles/:id` | vehicles:d | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/vehicles/:id` | vehicles:v | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/loaners/vehicles/:id` | vehicles:e | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/vehicles/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/loaners/vehicles/bulk-delete` | vehicles:d | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/vehicles/bulk-update` | vehicles:e | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaners/vehicles/export` | vehicles:x | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/predictive/maintenance` | vehicles:v | token | — | — | 2 | `server/src/routes/predictive.ts` |
| GET | `/api/v1/tires/readings` | vehicles:v | token | `tireTreadReadings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tires/readings` | vehicles:c | token | `tireTreadReadings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tires/readings/:id` | vehicles:d | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/readings/:id` | vehicles:v | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tires/readings/:id` | vehicles:e | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/readings/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/tires/readings/bulk-delete` | vehicles:d | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tires/readings/bulk-update` | vehicles:e | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/readings/export` | vehicles:x | token | `tireTreadReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/records` | vehicles:v | token | `tireRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tires/records` | vehicles:c | token | `tireRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tires/records/:id` | vehicles:d | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/records/:id` | vehicles:v | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tires/records/:id` | vehicles:e | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/records/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/tires/records/bulk-delete` | vehicles:d | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tires/records/bulk-update` | vehicles:e | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/records/export` | vehicles:x | token | `tireRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tires/status` | vehicles:v | token | — | — | 1 | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/vehicle-health` | vehicles:v | token | — | — | 1 | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/vehicle-lookup/vin` | vehicles:v | token | — | — | — | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/vehicle-storage/records` | vehicles:v | token | `vehicleStorageRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-storage/records` | vehicles:c | token | `vehicleStorageRecords` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicle-storage/records/:id` | vehicles:d | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-storage/records/:id` | vehicles:v | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicle-storage/records/:id` | vehicles:e | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-storage/records/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-storage/records/bulk-delete` | vehicles:d | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-storage/records/bulk-update` | vehicles:e | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-storage/records/export` | vehicles:x | token | `vehicleStorageRecords` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-storage/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/mobility-reports.ts` |
| GET | `/api/v1/vehicles` | vehicles:v | token | `vehicles` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles` | vehicles:c | token | `vehicles` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicles/:id` | vehicles:d | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id` | vehicles:v | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicles/:id` | vehicles:e | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:d | token | `vehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:e | token | `vehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/export` | vehicles:x | token | `vehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| vehicles | `/vehicles` | `plate`, `makeModel`, `ownerName`, `vin` | `plate`, `makeModel`, `mileageKm`, `status`, `createdAt` | `status`, `customerId` | createdAt asc | yes |
| loanerVehicles | `/loaners/vehicles` | `code`, `plate`, `makeModel`, `vin` | `code`, `plate`, `makeModel`, `status`, `createdAt` | `status` | plate asc | yes |
| loanerLoans | `/loaners/loans` | `code`, `loanerPlate`, `customerName`, `jobCardCode` | `code`, `status`, `dueBackOn`, `outAt`, `createdAt` | `status`, `loanerVehicleId`, `customerId` | createdAt desc | yes |
| vehicleStorage | `/vehicle-storage/records` | `code`, `plate`, `vehicleLabel`, `ownerName`, `slotCode` | `code`, `plate`, `storedOn`, `releasedOn`, `status`, `createdAt` | `status`, `reason`, `vehicleId` | storedOn asc | yes |
| tireRecords | `/tires/records` | `plate`, `brand`, `size`, `dotCode` | `plate`, `position`, `brand`, `fittedOn`, `status`, `createdAt` | `status`, `position`, `vehicleId` | createdAt desc | yes |
| tireTreadReadings | `/tires/readings` | `measuredByName` | `measuredOn`, `depthTenthsMm`, `createdAt` | `tireId` | measuredOn desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
