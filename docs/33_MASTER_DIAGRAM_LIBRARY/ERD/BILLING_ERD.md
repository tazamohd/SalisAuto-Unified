<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/data.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/db/schema.ts
       - server/drizzle/*.sql
-->

# BILLING ERD

**Status:** GENERATED · **Sources as of:** 2026-11-29 · 4 tables

### BILLING

```mermaid
erDiagram
  invoices {
    varchar id PK
    varchar code
    varchar customer_id FK
    varchar customer_name
    varchar job_card_id FK
    varchar estimate_id FK
    varchar vehicle_id FK
    date due_date
    varchar status
    bigint subtotal_halalas
    bigint tax_halalas
    bigint discount_halalas
    varchar discount_code_id FK
    bigint total_halalas
  }
  invoice_lines {
    varchar id PK
    varchar invoice_id FK
    varchar description
    varchar description_ar
    varchar kind
    numeric qty
    bigint unit_price_halalas
    varchar part_sku
    integer sort
    varchar canned_job_id FK
    varchar tax_id FK
    varchar income_account_id FK
  }
  payments {
    varchar id PK
    varchar invoice_id FK
    date paid_on
    varchar method
    varchar method_ar
    varchar reference
    bigint amount_halalas
    text note
    varchar partner_id FK
  }
  receipts {
    varchar id PK
    varchar code
    date receipt_date
    varchar customer_name
    varchar invoice_code
    varchar method
    bigint amount_halalas
    varchar status
  }
  invoices ||--o{ invoice_lines : "org_id"
  invoices ||--o{ invoice_lines : "invoice_id"
  invoices ||--o{ payments : "org_id"
  invoices |o--o{ payments : "invoice_id"
```


| Table | Purpose |
| --- | --- |
| `invoices` | — |
| `invoice_lines` | — |
| `payments` | — |
| `receipts` | — |
