<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema.ts
       - server/drizzle/*.sql
-->

# ACCOUNTING ERD

**Status:** GENERATED · **Sources as of:** 2026-11-16 · 5 tables

### ACCOUNTING

```mermaid
erDiagram
  chart_of_accounts {
    varchar id PK
    varchar code
    varchar name
    varchar type
    bigint balance_halalas
    integer children_count
    varchar parent_id FK
    varchar name_ar
    varchar account_type
    boolean reconcile
    varchar currency
    boolean deprecated
    text note
    varchar odoo_external_id FK
  }
  journal_entries {
    varchar id PK
    varchar code
    date entry_date
    varchar ref
    text narration
    bigint debit_halalas
    bigint credit_halalas
    varchar status
    varchar source
    varchar source_id FK
    varchar journal_id FK
    varchar move_type
    varchar partner_id FK
    varchar state
  }
  expenses {
    varchar id PK
    varchar code
    date expense_date
    varchar category
    varchar vendor
    bigint amount_halalas
    varchar status
  }
  bank_statements {
    varchar id PK
    date statement_date
    varchar description
    varchar reference
    varchar bank_account
    bigint amount_halalas
    varchar direction
    boolean matched
    varchar matched_receipt_id FK
    varchar matched_account_payment_id FK
    varchar matched_journal_entry_id FK
    timestamptz matched_at
  }
  saved_reports {
    varchar id PK
    varchar name
    varchar source
    varchar owner_name
    jsonb definition
  }
  journal_entries |o--o{ bank_statements : "matched_journal_entry_id"
```


| Table | Purpose |
| --- | --- |
| `chart_of_accounts` | — |
| `journal_entries` | The general-ledger entry header. A posted entry is append-only in the database (OC-01, `drizzle/0106`): triggers refuse UPDATE, DELETE and TRUNCATE once `status |
| `expenses` | — |
| `bank_statements` | Bank statement lines (F-028). The *bank* side of a reconciliation — one row per line on an imported statement — so BankReconciliation has something to match the |
| `saved_reports` | Saved report definitions (F-028). Lets CustomReports persist a report — its name, the source it runs over, and the filter/column selection as JSON — so a user c |
