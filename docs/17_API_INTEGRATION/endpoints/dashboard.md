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

**Status:** GENERATED · **Sources as of:** 2026-11-30 · 24 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/branches` | dashboard:? | token | `branches` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/branches` | dashboard:? | token | `branches` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id` | dashboard:? | token | `branches` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/branches/:id` | dashboard:? | token | `branches` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id/history` | dashboard:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/branches/bulk-update` | dashboard:? | token | `branches` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/export` | dashboard:? | token | `branches` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets` | dashboard:? | token | `dashboardWidgetPrefs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:? | token | `dashboardWidgetPrefs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v | token | — | — | 1 | `server/src/routes/history.ts` |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e | token | — | — | 4 | `server/src/routes/dashboard-widgets.ts` |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:? | token | `dashboardWidgetPrefs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications` | dashboard:? | token | `notifications` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/notifications` | dashboard:? | token | `notifications` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/notifications/:id` | dashboard:? | token | `notifications` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications/:id` | dashboard:? | token | `notifications` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/notifications/:id` | dashboard:? | token | `notifications` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/notifications/:id/history` | dashboard:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/notifications/bulk-delete` | dashboard:? | token | `notifications` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/notifications/bulk-update` | dashboard:? | token | `notifications` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/notifications/events` | dashboard:c | token | — | — | 2 | `server/src/routes/push.ts` |
| GET | `/api/v1/notifications/export` | dashboard:? | token | `notifications` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/user-preferences` | dashboard:v | token | — | — | 1 | `server/src/routes/user-preferences.ts` |
| PATCH | `/api/v1/user-preferences` | dashboard:v | token | — | — | 1 | `server/src/routes/user-preferences.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| branches | `/branches` | `name`, `city` | `name`, `city`, `createdAt` | `isMain`, `orgId` | createdAt asc | yes |
| notifications | `/notifications` | `title`, `message` | `createdAt`, `severity`, `category`, `readAt` | `category`, `severity` | createdAt desc | yes |
| dashboardWidgets | `/dashboard-widgets` | `widgetKey` | `position`, `widgetKey` | `enabled` | position asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
