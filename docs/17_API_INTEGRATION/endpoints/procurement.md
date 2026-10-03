<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — procurement

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 64 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/procurement/network-quotes` | procurement:v | token | `partsNetworkQuotes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/network-quotes` | procurement:c | token | `partsNetworkQuotes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/network-quotes/:id` | procurement:d | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/network-quotes/:id` | procurement:v | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/network-quotes/:id` | procurement:e | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/network-quotes/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/network-quotes/bulk-delete` | procurement:d | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/network-quotes/bulk-update` | procurement:e | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/network-quotes/export` | procurement:x | token | `partsNetworkQuotes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/purchase-orders` | procurement:v | token | `purchaseOrders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/purchase-orders` | procurement:c | token | — | — | 3 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id` | procurement:v | token | `purchaseOrders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/purchase-orders/:id` | procurement:e | token | — | — | 1 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/purchase-orders/:id/approve` | procurement:a | token | — | — | 1 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id/lines` | procurement:v | token | — | — | 1 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/purchase-orders/:id/receive` | procurement:e | token | — | yes | 2 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/export` | procurement:x | token | `purchaseOrders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports` | procurement:v | token | `procurementReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/reports` | procurement:c | token | `procurementReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/reports/:id` | procurement:d | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports/:id` | procurement:v | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/reports/:id` | procurement:e | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/reports/bulk-delete` | procurement:d | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/reports/bulk-update` | procurement:e | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports/export` | procurement:x | token | `procurementReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/requisitions` | procurement:v | token | `requisitions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/requisitions` | procurement:c | token | — | — | 2 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/:id` | procurement:v | token | `requisitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/requisitions/:id` | procurement:e | token | — | — | 1 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/approve` | procurement:a | token | — | — | — | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/procurement/requisitions/:id/lines` | procurement:v | token | — | — | — | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/reject` | procurement:a | token | — | — | — | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/submit` | procurement:e | token | — | — | 1 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/export` | procurement:x | token | `requisitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/shipments` | procurement:v | token | `shipments` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/shipments` | procurement:c | token | `shipments` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/shipments/:id` | procurement:d | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/shipments/:id` | procurement:v | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/shipments/:id` | procurement:e | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/shipments/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/shipments/bulk-delete` | procurement:d | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/shipments/bulk-update` | procurement:e | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/shipments/export` | procurement:x | token | `shipments` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers` | procurement:v | token | `suppliers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/suppliers` | procurement:c | token | `suppliers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/suppliers/:id` | procurement:d | token | `suppliers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/:id` | procurement:v | token | `suppliers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/suppliers/:id` | procurement:e | token | `suppliers` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/suppliers/bulk-delete` | procurement:d | token | `suppliers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/suppliers/bulk-update` | procurement:e | token | `suppliers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/export` | procurement:x | token | `suppliers` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/tasks` | procurement:v | token | `purchaseTasks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/tasks` | procurement:c | token | `purchaseTasks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/tasks/:id` | procurement:d | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/tasks/:id` | procurement:v | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/tasks/:id` | procurement:e | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/tasks/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/tasks/bulk-delete` | procurement:d | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/tasks/bulk-update` | procurement:e | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/tasks/export` | procurement:x | token | `purchaseTasks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| suppliers | `/procurement/suppliers` | `code`, `name`, `nameAr`, `contactName` | `code`, `name`, `status`, `createdAt` | `status` | createdAt asc | yes |
| requisitions | `/procurement/requisitions` | `code`, `requesterName`, `department` | `code`, `requesterName`, `estimatedTotalHalalas`, `status`, `neededBy`, `createdAt` | `status`, `priority` | createdAt asc | read-only |
| purchaseOrders | `/procurement/purchase-orders` | `code`, `supplierName` | `code`, `supplierName`, `totalHalalas`, `status`, `expectedAt`, `createdAt` | `status`, `supplierId`, `requisitionId` | createdAt asc | read-only |
| shipments | `/procurement/shipments` | `code`, `supplierName`, `carrier`, `trackingNumber` | `code`, `supplierName`, `status`, `shippedAt`, `expectedAt`, `createdAt` | `status`, `supplierId` | createdAt asc | yes |
| partsNetworkQuotes | `/procurement/network-quotes` | `partSku`, `partName`, `supplierName` | `partSku`, `partName`, `supplierName`, `unitPriceHalalas`, `status`, `createdAt` | `status`, `supplierId` | createdAt asc | yes |
| purchaseTasks | `/procurement/tasks` | `title`, `assignedTo` | `title`, `priority`, `status`, `dueAt`, `createdAt` | `status`, `priority`, `assignedTo` | createdAt asc | yes |
| procurementReports | `/procurement/reports` | `metricName` | `reportType`, `period`, `metricName`, `createdAt` | `reportType` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
