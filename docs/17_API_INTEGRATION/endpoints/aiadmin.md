<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — aiadmin

**Status:** GENERATED · **Sources as of:** 2026-10-23 · 16 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/automation/rules` | aiadmin:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/automation/rules` | aiadmin:c | token | — | — | 1 | `server/src/routes/ai.ts` |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d | token | — | — | 2 | `server/src/routes/ai.ts` |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/automation/rules/:id/test` | aiadmin:e | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/automation/runs` | aiadmin:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/outputs` | aiadmin:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| PUT | `/api/v1/ai/settings` | aiadmin:e | token | — | — | 4 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/templates` | aiadmin:c | token | — | — | 3 | `server/src/routes/ai.ts` |
| GET | `/api/v1/workflow-builder` | aiadmin:v | token | `workflowBuilder` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workflow-builder` | aiadmin:c | token | `workflowBuilder` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-builder/:id` | aiadmin:v | token | `workflowBuilder` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/workflow-builder/:id` | aiadmin:e | token | `workflowBuilder` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-builder/:id/history` | aiadmin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/workflow-builder/bulk-update` | aiadmin:e | token | `workflowBuilder` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-builder/export` | aiadmin:x | token | `workflowBuilder` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| workflowBuilder | `/workflow-builder` | `title` | `createdAt`, `status` | `status`, `appliesTo` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
