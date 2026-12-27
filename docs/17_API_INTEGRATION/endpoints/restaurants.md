<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — restaurants

**Status:** GENERATED · **Sources as of:** 2026-12-22 · 4 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/restaurant/branches` | restaurants:e | token | — | — | — | `server/src/routes/restaurants.ts` |
| POST | `/api/v1/restaurant/branches/:id/capabilities` | restaurants:e | token | — | — | — | `server/src/routes/restaurants.ts` |
| GET | `/api/v1/restaurant/branches/:id/order-flow` | restaurants:v | token | — | — | — | `server/src/routes/restaurants.ts` |
| GET | `/api/v1/restaurant/branches/:id/profile` | restaurants:v | token | — | — | — | `server/src/routes/restaurants.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
