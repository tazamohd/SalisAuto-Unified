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

**Status:** GENERATED · **Sources as of:** 2026-12-30 · 139 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/document-expiries` | vehicles:v | token | — | — | 4 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/document-expiries/:id/acknowledge` | vehicles:e | token | — | — | 2 | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/document-expiry/settings` | vehicles:v | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| PUT | `/api/v1/document-expiry/settings` | vehicles:e | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/document-expiry/sweep` | vehicles:e | token | — | — | 2 | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/drivers` | vehicles:? | token | `drivers` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/drivers` | vehicles:? | token | `drivers` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/drivers/:id` | vehicles:? | token | `drivers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/:id` | vehicles:? | token | `drivers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/drivers/:id` | vehicles:? | token | `drivers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/:id/history` | vehicles:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/drivers/bulk-delete` | vehicles:? | token | `drivers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/drivers/bulk-update` | vehicles:? | token | `drivers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/drivers/export` | vehicles:? | token | `drivers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs` | vehicles:? | token | `fuelLogs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fuel-logs` | vehicles:c | token | — | — | 2 | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/fuel-logs/:id` | vehicles:? | token | `fuelLogs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fuel-logs/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/fuel-logs/export` | vehicles:? | token | `fuelLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fuel-logs/import` | vehicles:c | token | — | — | 1 | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/fuel-logs/reconciliation` | vehicles:v | token | — | — | 2 | `server/src/routes/fuel-logs.ts` |
| GET | `/api/v1/loaner-agreements` | vehicles:? | token | `loanerAgreements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-agreements/:id` | vehicles:? | token | `loanerAgreements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-agreements/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/loaner-agreements/export` | vehicles:? | token | `loanerAgreements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles` | vehicles:? | token | `loanerVehicles` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaner-vehicles` | vehicles:? | token | `loanerVehicles` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/loaner-vehicles/:id` | vehicles:? | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/:id` | vehicles:? | token | `loanerVehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/loaner-vehicles/:id` | vehicles:? | token | `loanerVehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/loaner-vehicles/bulk-delete` | vehicles:? | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaner-vehicles/bulk-update` | vehicles:? | token | `loanerVehicles` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/loaner-vehicles/export` | vehicles:? | token | `loanerVehicles` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/loaners/agreements` | vehicles:c | token | — | — | 2 | `server/src/routes/workshop-ops/loaners.ts` |
| POST | `/api/v1/loaners/agreements/:id/return` | vehicles:e | token | — | — | 1 | `server/src/routes/workshop-ops/loaners.ts` |
| GET | `/api/v1/loaners/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/loaners.ts` |
| POST | `/api/v1/maintenance-schedules/:id/serviced` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/snooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/:id/unsnooze` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-schedules/remind` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/maintenance-templates` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/maintenance-templates` | vehicles:c | token | — | — | 2 | `server/src/routes/maintenance-schedules.ts` |
| PATCH | `/api/v1/maintenance-templates/:id` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| GET | `/api/v1/odometer-readings` | vehicles:? | token | `odometerReadings` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/odometer-readings/:id` | vehicles:? | token | `odometerReadings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/odometer-readings/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/odometer-readings/export` | vehicles:? | token | `odometerReadings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-reminders` | vehicles:v | token | — | — | 1 | `server/src/routes/service-reminders.ts` |
| POST | `/api/v1/service-reminders` | vehicles:c | token | — | — | 4 | `server/src/routes/service-reminders.ts` |
| POST | `/api/v1/service-reminders/:id/send` | vehicles:e | token | — | — | 1 | `server/src/routes/service-reminders.ts` |
| PATCH | `/api/v1/service-reminders/:id/status` | vehicles:e | token | — | — | 2 | `server/src/routes/service-reminders.ts` |
| GET | `/api/v1/storage-slots` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/storage-slots` | vehicles:? | token | `storageSlots` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/storage-slots/:id` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/:id` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/storage-slots/:id` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/storage-slots/bulk-delete` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/storage-slots/bulk-update` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/storage-slots/export` | vehicles:? | token | `storageSlots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items` | vehicles:? | token | `storedItems` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items/:id` | vehicles:? | token | `storedItems` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/stored-items/:id/history` | vehicles:v | token | — | — | 2 | `server/src/routes/history.ts` |
| GET | `/api/v1/stored-items/export` | vehicles:? | token | `storedItems` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements` | vehicles:? | token | `tyreMeasurements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements/:id` | vehicles:? | token | `tyreMeasurements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-measurements/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/tyre-measurements/export` | vehicles:? | token | `tyreMeasurements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyre-sets` | vehicles:? | token | `tyreSets` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tyre-sets/:id` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/:id` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tyre-sets/:id` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/tyre-sets/bulk-delete` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyre-sets/bulk-update` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyre-sets/export` | vehicles:? | token | `tyreSets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres` | vehicles:? | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyres` | vehicles:? | token | `tyres` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/tyres/:id` | vehicles:? | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/:id` | vehicles:? | token | `tyres` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/tyres/:id` | vehicles:? | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/tyres/:id/measurements` | — | token | — | — | 2 | `server/src/routes/workshop-ops/tyres.ts` |
| POST | `/api/v1/tyres/bulk-delete` | vehicles:? | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/tyres/bulk-update` | vehicles:? | token | `tyres` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/tyres/export` | vehicles:? | token | `tyres` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-costs` | vehicles:v | token | — | — | 2 | `server/src/routes/vehicle-costs.ts` |
| GET | `/api/v1/vehicle-costs/export` | vehicles:v | token | — | — | 2 | `server/src/routes/vehicle-costs.ts` |
| GET | `/api/v1/vehicle-documents` | vehicles:v | token | — | — | 2 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/vehicle-documents` | vehicles:c | token | — | — | 5 | `server/src/routes/document-expiry.ts` |
| DELETE | `/api/v1/vehicle-documents/:id` | vehicles:d | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| PATCH | `/api/v1/vehicle-documents/:id` | vehicles:e | token | — | — | 2 | `server/src/routes/document-expiry.ts` |
| POST | `/api/v1/vehicle-documents/:id/remind` | vehicles:e | token | — | — | 1 | `server/src/routes/document-expiry.ts` |
| GET | `/api/v1/vehicle-driver-documents` | vehicles:v | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents` | vehicles:c | token | — | — | 2 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify` | vehicles:e | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| POST | `/api/v1/vehicle-driver-documents/:id/verify-official` | vehicles:e | token | — | — | 1 | `server/src/routes/document-verification.ts` |
| GET | `/api/v1/vehicle-health` | vehicles:v | token | — | — | 2 | `server/src/routes/vehicle-health.ts` |
| GET | `/api/v1/vehicle-parties` | vehicles:? | token | `vehicleParties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-parties` | vehicles:? | token | `vehicleParties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicle-parties/:id` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/:id` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicle-parties/:id` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-parties/bulk-delete` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-parties/bulk-update` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-parties/export` | vehicles:? | token | `vehicleParties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-register` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-register.ts` |
| GET | `/api/v1/vehicle-register/figures` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-register.ts` |
| POST | `/api/v1/vehicle-storage/items` | vehicles:c | token | — | — | 2 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| POST | `/api/v1/vehicle-storage/items/:id/release` | vehicles:e | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| GET | `/api/v1/vehicle-storage/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-storage.ts` |
| GET | `/api/v1/vehicles` | vehicles:? | token | `vehicles` | — | 34 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles` | vehicles:? | token | `vehicles` | — | 48 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/vehicles/:id` | vehicles:? | token | `vehicles` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id` | vehicles:? | token | `vehicles` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/vehicles/:id` | vehicles:? | token | `vehicles` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/vehicles/:id/history-shares` | vehicles:v | token | — | — | 1 | `server/src/routes/vehicle-history-shares.ts` |
| POST | `/api/v1/vehicles/:id/history-shares` | vehicles:e | token | — | — | 1 | `server/src/routes/vehicle-history-shares.ts` |
| POST | `/api/v1/vehicles/:id/history-shares/:shareId/revoke` | vehicles:e | token | — | — | 1 | `server/src/routes/vehicle-history-shares.ts` |
| GET | `/api/v1/vehicles/:id/maintenance` | vehicles:v | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/:id/maintenance` | vehicles:c | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/:id/transfer-owner` | vehicles:e | token | — | — | 1 | `server/src/routes/vehicle-transfer.ts` |
| PUT | `/api/v1/vehicles/:id/vehicle-type` | vehicles:e | token | — | — | 1 | `server/src/routes/maintenance-schedules.ts` |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:? | token | `vehicles` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:? | token | `vehicles` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/export` | vehicles:? | token | `vehicles` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicles/tyres/summary` | vehicles:v | token | — | — | 1 | `server/src/routes/workshop-ops/tyres.ts` |
| POST | `/api/v1/vin/decode` | vehicles:c | token | — | — | 2 | `server/src/routes/vin.ts` |
| GET | `/api/v1/vin/decodes` | vehicles:? | token | `vinDecodes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/:id` | vehicles:? | token | `vinDecodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/:id/history` | vehicles:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/vin/decodes/:id/save-to-vehicle` | vehicles:e | token | — | — | 1 | `server/src/routes/vin.ts` |
| GET | `/api/v1/vin/decodes/export` | vehicles:? | token | `vinDecodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vin/decodes/summary` | vehicles:v | token | — | — | 2 | `server/src/routes/vin.ts` |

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
| vehicles | `/vehicles` | `plate`, `makeModel`, `ownerName`, `vin` | `plate`, `makeModel`, `mileageKm`, `status`, `createdAt` | `status`, `customerId` | createdAt asc | yes |
| vehicleParties | `/vehicle-parties` | `partyName` | `role`, `startDate`, `createdAt` | `vehicleId`, `role`, `partyType`, `partyId`, `active` | createdAt asc | yes |
| drivers | `/drivers` | `name`, `licenceNumber`, `vehicleLabel`, `vehiclePlate` | `name`, `licenceExpiresOn`, `status`, `createdAt` | `status`, `vehicleId` | name asc | yes |
| vinDecodes | `/vin/decodes` | `vin`, `manufacturer`, `make` | `createdAt`, `vin` | `matched`, `valid`, `checkDigit` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
