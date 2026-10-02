<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — portals

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 18 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/portal/activity` | portals:v | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portal/activity` | portals:c | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/portal/activity/:id` | portals:d | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/:id` | portals:v | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/portal/activity/:id` | portals:e | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/:id/history` | portals:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/portal/activity/bulk-delete` | portals:d | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portal/activity/bulk-update` | portals:e | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portal/activity/export` | portals:x | token | `portalActivities` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications` | portals:v | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portals/communications` | portals:c | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/portals/communications/:id` | portals:d | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/:id` | portals:v | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/portals/communications/:id` | portals:e | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/:id/history` | portals:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/portals/communications/bulk-delete` | portals:d | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portals/communications/bulk-update` | portals:e | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/portals/communications/export` | portals:x | token | `portalCommunications` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| portalActivity | `/portal/activity` | `portal`, `action`, `actorName`, `entityLabel` | `portal`, `action`, `actorName`, `createdAt` | `portal` | createdAt desc | yes |
| portalCommunications | `/portals/communications` | `sender`, `recipient`, `subject` | `sender`, `recipient`, `channel`, `status`, `sentAt`, `createdAt` | `channel`, `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
