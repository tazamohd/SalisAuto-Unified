<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — accounting

**Status:** GENERATED · **Sources as of:** 2026-11-12 · 71 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/accounting/coa` | accounting:v | token | `chartOfAccounts` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id` | accounting:v | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/coa/export` | accounting:x | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses` | accounting:v | token | `expenses` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses/:id` | accounting:v | token | `expenses` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses/:id/approve` | accounting:a | token | — | — | 1 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/expenses/:id/pay` | accounting:e | token | — | — | 2 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/export` | accounting:x | token | `expenses` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries` | accounting:v | token | `journalEntries` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries/:id` | accounting:v | token | `journalEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/journal-entries/export` | accounting:x | token | `journalEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-items/:kind/:id` | accounting:v | token | — | — | 1 | `server/src/routes/journal-items.ts` |
| GET | `/api/v1/accounting/opening-balances` | accounting:v | token | — | — | — | `server/src/routes/opening-balances.ts` |
| POST | `/api/v1/accounting/opening-balances` | accounting:c | token | — | — | — | `server/src/routes/opening-balances.ts` |
| GET | `/api/v1/accounting/payables/summary` | accounting:v | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/reports/account-activity` | accounting:v | token | — | — | 2 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/cash-flow` | accounting:v | token | — | — | 2 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/net-income-by-year` | accounting:v | token | — | — | 2 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/reports/statements` | accounting:v | token | — | — | 4 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/trial-balance` | accounting:v | token | — | — | 4 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/supplier-bills` | accounting:v | token | `supplierBills` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/supplier-bills` | accounting:c | token | — | yes | 3 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id` | accounting:v | token | `supplierBills` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/supplier-bills/:id` | accounting:e | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/lines` | accounting:v | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/payments` | accounting:v | token | — | — | 2 | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/post` | accounting:a | token | — | — | 3 | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/void` | accounting:v | token | — | — | 2 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/export` | accounting:x | token | `supplierBills` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax/return` | accounting:v | token | — | — | 5 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/bank-statements` | accounting:v | token | `bankStatements` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id` | accounting:v | token | `bankStatements` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/bank-statements/:id/match` | accounting:e | token | — | — | 5 | `server/src/routes/bank.ts` |
| GET | `/api/v1/bank-statements/export` | accounting:x | token | `bankStatements` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/budgets` | accounting:v | token | — | — | 1 | `server/src/routes/budgets.ts` |
| POST | `/api/v1/budgets` | accounting:c | token | — | — | 1 | `server/src/routes/budgets.ts` |
| PATCH | `/api/v1/budgets/:id` | accounting:e | token | — | — | 1 | `server/src/routes/budgets.ts` |
| POST | `/api/v1/budgets/:id/transition` | accounting:v | token | — | — | 1 | `server/src/routes/budgets.ts` |
| GET | `/api/v1/contracts` | accounting:v | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/contracts` | accounting:c | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/contracts/:id` | accounting:d | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/:id` | accounting:v | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/contracts/:id` | accounting:e | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/contracts/bulk-delete` | accounting:d | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/contracts/bulk-update` | accounting:e | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/export` | accounting:x | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/summary` | accounting:v | token | — | — | 2 | `server/src/routes/compliance-reports.ts` |
| GET | `/api/v1/equipment-warranties` | accounting:v | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties` | accounting:c | token | `equipmentWarranties` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/equipment-warranties/:id` | accounting:d | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id` | accounting:v | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/equipment-warranties/:id` | accounting:e | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/equipment-warranties/bulk-delete` | accounting:d | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties/bulk-update` | accounting:e | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/export` | accounting:x | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports` | accounting:v | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports` | accounting:c | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/saved-reports/:id` | accounting:d | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id` | accounting:v | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/saved-reports/:id` | accounting:e | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/saved-reports/bulk-delete` | accounting:d | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports/bulk-update` | accounting:e | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/export` | accounting:x | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| chartOfAccounts | `/accounting/coa` | `code`, `name` | `code`, `name`, `balanceHalalas` | `type`, `parentId` | code asc | read-only |
| journalEntries | `/accounting/journal-entries` | `code`, `ref`, `narration`, `journalLines.accountCode`, `journalLines.narration`, `chartOfAccounts.name` | `code`, `entryDate`, `debitHalalas`, `status` | `status` | createdAt asc | read-only |
| expenses | `/accounting/expenses` | `code`, `category`, `vendor` | `code`, `expenseDate`, `amountHalalas`, `status` | `status`, `category` | createdAt asc | read-only |
| bankStatements | `/bank-statements` | `description`, `reference` | `statementDate`, `amountHalalas`, `createdAt` | `matched`, `direction` | statementDate desc | read-only |
| savedReports | `/saved-reports` | `name`, `source` | `name`, `createdAt` | `source` | createdAt desc | yes |
| equipmentWarranties | `/equipment-warranties` | `warrantyNumber`, `itemName`, `provider` | `warrantyNumber`, `itemName`, `endDate`, `status`, `createdAt` | `status`, `coverage` | endDate asc | yes |
| contracts | `/contracts` | `code`, `title`, `counterpartyName` | `code`, `title`, `counterpartyName`, `startDate`, `endDate`, `valueHalalas`, `status`, `createdAt` | `status`, `counterpartyType`, `contractType` | createdAt desc | yes |
| supplierBills | `/accounting/supplier-bills` | `code`, `supplierName`, `supplierBillNumber` | `code`, `billDate`, `dueDate`, `grossHalalas`, `status`, `supplierName`, `createdAt` | `status`, `supplierId`, `purchaseOrderId` | dueDate asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
