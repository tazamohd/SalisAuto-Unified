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

**Status:** GENERATED · **Sources as of:** 2026-12-30 · 37 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/accounting/supplier-bills/:id/payments` | payments:c | token | — | yes | 10 | `server/src/routes/payables.ts` |
| POST | `/api/v1/billing/payments` | payments:c | token | — | yes | 3 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/payments/:id` | payments:v | token | — | — | 2 | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/payments/:id/allocate` | payments:c | token | — | — | 3 | `server/src/routes/billing.ts` |
| POST | `/api/v1/credit-notes/:id/card-refund` | payments:c | token | — | yes | 6 | `server/src/routes/payments.ts` |
| POST | `/api/v1/credit-notes/:id/refund` | payments:c | token | — | yes | 9 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/daily-close` | payments:v | token | — | — | 3 | `server/src/routes/daily-close.ts` |
| POST | `/api/v1/daily-close` | payments:a | token | — | yes | 3 | `server/src/routes/daily-close.ts` |
| POST | `/api/v1/debit-notes/:id/payments` | payments:c | token | — | yes | 6 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/fleet/payment-notices/:id/allocate` | payments:c | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/fleet/payment-notices/:id/reject` | payments:c | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/gateway-payments/:id/apply` | payments:c | token | — | — | 1 | `server/src/routes/payments.ts` |
| POST | `/api/v1/gateway-payments/:id/cancel` | payments:c | token | — | — | 1 | `server/src/routes/payments.ts` |
| POST | `/api/v1/gateway-payments/:id/confirm` | payments:c | token | — | — | 7 | `server/src/routes/payments.ts` |
| POST | `/api/v1/gateway-payments/:id/refund-unapplied` | payments:c | token | — | yes | 1 | `server/src/routes/payments.ts` |
| GET | `/api/v1/gateway-payments/:id/refunds` | payments:v | token | — | — | 1 | `server/src/routes/payments.ts` |
| GET | `/api/v1/gateway-payments/attention` | payments:v | token | — | — | 2 | `server/src/routes/payments.ts` |
| POST | `/api/v1/gateway-refunds/:id/resolve` | payments:c | token | — | — | 2 | `server/src/routes/payments.ts` |
| POST | `/api/v1/insurance-claims/:id/pay` | payments:e | token | — | — | 8 | `server/src/routes/insurance-claims.ts` |
| POST | `/api/v1/insurance/remittances` | payments:c | token | — | — | 3 | `server/src/routes/insurance-flow.ts` |
| POST | `/api/v1/invoices/:id/checkout` | payments:c | token | — | yes | 8 | `server/src/routes/payments.ts` |
| GET | `/api/v1/invoices/:id/gateway-payments` | payments:v | token | — | — | 2 | `server/src/routes/payments.ts` |
| GET | `/api/v1/invoices/:id/payments` | payments:v | token | — | — | 6 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/invoices/:id/payments` | payments:c | token | — | yes | 43 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/jobs/:id/insurance-claim/deductible-payment` | payments:c | token | — | — | 3 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/payments` | payments:? | token | `payments` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/:id` | payments:? | token | `payments` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/:id/history` | payments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/payments/export` | payments:? | token | `payments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/payments/gateway` | payments:v | token | — | — | 6 | `server/src/routes/payments.ts` |
| GET | `/api/v1/receipts` | payments:? | token | `receipts` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/receipts` | payments:c | token | — | yes | 8 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/receipts/:id` | payments:? | token | `receipts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/receipts/:id/email` | payments:c | token | — | — | 1 | `server/src/routes/messaging.ts` |
| GET | `/api/v1/receipts/:id/history` | payments:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/receipts/export` | payments:? | token | `receipts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/repair-cases/:id/payments` | payments:e | token | — | — | 3 | `server/src/routes/repair-cases.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| invoicePayments | `/payments` | `reference`, `method` | `paidOn`, `amountHalalas`, `createdAt` | `invoiceId`, `method` | paidOn asc | read-only |
| receipts | `/receipts` | `code`, `customerName`, `invoiceCode` | `code`, `receiptDate`, `amountHalalas`, `createdAt` | `status`, `method` | createdAt asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
