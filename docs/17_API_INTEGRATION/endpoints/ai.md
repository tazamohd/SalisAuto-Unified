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

**Status:** GENERATED · **Sources as of:** 2026-10-02 · 45 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/agents` | ai:v | token | `aiAgents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id` | ai:v | token | `aiAgents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/agents/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/agents/export` | ai:x | token | `aiAgents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/assistant/actions/:id/confirm` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/actions/:id/reject` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/assistant/threads` | ai:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/threads` | ai:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/assistant/threads/:id` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/assistant/threads/:id/messages` | ai:v | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/conversations` | ai:v | token | `conversations` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id` | ai:v | token | `conversations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/conversations/export` | ai:x | token | `conversations` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/explain` | ai:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/price-optimizer` | ai:v | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/price-optimizer` | ai:c | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/ai/price-optimizer/:id` | ai:d | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/price-optimizer/:id` | ai:v | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/ai/price-optimizer/:id` | ai:e | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/price-optimizer/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/ai/price-optimizer/bulk-delete` | ai:d | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/price-optimizer/bulk-update` | ai:e | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/price-optimizer/export` | ai:x | token | `intelligentPriceOptimizer` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/reports/usage-summary` | ai:v | token | — | — | 1 | `server/src/routes/ai-reports.ts` |
| GET | `/api/v1/ai/settings` | ai:v | token | — | — | 5 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/templates` | ai:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| GET | `/api/v1/emerging/next-gen` | ai:v | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/next-gen` | ai:c | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/emerging/next-gen/:id` | ai:d | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/:id` | ai:v | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/emerging/next-gen/:id` | ai:e | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/emerging/next-gen/bulk-delete` | ai:d | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/next-gen/bulk-update` | ai:e | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/next-gen/export` | ai:x | token | `nextGenTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies` | ai:v | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/technologies` | ai:c | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/emerging/technologies/:id` | ai:d | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/:id` | ai:v | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/emerging/technologies/:id` | ai:e | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/:id/history` | ai:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/emerging/technologies/bulk-delete` | ai:d | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/emerging/technologies/bulk-update` | ai:e | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/emerging/technologies/export` | ai:x | token | `emergingTechnologies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| aiAgents | `/ai/agents` | `name`, `role`, `model` | `name`, `tasks`, `createdAt` | `status` | createdAt asc | read-only |
| conversations | `/ai/conversations` | `title`, `userName` | `title`, `conversationDate`, `messageCount` | — | createdAt asc | read-only |
| emergingTechnologies | `/emerging/technologies` | `name`, `category` | `name`, `category`, `maturity`, `relevance`, `createdAt` | `category`, `maturity`, `relevance` | createdAt desc | yes |
| intelligentPriceOptimizer | `/ai/price-optimizer` | `partNumber`, `partName` | `partNumber`, `partName`, `status`, `confidence`, `createdAt` | `status` | createdAt desc | yes |
| nextGenTechnologies | `/emerging/next-gen` | `name`, `domain` | `name`, `domain`, `readiness`, `status`, `createdAt` | `domain`, `readiness`, `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
