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

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 27 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/agents` | ai:v | token | `aiAgents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id` | ai:v | token | `aiAgents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/agents/export` | ai:x | token | `aiAgents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/summary` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/chat` | ai:c | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/conversations` | ai:v | token | `conversations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id` | ai:v | token | `conversations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/conversations/:id/messages` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/conversations/export` | ai:x | token | `conversations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/damage/jobs/:id` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage/jobs/:id/assess` | ai:c | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/fraud/review` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/prompts` | ai:v | token | `aiPrompts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/prompts` | ai:c | token | `aiPrompts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/ai/prompts/:id` | ai:d | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/prompts/:id` | ai:v | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/ai/prompts/:id` | ai:e | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/prompts/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/ai/prompts/bulk-delete` | ai:d | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/prompts/bulk-update` | ai:e | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/prompts/export` | ai:x | token | `aiPrompts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | token | — | — | 1 | `server/src/routes/ai-reports.ts` |
| GET | `/api/v1/ai/service-advisor/vehicles/:id` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/service-advisor/vehicles/:id/recommend` | ai:c | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/status` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| aiAgents | `/ai/agents` | `name`, `role`, `model` | `name`, `tasks`, `createdAt` | `status` | createdAt asc | read-only |
| conversations | `/ai/conversations` | `title`, `userName` | `title`, `conversationDate`, `messageCount`, `createdAt` | `channel` | createdAt asc | read-only |
| aiPrompts | `/ai/prompts` | `code`, `title`, `body`, `description` | `code`, `title`, `versionNo`, `status`, `createdAt`, `publishedAt` | `status`, `category`, `code` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
