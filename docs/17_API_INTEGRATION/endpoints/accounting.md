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

**Status:** GENERATED · **Sources as of:** 2026-10-02 · 104 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/accounting/coa` | accounting:v | token | `chartOfAccounts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id` | accounting:v | token | `chartOfAccounts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/coa/export` | accounting:x | token | `chartOfAccounts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/contracts` | accounting:v | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/contracts` | accounting:c | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/contracts/:id` | accounting:d | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/contracts/:id` | accounting:v | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/contracts/:id` | accounting:e | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/contracts/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/contracts/bulk-delete` | accounting:d | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/contracts/bulk-update` | accounting:e | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/contracts/export` | accounting:x | token | `contractManagementTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses` | accounting:v | token | `expenses` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses/:id` | accounting:v | token | `expenses` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses/:id/approve` | accounting:a | token | — | — | 2 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/expenses/:id/pay` | accounting:e | token | — | — | — | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/export` | accounting:x | token | `expenses` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries` | accounting:v | token | `journalEntries` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries/:id` | accounting:v | token | `journalEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/journal-entries/export` | accounting:x | token | `journalEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/partners-account` | accounting:v | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/partners-account` | accounting:c | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/partners-account/:id` | accounting:d | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/partners-account/:id` | accounting:v | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/partners-account/:id` | accounting:e | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/partners-account/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/partners-account/bulk-delete` | accounting:d | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/partners-account/bulk-update` | accounting:e | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/partners-account/export` | accounting:x | token | `partnersCurrentAccount` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payables/summary` | accounting:v | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/reports/net-income-by-year` | accounting:v | token | — | — | 1 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/reports/trial-balance` | accounting:v | token | — | — | 3 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/supplier-bills` | accounting:v | token | `supplierBills` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/supplier-bills` | accounting:c | token | — | yes | 2 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id` | accounting:v | token | `supplierBills` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/supplier-bills/:id` | accounting:e | token | — | — | — | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/payments` | accounting:v | token | — | — | 2 | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/post` | accounting:a | token | — | — | — | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/void` | accounting:v | token | — | — | — | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/export` | accounting:x | token | `supplierBills` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax/return` | accounting:v | token | — | — | 3 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/bank-statements` | accounting:v | token | `bankStatements` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id` | accounting:v | token | `bankStatements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bank-statements/:id/match` | accounting:e | token | — | — | — | `server/src/routes/bank.ts` |
| GET | `/api/v1/bank-statements/export` | accounting:x | token | `bankStatements` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties` | accounting:v | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties` | accounting:c | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/equipment-warranties/:id` | accounting:d | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id` | accounting:v | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/equipment-warranties/:id` | accounting:e | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/equipment-warranties/bulk-delete` | accounting:d | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties/bulk-update` | accounting:e | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/export` | accounting:x | token | `equipmentWarranties` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/budgets` | accounting:v | token | `budgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/budgets` | accounting:c | token | `budgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/finance/budgets/:id` | accounting:d | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/budgets/:id` | accounting:v | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/finance/budgets/:id` | accounting:e | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/budgets/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/finance/budgets/bulk-delete` | accounting:d | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/budgets/bulk-update` | accounting:e | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/budgets/export` | accounting:x | token | `budgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/capital-assets` | accounting:v | token | `capitalAssets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/capital-assets` | accounting:c | token | `capitalAssets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/finance/capital-assets/:id` | accounting:d | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/capital-assets/:id` | accounting:v | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/finance/capital-assets/:id` | accounting:e | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/capital-assets/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/finance/capital-assets/bulk-delete` | accounting:d | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/capital-assets/bulk-update` | accounting:e | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/capital-assets/export` | accounting:x | token | `capitalAssets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/cash-flow` | accounting:v | token | `cashFlowEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/cash-flow` | accounting:c | token | `cashFlowEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/finance/cash-flow/:id` | accounting:d | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/cash-flow/:id` | accounting:v | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/finance/cash-flow/:id` | accounting:e | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/cash-flow/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/finance/cash-flow/bulk-delete` | accounting:d | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/cash-flow/bulk-update` | accounting:e | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/cash-flow/export` | accounting:x | token | `cashFlowEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/loss-entries` | accounting:v | token | `lossEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/loss-entries` | accounting:c | token | `lossEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/finance/loss-entries/:id` | accounting:d | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/loss-entries/:id` | accounting:v | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/finance/loss-entries/:id` | accounting:e | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/loss-entries/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/finance/loss-entries/bulk-delete` | accounting:d | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/finance/loss-entries/bulk-update` | accounting:e | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/finance/loss-entries/export` | accounting:x | token | `lossEntries` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports` | accounting:v | token | `savedReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports` | accounting:c | token | `savedReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/saved-reports/:id` | accounting:d | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id` | accounting:v | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/saved-reports/:id` | accounting:e | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id/history` | accounting:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/saved-reports/bulk-delete` | accounting:d | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports/bulk-update` | accounting:e | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/export` | accounting:x | token | `savedReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| chartOfAccounts | `/accounting/coa` | `code`, `name` | `code`, `name`, `balanceHalalas` | `type`, `parentId` | code asc | read-only |
| journalEntries | `/accounting/journal-entries` | `code`, `ref`, `narration` | `code`, `entryDate`, `debitHalalas`, `status` | `status` | createdAt asc | read-only |
| expenses | `/accounting/expenses` | `code`, `category`, `vendor` | `code`, `expenseDate`, `amountHalalas`, `status` | `status`, `category` | createdAt asc | read-only |
| bankStatements | `/bank-statements` | `description`, `reference` | `statementDate`, `amountHalalas`, `createdAt` | `matched`, `direction` | statementDate desc | read-only |
| savedReports | `/saved-reports` | `name`, `source` | `name`, `createdAt` | `source` | createdAt desc | yes |
| equipmentWarranties | `/equipment-warranties` | `warrantyNumber`, `itemName`, `provider` | `warrantyNumber`, `itemName`, `endDate`, `status`, `createdAt` | `status`, `coverage` | endDate asc | yes |
| supplierBills | `/accounting/supplier-bills` | `code`, `supplierName`, `supplierBillNumber` | `code`, `billDate`, `dueDate`, `grossHalalas`, `status`, `supplierName`, `createdAt` | `status`, `supplierId`, `purchaseOrderId` | dueDate asc | read-only |
| budgetManagement | `/finance/budgets` | `department`, `category` | `department`, `category`, `fiscalYear`, `status`, `createdAt` | `status`, `fiscalYear` | createdAt asc | yes |
| capitalManagement | `/finance/capital-assets` | `code`, `name`, `category` | `code`, `name`, `category`, `status`, `createdAt` | `status`, `depreciationMethod` | createdAt asc | yes |
| cashFlowStatement | `/finance/cash-flow` | `category`, `description`, `reference` | `activityType`, `category`, `entryDate`, `createdAt` | `activityType` | entryDate desc | yes |
| lossAccount | `/finance/loss-entries` | `accountName`, `category`, `description` | `accountName`, `category`, `lossDate`, `status`, `createdAt` | `status` | lossDate desc | yes |
| contractManagement | `/accounting/contracts` | `partyName`, `contractType` | `partyName`, `contractType`, `status`, `startDate`, `createdAt` | `status`, `contractType` | createdAt desc | yes |
| partnersCurrentAccount | `/accounting/partners-account` | `partnerName`, `reference` | `partnerName`, `partnerType`, `transactionDate`, `transactionType`, `createdAt` | `partnerType`, `transactionType` | transactionDate desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
