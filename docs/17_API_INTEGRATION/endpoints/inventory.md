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

**Status:** GENERATED · **Sources as of:** 2026-11-07 · 73 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/inventory` | inventory:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| GET | `/api/v1/inventory` | inventory:v | token | `parts` | — | 16 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory` | inventory:c | token | `parts` | — | 17 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inventory/:id` | inventory:d | token | `parts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/:id` | inventory:v | token | `parts` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inventory/:id` | inventory:e | token | `parts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/:id/history` | inventory:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/inventory/:id/movement` | inventory:e | token | — | yes | 8 | `server/src/routes/inventory.ts` |
| GET | `/api/v1/inventory/:id/movements` | inventory:v | token | — | — | 3 | `server/src/routes/inventory.ts` |
| DELETE | `/api/v1/inventory/:id/reservation` | inventory:e | token | — | — | 3 | `server/src/routes/inventory.ts` |
| POST | `/api/v1/inventory/:id/reservation` | inventory:e | token | — | — | 3 | `server/src/routes/inventory.ts` |
| GET | `/api/v1/inventory/branch-stock` | inventory:v | token | — | — | 8 | `server/src/routes/inventory.ts` |
| POST | `/api/v1/inventory/bulk-delete` | inventory:d | token | `parts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inventory/bulk-update` | inventory:e | token | `parts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/export` | inventory:x | token | `parts` | — | 8 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inventory/reports/availability` | inventory:v | token | — | — | 1 | `server/src/routes/procurement-reports.ts` |
| POST | `/api/v1/part-requests/:id/issue` | inventory:e | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/parts-catalog/lookups` | inventory:v | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| GET | `/api/v1/parts-catalog/search` | inventory:v | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| GET | `/api/v1/parts-catalog/status` | inventory:v | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| GET | `/api/v1/parts-catalog/vehicles/:vehicleId/articles` | inventory:v | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| GET | `/api/v1/parts/:partId/catalog-references` | inventory:v | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| POST | `/api/v1/parts/:partId/catalog-references` | inventory:e | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| DELETE | `/api/v1/parts/:partId/catalog-references/:id` | inventory:d | token | — | — | 1 | `server/src/routes/parts-catalog.ts` |
| GET | `/api/v1/predictive/pricing` | inventory:v | token | — | — | 1 | `server/src/routes/predictive.ts` |
| GET | `/api/v1/predictive/pricing/:partId/history` | inventory:v | token | — | — | 1 | `server/src/routes/predictive.ts` |
| POST | `/api/v1/procurement/reorder/evaluate` | inventory:v | token | — | — | 1 | `server/src/routes/reorder.ts` |
| GET | `/api/v1/procurement/reorder/status` | inventory:v | token | — | — | 1 | `server/src/routes/reorder.ts` |
| GET | `/api/v1/reorder-rules` | inventory:v | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/reorder-rules` | inventory:c | token | `reorderRules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/reorder-rules/:id` | inventory:d | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reorder-rules/:id` | inventory:v | token | `reorderRules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/reorder-rules/:id` | inventory:e | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reorder-rules/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/reorder-rules/bulk-delete` | inventory:d | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/reorder-rules/bulk-update` | inventory:e | token | `reorderRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reorder-rules/export` | inventory:x | token | `reorderRules` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones` | inventory:v | token | `warehouseZones` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/warehouse-zones` | inventory:c | token | `warehouseZones` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/warehouse-zones/:id` | inventory:d | token | `warehouseZones` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/:id` | inventory:v | token | `warehouseZones` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/warehouse-zones/:id` | inventory:e | token | `warehouseZones` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/:id/history` | inventory:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/warehouse-zones/bulk-delete` | inventory:d | token | `warehouseZones` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/warehouse-zones/bulk-update` | inventory:e | token | `warehouseZones` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/warehouse-zones/export` | inventory:x | token | `warehouseZones` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts` | inventory:v | token | `workshopToolCheckouts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts/:id` | inventory:v | token | `workshopToolCheckouts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-checkouts/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/workshop-tool-checkouts/export` | inventory:x | token | `workshopToolCheckouts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-requests` | inventory:v | token | `workshopToolRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tool-requests/:id` | inventory:v | token | `workshopToolRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tool-requests/:id/approve` | inventory:a | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |
| POST | `/api/v1/workshop-tool-requests/:id/cancel` | inventory:v | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tool-requests/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/workshop-tool-requests/:id/reject` | inventory:a | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tool-requests/export` | inventory:x | token | `workshopToolRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools` | inventory:v | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools` | inventory:c | token | `workshopTools` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/workshop-tools/:id` | inventory:d | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/:id` | inventory:v | token | `workshopTools` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/workshop-tools/:id` | inventory:e | token | `workshopTools` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools/:id/checkout` | inventory:e | token | — | — | 3 | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tools/:id/history` | inventory:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/workshop-tools/:id/requests` | inventory:v | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |
| POST | `/api/v1/workshop-tools/:id/return` | inventory:e | token | — | — | 2 | `server/src/routes/workshop-tools.ts` |
| POST | `/api/v1/workshop-tools/:id/service` | inventory:e | token | — | — | 1 | `server/src/routes/workshop-tools.ts` |
| POST | `/api/v1/workshop-tools/bulk-delete` | inventory:d | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workshop-tools/bulk-update` | inventory:e | token | `workshopTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/export` | inventory:x | token | `workshopTools` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-tools/late-returns` | inventory:v | token | — | — | 3 | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tools/maintenance-due` | inventory:v | token | — | — | 3 | `server/src/routes/workshop-tools.ts` |
| GET | `/api/v1/workshop-tools/summary` | inventory:v | token | — | — | 3 | `server/src/routes/workshop-tools.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| parts | `/inventory` | `name`, `sku` | `name`, `sku`, `onHand`, `priceHalalas`, `createdAt` | `backorderable` | createdAt asc | yes |
| warehouseZones | `/warehouse-zones` | `code`, `name`, `nameAr` | `code`, `name`, `capacityUnits`, `status`, `createdAt` | `status`, `kind` | code asc | yes |
| reorderRules | `/reorder-rules` | `notes` | `reorderPoint`, `reorderQty`, `status`, `createdAt` | `status`, `partId`, `preferredSupplierId` | createdAt asc | yes |
| workshopTools | `/workshop-tools` | `code`, `name`, `serialNumber`, `location` | `code`, `name`, `category`, `calibrationDue`, `maintenanceDue`, `expectedReturnOn`, `status`, `createdAt` | `status`, `category`, `assignedTechnicianId`, `location` | code asc | yes |
| workshopToolCheckouts | `/workshop-tool-checkouts` | `toolCode`, `technicianName` | `recordedAt`, `createdAt` | `toolId`, `action`, `technicianId` | recordedAt desc | read-only |
| workshopToolRequests | `/workshop-tool-requests` | `toolCode`, `toolName`, `technicianName` | `createdAt`, `expectedReturnOn`, `status`, `decidedAt` | `toolId`, `technicianId`, `status` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
