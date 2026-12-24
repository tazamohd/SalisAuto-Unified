<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — payments

**Status:** GENERATED · **Sources as of:** 2026-12-24 · 28 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/accounting/supplier-bills/:id/payments` | payments:c | token | — | yes | 9 | `server/src/routes/payables.ts` |
| POST | `/api/v1/credit-notes/:id/card-refund` | payments:c | token | — | yes | 3 | `server/src/routes/payments.ts` |
| POST | `/api/v1/credit-notes/:id/refund` | payments:c | token | — | yes | 5 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/customers/:id/wallet` | payments:v | token | — | — | 1 | `server/src/routes/customer-wallet.ts` |
| POST | `/api/v1/customers/:id/wallet/cash-out` | payments:c | token | — | yes | 1 | `server/src/routes/customer-wallet.ts` |
| POST | `/api/v1/customers/:id/wallet/freeze` | payments:a | token | — | — | 1 | `server/src/routes/customer-wallet.ts` |
| POST | `/api/v1/customers/:id/wallet/movements/:movementId/reverse` | payments:a | token | — | yes | 1 | `server/src/routes/customer-wallet.ts` |
| POST | `/api/v1/customers/:id/wallet/unfreeze` | payments:a | token | — | — | 1 | `server/src/routes/customer-wallet.ts` |
| GET | `/api/v1/daily-close` | payments:v | token | — | — | 4 | `server/src/routes/daily-close.ts` |
| POST | `/api/v1/daily-close` | payments:a | token | — | yes | 3 | `server/src/routes/daily-close.ts` |
| POST | `/api/v1/debit-notes/:id/payments` | payments:c | token | — | yes | 3 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/gateway-payments/:id/confirm` | payments:c | token | — | — | 4 | `server/src/routes/payments.ts` |
| GET | `/api/v1/gateway-payments/:id/refunds` | payments:v | token | — | — | 1 | `server/src/routes/payments.ts` |
| POST | `/api/v1/invoices/:id/checkout` | payments:c | token | — | yes | 4 | `server/src/routes/payments.ts` |
| GET | `/api/v1/invoices/:id/gateway-payments` | payments:v | token | — | — | 2 | `server/src/routes/payments.ts` |
| GET | `/api/v1/invoices/:id/payments` | payments:v | token | — | — | 5 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/invoices/:id/payments` | payments:c | token | — | yes | 36 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/payments` | payments:? | token | `payments` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/:id` | payments:? | token | `payments` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/:id/history` | payments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/payments/export` | payments:? | token | `payments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/gateway` | payments:v | token | — | — | 4 | `server/src/routes/payments.ts` |
| GET | `/api/v1/receipts` | payments:? | token | `receipts` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/receipts` | payments:c | token | — | yes | 8 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/receipts/:id` | payments:? | token | `receipts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/receipts/:id/email` | payments:c | token | — | — | 1 | `server/src/routes/messaging.ts` |
| GET | `/api/v1/receipts/:id/history` | payments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/receipts/export` | payments:? | token | `receipts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| invoicePayments | `/payments` | `reference`, `method` | `paidOn`, `amountHalalas`, `createdAt` | `invoiceId`, `method` | paidOn asc | read-only |
| receipts | `/receipts` | `code`, `customerName`, `invoiceCode` | `code`, `receiptDate`, `amountHalalas`, `createdAt` | `status`, `method` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
