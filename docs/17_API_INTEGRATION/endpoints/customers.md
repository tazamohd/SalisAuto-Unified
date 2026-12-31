<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — customers

**Status:** GENERATED · **Sources as of:** 2026-12-31 · 47 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-register` | customers:v | token | — | — | 8 | `server/src/routes/customer-register.ts` |
| GET | `/api/v1/customer-register/:id` | customers:v | token | — | — | 2 | `server/src/routes/customer-register.ts` |
| GET | `/api/v1/customer-register/:id/notes` | customers:v | token | — | — | 2 | `server/src/routes/customer-notes.ts` |
| POST | `/api/v1/customer-register/:id/notes` | customers:e | token | — | — | 2 | `server/src/routes/customer-notes.ts` |
| GET | `/api/v1/customer-register/figures` | customers:v | token | — | — | 2 | `server/src/routes/customer-register.ts` |
| GET | `/api/v1/customers` | customers:? | token | `customers` | — | 54 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customers` | customers:? | token | `customers` | — | 71 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customers/:id` | customers:? | token | `customers` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/:id` | customers:? | token | `customers` | — | 20 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customers/:id` | customers:? | token | `customers` | — | 17 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/:id/history` | customers:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/customers/:id/portal-access` | customers:e | token | — | — | 4 | `server/src/auth/routes.ts` |
| POST | `/api/v1/customers/bulk-delete` | customers:? | token | `customers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customers/bulk-update` | customers:? | token | `customers` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customers/export` | customers:? | token | `customers` | — | 14 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets` | customers:? | token | `fleets` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fleets` | customers:? | token | `fleets` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/fleets/:id` | customers:? | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/:id` | customers:? | token | `fleets` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/fleets/:id` | customers:? | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/:id/account` | customers:v | token | — | — | 1 | `server/src/routes/fleet-account.ts` |
| POST | `/api/v1/fleets/:id/customers` | customers:e | token | — | — | 1 | `server/src/routes/fleet-account.ts` |
| DELETE | `/api/v1/fleets/:id/customers/:customerId` | customers:e | token | — | — | 2 | `server/src/routes/fleet-account.ts` |
| GET | `/api/v1/fleets/:id/history` | customers:v | token | — | — | 2 | `server/src/routes/history.ts` |
| GET | `/api/v1/fleets/:id/metrics` | customers:v | token | — | — | 2 | `server/src/routes/fleets.ts` |
| GET | `/api/v1/fleets/:id/portal-decisions` | customers:v | token | — | — | 2 | `server/src/routes/fleet-portal.ts` |
| GET | `/api/v1/fleets/:id/portal-settings` | customers:v | token | — | — | 2 | `server/src/routes/fleet-portal.ts` |
| PUT | `/api/v1/fleets/:id/portal-settings` | customers:e | token | — | — | 2 | `server/src/routes/fleet-portal.ts` |
| POST | `/api/v1/fleets/:id/renew` | customers:e | token | — | — | 5 | `server/src/routes/fleets.ts` |
| POST | `/api/v1/fleets/:id/statement` | customers:e | token | — | — | 1 | `server/src/routes/fleet-account.ts` |
| PUT | `/api/v1/fleets/:id/terms` | customers:e | token | — | — | 1 | `server/src/routes/fleet-account.ts` |
| GET | `/api/v1/fleets/:id/versions` | customers:v | token | — | — | 2 | `server/src/routes/fleets.ts` |
| POST | `/api/v1/fleets/:id/versions` | customers:e | token | — | — | 3 | `server/src/routes/fleets.ts` |
| POST | `/api/v1/fleets/:id/versions/:versionId/decide` | customers:e | token | — | — | 1 | `server/src/routes/fleets.ts` |
| POST | `/api/v1/fleets/bulk-delete` | customers:? | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fleets/bulk-update` | customers:? | token | `fleets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/fleets/export` | customers:? | token | `fleets` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inbox/customers/:id` | customers:v | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/customers/:id/pay-link` | customers:v | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/customers/:id/photos` | customers:v | token | — | — | 1 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/partners` | customers:? | token | `partners` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/partners` | customers:? | token | `partners` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/partners/:id` | customers:? | token | `partners` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/partners/:id` | customers:? | token | `partners` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/partners/:id/history` | customers:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/partners/bulk-update` | customers:? | token | `partners` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/partners/export` | customers:? | token | `partners` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| customers | `/customers` | `name`, `phone`, `email` | `name`, `phone`, `totalSpentHalalas`, `vehicleCount`, `createdAt` | `id`, `type`, `fleetId` | createdAt asc | yes |
| fleets | `/fleets` | `name`, `contactName` | `name`, `vehicleCount`, `contractValueHalalas`, `renewalDate`, `createdAt` | `contractStatus`, `contractType` | createdAt asc | yes |
| partners | `/partners` | `name`, `nameAr`, `ref`, `vatNumber`, `crNumber`, `phone`, `email` | `name`, `ref`, `kind`, `createdAt` | `kind`, `active`, `customerKind`, `customerId`, `supplierId`, `isCompany` | name asc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
