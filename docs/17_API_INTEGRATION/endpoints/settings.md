<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — settings

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 20 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PUT | `/api/v1/crm/loyalty/settings` | settings:e | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/integrations` | settings:v | token | `integrations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id` | settings:v | token | `integrations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id/history` | settings:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/integrations/export` | settings:x | token | `integrations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/integrations/oem-subscriptions` | settings:c | token | — | — | 2 | `server/src/routes/oem-subscriptions.ts` |
| PATCH | `/api/v1/integrations/oem-subscriptions/:id` | settings:e | token | — | — | 1 | `server/src/routes/oem-subscriptions.ts` |
| GET | `/api/v1/integrations/oem-subscriptions/summary` | settings:v | token | — | — | 1 | `server/src/routes/oem-subscriptions.ts` |
| GET | `/api/v1/integrations/oem-tools` | settings:v | token | `oemTools` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:v | token | `oemTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/integrations/oem-tools/export` | settings:x | token | `oemTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/org-decisions` | settings:v | token | — | — | 2 | `server/src/routes/org-decisions.ts` |
| GET | `/api/v1/org-settings` | settings:v | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/org` | settings:e | token | — | — | 2 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/subscription` | settings:v | token | — | — | 1 | `server/src/routes/subscription.ts` |
| POST | `/api/v1/subscription/requests` | settings:c | token | — | — | 2 | `server/src/routes/subscription.ts` |
| PUT | `/api/v1/time-clock/policy` | settings:e | token | — | — | 1 | `server/src/routes/time-clock.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| oemTools | `/integrations/oem-tools` | `brand`, `tool`, `protocol` | `brand`, `vehicleCount`, `expiresOn` | `status` | createdAt asc | read-only |
| integrations | `/integrations` | `name`, `category` | `name`, `category` | `status`, `category` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
