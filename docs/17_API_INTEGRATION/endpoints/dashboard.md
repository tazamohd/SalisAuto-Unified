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

**Status:** GENERATED · **Sources as of:** 2026-10-02 · 40 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/branches` | dashboard:v | token | `branches` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/branches` | dashboard:c | token | `branches` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id` | dashboard:v | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/branches/:id` | dashboard:e | token | `branches` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/branches/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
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
| POST | `/api/v1/notifications/events` | dashboard:c | token | — | — | 1 | `server/src/routes/push.ts` |
| GET | `/api/v1/notifications/export` | dashboard:x | token | `notifications` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity` | dashboard:v | token | `portalActivities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portal/activity` | dashboard:c | token | `portalActivities` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/portal/activity/:id` | dashboard:d | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/:id` | dashboard:v | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/portal/activity/:id` | dashboard:e | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/portal/activity/bulk-delete` | dashboard:d | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portal/activity/bulk-update` | dashboard:e | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/export` | dashboard:x | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications` | dashboard:v | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portals/communications` | dashboard:c | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/portals/communications/:id` | dashboard:d | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/:id` | dashboard:v | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/portals/communications/:id` | dashboard:e | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/:id/history` | dashboard:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/portals/communications/bulk-delete` | dashboard:d | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portals/communications/bulk-update` | dashboard:e | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/export` | dashboard:x | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| branches | `/branches` | `name`, `city` | `name`, `city`, `createdAt` | `isMain`, `orgId` | createdAt asc | yes |
| notifications | `/notifications` | `title`, `message` | `createdAt`, `severity`, `category`, `readAt` | `category`, `severity` | createdAt desc | yes |
| dashboardWidgets | `/dashboard-widgets` | `widgetKey` | `position`, `widgetKey` | `enabled` | position asc | read-only |
| portalActivity | `/portal/activity` | `portal`, `action`, `actorName`, `entityLabel` | `portal`, `action`, `actorName`, `createdAt` | `portal` | createdAt desc | yes |
| portalCommunications | `/portals/communications` | `sender`, `recipient`, `subject` | `sender`, `recipient`, `channel`, `status`, `sentAt`, `createdAt` | `channel`, `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
