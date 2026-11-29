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

**Status:** GENERATED · **Sources as of:** 2026-11-29 · 48 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/part-warranties/:id/claims` | procurement:c | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranty-claims` | procurement:? | token | `partWarrantyClaims` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranty-claims/:id` | procurement:? | token | `partWarrantyClaims` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranty-claims/:id/history` | procurement:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/part-warranty-claims/:id/transition` | — | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranty-claims/export` | procurement:? | token | `partWarrantyClaims` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/goods-receipt-lines/:id/return` | procurement:e | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| POST | `/api/v1/parts/lines/:id/pick` | procurement:e | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| POST | `/api/v1/parts/lines/:id/rfq` | procurement:e | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/parts/purchase-orders/:id/match` | procurement:v | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/parts/requests` | procurement:v | token | — | — | 1 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/parts/requests/:id` | procurement:v | token | — | — | 3 | `server/src/routes/parts-flow.ts` |
| POST | `/api/v1/parts/requests/:id/purchase-orders` | procurement:c | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| POST | `/api/v1/parts/requests/:id/send` | procurement:e | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| POST | `/api/v1/parts/rfqs/:id/quotes` | procurement:e | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/procurement/deliveries` | procurement:v | token | — | — | 2 | `server/src/routes/procurement-reports.ts` |
| GET | `/api/v1/procurement/purchase-orders` | procurement:? | token | `purchaseOrders` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/purchase-orders` | procurement:c | token | — | — | 15 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id` | procurement:? | token | `purchaseOrders` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/purchase-orders/:id` | procurement:e | token | — | — | 4 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/purchase-orders/:id/approve` | procurement:a | token | — | — | 15 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id/history` | procurement:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/procurement/purchase-orders/:id/lines` | procurement:v | token | — | — | 17 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/purchase-orders/:id/receive` | procurement:e | token | — | yes | 18 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/purchase-orders/export` | procurement:? | token | `purchaseOrders` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports/open-payables` | procurement:v | token | — | — | 1 | `server/src/routes/procurement-reports.ts` |
| GET | `/api/v1/procurement/reports/summary` | procurement:v | token | — | — | 2 | `server/src/routes/procurement-reports.ts` |
| GET | `/api/v1/procurement/requisitions` | procurement:? | token | `requisitions` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/requisitions` | procurement:c | token | — | — | 7 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/:id` | procurement:? | token | `requisitions` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/requisitions/:id` | procurement:e | token | — | — | 4 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/approve` | procurement:a | token | — | — | 5 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/:id/history` | procurement:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/procurement/requisitions/:id/lines` | procurement:v | token | — | — | 3 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/reject` | procurement:a | token | — | — | 2 | `server/src/routes/procurement.ts` |
| POST | `/api/v1/procurement/requisitions/:id/submit` | procurement:e | token | — | — | 7 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/:id/workflow` | procurement:v | token | — | — | 1 | `server/src/routes/procurement.ts` |
| GET | `/api/v1/procurement/requisitions/export` | procurement:? | token | `requisitions` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers` | procurement:? | token | `suppliers` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/suppliers` | procurement:? | token | `suppliers` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/procurement/suppliers/:id` | procurement:? | token | `suppliers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/:id` | procurement:? | token | `suppliers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/procurement/suppliers/:id` | procurement:? | token | `suppliers` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/:id/history` | procurement:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/procurement/suppliers/bulk-delete` | procurement:? | token | `suppliers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/procurement/suppliers/bulk-update` | procurement:? | token | `suppliers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/suppliers/export` | procurement:? | token | `suppliers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/tasks` | procurement:v | token | — | — | 1 | `server/src/routes/procurement-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| partWarrantyClaims | `/part-warranty-claims` | `claimNumber`, `oemName`, `externalReference` | `createdAt`, `status`, `claimNumber` | `status`, `partWarrantyId`, `claimAgainst`, `supplierId` | createdAt desc | read-only |
| suppliers | `/procurement/suppliers` | `code`, `name`, `nameAr`, `contactName` | `code`, `name`, `status`, `createdAt` | `status` | createdAt asc | yes |
| requisitions | `/procurement/requisitions` | `code`, `requesterName`, `department` | `code`, `requesterName`, `estimatedTotalHalalas`, `status`, `neededBy`, `createdAt` | `status`, `priority` | createdAt asc | read-only |
| purchaseOrders | `/procurement/purchase-orders` | `code`, `supplierName` | `code`, `supplierName`, `totalHalalas`, `status`, `expectedAt`, `createdAt` | `status`, `supplierId`, `requisitionId` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
