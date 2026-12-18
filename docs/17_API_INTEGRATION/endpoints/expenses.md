<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — expenses

**Status:** GENERATED · **Sources as of:** 2026-12-18 · 4 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/accounting/expenses` | expenses:c | token | — | yes | 4 | `server/src/routes/expenses.ts` |
| POST | `/api/v1/accounting/expenses/:id/approve` | expenses:a | token | — | — | 4 | `server/src/routes/expenses.ts` |
| POST | `/api/v1/accounting/expenses/:id/pay` | expenses:e | token | — | — | 5 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/summary` | expenses:v | token | — | — | 5 | `server/src/routes/expenses.ts` |

## Query contract for generated collection routes

_No generated collection routes in this domain._

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
