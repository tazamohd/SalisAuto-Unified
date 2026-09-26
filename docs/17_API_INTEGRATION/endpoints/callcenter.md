<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — callcenter

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 10 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/support-tickets` | callcenter:v | token | `supportTickets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support-tickets/:id` | callcenter:v | token | `supportTickets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support-tickets/:id/history` | callcenter:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/support-tickets/export` | callcenter:x | token | `supportTickets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support/chat/threads` | callcenter:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads` | callcenter:c | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/support/chat/threads/:id` | callcenter:v | token | — | — | — | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads/:id/messages` | callcenter:c | token | — | — | — | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads/:id/status` | callcenter:e | token | — | — | — | `server/src/routes/chat.ts` |
| GET | `/api/v1/support/reports/queue-summary` | callcenter:v | token | — | — | 1 | `server/src/routes/support-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| supportTickets | `/support-tickets` | `subject`, `body` | `subject`, `priority`, `status`, `createdAt` | `status`, `priority` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
