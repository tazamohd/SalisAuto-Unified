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

**Status:** GENERATED · **Sources as of:** 2026-12-17 · 151 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/accounting/account-groups` | accounting:? | token | `accountGroups` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/account-groups` | accounting:? | token | `accountGroups` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/account-groups/:id` | accounting:? | token | `accountGroups` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/account-groups/:id` | accounting:? | token | `accountGroups` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/account-groups/:id` | accounting:? | token | `accountGroups` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/account-groups/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/account-groups/bulk-delete` | accounting:? | token | `accountGroups` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/account-groups/bulk-update` | accounting:? | token | `accountGroups` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/account-groups/export` | accounting:? | token | `accountGroups` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PUT | `/api/v1/accounting/bank-accounts/opening-balance` | accounting:e | token | — | — | 1 | `server/src/routes/bank.ts` |
| GET | `/api/v1/accounting/bank-accounts/summary` | accounting:v | token | — | — | 2 | `server/src/routes/bank.ts` |
| GET | `/api/v1/accounting/coa` | accounting:? | token | `chartOfAccounts` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/coa` | accounting:? | token | `chartOfAccounts` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/coa/:id` | accounting:? | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id` | accounting:? | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/coa/:id` | accounting:? | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/coa/bulk-delete` | accounting:? | token | `chartOfAccounts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/coa/bulk-update` | accounting:? | token | `chartOfAccounts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/coa/export` | accounting:? | token | `chartOfAccounts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses` | accounting:? | token | `expenses` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses` | accounting:c | token | — | yes | 3 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id` | accounting:? | token | `expenses` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/expenses/:id/approve` | accounting:a | token | — | — | 3 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/expenses/:id/pay` | accounting:e | token | — | — | 4 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/expenses/export` | accounting:? | token | `expenses` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/expenses/summary` | accounting:v | token | — | — | 4 | `server/src/routes/expenses.ts` |
| GET | `/api/v1/accounting/journal-entries` | accounting:? | token | `journalEntries` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/journal-entries` | accounting:c | token | — | — | 6 | `server/src/routes/ledger.ts` |
| GET | `/api/v1/accounting/journal-entries/:id` | accounting:? | token | `journalEntries` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/journal-entries/:id/lines` | accounting:v | token | — | — | 1 | `server/src/routes/ledger.ts` |
| POST | `/api/v1/accounting/journal-entries/:id/reverse` | accounting:a | token | — | — | 3 | `server/src/routes/ledger.ts` |
| GET | `/api/v1/accounting/journal-entries/export` | accounting:? | token | `journalEntries` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journal-items/:kind/:id` | accounting:v | token | — | — | 1 | `server/src/routes/journal-items.ts` |
| GET | `/api/v1/accounting/journals` | accounting:? | token | `accountJournals` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/journals` | accounting:? | token | `accountJournals` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journals/:id` | accounting:? | token | `accountJournals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/journals/:id` | accounting:? | token | `accountJournals` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journals/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/journals/bulk-update` | accounting:? | token | `accountJournals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/journals/export` | accounting:? | token | `accountJournals` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/opening-balances` | accounting:v | token | — | — | 1 | `server/src/routes/opening-balances.ts` |
| POST | `/api/v1/accounting/opening-balances` | accounting:c | token | — | — | 1 | `server/src/routes/opening-balances.ts` |
| GET | `/api/v1/accounting/payables/summary` | accounting:v | token | — | — | 3 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/payment-method-lines` | accounting:? | token | `paymentMethodLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payment-method-lines` | accounting:? | token | `paymentMethodLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | token | `paymentMethodLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | token | `paymentMethodLines` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | token | `paymentMethodLines` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-method-lines/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/payment-method-lines/bulk-delete` | accounting:? | token | `paymentMethodLines` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payment-method-lines/bulk-update` | accounting:? | token | `paymentMethodLines` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-method-lines/export` | accounting:? | token | `paymentMethodLines` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-terms` | accounting:? | token | `paymentTerms` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payment-terms` | accounting:? | token | `paymentTerms` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/payment-terms/:id` | accounting:? | token | `paymentTerms` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-terms/:id` | accounting:? | token | `paymentTerms` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/payment-terms/:id` | accounting:? | token | `paymentTerms` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-terms/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/payment-terms/bulk-delete` | accounting:? | token | `paymentTerms` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payment-terms/bulk-update` | accounting:? | token | `paymentTerms` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payment-terms/export` | accounting:? | token | `paymentTerms` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/payments` | accounting:? | token | `accountPayments` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payments` | accounting:c | token | — | yes | 7 | `server/src/routes/accounting-payments.ts` |
| GET | `/api/v1/accounting/payments/:id` | accounting:? | token | `accountPayments` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/payments/:id/cancel` | accounting:e | token | — | yes | 3 | `server/src/routes/accounting-payments.ts` |
| GET | `/api/v1/accounting/payments/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/payments/export` | accounting:? | token | `accountPayments` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/periods` | accounting:v | token | — | — | 1 | `server/src/routes/ledger.ts` |
| POST | `/api/v1/accounting/periods/:period/lock` | accounting:a | token | — | — | 2 | `server/src/routes/ledger.ts` |
| POST | `/api/v1/accounting/periods/:period/unlock` | accounting:a | token | — | — | 2 | `server/src/routes/ledger.ts` |
| GET | `/api/v1/accounting/reports/account-activity` | accounting:v | token | — | — | 4 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/aging` | accounting:v | token | — | — | 3 | `server/src/routes/receivables.ts` |
| GET | `/api/v1/accounting/reports/cash-flow` | accounting:v | token | — | — | 3 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/general-ledger` | accounting:v | token | — | — | 2 | `server/src/routes/ledger-reports.ts` |
| GET | `/api/v1/accounting/reports/net-income-by-year` | accounting:v | token | — | — | 4 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/reports/partner-ledger` | accounting:v | token | — | — | 3 | `server/src/routes/receivables.ts` |
| GET | `/api/v1/accounting/reports/statements` | accounting:v | token | — | — | 6 | `server/src/routes/finance-statements.ts` |
| GET | `/api/v1/accounting/reports/trial-balance` | accounting:v | token | — | — | 5 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/reports/trial-balance-by-period` | accounting:v | token | — | — | 2 | `server/src/routes/ledger-reports.ts` |
| GET | `/api/v1/accounting/settings` | accounting:v | token | — | — | 2 | `server/src/routes/accounting-settings.ts` |
| PATCH | `/api/v1/accounting/settings` | accounting:e | token | — | — | 2 | `server/src/routes/accounting-settings.ts` |
| GET | `/api/v1/accounting/supplier-bills` | accounting:? | token | `supplierBills` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/supplier-bills` | accounting:c | token | — | yes | 10 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id` | accounting:? | token | `supplierBills` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/supplier-bills/:id` | accounting:e | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/lines` | accounting:v | token | — | — | 1 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/:id/payments` | accounting:v | token | — | — | 2 | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/post` | accounting:a | token | — | — | 10 | `server/src/routes/payables.ts` |
| POST | `/api/v1/accounting/supplier-bills/:id/void` | accounting:v | token | — | — | 5 | `server/src/routes/payables.ts` |
| GET | `/api/v1/accounting/supplier-bills/export` | accounting:? | token | `supplierBills` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax-grids` | accounting:? | token | `taxGrids` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax-grids/:id` | accounting:? | token | `taxGrids` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax-grids/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/accounting/tax-grids/export` | accounting:? | token | `taxGrids` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/tax/return` | accounting:v | token | — | — | 5 | `server/src/routes/finance-reports.ts` |
| GET | `/api/v1/accounting/taxes` | accounting:? | token | `accountTaxes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/taxes` | accounting:? | token | `accountTaxes` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/accounting/taxes/:id` | accounting:? | token | `accountTaxes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/taxes/:id` | accounting:? | token | `accountTaxes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/accounting/taxes/:id` | accounting:? | token | `accountTaxes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/taxes/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/accounting/taxes/bulk-delete` | accounting:? | token | `accountTaxes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/taxes/bulk-update` | accounting:? | token | `accountTaxes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/accounting/taxes/export` | accounting:? | token | `accountTaxes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/accounting/year-end-close` | accounting:a | token | — | — | 1 | `server/src/routes/year-end-close.ts` |
| GET | `/api/v1/accounting/year-end-closes` | accounting:v | token | — | — | 1 | `server/src/routes/year-end-close.ts` |
| GET | `/api/v1/bank-statements` | accounting:? | token | `bankStatements` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id` | accounting:? | token | `bankStatements` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/bank-statements/:id/match` | accounting:e | token | — | — | 6 | `server/src/routes/bank.ts` |
| GET | `/api/v1/bank-statements/export` | accounting:? | token | `bankStatements` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bank-statements/import` | — | token | — | — | 2 | `server/src/routes/bank.ts` |
| GET | `/api/v1/bank-statements/match-queue` | accounting:v | token | — | — | 4 | `server/src/routes/bank.ts` |
| POST | `/api/v1/bank-statements/sync` | accounting:c | token | — | — | 2 | `server/src/routes/bank.ts` |
| GET | `/api/v1/budgets` | accounting:v | token | — | — | 1 | `server/src/routes/budgets.ts` |
| POST | `/api/v1/budgets` | accounting:c | token | — | — | 2 | `server/src/routes/budgets.ts` |
| PATCH | `/api/v1/budgets/:id` | accounting:e | token | — | — | 1 | `server/src/routes/budgets.ts` |
| POST | `/api/v1/budgets/:id/transition` | accounting:v | token | — | — | 1 | `server/src/routes/budgets.ts` |
| GET | `/api/v1/contracts` | accounting:? | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/contracts` | accounting:? | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/contracts/:id` | accounting:? | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/:id` | accounting:? | token | `contracts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/contracts/:id` | accounting:? | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/contracts/bulk-delete` | accounting:? | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/contracts/bulk-update` | accounting:? | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/export` | accounting:? | token | `contracts` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/contracts/summary` | accounting:v | token | — | — | 2 | `server/src/routes/compliance-reports.ts` |
| GET | `/api/v1/equipment-warranties` | accounting:? | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties` | accounting:? | token | `equipmentWarranties` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/equipment-warranties/:id` | accounting:? | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id` | accounting:? | token | `equipmentWarranties` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/equipment-warranties/:id` | accounting:? | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/equipment-warranties/bulk-delete` | accounting:? | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/equipment-warranties/bulk-update` | accounting:? | token | `equipmentWarranties` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/export` | accounting:? | token | `equipmentWarranties` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/equipment-warranties/summary` | accounting:v | token | — | — | 4 | `server/src/routes/equipment-warranties.ts` |
| GET | `/api/v1/saved-reports` | accounting:? | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports` | accounting:? | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/saved-reports/:id` | accounting:? | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id` | accounting:? | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/saved-reports/:id` | accounting:? | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/:id/history` | accounting:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/saved-reports/bulk-delete` | accounting:? | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/saved-reports/bulk-update` | accounting:? | token | `savedReports` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/saved-reports/export` | accounting:? | token | `savedReports` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| paymentMethodLines | `/accounting/payment-method-lines` | `name`, `nameAr`, `methodCode` | `sequence`, `name`, `createdAt` | `journalId`, `methodCode`, `paymentType`, `active`, `branchId` | sequence asc | yes |
| accountPayments | `/accounting/payments` | `memo`, `reference` | `paymentDate`, `amountHalalas`, `createdAt` | `state`, `paymentType`, `partnerType`, `partnerId`, `journalId`, `source` | createdAt desc | read-only |
| chartOfAccounts | `/accounting/coa` | `code`, `name`, `nameAr` | `code`, `name`, `balanceHalalas` | `type`, `parentId`, `accountType`, `groupId`, `deprecated` | code asc | yes |
| accountGroups | `/accounting/account-groups` | `name`, `nameAr`, `codePrefixStart` | `codePrefixStart`, `name` | `parentId` | codePrefixStart asc | yes |
| accountJournals | `/accounting/journals` | `code`, `name`, `nameAr` | `code`, `name`, `type` | `type`, `active`, `branchId` | code asc | yes |
| journalEntries | `/accounting/journal-entries` | `code`, `ref`, `narration`, `journalLines.accountCode`, `journalLines.narration`, `chartOfAccounts.name` | `code`, `entryDate`, `debitHalalas`, `status` | `status` | createdAt asc | read-only |
| paymentTerms | `/accounting/payment-terms` | `name`, `nameAr` | `name`, `createdAt` | `active` | name asc | yes |
| accountTaxes | `/accounting/taxes` | `code`, `name`, `nameAr` | `code`, `name`, `sequence`, `createdAt` | `active`, `typeTaxUse`, `treatment` | sequence asc | yes |
| taxGrids | `/accounting/tax-grids` | `code`, `name`, `nameAr` | `code`, `name`, `createdAt` | `kind` | code asc | read-only |
| expenses | `/accounting/expenses` | `code`, `category`, `vendor` | `code`, `expenseDate`, `amountHalalas`, `status` | `status`, `category` | createdAt asc | read-only |
| bankStatements | `/bank-statements` | `description`, `reference` | `statementDate`, `amountHalalas`, `createdAt` | `matched`, `direction` | statementDate desc | read-only |
| savedReports | `/saved-reports` | `name`, `source` | `name`, `createdAt` | `source` | createdAt desc | yes |
| equipmentWarranties | `/equipment-warranties` | `warrantyNumber`, `itemName`, `provider` | `warrantyNumber`, `itemName`, `endDate`, `status`, `createdAt` | `status`, `coverage` | endDate asc | yes |
| contracts | `/contracts` | `code`, `title`, `counterpartyName` | `code`, `title`, `counterpartyName`, `startDate`, `endDate`, `valueHalalas`, `status`, `createdAt` | `status`, `counterpartyType`, `contractType` | createdAt desc | yes |
| supplierBills | `/accounting/supplier-bills` | `code`, `supplierName`, `supplierBillNumber` | `code`, `billDate`, `dueDate`, `grossHalalas`, `status`, `supplierName`, `createdAt` | `status`, `supplierId`, `purchaseOrderId` | dueDate asc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
