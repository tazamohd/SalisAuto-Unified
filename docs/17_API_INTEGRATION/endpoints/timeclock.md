<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — timeclock

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 13 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/time-clock/break/end` | timeclock:c | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| POST | `/api/v1/time-clock/break/start` | timeclock:c | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| POST | `/api/v1/time-clock/clock-in` | timeclock:c | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| POST | `/api/v1/time-clock/clock-out` | timeclock:c | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| GET | `/api/v1/time-clock/current` | timeclock:v | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| GET | `/api/v1/time-clock/entries` | timeclock:v | token | `timeClockEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/time-clock/entries/:id` | timeclock:v | token | `timeClockEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/time-clock/entries/:id/correct` | timeclock:e | token | — | — | — | `server/src/routes/time-clock.ts` |
| GET | `/api/v1/time-clock/entries/:id/history` | timeclock:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/time-clock/entries/:id/void` | timeclock:e | token | — | — | — | `server/src/routes/time-clock.ts` |
| GET | `/api/v1/time-clock/entries/export` | timeclock:x | token | `timeClockEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/time-clock/policy` | timeclock:v | token | — | — | 1 | `server/src/routes/time-clock.ts` |
| GET | `/api/v1/time-clock/summary` | timeclock:v | token | — | — | 1 | `server/src/routes/time-clock.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| timeClockEntries | `/time-clock/entries` | `technicianName`, `note` | `clockInAt`, `workDate`, `workedMinutes`, `status`, `createdAt` | `technicianId`, `status`, `workDate` | clockInAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
