# SALIS AUTO — Finance & Accounting backlog (Odoo-style)

Source: Claude Code handoff prompt v1 · 2026-11-04. 80 tasks, IDs A1–H7, grouped into packages.
Tick a task only when its package is accepted (gates green, verified, committed).

## Phase 1 — Launch

### F1-01 · Chart of accounts model and groups
- [x] A1 Odoo fields on `chart_of_accounts` (name_ar, account_type, reconcile, currency, deprecated, note, odoo_external_id)
- [x] A2 `account_groups` table with RLS
- [x] A3 Writable CoA registry entry; refusals (delete with lines, post to group/deprecated); CoA tree screen with roll-up balances

### F1-02 · Saudi garage template + seed at sign-up
- [x] A4 `server/src/accounting/templates/sa-garage.ts` bilingual chart, journals, taxes, terms, defaults
- [x] A5 Seed inside registration transaction; idempotent backfill script

### F1-03 · Default accounts, journals, sequences
- [x] A6 `company_accounting_settings` default accounts
- [x] A7 `account_journals` (sale, purchase, bank, cash, general)
- [x] A8 Gapless per-journal-per-year sequences; posting callers resolve accounts; no literals

### F1-04 · Moves and items
- [x] A9 Odoo columns on `journal_entries`
- [x] A10 Odoo columns on `journal_lines`; `journal_line_reconcile_state`; 0106 untouched

### F1-05 · Partners and payment terms
- [x] B1 `partners` table + backfill, non-null `partner_id` everywhere (F1-05: new postings write the partner id; F1-04 rows keep the customer / supplier id and are resolved by the presenter, 0106)
- [x] B2 Identification, VAT, CR, national address (F1-05)
- [x] B3 Customer accounting fields (customer_kind, receivable, credit limit, terms) (F1-05)
- [x] B4 Vendor accounting fields (F1-05)
- [x] B5 `payment_terms` + `computeDueDate` (F1-05)

### F1-06 · Taxes and invoices as moves
- [x] D2 `account_taxes` with grids and accounts
- [x] C1 Invoice lines carry tax_id and income account; discount account
- [x] C2 Invoices and credit notes as out_invoice / out_refund moves
- [x] C3 Shared payment-state chip

### F1-07 · Payments, matching, cash/bank journals, on-account
- [x] C4 `payments` through outstanding accounts
- [x] C5 Payment method → journal per branch
- [x] C6 Register Payment API + wizard
- [x] C7 Matching engine (partial/full reconciles)
- [x] D1 On-account release (D7) in gate pass

### F1-08 · Import from Odoo: chart, partners, external IDs
- [x] G1 `odoo_external_ids`
- [x] G2 `odoo-accounts` import entity
- [x] G3 `odoo-partners` import entity; screen 09

### F1-09 · UX shell, roles, core reports, cleanup
- [ ] H1 Accounting sidebar group, six Odoo tabs
- [ ] H2 Finance glossary
- [ ] H3 Job card Delivery & billing panel (screen 01)
- [ ] H4 `FinanceList` / `FinanceForm` shared components
- [ ] H6 Real Configuration pages (replace MOCK_CONFIG)
- [ ] H7 Fix FR-FIN-003 §2.3; supersede E-finance-erp.md
- [ ] F1 Finance roles in rbac.ts
- [ ] F2 Trial balance + General Ledger drill-down

## Phase 2 — Daily accounting
- [ ] F2-01 A11, A12 · Manual entries + Journal Items
- [ ] F2-02 B6, B7, B8, B9 · Partner controls
- [ ] F2-03 C8, C9, C10, C11, C12 · Bills, statements, aging
- [ ] F2-04 E1, E2, E3, E4 · Inventory accounting
- [ ] F2-05 E5, E6 · Expenses + advances
- [ ] F2-06 D3, D4, D5, D6, D7 · Cash and bank
- [ ] F2-07 D8, F7 · VAT return + lock dates
- [ ] F2-08 F3, F4, F5, F6 · Reports + dashboard + analytic + chatter
- [ ] F2-09 G4, G5, G6, G7 · Migration completion
- [ ] F2-10 H5 · Purchasing flow

## Phase 3 — Full ERP
- [ ] F3-01 C13, C14 · Payables automation
- [ ] F3-02 E7, E8, E9 · Payroll accounting
- [ ] F3-03 E10, E11 · Assets + deferrals
- [ ] F3-04 D9, F8 · Year-end + zakat
- [ ] F3-05 F9, G8, G9 · Group + history + live sync
