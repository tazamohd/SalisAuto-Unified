<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — invoices

**Status:** GENERATED · **Sources as of:** 2026-12-29 · 56 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/billing/disputes/:id/resolve` | invoices:e | token | — | — | 2 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/invoices/:id` | invoices:v | token | — | — | 2 | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/invoices/:id/credit-notes` | invoices:e | token | — | — | 2 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/invoices/:id/disputes` | invoices:v | token | — | — | — | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/invoices/:id/disputes` | invoices:e | token | — | — | — | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/invoices/:id/fix-and-resubmit` | invoices:e | token | — | — | 2 | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/invoices/:id/short-pay` | invoices:e | token | — | — | 2 | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/invoices/:id/submit` | invoices:e | token | — | — | 2 | `server/src/routes/billing.ts` |
| POST | `/api/v1/billing/jobs/:id/invoices` | invoices:c | token | — | — | 3 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/partners/:id/exposure` | invoices:v | token | — | — | 2 | `server/src/routes/billing.ts` |
| PUT | `/api/v1/billing/partners/:id/hold` | invoices:e | token | — | — | 3 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/partners/:id/kpis` | invoices:v | token | — | — | 1 | `server/src/routes/billing.ts` |
| GET | `/api/v1/billing/partners/:id/would-exceed` | invoices:v | token | — | — | 2 | `server/src/routes/billing.ts` |
| GET | `/api/v1/credit-notes` | invoices:v | token | — | — | 2 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/credit-notes/:id` | invoices:v | token | — | — | 3 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/credit-notes/:id/cancel` | invoices:e | token | — | — | 2 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/credit-notes/:id/issue` | invoices:e | token | — | — | 20 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/debit-notes/:id` | invoices:v | token | — | — | 1 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/debit-notes/:id/cancel` | invoices:e | token | — | — | 1 | `server/src/routes/debit-notes.ts` |
| GET | `/api/v1/debit-notes/:id/credit-notes` | invoices:v | token | — | — | 2 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/debit-notes/:id/credit-notes` | invoices:e | token | — | yes | 5 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/debit-notes/:id/issue` | invoices:e | token | — | — | 7 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/estimates/:id/invoice` | invoices:c | token | — | yes | 20 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/fleet/billing` | invoices:v | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/fleet/release-overrides/:id/decision` | invoices:a | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/fleet/statements/issue` | invoices:c | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/insurance/settlement` | invoices:v | token | — | — | 2 | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/invoice-lines` | invoices:? | token | `invoiceLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/invoice-lines/:id` | invoices:? | token | `invoiceLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/invoice-lines/:id/history` | invoices:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/invoice-lines/export` | invoices:? | token | `invoiceLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/invoices` | invoices:? | token | `invoices` | — | 31 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/invoices` | invoices:c | token | — | yes | 93 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/:id` | invoices:? | token | `invoices` | — | 40 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/invoices/:id` | invoices:e | token | — | — | 24 | `server/src/routes/invoices.ts` |
| DELETE | `/api/v1/invoices/:id/apply-discount-code` | invoices:c | token | — | — | 2 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/invoices/:id/apply-discount-code` | invoices:c | token | — | — | 2 | `server/src/routes/promotions.ts` |
| GET | `/api/v1/invoices/:id/credit-notes` | invoices:v | token | — | — | 2 | `server/src/routes/invoices.ts` |
| POST | `/api/v1/invoices/:id/credit-notes` | invoices:e | token | — | yes | 20 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/:id/debit-notes` | invoices:v | token | — | — | 2 | `server/src/routes/debit-notes.ts` |
| POST | `/api/v1/invoices/:id/debit-notes` | invoices:e | token | — | yes | 7 | `server/src/routes/debit-notes.ts` |
| GET | `/api/v1/invoices/:id/history` | invoices:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/invoices/:id/issue` | invoices:e | token | — | — | 64 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/:id/lines` | invoices:v | token | — | — | 12 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/default-buyer` | invoices:c | token | — | — | 30 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/default-due-date` | invoices:c | token | — | — | 33 | `server/src/routes/invoices.ts` |
| GET | `/api/v1/invoices/export` | invoices:? | token | `invoices` | — | 29 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/invoices/summary` | invoices:v | token | — | — | 34 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/sales-targets` | invoices:v | token | — | — | 1 | `server/src/routes/sales-targets.ts` |
| POST | `/api/v1/sales-targets` | invoices:c | token | — | — | 1 | `server/src/routes/sales-targets.ts` |
| DELETE | `/api/v1/sales-targets/:id` | invoices:d | token | — | — | 1 | `server/src/routes/sales-targets.ts` |
| PATCH | `/api/v1/sales-targets/:id` | invoices:e | token | — | — | 1 | `server/src/routes/sales-targets.ts` |
| GET | `/api/v1/zatca/documents/:type/:id` | invoices:v | token | — | — | 2 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/invoices/:id/cancel` | invoices:e | token | — | — | 2 | `server/src/routes/zatca.ts` |
| GET | `/api/v1/zatca/submissions` | invoices:v | token | — | — | 2 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/submissions/drain` | invoices:e | token | — | — | 4 | `server/src/routes/zatca.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| invoices | `/invoices` | `code`, `customerName` | `code`, `customerName`, `dueDate`, `totalHalalas`, `status`, `createdAt` | `status`, `customerId`, `jobCardId` | createdAt asc | read-only |
| invoiceLines | `/invoice-lines` | `description`, `partSku` | `sort`, `createdAt` | `invoiceId`, `kind` | sort asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
