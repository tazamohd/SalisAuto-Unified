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

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 23 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/integrations` | settings:v | token | `integrations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id` | settings:v | token | `integrations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id/history` | settings:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/integrations/export` | settings:x | token | `integrations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools` | settings:v | token | `oemTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/integrations/oem-tools` | settings:c | token | `oemTools` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/integrations/oem-tools/:id` | settings:d | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:v | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/integrations/oem-tools/:id` | settings:e | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/integrations/oem-tools/bulk-delete` | settings:d | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/integrations/oem-tools/bulk-update` | settings:e | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/export` | settings:x | token | `oemTools` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/summary` | — | token | — | — | — | `server/src/routes/workshop-ops.ts` |
| GET | `/api/v1/org-decisions` | settings:v | token | — | — | 2 | `server/src/routes/org-decisions.ts` |
| GET | `/api/v1/org-settings` | settings:v | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | — | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | — | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/org` | settings:e | token | — | — | 1 | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/subscription` | settings:v | token | — | — | 1 | `server/src/routes/subscription.ts` |
| POST | `/api/v1/subscription/requests` | settings:c | token | — | — | 2 | `server/src/routes/subscription.ts` |
| GET | `/api/v1/system/backups` | settings:v | token | — | — | 1 | `server/src/routes/org-admin.ts` |
| PUT | `/api/v1/time-clock/policy` | settings:e | token | — | — | 1 | `server/src/routes/time-clock.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| oemTools | `/integrations/oem-tools` | `brand`, `tool`, `protocol` | `brand`, `vehicleCount`, `expiresOn` | `status` | createdAt asc | yes |
| integrations | `/integrations` | `name`, `category` | `name`, `category` | `status`, `category` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
