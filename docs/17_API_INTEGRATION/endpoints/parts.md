<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — parts

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 27 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/parts/availability` | parts:v | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/availability` | parts:c | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/availability/:id` | parts:d | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/:id` | parts:v | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/availability/:id` | parts:e | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/:id/history` | parts:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/availability/bulk-delete` | parts:d | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/availability/bulk-update` | parts:e | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/availability/export` | parts:x | token | `partsAvailability` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing` | parts:v | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/dynamic-pricing` | parts:c | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/dynamic-pricing/:id` | parts:d | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/:id` | parts:v | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/dynamic-pricing/:id` | parts:e | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/:id/history` | parts:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/dynamic-pricing/bulk-delete` | parts:d | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/dynamic-pricing/bulk-update` | parts:e | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/dynamic-pricing/export` | parts:x | token | `dynamicPricing` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace` | parts:v | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/marketplace` | parts:c | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/parts/marketplace/:id` | parts:d | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/:id` | parts:v | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/parts/marketplace/:id` | parts:e | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/:id/history` | parts:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/parts/marketplace/bulk-delete` | parts:d | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/parts/marketplace/bulk-update` | parts:e | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/parts/marketplace/export` | parts:x | token | `partsMarketplace` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| dynamicPricing | `/parts/dynamic-pricing` | `partNumber`, `partName` | `partNumber`, `partName`, `trend`, `createdAt` | `priceSource`, `trend` | createdAt desc | yes |
| partsMarketplace | `/parts/marketplace` | `listingCode`, `partNumber`, `partName`, `sellerName` | `listingCode`, `partName`, `priceHalalas`, `status`, `createdAt` | `status`, `condition` | createdAt desc | yes |
| partsAvailability | `/parts/availability` | `partNumber`, `partName`, `supplier` | `partNumber`, `partName`, `currentStock`, `status`, `createdAt` | `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
