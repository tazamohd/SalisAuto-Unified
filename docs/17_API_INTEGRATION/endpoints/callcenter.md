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

**Status:** GENERATED · **Sources as of:** 2026-12-31 · 22 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/call-center/follow-ups` | callcenter:v | token | — | — | 2 | `server/src/routes/call-center.ts` |
| GET | `/api/v1/call-logs` | callcenter:? | token | `callLogs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/call-logs` | callcenter:? | token | `callLogs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/call-logs/:id` | callcenter:? | token | `callLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/call-logs/:id` | callcenter:? | token | `callLogs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/call-logs/:id` | callcenter:? | token | `callLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/call-logs/:id/history` | callcenter:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/call-logs/bulk-delete` | callcenter:? | token | `callLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/call-logs/bulk-update` | callcenter:? | token | `callLogs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/call-logs/export` | callcenter:? | token | `callLogs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inbox/conversations` | callcenter:? | token | — | — | 3 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/inbox/quick-replies` | callcenter:? | token | — | — | 3 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/support-tickets` | callcenter:? | token | `supportTickets` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support-tickets/:id` | callcenter:? | token | `supportTickets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support-tickets/:id/history` | callcenter:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/support-tickets/export` | callcenter:? | token | `supportTickets` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/support/chat/threads` | callcenter:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads` | callcenter:c | token | — | — | 2 | `server/src/routes/chat.ts` |
| GET | `/api/v1/support/chat/threads/:id` | callcenter:v | token | — | — | 1 | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads/:id/messages` | callcenter:c | token | — | — | 1 | `server/src/routes/chat.ts` |
| POST | `/api/v1/support/chat/threads/:id/status` | callcenter:e | token | — | — | 1 | `server/src/routes/chat.ts` |
| GET | `/api/v1/support/reports/queue-summary` | callcenter:v | token | — | — | 1 | `server/src/routes/support-reports.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| supportTickets | `/support-tickets` | `subject`, `body` | `subject`, `priority`, `status`, `createdAt` | `status`, `priority` | createdAt desc | read-only |
| callLogs | `/call-logs` | `code`, `phone`, `customerName`, `vehicleLabel`, `agentName`, `jobCode`, `notes` | `code`, `startedAt`, `durationSeconds`, `status`, `direction`, `disposition`, `followUpDue`, `createdAt` | `status`, `direction`, `disposition`, `agentId`, `customerId`, `vehicleId`, `appointmentId`, `jobCardId`, `followUpDue` | startedAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
