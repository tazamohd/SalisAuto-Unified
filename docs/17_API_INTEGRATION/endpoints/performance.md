<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — performance

**Status:** GENERATED · **Sources as of:** 2026-10-26 · 12 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/performance-reviews` | performance:v | token | `performanceReviews` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance-reviews` | performance:c | token | `performanceReviews` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/performance-reviews/:id` | performance:d | token | `performanceReviews` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance-reviews/:id` | performance:v | token | `performanceReviews` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/performance-reviews/:id` | performance:e | token | `performanceReviews` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance-reviews/:id/acknowledge` | — | token | — | — | 1 | `server/src/routes/performance-reviews.ts` |
| GET | `/api/v1/performance-reviews/:id/history` | performance:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/performance-reviews/:id/submit` | performance:e | token | — | — | 1 | `server/src/routes/performance-reviews.ts` |
| POST | `/api/v1/performance-reviews/bulk-delete` | performance:d | token | `performanceReviews` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/performance-reviews/bulk-update` | performance:e | token | `performanceReviews` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance-reviews/export` | performance:x | token | `performanceReviews` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/performance-reviews/mine` | — | token | — | — | 2 | `server/src/routes/performance-reviews.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| performanceReviews | `/performance-reviews` | `employeeName`, `reviewerName` | `periodEnd`, `employeeName`, `status`, `createdAt` | `status`, `employeeId`, `reviewerId` | periodEnd desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
