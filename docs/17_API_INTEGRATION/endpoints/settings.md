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

**Status:** GENERATED · **Sources as of:** 2026-12-31 · 46 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/card-accounts` | settings:v | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| POST | `/api/v1/card-accounts` | settings:e | token | — | — | 3 | `server/src/routes/card-accounts.ts` |
| DELETE | `/api/v1/card-accounts/:id` | settings:e | token | — | — | 3 | `server/src/routes/card-accounts.ts` |
| PATCH | `/api/v1/card-accounts/:id` | settings:e | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| POST | `/api/v1/card-accounts/:id/check` | settings:e | token | — | — | 3 | `server/src/routes/card-accounts.ts` |
| PUT | `/api/v1/card-accounts/:id/closed` | settings:e | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| PUT | `/api/v1/card-accounts/:id/enabled` | settings:e | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| PUT | `/api/v1/card-accounts/:id/keys` | settings:e | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| PUT | `/api/v1/card-accounts/branches/:branchId` | settings:e | token | — | — | 2 | `server/src/routes/card-accounts.ts` |
| PUT | `/api/v1/crm/loyalty/settings` | settings:e | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/diagnostics/observability` | settings:v | token | — | — | 1 | `server/src/routes/observability.ts` |
| POST | `/api/v1/discount-codes` | settings:e | token | — | — | 4 | `server/src/routes/promotions.ts` |
| PATCH | `/api/v1/discount-codes/:id` | settings:e | token | — | — | 1 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/inbox/quick-replies` | settings:e | token | — | — | 3 | `server/src/routes/inbox.ts` |
| DELETE | `/api/v1/inbox/quick-replies/:id` | settings:e | token | — | — | 1 | `server/src/routes/inbox.ts` |
| PUT | `/api/v1/inbox/quick-replies/:id` | settings:e | token | — | — | 1 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/integration-center` | settings:v | token | — | — | 2 | `server/src/routes/integration-center.ts` |
| GET | `/api/v1/integration-center/:key` | settings:v | token | — | — | 2 | `server/src/routes/integration-center.ts` |
| DELETE | `/api/v1/integration-center/:key/credentials` | settings:e | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| PUT | `/api/v1/integration-center/:key/credentials` | settings:e | token | — | — | 2 | `server/src/routes/integration-center.ts` |
| GET | `/api/v1/integration-center/:key/events` | settings:v | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| POST | `/api/v1/integration-center/:key/health-check` | settings:e | token | — | — | 2 | `server/src/routes/integration-center.ts` |
| POST | `/api/v1/integration-center/:key/sync` | settings:e | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| PUT | `/api/v1/integration-center/:key/sync` | settings:e | token | — | — | 1 | `server/src/routes/integration-center.ts` |
| GET | `/api/v1/integrations` | settings:? | token | `integrations` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id` | settings:? | token | `integrations` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/:id/history` | settings:v | token | — | — | 2 | `server/src/routes/history.ts` |
| GET | `/api/v1/integrations/export` | settings:? | token | `integrations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/integrations/oem-subscriptions` | settings:c | token | — | — | 3 | `server/src/routes/oem-subscriptions.ts` |
| PATCH | `/api/v1/integrations/oem-subscriptions/:id` | settings:e | token | — | — | 2 | `server/src/routes/oem-subscriptions.ts` |
| GET | `/api/v1/integrations/oem-subscriptions/summary` | settings:v | token | — | — | 1 | `server/src/routes/oem-subscriptions.ts` |
| GET | `/api/v1/integrations/oem-tools` | settings:? | token | `oemTools` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:? | token | `oemTools` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/integrations/oem-tools/export` | settings:? | token | `oemTools` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PUT | `/api/v1/job-timer/settings` | settings:e | token | — | — | 2 | `server/src/routes/job-timer.ts` |
| GET | `/api/v1/org-decisions` | settings:v | token | — | — | 2 | `server/src/routes/org-decisions.ts` |
| GET | `/api/v1/org-settings` | settings:v | token | — | — | 5 | `server/src/routes/org-settings.ts` |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | 2 | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | token | — | — | 2 | `server/src/routes/org-settings.ts` |
| PATCH | `/api/v1/org-settings/org` | settings:e | token | — | — | 12 | `server/src/routes/org-settings.ts` |
| PUT | `/api/v1/part-warranty-settings` | settings:e | token | — | — | 2 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/subscription` | settings:v | token | — | — | 3 | `server/src/routes/subscription.ts` |
| POST | `/api/v1/subscription/requests` | settings:c | token | — | — | 2 | `server/src/routes/subscription.ts` |
| GET | `/api/v1/system/status` | settings:v | token | — | — | 1 | `server/src/routes/system-status.ts` |
| PUT | `/api/v1/time-clock/policy` | settings:e | token | — | — | 1 | `server/src/routes/time-clock.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| oemTools | `/integrations/oem-tools` | `brand`, `tool`, `protocol` | `brand`, `vehicleCount`, `expiresOn` | `status` | createdAt asc | read-only |
| integrations | `/integrations` | `name`, `category` | `name`, `category` | `status`, `category` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
