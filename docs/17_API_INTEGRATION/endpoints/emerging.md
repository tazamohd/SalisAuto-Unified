<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — emerging

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 18 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/emerging/next-gen` | emerging:v | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/next-gen` | emerging:c | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/emerging/next-gen/:id` | emerging:d | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/:id` | emerging:v | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/emerging/next-gen/:id` | emerging:e | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/:id/history` | emerging:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/emerging/next-gen/bulk-delete` | emerging:d | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/next-gen/bulk-update` | emerging:e | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/export` | emerging:x | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies` | emerging:v | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/technologies` | emerging:c | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/emerging/technologies/:id` | emerging:d | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/:id` | emerging:v | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/emerging/technologies/:id` | emerging:e | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/:id/history` | emerging:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/emerging/technologies/bulk-delete` | emerging:d | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/technologies/bulk-update` | emerging:e | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/export` | emerging:x | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| emergingTechnologies | `/emerging/technologies` | `name`, `category` | `name`, `category`, `maturity`, `relevance`, `createdAt` | `category`, `maturity`, `relevance` | createdAt desc | yes |
| nextGenTechnologies | `/emerging/next-gen` | `name`, `domain` | `name`, `domain`, `readiness`, `status`, `createdAt` | `domain`, `readiness`, `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
