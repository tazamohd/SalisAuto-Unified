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

**Status:** GENERATED · **Sources as of:** 2026-12-24 · 8 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/accounting/expenses` | expenses:? | token | `expenses` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses` | expenses:c | token | — | yes | 6 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id` | expenses:? | token | `expenses` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses/:id/approve` | expenses:a | token | — | — | 5 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id/history` | expenses:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/expenses/:id/pay` | expenses:e | token | — | — | 6 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/export` | expenses:? | token | `expenses` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses/summary` | expenses:v | token | — | — | 6 | `server/src/routes/expenses.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| expenses | `/accounting/expenses` | `code`, `category`, `vendor` | `code`, `expenseDate`, `amountHalalas`, `status` | `status`, `category` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
