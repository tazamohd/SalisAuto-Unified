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

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 15 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/automation/rules` | aiadmin:v | token | `automationRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/automation/rules` | aiadmin:c | token | `automationRules` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/rules/:id` | aiadmin:v | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/rules/:id/history` | aiadmin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/ai/automation/rules/bulk-delete` | aiadmin:d | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/ai/automation/rules/bulk-update` | aiadmin:e | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/rules/export` | aiadmin:x | token | `automationRules` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/runs` | aiadmin:v | token | `automationRuns` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/runs/:id` | aiadmin:v | token | `automationRuns` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/automation/runs/:id/history` | aiadmin:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/ai/automation/runs/export` | aiadmin:x | token | `automationRuns` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/ai/model-settings` | aiadmin:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| PUT | `/api/v1/ai/model-settings` | aiadmin:e | token | — | — | 1 | `server/src/routes/ai.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| automationRules | `/ai/automation/rules` | `code`, `name`, `description` | `code`, `name`, `trigger`, `status`, `createdAt` | `status`, `trigger` | createdAt desc | yes |
| automationRuns | `/ai/automation/runs` | `ruleCode`, `ruleName`, `eventRef` | `ranAt`, `status`, `ruleCode` | `status`, `ruleId`, `trigger` | ranAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
