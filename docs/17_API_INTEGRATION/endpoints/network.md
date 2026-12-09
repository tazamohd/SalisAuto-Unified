<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — network

**Status:** GENERATED · **Sources as of:** 2026-12-09 · 38 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/parts-network/members` | network:? | token | `partsNetworkMembers` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/members` | network:? | token | `partsNetworkMembers` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts-network/members/:id` | network:? | token | `partsNetworkMembers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/members/:id` | network:? | token | `partsNetworkMembers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts-network/members/:id` | network:? | token | `partsNetworkMembers` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/members/:id/history` | network:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/parts-network/members/bulk-delete` | network:? | token | `partsNetworkMembers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/members/bulk-update` | network:? | token | `partsNetworkMembers` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/members/export` | network:? | token | `partsNetworkMembers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/orders` | network:? | token | `partsNetworkOrders` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/orders` | network:? | token | `partsNetworkOrders` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts-network/orders/:id` | network:? | token | `partsNetworkOrders` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/orders/:id` | network:? | token | `partsNetworkOrders` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts-network/orders/:id` | network:? | token | `partsNetworkOrders` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/orders/:id/history` | network:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/parts-network/orders/bulk-delete` | network:? | token | `partsNetworkOrders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/orders/bulk-update` | network:? | token | `partsNetworkOrders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/orders/export` | network:? | token | `partsNetworkOrders` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/quotations` | network:? | token | `partsNetworkQuotations` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/quotations` | network:? | token | `partsNetworkQuotations` | — | 13 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts-network/quotations/:id` | network:? | token | `partsNetworkQuotations` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/quotations/:id` | network:? | token | `partsNetworkQuotations` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts-network/quotations/:id` | network:? | token | `partsNetworkQuotations` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/quotations/:id/accept` | network:a | token | — | — | 7 | `server/src/routes/parts-network.ts` |
| GET | `/api/v1/parts-network/quotations/:id/history` | network:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/parts-network/quotations/bulk-delete` | network:? | token | `partsNetworkQuotations` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/quotations/bulk-update` | network:? | token | `partsNetworkQuotations` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/quotations/export` | network:? | token | `partsNetworkQuotations` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/requests` | network:? | token | `partsNetworkRequests` | — | 21 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/requests` | network:? | token | `partsNetworkRequests` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts-network/requests/:id` | network:? | token | `partsNetworkRequests` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/requests/:id` | network:? | token | `partsNetworkRequests` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts-network/requests/:id` | network:? | token | `partsNetworkRequests` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/requests/:id/history` | network:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/parts-network/requests/bulk-delete` | network:? | token | `partsNetworkRequests` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts-network/requests/bulk-update` | network:? | token | `partsNetworkRequests` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts-network/requests/export` | network:? | token | `partsNetworkRequests` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/procurement/reports/price-compare` | network:v | token | — | — | 2 | `server/src/routes/procurement-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| partsNetworkMembers | `/parts-network/members` | `code`, `name`, `city`, `contactName` | `code`, `name`, `kind`, `city`, `status`, `ratingTenths`, `createdAt` | `kind`, `status` | name asc | yes |
| partsNetworkRequests | `/parts-network/requests` | `code`, `partName`, `partNumber`, `memberName`, `vehicleInfo` | `code`, `partName`, `qty`, `urgency`, `status`, `neededBy`, `createdAt` | `direction`, `status`, `urgency`, `memberId` | createdAt desc | yes |
| partsNetworkQuotations | `/parts-network/quotations` | `code`, `memberName` | `code`, `memberName`, `unitPriceHalalas`, `totalHalalas`, `leadTimeDays`, `status`, `createdAt` | `requestId`, `status`, `condition`, `memberId` | unitPriceHalalas asc | yes |
| partsNetworkOrders | `/parts-network/orders` | `code`, `memberName`, `partName`, `trackingRef` | `code`, `memberName`, `partName`, `totalHalalas`, `status`, `expectedAt`, `createdAt` | `direction`, `status`, `memberId`, `requestId` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
