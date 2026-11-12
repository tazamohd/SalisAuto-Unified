<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — execreports

**Status:** GENERATED · **Sources as of:** 2026-10-26 · 5 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/bi/reports/heatmap` | execreports:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/bi/reports/kpis` | execreports:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/bi/reports/overview` | execreports:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/bi/reports/profit` | execreports:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/bi/reports/revenue-by-service` | execreports:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
