# Accounting Finance Double Entry Saudi Gaap Zatca

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/accounting_finance_double_entry_saudi_gaap_zatca_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's Accounting & Finance module is a full double-entry accounting system aligned with Saudi GAAP, designed natively for the Saudi Arabian market with ZATCA e-invoicing (Phase 1 and Phase 2), 15% VAT auto-calculation, 15-digit TRN validation, and 2.5% Zakat calculation built into the core. The module is organised around eight primary surfaces: Chart of Accounts, Journal Entries, Accounts Receivable, Accounts Payable, Banking & Reconciliation, Budget Management, Financial Reports (P&L, Balance Sheet, Cash Flow, Trial Balance), and Compliance. The chart of accounts uses the numeric 1000–5000 series (1000 Assets, 2000 Liabilities, 3000 Equity, 4000 Income, 5000 Expenses) with sub-codes for current vs fixed assets, current vs long-term liabilities, service vs parts revenue, and COGS vs operating expenses. AR uses standard aging buckets (Current, 31-60, 61-90, 90+); AP enforces 3-way matching (PO + Goods Receipt + Vendor Invoice). The system supports four budget types (Operating, Capital, Cash, Department) and a documented seven-step month-end close that culminates in VAT and ZATCA submission. Invoices auto-generate from completed job cards, embed a Base64-encoded TLV ZATCA QR co

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

Chart of Accounts — Saudi GAAP Walkthrough 3. Journal Entries & The Accounting Cycle 4. Daily Operations — Customer Invoicing 5. Daily Operations — Recording Payments 6.

## 2. Source-document key facts

Accounts Receivable & Aging 7. Accounts Payable & 3-Way Matching 8. Banking & Reconciliation 9. Budget Management — Four Budget Types 10.

## 3. Technical surface area

Financial Reports — P&L, Balance Sheet, Cash Flow, Trial Balance 11. Saudi Compliance — VAT, ZATCA, Zakat 12. Month-End Close — Seven-Step Procedure 13. Pre-Built Templates & Custom Reports 14.

## 4. Operational workflows

Practical Use Cases 15. Sources & Audiences --- The Accounting & Finance module sits behind the `/accounting-dashboard` route and is organised into the following surfaces. ``` ┌──────────────────────────────────────┐ │ /accounting-dashboard │ └──────────────────────────────────────┘ │ ┌──────────────────────────┼──────────────────────────┐ │ │ │ ▼ ▼ ▼ Chart of Accounts Journal Entries Financial Reports │ (P&L, BS, CF, TB) │ ┌──────────────────────────┼──────────────────────────┐ │ │ │ ▼ ▼ ▼ Accounts Receivable Accounts Payable Banking (Customer invoices, (Supplier bills, (Bank accounts, collections, aging) 3-way matching) reconciliation) │ ▼ Budget Management (Operating, Capital, Cash, Dept) │ ▼ Compliance (VAT, Zakat, ZATCA) ``` The module owners are the **Finance Manager** (full module, configuration, approvals, financial sign-off) and the **Accountant** (day-to-day transactions, month-end close support). The **Compliance Officer** consumes the VAT / ZATCA outputs for submission.

## 5. Compliance and audit posture

The **Business Owner** consumes the financial reports for review. The **Purchase Agent** and the **Service Advisor** are upstream — POs and invoices originate in their workflows and flow into AP and AR respectively. --- The Chart of Accounts (COA) is pre-seeded with a Saudi-GAAP-aligned structure using the standard numeric 1000–5000 series. Custom accounts can be added at Accounting → Chart of Accounts → Add Account.

## 6. Risk and exposure analysis

``` 1000 — Assets 1100 — Current Assets 1110 — Cash and Cash Equivalents 1120 — Accounts Receivable 1130 — Inventory (Spare Parts) 1140 — Prepaid Expenses 1200 — Fixed Assets 1210 — Equipment and Machinery 1220 — Vehicles 1230 — Furniture and Fixtures 1240 — Accumulated Depreciation (contra-asset) 2000 — Liabilities 2100 — Current Liabilities 2110 — Accounts Payable 2120 — VAT Payable (output VAT collected pending remittance) 2130 — Accruals 2140 — Short-term Loans 2200 — Long-term Liabilities 2210 — Long-term Loans 2220 — End-of-Service Gratuity Provision 3000 — Equity 3100 — Owner's Capital 3200 — Retained Earnings 3300 — Current Year Earnings 4000 — Income 4100 — Service Revenue (labour) 4200 — Parts Revenue 4300 — Other Income (warranty recoveries, gain on disposal) 5000 — Expenses 5100 — Cost of Goods Sold (COGS) 5110 — Parts Used 5120 — Direct Labour 5200 — Operating Expenses 5210 — Rent 5220 — Utilities 5230 — Marketing 5240 — Insurance 5300 — Payroll 5310 — Salaries 5320 — GOSI Contributions (employer share) 5330 — End-of-Service Gratuity (current year accrual) 5400 — Depreciation ``` - The COA aligns with **Saudi GAAP** for accepted statement presentation while remaining IFRS-compatible. Saudi GAAP is converging with IFRS; the numbering is a common-practice presentation choice. - **VAT Payable** is a single account at 2120 — its balance at period close equals the net VAT remittance due to ZATCA. - **Accumulated Depreciation** at 1240 is a contra-asset, presented as a deduction against Fixed Assets on the Balance Sheet.

## 7. Stakeholder map

- **End-of-Service Gratuity Provision** at 2220 grows with each payroll period as required under Saudi labour law; on offboarding it is debited and the cash outflow is recorded. For tenants who need additional segmentation — say, a chain that wants per-branch parts revenue — custom accounts are added at Accounting → Chart of Accounts → Add Account with selectable parent (e.g., 4200), suggested next sub-code, name in English and Arabic, and statement classification. --- Every financial event in SalisAuto is recorded as a balanced journal entry following standard double-entry rules: every debit equals every credit on each transaction. ``` Source Document │ ▼ Journal Entry (Debit / Credit balanced) │ ▼ General Ledger (account balances updated) │ ▼ Trial Balance (verify totals) │ ▼ Adjusting Entries (depreciation, accruals, prepaids) │ ▼ Adjusted Trial Balance │ ▼ Financial Statements (Income Statement, Balance Sheet, Cash Flow) │ ▼ Closing Entries (year-end) ``` - **Customer invoices** → Accounts Receivable subledger → ledger.

## 8. Implementation checklist

- **Supplier bills** → Accounts Payable subledger → ledger. - **Receipts / payments** → Cash Management → ledger. - **Payroll runs** → Expense Tracking → ledger. - **Inventory movements** → Inventory subledger → ledger.

## 9. KPIs and observability

Most entries auto-post from upstream workflows: | Event | Debit | Credit | |---|---|---| | Customer invoice issued | 1120 AR | 4100 Service Revenue / 4200 Parts Revenue + 2120 VAT Payable | | Customer payment received (cash / card) | 1110 Cash | 1120 AR | | Parts used on job | 5110 Parts Used (COGS) | 1130 Inventory | | Supplier bill received | 1130 Inventory or 5xxx Expense | 2110 AP + 1xxx Input VAT Receivable | | Supplier payment | 2110 AP | 1110 Cash | | Payroll run | 5310 Salaries + 5320 GOSI | 1110 Cash + 2xxx GOSI Payable | | Depreciation (month-end) | 5400 Depreciation | 1240 Accum. Depreciation | Manual journals are supported for adjusting entries, corrections, and unusual transactions. --- Customer invoicing is the most common daily activity for the Accountant. A Job Card flips to **Completed** status (see Topic 15 — Job Card Lifecycle).

## 10. Roadmap and open questions

The Accountant navigates to **Invoices** — the invoice has been **auto-generated** from the job card. Reviews line items: labour items × rate; parts items × unit price. Verifies VAT calculation: 15% Saudi rate auto-applied to taxable items. Reviews ZATCA QR code embedded in the PDF preview.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Accounting Finance Double Entry Saudi Gaap Zatca surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Accounting Finance Double Entry Saudi Gaap Zatca module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Accounting Finance Double Entry Saudi Gaap Zatca architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Accounting Finance Double Entry Saudi Gaap Zatca` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/accounting_finance_double_entry_saudi_gaap_zatca_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
