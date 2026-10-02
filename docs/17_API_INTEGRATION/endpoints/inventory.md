<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — inventory

**Status:** GENERATED · **Sources as of:** 2026-10-02 · 75 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/inventory` | inventory:v | token | — | — | 10 | `server/src/routes/ai.ts` |
| GET | `/api/v1/inventory` | inventory:v | token | `parts` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory` | inventory:c | token | `parts` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inventory/:id` | inventory:d | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/:id` | inventory:v | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inventory/:id` | inventory:e | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/inventory/:id/movement` | inventory:e | token | — | yes | — | `server/src/routes/inventory.ts` |
| GET | `/api/v1/inventory/:id/movements` | inventory:v | token | — | — | 1 | `server/src/routes/inventory.ts` |
| DELETE | `/api/v1/inventory/:id/reservation` | inventory:e | token | — | — | — | `server/src/routes/inventory.ts` |
| POST | `/api/v1/inventory/:id/reservation` | inventory:e | token | — | — | — | `server/src/routes/inventory.ts` |
| POST | `/api/v1/inventory/bulk-delete` | inventory:d | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory/bulk-update` | inventory:e | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/export` | inventory:x | token | `parts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/reorder-rules` | inventory:v | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory/reorder-rules` | inventory:c | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inventory/reorder-rules/:id` | inventory:d | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/reorder-rules/:id` | inventory:v | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inventory/reorder-rules/:id` | inventory:e | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/reorder-rules/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/inventory/reorder-rules/bulk-delete` | inventory:d | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory/reorder-rules/bulk-update` | inventory:e | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/reorder-rules/export` | inventory:x | token | `reorderRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability` | inventory:v | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/availability` | inventory:c | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/availability/:id` | inventory:d | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/:id` | inventory:v | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/availability/:id` | inventory:e | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/availability/bulk-delete` | inventory:d | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/availability/bulk-update` | inventory:e | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/export` | inventory:x | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing` | inventory:v | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/dynamic-pricing` | inventory:c | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/dynamic-pricing/:id` | inventory:d | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/:id` | inventory:v | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/dynamic-pricing/:id` | inventory:e | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/dynamic-pricing/bulk-delete` | inventory:d | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/dynamic-pricing/bulk-update` | inventory:e | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/export` | inventory:x | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace` | inventory:v | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/marketplace` | inventory:c | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/marketplace/:id` | inventory:d | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/:id` | inventory:v | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/marketplace/:id` | inventory:e | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/marketplace/bulk-delete` | inventory:d | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/marketplace/bulk-update` | inventory:e | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/export` | inventory:x | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones` | inventory:v | token | `warehouseZones` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/warehouse-zones` | inventory:c | token | `warehouseZones` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/warehouse-zones/:id` | inventory:d | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/:id` | inventory:v | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/warehouse-zones/:id` | inventory:e | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/warehouse-zones/bulk-delete` | inventory:d | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/warehouse-zones/bulk-update` | inventory:e | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/export` | inventory:x | token | `warehouseZones` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts` | inventory:v | token | `workshopToolCheckouts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts/:id` | inventory:v | token | `workshopToolCheckouts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/workshop-tool-checkouts/export` | inventory:x | token | `workshopToolCheckouts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools` | inventory:v | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools` | inventory:c | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/workshop-tools/:id` | inventory:d | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/:id` | inventory:v | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/workshop-tools/:id` | inventory:e | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools/:id/checkout` | inventory:e | token | — | — | — | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tools/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/workshop-tools/:id/return` | inventory:e | token | — | — | — | `server/src/routes/workshop-tools.ts` |
| POST | `/api/v1/workshop-tools/bulk-delete` | inventory:d | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools/bulk-update` | inventory:e | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/export` | inventory:x | token | `workshopTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/summary` | inventory:v | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| parts | `/inventory` | `name`, `sku` | `name`, `sku`, `onHand`, `priceHalalas`, `createdAt` | `backorderable` | createdAt asc | yes |
| warehouseZones | `/warehouse-zones` | `code`, `name`, `nameAr` | `code`, `name`, `capacityUnits`, `status`, `createdAt` | `status`, `kind` | code asc | yes |
| workshopTools | `/workshop-tools` | `code`, `name`, `serialNumber`, `location` | `code`, `name`, `category`, `calibrationDue`, `status`, `createdAt` | `status`, `category`, `assignedTechnicianId`, `location` | code asc | yes |
| workshopToolCheckouts | `/workshop-tool-checkouts` | `toolCode`, `technicianName` | `recordedAt`, `createdAt` | `toolId`, `action`, `technicianId` | recordedAt desc | read-only |
| automatedReordering | `/inventory/reorder-rules` | `partSku`, `partName`, `supplierName` | `partSku`, `partName`, `reorderAt`, `orderQty`, `status`, `createdAt` | `status` | createdAt asc | yes |
| dynamicPricing | `/parts/dynamic-pricing` | `partNumber`, `partName` | `partNumber`, `partName`, `trend`, `createdAt` | `priceSource`, `trend` | createdAt desc | yes |
| partsMarketplace | `/parts/marketplace` | `listingCode`, `partNumber`, `partName`, `sellerName` | `listingCode`, `partName`, `priceHalalas`, `status`, `createdAt` | `status`, `condition` | createdAt desc | yes |
| partsAvailability | `/parts/availability` | `partNumber`, `partName`, `supplier` | `partNumber`, `partName`, `currentStock`, `status`, `createdAt` | `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
