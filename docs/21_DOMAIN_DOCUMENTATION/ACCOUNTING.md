<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — Accounting and finance

**Status:** GENERATED · **Capability:** CAP-ACCOUNTING · **Sources as of:** 2026-11-29

## Purpose and scope

This domain serves the objective **OBJ-CASH** (Shorten the cash cycle). It comprises 43 screens, 252 API endpoints and 2 entities, gated by the `accounting`, `insurance` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `accounting:vax` `insurance:vax` |
| superadmin | platform | unlimited | `accounting:v` `insurance:v` |
| manager | external | may not approve | `accounting:vx` `insurance:vx` |
| accountant | all | SAR 25,000 | `accounting:vcedax` `insurance:vcedax` |
| test | all | unlimited | `accounting:vcedax` `insurance:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `expenses` | 15 | yes | yes | yes | yes | `amount_halalas` |
| `contracts` | 26 | yes | yes | yes | yes | `value_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `expenses` | `org_id` | `organizations` | mandatory | FK |
| `expenses` | `branch_id` | `branches` | optional | **convention only** |
| `contracts` | `org_id` | `organizations` | mandatory | FK |
| `contracts` | `branch_id` | `branches` | optional | **convention only** |
| `contracts` | `customer_id` | `customers` | optional | **convention only** |
| `contracts` | `supplier_id` | `suppliers` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/accounting/account-groups` | accounting:? | generated | — | 2 |
| POST | `/api/v1/accounting/account-groups` | accounting:? | generated | — | 1 |
| DELETE | `/api/v1/accounting/account-groups/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/account-groups/:id` | accounting:? | generated | — | 1 |
| PATCH | `/api/v1/accounting/account-groups/:id` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/account-groups/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/account-groups/bulk-delete` | accounting:? | generated | — | **0** |
| POST | `/api/v1/accounting/account-groups/bulk-update` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/account-groups/export` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/bank-accounts/summary` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/accounting/coa` | accounting:? | generated | — | 7 |
| POST | `/api/v1/accounting/coa` | accounting:? | generated | — | 5 |
| DELETE | `/api/v1/accounting/coa/:id` | accounting:? | generated | — | 3 |
| GET | `/api/v1/accounting/coa/:id` | accounting:? | generated | — | 3 |
| PATCH | `/api/v1/accounting/coa/:id` | accounting:? | generated | — | 3 |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/accounting/coa/bulk-delete` | accounting:? | generated | — | 2 |
| POST | `/api/v1/accounting/coa/bulk-update` | accounting:? | generated | — | 2 |
| GET | `/api/v1/accounting/coa/export` | accounting:? | generated | — | 3 |
| GET | `/api/v1/accounting/expenses` | accounting:? | generated | — | 3 |
| GET | `/api/v1/accounting/expenses/:id` | accounting:? | generated | — | 3 |
| POST | `/api/v1/accounting/expenses/:id/approve` | accounting:a | explicit | — | 2 |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/accounting/expenses/:id/pay` | accounting:e | explicit | — | 3 |
| GET | `/api/v1/accounting/expenses/export` | accounting:? | generated | — | 2 |
| GET | `/api/v1/accounting/expenses/summary` | accounting:v | explicit | — | 3 |
| GET | `/api/v1/accounting/journal-entries` | accounting:? | generated | — | 7 |
| POST | `/api/v1/accounting/journal-entries` | accounting:c | explicit | — | 6 |
| GET | `/api/v1/accounting/journal-entries/:id` | accounting:? | generated | — | 4 |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/accounting/journal-entries/:id/lines` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/accounting/journal-entries/:id/reverse` | accounting:a | explicit | — | 3 |
| GET | `/api/v1/accounting/journal-entries/export` | accounting:? | generated | — | 4 |
| GET | `/api/v1/accounting/journal-items/:kind/:id` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/accounting/journals` | accounting:? | generated | — | 2 |
| POST | `/api/v1/accounting/journals` | accounting:? | generated | — | 2 |
| GET | `/api/v1/accounting/journals/:id` | accounting:? | generated | — | **0** |
| PATCH | `/api/v1/accounting/journals/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/journals/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/journals/bulk-update` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/journals/export` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/opening-balances` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/opening-balances` | accounting:c | explicit | — | **0** |
| GET | `/api/v1/accounting/payables/summary` | accounting:v | explicit | — | 3 |
| GET | `/api/v1/accounting/payment-method-lines` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/payment-method-lines` | accounting:? | generated | — | 1 |
| DELETE | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | generated | — | **0** |
| PATCH | `/api/v1/accounting/payment-method-lines/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/payment-method-lines/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/payment-method-lines/bulk-delete` | accounting:? | generated | — | **0** |
| POST | `/api/v1/accounting/payment-method-lines/bulk-update` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/payment-method-lines/export` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/payment-terms` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/payment-terms` | accounting:? | generated | — | 1 |
| DELETE | `/api/v1/accounting/payment-terms/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/payment-terms/:id` | accounting:? | generated | — | **0** |
| PATCH | `/api/v1/accounting/payment-terms/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/payment-terms/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/payment-terms/bulk-delete` | accounting:? | generated | — | **0** |
| POST | `/api/v1/accounting/payment-terms/bulk-update` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/payment-terms/export` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/payments` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/payments` | accounting:c | explicit | yes | 7 |
| GET | `/api/v1/accounting/payments/:id` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/payments/:id/cancel` | accounting:e | explicit | yes | 3 |
| GET | `/api/v1/accounting/payments/:id/history` | accounting:v | explicit | — | **0** |
| GET | `/api/v1/accounting/payments/export` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/periods` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/accounting/periods/:period/lock` | accounting:a | explicit | — | 2 |
| POST | `/api/v1/accounting/periods/:period/unlock` | accounting:a | explicit | — | 2 |
| GET | `/api/v1/accounting/reports/account-activity` | accounting:v | explicit | — | 4 |
| GET | `/api/v1/accounting/reports/aging` | accounting:v | explicit | — | 3 |
| GET | `/api/v1/accounting/reports/cash-flow` | accounting:v | explicit | — | 3 |
| GET | `/api/v1/accounting/reports/general-ledger` | accounting:v | explicit | — | 2 |
| GET | `/api/v1/accounting/reports/net-income-by-year` | accounting:v | explicit | — | 4 |
| GET | `/api/v1/accounting/reports/partner-ledger` | accounting:v | explicit | — | 3 |
| GET | `/api/v1/accounting/reports/statements` | accounting:v | explicit | — | 6 |
| GET | `/api/v1/accounting/reports/trial-balance` | accounting:v | explicit | — | 5 |
| GET | `/api/v1/accounting/reports/trial-balance-by-period` | accounting:v | explicit | — | 2 |
| GET | `/api/v1/accounting/settings` | accounting:v | explicit | — | 2 |
| PATCH | `/api/v1/accounting/settings` | accounting:e | explicit | — | 2 |
| GET | `/api/v1/accounting/supplier-bills` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/supplier-bills` | accounting:c | explicit | yes | 10 |
| GET | `/api/v1/accounting/supplier-bills/:id` | accounting:? | generated | — | 2 |
| PATCH | `/api/v1/accounting/supplier-bills/:id` | accounting:e | explicit | — | 1 |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v | explicit | — | **0** |
| GET | `/api/v1/accounting/supplier-bills/:id/lines` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/accounting/supplier-bills/:id/payments` | accounting:v | explicit | — | 2 |
| POST | `/api/v1/accounting/supplier-bills/:id/post` | accounting:a | explicit | — | 10 |
| POST | `/api/v1/accounting/supplier-bills/:id/void` | accounting:v | explicit | — | 5 |
| GET | `/api/v1/accounting/supplier-bills/export` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/tax-grids` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/tax-grids/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/tax-grids/:id/history` | accounting:v | explicit | — | **0** |
| GET | `/api/v1/accounting/tax-grids/export` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/tax/return` | accounting:v | explicit | — | 5 |
| GET | `/api/v1/accounting/taxes` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/taxes` | accounting:? | generated | — | 4 |
| DELETE | `/api/v1/accounting/taxes/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/taxes/:id` | accounting:? | generated | — | 1 |
| PATCH | `/api/v1/accounting/taxes/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/accounting/taxes/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/accounting/taxes/bulk-delete` | accounting:? | generated | — | **0** |
| POST | `/api/v1/accounting/taxes/bulk-update` | accounting:? | generated | — | **0** |
| GET | `/api/v1/accounting/taxes/export` | accounting:? | generated | — | 1 |
| POST | `/api/v1/accounting/year-end-close` | accounting:a | explicit | — | 1 |
| GET | `/api/v1/accounting/year-end-closes` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/bank-statements` | accounting:? | generated | — | 4 |
| GET | `/api/v1/bank-statements/:id` | accounting:? | generated | — | 4 |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/bank-statements/:id/match` | accounting:e | explicit | — | 6 |
| GET | `/api/v1/bank-statements/export` | accounting:? | generated | — | 3 |
| POST | `/api/v1/bank-statements/import` | — | explicit | — | 2 |
| GET | `/api/v1/bank-statements/match-queue` | accounting:v | explicit | — | 4 |
| POST | `/api/v1/bank-statements/sync` | accounting:c | explicit | — | 2 |
| GET | `/api/v1/budgets` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/budgets` | accounting:c | explicit | — | 2 |
| PATCH | `/api/v1/budgets/:id` | accounting:e | explicit | — | 1 |
| POST | `/api/v1/budgets/:id/transition` | accounting:v | explicit | — | 1 |
| GET | `/api/v1/contracts` | accounting:? | generated | — | 2 |
| POST | `/api/v1/contracts` | accounting:? | generated | — | 2 |
| DELETE | `/api/v1/contracts/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/contracts/:id` | accounting:? | generated | — | 2 |
| PATCH | `/api/v1/contracts/:id` | accounting:? | generated | — | 1 |
| GET | `/api/v1/contracts/:id/history` | accounting:v | explicit | — | **0** |
| POST | `/api/v1/contracts/bulk-delete` | accounting:? | generated | — | 1 |
| POST | `/api/v1/contracts/bulk-update` | accounting:? | generated | — | 1 |
| GET | `/api/v1/contracts/export` | accounting:? | generated | — | 1 |
| GET | `/api/v1/contracts/summary` | accounting:v | explicit | — | 2 |
| GET | `/api/v1/equipment-warranties` | accounting:? | generated | — | 3 |
| POST | `/api/v1/equipment-warranties` | accounting:? | generated | — | 5 |
| DELETE | `/api/v1/equipment-warranties/:id` | accounting:? | generated | — | 3 |
| GET | `/api/v1/equipment-warranties/:id` | accounting:? | generated | — | 4 |
| PATCH | `/api/v1/equipment-warranties/:id` | accounting:? | generated | — | 3 |
| GET | `/api/v1/equipment-warranties/:id/history` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/equipment-warranties/bulk-delete` | accounting:? | generated | — | 2 |
| POST | `/api/v1/equipment-warranties/bulk-update` | accounting:? | generated | — | 2 |
| GET | `/api/v1/equipment-warranties/export` | accounting:? | generated | — | 3 |
| GET | `/api/v1/equipment-warranties/summary` | accounting:v | explicit | — | 4 |
| GET | `/api/v1/insurance-case-events` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-case-events/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-case-events/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/insurance-case-events/export` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-claim-supplements` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-claim-supplements/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-claim-supplements/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/insurance-claim-supplements/export` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-claims` | insurance:? | generated | — | 9 |
| POST | `/api/v1/insurance-claims` | insurance:c | explicit | — | 14 |
| GET | `/api/v1/insurance-claims/:id` | insurance:? | generated | — | 3 |
| POST | `/api/v1/insurance-claims/:id/approve` | insurance:a | explicit | — | 5 |
| POST | `/api/v1/insurance-claims/:id/authorize` | insurance:a | explicit | — | 2 |
| GET | `/api/v1/insurance-claims/:id/case` | insurance:v | explicit | — | 2 |
| POST | `/api/v1/insurance-claims/:id/events` | insurance:c | explicit | — | 1 |
| GET | `/api/v1/insurance-claims/:id/history` | insurance:v | explicit | — | 1 |
| POST | `/api/v1/insurance-claims/:id/pay` | insurance:e | explicit | — | 5 |
| POST | `/api/v1/insurance-claims/:id/reject` | insurance:a | explicit | — | 2 |
| POST | `/api/v1/insurance-claims/:id/supplements` | insurance:c | explicit | — | 2 |
| GET | `/api/v1/insurance-claims/export` | insurance:? | generated | — | 3 |
| GET | `/api/v1/insurance-incident-parties` | insurance:? | generated | — | 2 |
| GET | `/api/v1/insurance-incident-parties/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-incident-parties/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/insurance-incident-parties/export` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-incidents` | insurance:? | generated | — | 2 |
| POST | `/api/v1/insurance-incidents` | insurance:c | explicit | — | 1 |
| GET | `/api/v1/insurance-incidents/:id` | insurance:? | generated | — | 1 |
| POST | `/api/v1/insurance-incidents/:id/claims` | insurance:c | explicit | — | 1 |
| POST | `/api/v1/insurance-incidents/:id/events` | insurance:c | explicit | — | 1 |
| GET | `/api/v1/insurance-incidents/:id/history` | insurance:v | explicit | — | **0** |
| POST | `/api/v1/insurance-incidents/:id/parties` | insurance:c | explicit | — | 1 |
| GET | `/api/v1/insurance-incidents/export` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-policies` | insurance:? | generated | — | 8 |
| GET | `/api/v1/insurance-policies/:id` | insurance:? | generated | — | 3 |
| GET | `/api/v1/insurance-policies/:id/history` | insurance:v | explicit | — | 1 |
| GET | `/api/v1/insurance-policies/export` | insurance:? | generated | — | 3 |
| GET | `/api/v1/insurance-providers` | insurance:? | generated | — | 2 |
| POST | `/api/v1/insurance-providers` | insurance:? | generated | — | 2 |
| DELETE | `/api/v1/insurance-providers/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-providers/:id` | insurance:? | generated | — | 1 |
| PATCH | `/api/v1/insurance-providers/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-providers/:id/history` | insurance:v | explicit | — | **0** |
| POST | `/api/v1/insurance-providers/bulk-delete` | insurance:? | generated | — | 1 |
| POST | `/api/v1/insurance-providers/bulk-update` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-providers/export` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-repair-authorizations` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-repair-authorizations/:id` | insurance:? | generated | — | 1 |
| GET | `/api/v1/insurance-repair-authorizations/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/insurance-repair-authorizations/export` | insurance:? | generated | — | 1 |
| POST | `/api/v1/insurance-supplements/:id/respond` | insurance:a | explicit | — | 1 |
| GET | `/api/v1/insurance/claims/summary` | insurance:v | explicit | — | 1 |
| GET | `/api/v1/loan-contracts` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loan-contracts/:id` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loan-contracts/:id/history` | insurance:v | explicit | — | 1 |
| GET | `/api/v1/loan-contracts/export` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loan-repayments` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loan-repayments/:id` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loan-repayments/:id/history` | insurance:v | explicit | — | 1 |
| GET | `/api/v1/loan-repayments/export` | insurance:? | generated | — | 2 |
| GET | `/api/v1/loans/summary` | insurance:v | explicit | — | 1 |
| POST | `/api/v1/parts/supplier-bills/:id/lines` | accounting:e | explicit | — | 2 |
| GET | `/api/v1/repair-case-decisions` | insurance:? | generated | — | 1 |
| GET | `/api/v1/repair-case-decisions/:id` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-decisions/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/repair-case-decisions/export` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-lines` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-lines/:id` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-lines/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/repair-case-lines/export` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-photos` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-photos/:id` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-case-photos/:id/file` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/repair-case-photos/:id/history` | insurance:v | explicit | — | **0** |
| GET | `/api/v1/repair-case-photos/export` | insurance:? | generated | — | **0** |
| GET | `/api/v1/repair-cases` | insurance:? | generated | — | 1 |
| POST | `/api/v1/repair-cases` | insurance:c | explicit | — | 1 |
| GET | `/api/v1/repair-cases/:id` | insurance:? | generated | — | **0** |
| POST | `/api/v1/repair-cases/:id/close` | insurance:a | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/complete` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/confirm-references` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/consent` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/consent-otp/request` | insurance:e | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/consent-otp/verify` | insurance:e | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/consent/withdraw` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/decision` | insurance:a | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/finish` | insurance:e | explicit | — | 1 |
| GET | `/api/v1/repair-cases/:id/history` | insurance:v | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/lines` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/link-invoices` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/parts-invoice` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/payments` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/photos` | insurance:e | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/photos/:photoId/remove` | insurance:e | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/signoff` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/signoff-otp/request` | insurance:e | explicit | — | **0** |
| POST | `/api/v1/repair-cases/:id/start-repair` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/submit` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/supplement` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/verification-complete` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/verify-holder` | insurance:e | explicit | — | 1 |
| POST | `/api/v1/repair-cases/:id/void` | insurance:e | explicit | — | 1 |
| GET | `/api/v1/repair-cases/:id/workspace` | insurance:v | explicit | — | 1 |
| GET | `/api/v1/repair-cases/export` | insurance:? | generated | — | **0** |
| GET | `/api/v1/saved-reports` | accounting:? | generated | — | 3 |
| POST | `/api/v1/saved-reports` | accounting:? | generated | — | 3 |
| DELETE | `/api/v1/saved-reports/:id` | accounting:? | generated | — | 2 |
| GET | `/api/v1/saved-reports/:id` | accounting:? | generated | — | 3 |
| PATCH | `/api/v1/saved-reports/:id` | accounting:? | generated | — | 2 |
| GET | `/api/v1/saved-reports/:id/history` | accounting:v | explicit | — | 1 |
| POST | `/api/v1/saved-reports/bulk-delete` | accounting:? | generated | — | 2 |
| POST | `/api/v1/saved-reports/bulk-update` | accounting:? | generated | — | 2 |
| GET | `/api/v1/saved-reports/export` | accounting:? | generated | — | 3 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-INSURANCE-FLOW-claimStageOf | I1: the current stage (the first one not done). | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-coverageSplitOf | I1 coverage split: the policyholder's deductible (incl. VAT, capped at the total) and the insurer's share of a total incl. VAT. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-customerStepsOf | I4: which of the six customer steps are done and which is current. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-deductibleIsInvoiceable | Whether a deductible can be invoiced to the halala: some net amount plus its 15% VAT reaches it exactly. The server refuses one that cannot. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-INSURANCE_REPAIR_CHECK_KEYS | `INSURANCE_REPAIR_CHECK_KEYS` | CONSTANT | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-insuranceInvoiceSplit | The two invoices an insurance release raises. The deductible (incl. VAT) is capped at the approved total; its net comes off the insurer's invoice as a discount, so each invoice carries VAT on its own net. Null when the deductible cannot be invoiced to the halala. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-insuranceRepairChecks | HANDOFF §6: repair starts only with the authorization issued AND the deductible paid (a zero deductible needs no payment). | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-insuranceSlaOf | The insurer's 24 h from submission. Not submitted: no clock. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-insurerTotalsOf | I2 totals. `insurerPays` is the insurer invoice's total, i.e. approved subtotal + VAT − deductible; with VAT rounded per invoice it can differ from that formula by at most one halala, and the invoice wins. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-linesWithoutPhoto | `linesWithoutPhoto` | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-missingPhotoSuggestionOf | The I1 suggestion, or null when every line has a photo. Never applied. | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-settlementKpisOf | I3 KPIs. Outstanding = invoiced − received − short-paid; the oldest age is the most days past due among invoices still owed (0 if none is late). | HELPER | `packages/contract/src/rules/insurance-flow.ts` |
| BR-INSURANCE-FLOW-settlementStatusOf | An insurer invoice's I3 state and its day count (late, or left). | HELPER | `packages/contract/src/rules/insurance-flow.ts` |

## Lifecycles

### `BUDGET_TRANSITIONS` (budget)

**Declared transition table** — 4 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> approved
  submitted --> draft
  approved --> closed
```

### `INSURANCE_POLICY_STATUS_TRANSITIONS` (insurance)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> expired
  active --> cancelled
```

### `INSURANCE_CLAIM_STATUS_TRANSITIONS` (insurance)

**Declared transition table** — 5 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  submitted --> under_review
  submitted --> approved
  submitted --> rejected
  under_review --> approved
  under_review --> rejected
  approved --> paid
```

### `LOAN_CONTRACT_STATUS_TRANSITIONS` (loan)

**Declared transition table** — 4 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> settled
  active --> defaulted
  active --> cancelled
  defaulted --> settled
```

### `LOAN_REPAYMENT_STATUS_TRANSITIONS` (loan)

**Declared transition table** — 3 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  due --> paid
  due --> overdue
  overdue --> paid
```

### `REPAIR_CASE_STAGE_TRANSITIONS` (repair-case)

**Declared transition table** — 8 states, 12 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  intake --> verify
  intake --> closed
  verify --> evidence
  verify --> closed
  evidence --> review
  review --> repair
  review --> evidence
  review --> closed
  repair --> completion
  repair --> evidence
  completion --> settlement
  settlement --> closed
```

### `SUPPLIER_BILL_STATUS_TRANSITIONS` (supplierBill)

**Declared transition table** — 5 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> posted
  draft --> void
  posted --> partially_paid
  posted --> paid
  posted --> void
  partially_paid --> paid
```

### `WARRANTY_STATUS_TRANSITIONS` (warranty)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> claimed
  active --> expired
  claimed --> active
  claimed --> expired
```

### `fleetServiceRequestStatus` (fleet-flow)

**State set only** — states: `requested`, `checked_in`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetWalkInStatus` (fleet-flow)

**State set only** — states: `awaiting_fleet_confirmation`, `confirmed`, `declined`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetVehicleStage` (fleet-flow)

**State set only** — states: `awaiting_fleet_confirmation`, `checked_in`, `awaiting_approval`, `in_repair`, `waiting_part`, `qc`, `ready_for_pickup`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetPaymentNoticeStatus` (fleet-flow)

**State set only** — states: `submitted`, `allocated`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetInvoicePaymentStatus` (fleet-flow)

**State set only** — states: `unpaid`, `partial`, `paid`, `overdue`, `credited`. No transition table is declared; legal moves are whatever the route handlers check.

### `fleetReleaseOverrideStatus` (fleet-flow)

**State set only** — states: `pending`, `approved`, `declined`, `used`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceInvoicePaymentStatus` (insurance-flow)

**State set only** — states: `paid`, `short_paid`, `overdue`, `within_terms`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceFaultStatus` (insurance)

**State set only** — states: `own_fault`, `no_fault`, `shared`, `disputed`, `unknown`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceLiabilityStatus` (insurance)

**State set only** — states: `confirmed`, `pending`, `disputed`, `not_applicable`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceCoverageStatus` (insurance)

**State set only** — states: `pending`, `covered`, `partial`, `denied`, `review_required`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceRepairAuthStatus` (insurance)

**State set only** — states: `authorized`, `revoked`, `exhausted`, `expired`, `superseded`. No transition table is declared; legal moves are whatever the route handlers check.

### `insuranceSupplementStatus` (insurance)

**State set only** — states: `submitted`, `approved`, `rejected`, `withdrawn`. No transition table is declared; legal moves are whatever the route handlers check.

### `fiscalPeriodStatus` (ledger)

**State set only** — states: `open`, `locked`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-Close-The-Month | `/close-the-month` | app | yes | yes | yes | yes | verified | yes |
| D-BankReconciliation | `/bank-reconciliation` | app | yes | yes | yes | yes | verified | yes |
| D-ChartOfAccounts | `/chart-of-accounts` | app | yes | yes | yes | yes | verified | yes |
| D-Expenses | `/expenses` | app | yes | yes | yes | yes | verified | yes |
| D-FinancialReports | `/financial-reports` | app | yes | yes | yes | yes | verified | yes |
| D-FinancialStatements | `/financial-statements` | app | yes | yes | yes | yes | verified | yes |
| D-JournalEntries | `/journal-entries` | app | yes | yes | yes | yes | verified | yes |
| D-TaxManagement | `/tax-management` | app | yes | yes | yes | yes | verified | yes |
| D-Supplier-Bill-Detail | `/supplier-bill-detail` | app | yes | yes | yes | yes | verified | yes |
| D-Odoo-Import | `/accounting/configuration/import-odoo` | app | yes | yes | yes | yes | verified | yes |
| D-Accounting-Config | `/accounting/configuration` | app | yes | yes | yes | yes | verified | yes |
| D-Claim-Settlement | `/claims/settlements` | app | yes | yes | yes | yes | verified | yes |
| D-ClaimDetail | `/claims/detail` | app | yes | yes | yes | yes | verified | yes |
| D-ClaimSubmit | `/claims/new` | app | yes | yes | yes | yes | verified | yes |
| D-Accounting-Dashboard | `/accounting` | app | yes | yes | yes | yes | verified | yes |
| F-146 | `/general-ledger` | app | yes | yes | yes | yes | verified | yes |
| F-148 | `/trial-balance` | app | yes | yes | yes | yes | verified | yes |
| F-149 | `/balance-sheet` | app | yes | yes | yes | yes | verified | yes |
| F-150 | `/income-statement` | app | yes | yes | yes | yes | verified | yes |
| F-151 | `/cash-flow-statement` | app | yes | yes | yes | yes | verified | yes |
| F-153 | `/accounts-payable` | app | yes | yes | yes | yes | verified | yes |
| F-154 | `/bank-account-management` | app | yes | yes | yes | yes | verified | yes |
| F-155 | `/budget-management` | app | yes | yes | yes | yes | verified | yes |
| F-156 | `/capital-management` | app | yes | yes | yes | yes | verified | yes |
| F-157 | `/assets-management` | app | yes | yes | yes | yes | verified | yes |
| F-158 | `/liabilities-management` | app | yes | yes | yes | yes | verified | yes |
| F-159 | `/equity-management` | app | yes | yes | yes | yes | verified | yes |
| F-160 | `/retained-earnings` | app | yes | yes | yes | yes | verified | yes |
| F-161 | `/cost-centers` | app | yes | yes | yes | yes | verified | yes |
| F-162 | `/loss-account` | app | yes | yes | yes | yes | verified | yes |
| F-163 | `/partners-current-account` | app | yes | yes | yes | yes | verified | yes |
| F-164 | `/expense-tracking` | app | yes | yes | yes | yes | verified | yes |
| F-165 | `/expenses-management` | app | yes | yes | yes | yes | verified | yes |
| F-167 | `/accounting-integration` | app | yes | yes | yes | yes | verified | yes |
| F-168 | `/financial-settings` | app | yes | yes | yes | yes | verified | yes |
| F-169 | `/warranty-management` | app | yes | yes | yes | yes | verified | yes |
| F-170 | `/contract-management` | app | yes | yes | yes | yes | verified | yes |
| F-171 | `/insurance-claims` | app | yes | yes | yes | yes | verified | yes |
| F-183 | `/zatca-settings` | app | yes | yes | yes | yes | verified | yes |
| F-184 | `/vat-settings` | app | yes | yes | yes | yes | verified | yes |
| F-185 | `/zakat-settings` | app | yes | yes | yes | yes | verified | yes |
| F-212 | `/smart-contracts` | app | **mock** | — | — | — | verified | yes |
| F-238 | `/vehicle-cost-report` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **1 of 43 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **53 of 252 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **13 lifecycles (`fleetServiceRequestStatus`, `fleetWalkInStatus`, `fleetVehicleStage`, `fleetPaymentNoticeStatus`, `fleetInvoicePaymentStatus`, `fleetReleaseOverrideStatus`, `insuranceInvoicePaymentStatus`, `insuranceFaultStatus`, `insuranceLiabilityStatus`, `insuranceCoverageStatus`, `insuranceRepairAuthStatus`, `insuranceSupplementStatus`, `fiscalPeriodStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **4 of 6 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **1 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/bank.ts`, `server/src/routes/expenses.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/insurance-flow.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
