<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — ai

**Status:** GENERATED · **Sources as of:** 2026-11-20 · 35 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/agents` | ai:? | token | `aiAgents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id` | ai:? | token | `aiAgents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/agents/export` | ai:? | token | `aiAgents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/assistant/actions/:id/confirm` | ai:v | token | — | yes | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/actions/:id/reject` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/assistant/threads` | ai:v | token | — | — | 4 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/threads` | ai:v | token | — | — | 5 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/assistant/threads/:id` | ai:v | token | — | — | 4 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/threads/:id/messages` | ai:v | token | — | yes | 3 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/conversations` | ai:? | token | `conversations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id` | ai:? | token | `conversations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/conversations/export` | ai:? | token | `conversations` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/explain` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | token | — | — | 1 | `server/src/routes/ai-reports.ts` |
| GET | `/api/v1/ai/settings` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/templates` | ai:v | token | — | — | 3 | `server/src/routes/ai.ts` |
| GET | `/api/v1/emerging-technologies` | ai:? | token | `emergingTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging-technologies/:id` | ai:? | token | `emergingTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging-technologies/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/emerging-technologies/export` | ai:? | token | `emergingTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/next-gen-technologies` | ai:? | token | `nextGenTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/next-gen-technologies/:id` | ai:? | token | `nextGenTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/next-gen-technologies/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/next-gen-technologies/export` | ai:? | token | `nextGenTechnologies` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-definitions` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workflow-definitions` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/workflow-definitions/:id` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-definitions/:id` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/workflow-definitions/:id` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-definitions/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/workflow-definitions/bulk-delete` | ai:? | token | `workflowDefinitions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/workflow-definitions/bulk-update` | ai:? | token | `workflowDefinitions` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workflow-definitions/export` | ai:? | token | `workflowDefinitions` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| aiAgents | `/ai/agents` | `name`, `role`, `model` | `name`, `tasks`, `createdAt` | `status` | createdAt asc | read-only |
| conversations | `/ai/conversations` | `title`, `userName` | `title`, `conversationDate`, `messageCount` | — | createdAt asc | read-only |
| emergingTechnologies | `/emerging-technologies` | `name`, `category` | `name`, `createdAt` | `status`, `integrationStatus` | createdAt desc | read-only |
| nextGenTechnologies | `/next-gen-technologies` | `name`, `category` | `name`, `createdAt` | `status`, `integrationStatus` | createdAt desc | read-only |
| workflowDefinitions | `/workflow-definitions` | `name` | `createdAt`, `name`, `status` | `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
