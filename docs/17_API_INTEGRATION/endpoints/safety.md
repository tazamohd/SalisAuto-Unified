<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — safety

**Status:** GENERATED · **Sources as of:** 2026-10-27 · 10 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/safety/incidents` | safety:v | token | `safetyIncidents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/safety/incidents` | safety:c | token | `safetyIncidents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/safety/incidents/:id` | safety:d | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/safety/incidents/:id` | safety:v | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/safety/incidents/:id` | safety:e | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/safety/incidents/:id/history` | safety:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/safety/incidents/bulk-delete` | safety:d | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/safety/incidents/bulk-update` | safety:e | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/safety/incidents/export` | safety:x | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/safety/summary` | safety:v | token | — | — | 1 | `server/src/routes/compliance-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| safetyIncidents | `/safety/incidents` | `code`, `location`, `description`, `reportedByName` | `code`, `occurredAt`, `severity`, `status`, `createdAt` | `status`, `severity`, `injury` | occurredAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
