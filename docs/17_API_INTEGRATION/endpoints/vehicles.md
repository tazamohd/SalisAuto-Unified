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

**Status:** GENERATED · **Sources as of:** 2026-10-26 · 135 endpoints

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
| GET | `/api/v1/fuel-logs` | vehicles:v | token | `fuelLogs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs` | vehicles:v | token | `fuelLogs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fuel-logs` | vehicles:c | token | — | — | 1 | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/fuel-logs/:id` | vehicles:v | token | `fuelLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs/:id` | vehicles:v | token | `fuelLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/fuel-logs/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/fuel-logs/export` | vehicles:x | token | `fuelLogs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs/export` | vehicles:x | token | `fuelLogs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fuel-logs/import` | vehicles:c | token | — | — | — | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/fuel-logs/reconciliation` | vehicles:v | token | — | — | 1 | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/loaner-agreements` | vehicles:v | token | `loanerAgreements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-agreements/:id` | vehicles:v | token | `loanerAgreements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-agreements/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/loaner-agreements/export` | vehicles:x | token | `loanerAgreements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles` | vehicles:v | token | `loanerVehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaner-vehicles` | vehicles:c | token | `loanerVehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/loaner-vehicles/:id` | vehicles:d | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/:id` | vehicles:v | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/loaner-vehicles/:id` | vehicles:e | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/loaner-vehicles/bulk-delete` | vehicles:d | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaner-vehicles/bulk-update` | vehicles:e | token | `loanerVehicles` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/export` | vehicles:x | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/agreements` | vehicles:c | token | — | — | 1 | `server/src/routes/workshop-ops/loaners.ts` |
| POST | `/api/v1/loaners/agreements/:id/return` | vehicles:e | token | — | — | 1 | `server/src/routes/workshop-ops/loaners.ts` |
| GET | `/api/v1/loaners/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/loaners.ts` |
| POST | `/api/v1/maintenance-schedules/:id/serviced` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/snooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/unsnooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/remind` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/maintenance-templates` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-templates` | vehicles:c | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| PATCH | `/api/v1/maintenance-templates/:id` | vehicles:e | token | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/odometer-readings` | vehicles:v | token | `odometerReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/odometer-readings/:id` | vehicles:v | token | `odometerReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/odometer-readings/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/odometer-readings/export` | vehicles:x | token | `odometerReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots` | vehicles:v | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/storage-slots` | vehicles:c | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/storage-slots/:id` | vehicles:d | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/:id` | vehicles:v | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/storage-slots/:id` | vehicles:e | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/storage-slots/bulk-delete` | vehicles:d | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/storage-slots/bulk-update` | vehicles:e | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/export` | vehicles:x | token | `storageSlots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items` | vehicles:v | token | `storedItems` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items/:id` | vehicles:v | token | `storedItems` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/stored-items/export` | vehicles:x | token | `storedItems` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements` | vehicles:v | token | `tyreMeasurements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements/:id` | vehicles:v | token | `tyreMeasurements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/tyre-measurements/export` | vehicles:x | token | `tyreMeasurements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets` | vehicles:v | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyre-sets` | vehicles:c | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tyre-sets/:id` | vehicles:d | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/:id` | vehicles:v | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tyre-sets/:id` | vehicles:e | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/tyre-sets/bulk-delete` | vehicles:d | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyre-sets/bulk-update` | vehicles:e | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/export` | vehicles:x | token | `tyreSets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres` | vehicles:v | token | `tyres` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyres` | vehicles:c | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tyres/:id` | vehicles:d | token | `tyres` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/:id` | vehicles:v | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tyres/:id` | vehicles:e | token | `tyres` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/:id/history` | vehicles:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/tyres/:id/measurements` | — | token | — | — | 1 | `server/src/routes/workshop-ops/tyres.ts` |
| POST | `/api/v1/tyres/bulk-delete` | vehicles:d | token | `tyres` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyres/bulk-update` | vehicles:e | token | `tyres` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/export` | vehicles:x | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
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
| POST | `/api/v1/vehicle-storage/items` | vehicles:c | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| POST | `/api/v1/vehicle-storage/items/:id/release` | vehicles:e | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| GET | `/api/v1/vehicle-storage/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| GET | `/api/v1/vehicles` | vehicles:v | token | `vehicles` | — | 17 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles` | vehicles:c | token | `vehicles` | — | 18 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicles/:id` | vehicles:d | token | `vehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id` | vehicles:v | token | `vehicles` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicles/:id` | vehicles:e | token | `vehicles` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/vehicles/:id/history-shares` | vehicles:v | token | — | — | — | `server/src/routes/vehicle-history-shares.ts` |
| POST | `/api/v1/vehicles/:id/history-shares` | vehicles:e | token | — | — | — | `server/src/routes/vehicle-history-shares.ts` |
| POST | `/api/v1/vehicles/:id/history-shares/:shareId/revoke` | vehicles:e | token | — | — | — | `server/src/routes/vehicle-history-shares.ts` |
| GET | `/api/v1/vehicles/:id/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/:id/maintenance` | vehicles:c | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| PUT | `/api/v1/vehicles/:id/vehicle-type` | vehicles:e | token | — | — | — | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:d | token | `vehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:e | token | `vehicles` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/export` | vehicles:x | token | `vehicles` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/tyres/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/tyres.ts` |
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
| fuelLogs | `/fuel-logs` | `station`, `driverName`, `vehicleLabel` | `filledAt`, `litres`, `totalHalalas`, `odometerKm`, `createdAt` | `vehicleId`, `driverId`, `station` | filledAt desc | read-only |
| tyreSets | `/tyre-sets` | `label`, `vehicleLabel` | `label`, `createdAt`, `status` | `status`, `season`, `vehicleId` | createdAt desc | yes |
| tyres | `/tyres` | `brand`, `size`, `dotCode` | `position`, `createdAt`, `latestTreadTenthsMm` | `tyreSetId`, `vehicleId`, `position` | createdAt asc | yes |
| tyreMeasurements | `/tyre-measurements` | `note` | `measuredAt` | `tyreId`, `tyreSetId` | measuredAt desc | read-only |
| storageSlots | `/storage-slots` | `code`, `name` | `code`, `name`, `status`, `createdAt` | `status`, `kind` | code asc | yes |
| storedItems | `/stored-items` | `label` | `checkedInAt`, `checkedOutAt`, `status` | `status`, `slotId`, `kind`, `vehicleId`, `tyreSetId` | checkedInAt desc | read-only |
| loanerVehicles | `/loaner-vehicles` | `plate`, `makeModel`, `vin` | `plate`, `makeModel`, `status`, `createdAt` | `status` | plate asc | yes |
| loanerAgreements | `/loaner-agreements` | `customerName`, `loanerLabel` | `outAt`, `dueAt`, `returnedAt`, `status` | `status`, `loanerId`, `customerId`, `jobCardId` | outAt desc | read-only |
| odometerReadings | `/odometer-readings` | `overrideReason` | `recordedAt`, `km`, `source` | `vehicleId`, `jobCardId`, `source`, `flagged` | recordedAt desc | read-only |
| fuelLogs | `/fuel-logs` | `vehicleLabel`, `station`, `driverName` | `filledAt`, `totalHalalas`, `odometerKm` | `vehicleId`, `driverId` | filledAt desc | read-only |
| vehicles | `/vehicles` | `plate`, `makeModel`, `ownerName`, `vin` | `plate`, `makeModel`, `mileageKm`, `status`, `createdAt` | `status`, `customerId` | createdAt asc | yes |
| vehicleParties | `/vehicle-parties` | `partyName` | `role`, `startDate`, `createdAt` | `vehicleId`, `role`, `partyType`, `partyId`, `active` | createdAt asc | yes |
| drivers | `/drivers` | `name`, `licenceNumber`, `vehicleLabel`, `vehiclePlate` | `name`, `licenceExpiresOn`, `status`, `createdAt` | `status`, `vehicleId` | name asc | yes |
| vinDecodes | `/vin/decodes` | `vin`, `manufacturer`, `make` | `createdAt`, `vin` | `matched`, `valid`, `checkDigit` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
