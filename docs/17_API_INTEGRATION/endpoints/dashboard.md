<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — dashboard

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 23 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/branches` | dashboard:v | token | `branches` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/branches` | dashboard:c | token | `branches` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/branches/:id` | dashboard:d | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id` | dashboard:v | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/branches/:id` | dashboard:e | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/branches/bulk-delete` | dashboard:d | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/branches/bulk-update` | dashboard:e | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/export` | dashboard:x | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets` | dashboard:v | token | `dashboardWidgetPrefs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:v | token | `dashboardWidgetPrefs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e | token | — | — | — | `server/src/routes/dashboard-widgets.ts` |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:x | token | `dashboardWidgetPrefs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications` | dashboard:v | token | `notifications` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/notifications` | dashboard:c | token | `notifications` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/notifications/:id` | dashboard:d | token | `notifications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications/:id` | dashboard:v | token | `notifications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/notifications/:id` | dashboard:e | token | `notifications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/notifications/bulk-delete` | dashboard:d | token | `notifications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/notifications/bulk-update` | dashboard:e | token | `notifications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications/export` | dashboard:x | token | `notifications` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| branches | `/branches` | `name`, `city` | `name`, `city`, `createdAt` | `isMain`, `orgId` | createdAt asc | yes |
| notifications | `/notifications` | `title`, `message` | `createdAt`, `severity`, `category`, `readAt` | `category`, `severity` | createdAt desc | yes |
| dashboardWidgets | `/dashboard-widgets` | `widgetKey` | `position`, `widgetKey` | `enabled` | position asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
