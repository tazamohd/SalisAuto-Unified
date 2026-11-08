# Finance Phase 5 — consolidating the accounting surface: inventory, destinations, mechanics

Design and inventory only. No source file was changed to produce this document.
Status of every claim below was read from the working tree at commit `094dece`
(branch `claude/eager-galileo-ab9gzn`, migrations through `0156`, Phase 1 merged)
on 2026-11-07.

## 0. How to read this, and what it could not see

**Phases 2, 3 and 4 are being built right now in other worktrees. I did not read
them.** Section 4 is therefore written from the plan's own phase sections
(`docs/plans/FINANCE_ODOO_PARITY_PLAN.md` §5), not from their code. Two locked
agent worktrees exist under `.claude/worktrees/`; I did not open them. Phase 5
must not start until those three phases are merged, and its first step is to
re-run the inventory commands in section 9 against the merged tree and reconcile
the result with the table in section 2. Any screen that table does not list is a
new row that needs a decision before anything is moved.

This document does not decide product questions. Section 8 lists them.

## 1. Where the plan's five-screen split does not survive contact

Read this section first. Each item is backed by a file or a count in the sections
that follow.

1. **There are 48 routable screens in the two directories, not "~35".** 41 in
   `app/src/screens/accounting/` and 7 in `app/src/screens/finance/`, plus one
   non-routed panel (`PeriodLock`) that Phase 1 mounted inside `JournalEntries`.
   Only 20 of the 48 are in the sidebar. 28 have no navigation entry: 24 are
   "feature-map" screens reachable only by typing the URL, 3 are invoice
   sub-pages, and 1 (`AccountingConfig`) has no route at all.

2. **The plan's premise that "most of those screens are honest `ReportGap`
   states" is stale, and "retire the ones that only existed to name a gap"
   retires nothing.** Every endpoint string in `AGGREGATE_GAP`
   (`reporting.ts`) exists on the server today: `GET /invoices/summary`
   (`routes/finance-reports.ts:218`), `GET /accounting/tax/return` (`:326`),
   `GET /accounting/reports/trial-balance` (`:472`),
   `GET /accounting/reports/net-income-by-year` (`:627`),
   `GET /accounting/reports/cash-flow` (`finance-statements.ts:394`). The
   `ReportGap` / `AggregateGapNotice` states render only on a build with no API
   (`financeReports === null`, `budgetsApi === null`, `!isLive`). 19 screens carry
   one in that build; on a live build the registry reports `noBackend: 0`,
   `mockOnly: 0`, `dataBacked: 312`. The one genuine live gap is on
   `FinancialReports`: "Expenses by Category" names `GET /expenses/summary`, which
   no route serves. The honest retire candidates are therefore **duplicates**
   (15, section 3) and one fake screen, not gap screens.

3. **Fifteen of the 49 rows have no home in the five screens.** Eight are
   business-intelligence or report-catalogue screens that happen to live in
   `accounting/` (`ExecutiveReports`, `OperationalReports`, `BIDashboard`,
   `InsuranceReports`, `LoanReports`, `SalesReports`, the `Reports` hub,
   `CustomReports`); one is a print document (`InvoicePreview`); one is an HR
   directory exported from `Accounting.tsx` (`Departments`); five are registers,
   workflows or a Phase 4 deliverable (`BudgetManagement`, `ContractManagement`,
   `WarrantyManagement`, `SalesManagement`'s targets, `AssetsManagement`). The
   plan's "everything else becomes a view inside one of these or a row in the
   report drawer" is not true for these, and the drawer cannot host two of them:
   a budget has a submit/approve/close lifecycle, and the report builder is CRUD
   over `savedReports`. A drawer of read-only aggregates is not their shape.

4. **"One list, one filter row, one detail drawer" for Money In joins four
   different record types** (invoices, receipts/payments, credit notes/refunds,
   receivables aging) that read four different server collections with different
   columns, statuses and permission modules. There is no unified read model on the
   server, and the plan does not schedule one. Without it, "one list" is a view
   switcher, and the plan also says "no screen gets a second navigation level"
   (§4). Those two statements contradict each other; see Q11.

5. **Permissions do not collapse into one module per screen.** `RequireAccess`
   takes one screen name and `SCREEN_MODULE` maps it to one module. The five
   screens' contents currently sit in six modules: `invoices`, `payments`,
   `accounting`, `hr`, `reports`, `execreports`. In `PERMS`, `advisor` and
   `frontdesk` hold `invoices: vc` and `payments: vc` but **no `accounting`
   cell**; `manager` holds `accounting: vx` (view and export, no create). A Money
   In screen gated on `accounting` would lock advisors out of the invoice list
   they use today; one gated on `invoices` would show an advisor nothing the
   server will serve from the payables routes. Per-view `can()` gating inside a
   screen is the only workable answer, and it is a product decision (Q4).

6. **Phase 4 changes what three screens are.** `AssetsManagement` stops being a
   view of asset accounts and becomes a register; `RetainedEarnings` and
   `LossAccount` stop being documented absences. Consolidating them before Phase 4
   merges would consolidate the wrong thing. This is one reason Phase 5 must run
   strictly after.

7. **The plan's Phase 2 says it "lights up ... Money In / Money Out"** as though
   those screens exist, while Phase 5 is the phase that folds screens into them and
   only Phase 4 names a new screen ("Close the month"). Nobody is scheduled to
   create Money In, Money Out, Bank or Ledger. This document assumes Phases 2-4
   extend existing screens and Phase 5 creates the four shells (Q20 asks the
   owner to confirm).

8. **Retiring a route is not a code deletion in this repository.** Routes, nav
   entries and RBAC mappings are generated from the design bundle `project/`
   (`gms-data.js`, `handoff/SCREEN_MAP.md`, `spec/NNN-*.README.md`) by
   `app/scripts/port-design-data.mjs`, and that generator has *guards* that refuse
   to regenerate a file if doing so drops a curated entry. A retirement that is
   made only in `app/src` is undone, or blocked, by the next regeneration. The
   existing precedent is the Batch 8 chatbot retirement (`RETIRED_SCREENS`,
   `RETIRED_AI_ROUTES`). Section 5 is built around it. The design bundle is not
   something this task or Phase 5's coding agent obviously owns (Q1).

9. **The 1,000-line ratchet makes "a view inside one screen file" impossible as
   written.** `check-ux` holds `sourceFilesOver1000Loc` at `0` in
   `project-control/BASELINE.json`. `AccountsPayable.tsx` is 871 lines,
   `InvoiceCreate.tsx` 850, `Reports.tsx` 774, `RefundManagement.tsx` 596. Money In
   alone would be over 3,000 lines in one file. The five screens must be thin
   shells over per-view components in separate files.

10. **A screen added the way `FLOOR_ROUTES` adds one is invisible to every
    registry-driven sweep.** `Blocked-Work`, `Floor-Board`, `GatePass` and
    `Reception-Queue` have routes (`routes/index.tsx:618`) and `SCREEN_MODULE`
    entries but no entry in `MASTER_REGISTRY.json`. The axe inventory, tablet, RTL,
    smoke and UX-ratchet sweeps all read the registry. Five new money screens
    registered that way would have no automated route coverage at all. They need a
    design-bundle or spec entry (Q2).

11. **"A screen asks at most four questions" cannot be met by the manual journal
    entry or the invoice editor under any counting that leaves them working.** A
    journal entry needs a date, a narration and, per line, an account and an amount.
    Section 6 proposes a counting rule and flags it as an owner decision (Q12).

12. **The product's own usage is not knowable from the repository.** There is no
    analytics SDK (`check-store` asserts "not collected"), so nothing here can say
    which of the 28 un-navigated screens someone opens daily. Every conditional
    retire below depends on the owner knowing that (Q13).

## 2. Inventory

Counted by reading the directories and the routing tables, not copied from the
plan. 48 routable screens + 1 panel = 49 rows.

**Legend.** *Route* is the registered path, module is the `SCREEN_MODULE` value,
"nav" says whether `src/data/generated/nav.ts` lists it. *Source* is `design`
(a `.dc.html` in `project/`, route from `SCREEN_MAP.md`) or `feature-map` (a
`project/spec/NNN-Name.README.md`, with a placeholder in
`screens/feature/definitions/finance-compliance.ts` that the real component
outranks). *Data* is what a live build reads; "gap string" is what a build with no
API prints, all of which name endpoints that exist (section 1, item 2).

Destination codes: **MI** Money In, **MO** Money Out, **BK** Bank, **LG** Ledger,
**CL** Close the month, **RD** report drawer, **RETIRE**, **RETIRE-IF** (retire
only after a named precondition), **OUTSIDE** (no home in the five; owner decision).

### 2.1 Screens

| # | File (lines) | Route, module, nav, source | Data today | Renders | Destination |
|---|---|---|---|---|---|
| 1 | `finance/Invoices.tsx` (365) | `/invoices`, invoices, nav (Finance), design | Live: `invoices` collection; row actions in `InvoiceActions.tsx` | Invoice list, search, status and date filter, issue / cancel / record-payment row actions | **MI** list |
| 2 | `finance/InvoiceDetail.tsx` (480) | `/invoice-detail?id=`, invoices, not nav, design | Live: `invoices`, `invoiceLines`, `invoicePayments`; totals are the server's, line sum only compared | One invoice: lines, payments, ZATCA totals block | **MI** detail drawer. Keep the URL: five inbound links (Invoices, Payments, InvoiceCreate, `workshop/JobCardDetail`, `registry/CustomerDetail`) and an e2e spec use it |
| 3 | `finance/InvoiceCreate.tsx` (850) | `/invoice-create`, invoices, not nav, design | Live write; reads `customers` | Multi-line invoice editor | **MI** "new invoice" action. Full-page editor, does not fit a drawer; flagged (Q11, Q12). Linked from `dashboard/WelcomePage.tsx` |
| 4 | `finance/InvoicePreview.tsx` (351) | `/invoice-preview`, invoices, not nav, design | Live: `invoices`, `invoiceLines`; server totals | Print/PDF-oriented invoice document | **OUTSIDE**. A document, not a view. `workshop/InvoicePrint` is a second invoice print route (Q15) |
| 5 | `finance/Payments.tsx` (269) | `/payments`, payments, nav (Finance), design | Live: `invoices`. **Sums one page** of `balanceHalalas` / `paidHalalas` client-side | "Collections": outstanding and collected headline over an invoice list | **RETIRE-IF** Money In's header reads `useInvoicesSummary` (the server aggregate already exists). Duplicate of Invoices plus a §A10 violation |
| 6 | `finance/TaxManagement.tsx` (310) | `/tax-management`, accounting, nav, design | Live: `GET /accounting/tax/return` (`TaxReturnPanel`) + `invoices` per-invoice VAT; no-API gap string `GET /accounting/tax/return` | VAT rate, VAT return panel, output VAT by invoice | **RD** (VAT return) and **CL** (VAT due). Screen file retires after Phase 3 merges (it changes this screen) |
| 7 | `finance/BankReconciliation.tsx` (455) | `/bank-reconciliation`, accounting, nav, design | Live: `receipts`, `bankStatements`; match via `POST /bank-statements/:id/match` | Book-side receipts vs statement lines, 1:1 match | **BK** match queue. Phase 3 rewrites it |
| 8 | `accounting/Accounting.tsx` -> `ChartOfAccounts` (L78) | `/chart-of-accounts`, accounting, nav, design | Live: `chartOfAccounts`, full CRUD (`AccountFormModal`) | Account list, add / edit / retire | **LG** accounts view |
| 9 | `accounting/Accounting.tsx` -> `JournalEntries` (L172) | `/journal-entries`, accounting, nav, design | Live: `journalEntries` + `ledger-api` post / reverse. **Debit and credit totals are summed over the page the read returned** (L186-187) | Entry list, `JournalEntryFormModal`, and the `PeriodLock` panel (mounted twice, L261 and L317) | **LG** entries view. `PeriodLock` moves to **CL** |
| 10 | `accounting/Accounting.tsx` -> `Expenses` (L351) | `/expenses`, accounting, nav, design | Live: `expenses`, CRUD (`ExpenseFormModal`); server has approve / pay routes | Expense claims list, new / edit | **MO** expenses view |
| 11 | `accounting/Accounting.tsx` -> `Receipts` (L437) | `/receipts`, payments, nav, design | Live: `receipts`; `RaiseReceiptModal` posts `POST /receipts` | Receipt list, raise receipt | **MI** payments view |
| 12 | `accounting/Accounting.tsx` -> `Departments` (L552) | `/departments`, **hr**, nav, design | Live: `departments`, CRUD (`DepartmentFormModal`) | Department directory | **OUTSIDE** (HR directory). The export must survive the split of `Accounting.tsx` |
| 13 | `accounting/Reports.tsx` -> `FinancialReports` (L158) | `/financial-reports`, accounting, nav, design | Live: trial balance + invoices summary; **"Expenses by Category" shows gap `GET /expenses/summary`, which does not exist.** Fixture build sums `chartOfAccounts` / `expenses` / `invoices` rows client-side (L49-60) | P&L, expenses by category, balance sheet, server ledger summary | **RETIRE-IF** the drawer covers P&L, balance sheet and trial balance; the category figure has no server source (Q18) |
| 14 | `accounting/Reports.tsx` -> `FinancialStatements` (L379) | `/financial-statements`, accounting, nav, design | Same sources as 13 | "Statement summary" of the same headline figures | **RETIRE-IF** as 13 |
| 15 | `accounting/Reports.tsx` -> `ExecutiveReports` (L467) | `/executive-reports`, execreports, nav, design | Live: ledger headline + `jobs`, `customers` counts | Board-level KPIs | **OUTSIDE** (BI) |
| 16 | `accounting/Reports.tsx` -> `OperationalReports` (L564) | `/operational-reports`, **reports**, nav, design | Live: `jobs`, `appointments`, `technicians` counts, no money | Job and technician counts | **OUTSIDE**. Not finance at all |
| 17 | `accounting/Reports.tsx` -> `BIDashboard` (L667) | `/bidashboard`, execreports, nav, design | Live: ledger headline + `jobs` | BI headline tiles | **OUTSIDE** (BI) |
| 18 | `accounting/ReportSuite.tsx` -> `Reports` (L137) | `/reports`, reports, nav, design | Live: `savedReports`. Hub tiles hard-code links to `/sales-reports`, `/reports-analytics`, `/tax-management`, `/bank-reconciliation`, `/custom-reports`, `/financial-reports` | Report catalogue / hub; `Reports` is also linked from `dashboard/WelcomePage.tsx` | **OUTSIDE**. Its tile links must be rewritten or left to redirects (section 5) |
| 19 | `accounting/report-suite/analytics.tsx` -> `ReportsAnalytics` | `/reports-analytics`, reports, nav (Finance), design | Live: `GET /accounting/reports/trial-balance`; gap string `GET /accounting/reports/trial-balance (debit/credit and P&L roll-up)` | Trial balance and balance-sheet identity panels | **RETIRE-IF** the drawer has trial balance and balance sheet. Unsure: held by the `reports` module, which non-accountants (advisor, qc, parts, hr, procurement) have |
| 20 | `accounting/report-suite/sales.tsx` -> `SalesReports` | `/sales-reports`, execreports, nav, design | Live: `GET /invoices/summary` with from/to/status; gap string `GET /invoices/summary (period revenue, VAT and receivable totals)` | Invoiced, paid, outstanding, output VAT for a chosen range | **OUTSIDE** for now. Money In's header would cover it only if it offers a date range and status filter (a question from the budget); Q9 |
| 21 | `accounting/report-suite/builder.tsx` -> `CustomReports` | `/custom-reports`, reports, nav, design | Live CRUD: `savedReports` | Report builder, create / read / delete | **OUTSIDE** (not a drawer shape) |
| 22 | `accounting/GapReports.tsx` -> `InsuranceReports` | `/insurance-reports`, execreports, nav, design | Live: `GET /insurance/claims/summary` (exists, `product-reports.ts:36`) | Claims aggregates | **OUTSIDE** (insurance) |
| 23 | `accounting/GapReports.tsx` -> `LoanReports` | `/loan-reports`, execreports, nav, design | Live: `GET /loans/summary` (exists, `product-reports.ts:94`) | Loan aggregates | **OUTSIDE** (loans) |
| 24 | `accounting/AccountingConfig.tsx` (88) | **No route.** No registry entry, no `SCREEN_MODULE` entry. Declared only in `domains/accounting.ts` and the `lazyBarrel` list | None. Hard-coded `MOCK_CONFIG` literal | Six "settings" rows: fiscal year "January 1", "Auto-Reconciliation: Enabled", "Straight Line", "SAR", "2 Decimals" | **RETIRE.** Unreachable by URL and fabricated: nothing implements auto-reconciliation, and fiscal year is the server setting `finance.fiscalYearStartMonth` (D-001), not a fixed string |
| 25 | `accounting/AccountingIntegration.tsx` (143) | `/accounting-integration`, accounting, not nav, feature-map | Live: `integrations` where `cat === 'ERP'`; none has an adapter, so every row reads Not connected | ERP connector list | **RETIRE-IF** the Integration Center (`SystemIntegrations`) lists the same collection unfiltered and an owner confirms nobody works from this filter. Unsure |
| 26 | `accounting/AccountsPayable.tsx` (871) | `/accounts-payable`, accounting, not nav, feature-map | Live: `payablesApi` (`supplierBills`), `GET /accounting/payables/summary` (server aging); record / post / pay / void | Supplier bills, KPIs, AP aging, actions with server-reported authority | **MO** bills view |
| 27 | `accounting/AccountsReceivable.tsx` (154) | `/accounts-receivable`, **invoices**, not nav, feature-map | Live: `invoices` + `useInvoicesSummary`; "days overdue" computed per row, no bucket aggregate | Outstanding invoices, per-row days overdue | **MI** overdue filter, and **RD** aging once Phase 2's `GET /accounting/reports/aging` is merged. Phase 2 changes this file |
| 28 | `accounting/AssetsManagement.tsx` (113) | `/assets-management`, accounting, not nav, feature-map | Live: trial balance, asset-type accounts, total is `balanceSheet.assetsHalalas` | Asset accounts and balances | **OUTSIDE until Phase 4 merges.** Today it is a Balance Sheet slice (would be RETIRE); Phase 4 makes it an asset register, which has no home in the five (Q8) |
| 29 | `accounting/BalanceSheet.tsx` (282) | `/balance-sheet`, accounting, not nav, feature-map | Live: trial balance; gap string `GET /accounting/reports/trial-balance (...)` | Assets, liabilities, equity sections, identity check with real imbalance | **RD** balance sheet |
| 30 | `accounting/BankAccountManagement.tsx` (149) | `/bank-account-management`, accounting, not nav, feature-map | Live: `bankStatements` grouped by free-text `account`; **net balance and unmatched total summed client-side** (L51, L64); no bank-account master exists | Per-label line counts, unmatched count, net | **RETIRE-IF** `BK` shows per-account counts from a server aggregate. Today it is the only place those counts appear, so retiring first would be a regression |
| 31 | `accounting/BudgetManagement.tsx` (438) | `/budget-management`, accounting, not nav, feature-map | Live: `GET /budgets`, transitions `POST budgets/:id/transition`, `useFinanceStatements` | Budget vs actual with a draft / submitted / approved / closed lifecycle and approval authority | **OUTSIDE.** The plan puts "budget variance" in the drawer, but approval actions are not a report (Q5) |
| 32 | `accounting/CapitalManagement.tsx` (153) | `/capital-management`, accounting, not nav, feature-map | Live: `GET /accounting/reports/statements` | Equity accounts, unclosed earnings, balance check | **RETIRE-IF** Phase 4 has merged and the balance sheet shows the check. Unsure: today it is the only view of "unclosed earnings" |
| 33 | `accounting/CashFlowStatement.tsx` (220) | `/cash-flow-statement`, accounting, not nav, feature-map | Live: `GET /accounting/reports/cash-flow` + statements; gap string `GET /accounting/reports/cash-flow (direct method, by counter account)` | Direct-method cash flow with opening / closing reconciliation | **RD** cash flow |
| 34 | `accounting/ContractManagement.tsx` (286) | `/contract-management`, accounting, not nav, feature-map | Live CRUD: `contracts`, `contracts/summary` | Agreement register with lifecycle | **OUTSIDE** (not a money screen; Q6) |
| 35 | `accounting/CostCenters.tsx` (139) | `/cost-centers`, accounting, not nav, feature-map | Live: `departments`, read-only; headcount sum is a count, not money | Department directory under another name | **RETIRE.** Its own header says it re-lists `Departments`. The capability (a cost-centre on a journal line) is a field, not a screen (Q10) |
| 36 | `accounting/EquityManagement.tsx` (112) | `/equity-management`, accounting, not nav, feature-map | Live: trial balance, equity accounts, total `balanceSheet.equityHalalas` | Equity accounts | **RETIRE.** Same endpoint and figures as the equity section of **RD** balance sheet |
| 37 | `accounting/ExpenseTracking.tsx` (146) | `/expense-tracking`, accounting, not nav, feature-map | Live: `usePagedCollection('expenses')`, read-only | Expense list, search | **RETIRE.** Same collection as `Expenses`, which also writes. Carry its paged server search into **MO** |
| 38 | `accounting/ExpensesManagement.tsx` (181) | `/expenses-management`, accounting, not nav, feature-map | Live: `usePagedCollection('expenses')`; no money totals by design | Record count, per-category claim counts, rows | **RETIRE.** As 37 |
| 39 | `accounting/GeneralLedger.tsx` (191) | `/general-ledger`, accounting, not nav, feature-map | Live: trial balance, one row per account, balance on its normal side | Code, name, debit, credit | **RETIRE.** Same endpoint and columns as `TrialBalance`; despite its name it shows no ledger lines. The real general ledger is `GET /accounting/reports/account-activity`, which no general screen uses (Q19) |
| 40 | `accounting/IncomeStatement.tsx` (250) | `/income-statement`, accounting, not nav, feature-map | Live: trial balance `profitAndLoss`, no period | Revenue, expense, net, margin | **RETIRE-IF** `LossAccount`'s period-aware P&L is the drawer's P&L and the two agree on "all time". They read different endpoints, so parity must be proven, not assumed |
| 41 | `accounting/LiabilitiesManagement.tsx` (112) | `/liabilities-management`, accounting, not nav, feature-map | Live: trial balance, liability accounts | Liability accounts | **RETIRE.** As 36 |
| 42 | `accounting/LossAccount.tsx` (150) | `/loss-account`, accounting, not nav, feature-map | Live: `GET /accounting/reports/statements`, with `PeriodControls` | Period P&L; a loss shown as a loss | **RD** P&L. Phase 4 changes it |
| 43 | `accounting/PartnersCurrentAccount.tsx` (148) | `/partners-current-account`, accounting, not nav, feature-map | Live: `GET /accounting/reports/account-activity?type=Equity` | Opening, posted lines with running balance, closing, for equity accounts | **RD** account activity. Not the same thing as Odoo's partner ledger, which Phase 2 adds (Q19) |
| 44 | `accounting/RefundManagement.tsx` (596) | `/refund-management`, **invoices**, not nav, feature-map | Live: `creditNotesApi` (`GET /credit-notes` + actions), per-row server `standing` | Credit notes and refunds | **MI** credit-notes view |
| 45 | `accounting/RetainedEarnings.tsx` (211) | `/retained-earnings`, accounting, not nav, feature-map | Live: `GET /accounting/reports/net-income-by-year` + trial balance; documents that no RE account exists | Net income per fiscal year | **CL** (year-end close) and **RD**, after Phase 4 makes it real. Do not touch before |
| 46 | `accounting/SalesManagement.tsx` (406) | `/sales-management`, **invoices**, not nav, feature-map | Live: `invoices`, `useInvoicesSummary`, `useSalesTargets` (authored revenue goals with server-derived achievement) | Invoice list, period totals, sales targets | **OUTSIDE.** Invoice list duplicates `Invoices`; the targets are authored data with no home (Q7) |
| 47 | `accounting/TrialBalance.tsx` (141) | `/trial-balance`, accounting, not nav, feature-map | Live: `GET /accounting/reports/trial-balance` | Debit and credit columns per account | **RD** trial balance |
| 48 | `accounting/WarrantyManagement.tsx` (255) | `/warranty-management`, accounting, not nav, feature-map | Live CRUD: `equipmentWarranties` | Cover on the shop's own tools | **OUTSIDE** (not a money screen; Q6) |
| 49 | `accounting/PeriodLock.tsx` (213) | **Panel, no route.** Mounted in `JournalEntries` | Live only: `GET /accounting/periods`, lock / unlock (`ledger-api`) | Close and reopen a month, reason typed to reopen | **CL.** Phase 4's "Close the month" ends in the lock; Phase 4 may already move it |

**Tally.** MI 6 (rows 1, 2, 3, 11, 27, 44). MO 2 (10, 26). BK 1 (7). LG 2 (8, 9).
CL 2 (45, 49). RD 6 (6, 29, 33, 42, 43, 47). RETIRE 7 (24, 35, 36, 37, 38, 39, 41).
RETIRE-IF 8 (5, 13, 14, 19, 25, 30, 32, 40). OUTSIDE 15 (4, 12, 15, 16, 17, 18, 20,
21, 22, 23, 28, 31, 34, 46, 48). 6+2+1+2+2+6+7+8+15 = 49.

Counts from the registry for orientation: 20 of the 48 are `inNav`, 23 are
`design`-sourced, 24 are `feature-map`-sourced, 1 (`AccountingConfig`) has neither.

### 2.2 Files that are not screens, and what happens to them

| File | Used by | Fate |
|---|---|---|
| `accounting/AccountFormModal.tsx`, `JournalEntryFormModal.tsx`, `ledger-api.ts`, `data/repository/apis-ledger.ts` | `ChartOfAccounts`, `JournalEntries` | Phase 1 output. Unchanged; they move with the Ledger views |
| `accounting/ExpenseFormModal.tsx`, `DepartmentFormModal.tsx`, `ContractFormModal.tsx`, `WarrantyFormModal.tsx` | `Expenses`, `Departments`, `ContractManagement`, `WarrantyManagement` | Move with their screen. Each is imported only by that screen; deleting a screen without its modal creates an orphan file (section 5) |
| `finance/RecordPaymentModal.tsx`, `InvoiceActions.tsx`, `RaiseReceiptModal.tsx` | Invoices, InvoiceDetail, Payments, `Accounting.tsx`; **`workshop/DeliveryBilling.tsx` imports `RecordPaymentModal`** | Keep. Phase 2 rewrites `RecordPaymentModal` for allocation; Phase 5 must not touch it. Two modals settle an invoice (`RecordPaymentModal`, `RaiseReceiptModal`); whether they merge is Phase 2's call |
| `accounting/payables-api.ts`, `refunds-api.ts` | `AccountsPayable`, `RefundManagement` | Move with the views |
| `accounting/reporting.ts` | Also imported by `dashboard/kpis.tsx`, `customer-app/CustomerAppPayments.tsx`, `portals/misc/PortalInvoices.tsx`, `admin/DataImportExport.tsx` | **Keep and do not edit beyond removing a string nothing asks for.** `AGGREGATE_GAP` and `toCsv` are shared outside accounting |
| `accounting/PeriodControls.tsx`, `ReportControls.tsx`, `StatementViews.tsx` | Also imported by `bi/*`, `crm/CustomerLtvAnalysis`, `compliance/VATSettings` | **Keep.** They become the drawer's shared parts, and stay where `bi/` can import them |
| `accounting/useFinanceReports.ts`, `useFinanceStatements.ts` | Many report screens | Keep. These are the drawer's data hooks |
| `finance/money.ts`, `finance/api.ts` | Imported across the app (`bi/`, `hr/`, `workshop-ops/`) | Keep |

### 2.3 Finance-adjacent screens outside the two directories (not counted, not moved)

`compliance/VATSettings.tsx` (`/vat-settings`, accounting) renders a second
`OutputVatPanel` over the same `useTaxReturn`, so VAT has two surfaces.
`compliance/ZakatSettings.tsx` (`/zakat-settings`, accounting). `workshop/DeliveryBilling.tsx`
and `workshop/InvoicePrint.tsx`. `hr/PayrollManagement.tsx` (`/payroll-management`),
`hr/HRPayroll.tsx` and `hr/Commissions.tsx`, all module `hr`; the plan puts "payroll
and commission runs" in Money Out, and those are `hr` screens (Q16). Feature-kit-only
accounting-module routes: `Smart-Contracts` (`/smart-contracts`) and
`Stripe-Payment-Processing` (`/stripe-payment-processing`), both `BLOCKED` in the
registry. `bi/ProfitAnalysis` and other BI screens import `ReportGap` and
`HalalasCell` from `accounting/`.

## 3. Retire list, with the one-sentence reason each

**Retire now (7).** Each is covered by a screen that exists today, on the same data.

| Screen | Why it can go | Covered by |
|---|---|---|
| `AccountingConfig` | Unreachable by URL and made of invented settings (`Auto-Reconciliation: Enabled`) that contradict the fiscal-year setting the server owns. | Nothing needed; fiscal year is `finance.fiscalYearStartMonth` |
| `GeneralLedger` | Calls `GET /accounting/reports/trial-balance` and prints the same four columns `TrialBalance` prints. | `TrialBalance` (RD) and the Ledger accounts view |
| `LiabilitiesManagement` | A filter over `BalanceSheet`'s own liabilities section, same endpoint, same `liabilitiesHalalas` total. | `BalanceSheet` (RD) |
| `EquityManagement` | As above for equity. | `BalanceSheet` (RD) |
| `ExpenseTracking` | Read-only list of the collection `Expenses` already lists and edits. | `Expenses` (MO). Carry the paged server search across |
| `ExpensesManagement` | Same collection; adds only record counts and per-category counts. | `Expenses` (MO) |
| `CostCenters` | Its own header says it re-lists `Departments`' name, head, headcount and cost centre. | `Departments`; the capability becomes a journal-line field (Q10) |

**Retire only after a named precondition (8).** Retiring earlier makes someone's
only route to a figure disappear.

| Screen | Precondition |
|---|---|
| `Payments` | Money In's header uses `useInvoicesSummary` (exists). Also fixes the page-sum. |
| `IncomeStatement` | The drawer's P&L is `LossAccount`'s period-aware source, and a test shows both agree on "all time" (they read `trial-balance` vs `statements`). |
| `FinancialReports` | Drawer reports for P&L, balance sheet, trial balance exist; Q18 answered (the expenses-by-category figure has no server source). |
| `FinancialStatements` | As `FinancialReports`. |
| `ReportsAnalytics` | Drawer has trial balance and balance sheet, and the `reports`-module roles have a route to them (Q4). |
| `BankAccountManagement` | The Bank screen shows per-account line and unmatched counts from a server aggregate (Phase 3 may add one; not guaranteed). |
| `CapitalManagement` | Phase 4 merged; the balance sheet shows the identity check and unclosed earnings, or they no longer exist. |
| `AccountingIntegration` | Owner confirms nobody works from it; the Integration Center lists the same rows. |

Least sure of the fifteen: `AccountingIntegration`, `ReportsAnalytics`,
`CapitalManagement`, `BankAccountManagement`.

## 4. What Phases 2, 3 and 4 are creating, and where it lands

**Source of this section: the plan's phase sections only.** I did not read the
worktrees. Names of new files are my inference from the plan's wording, not fact.

**The migration numbers in the Phase column are stale and are left as written.**
They were the plan's reservations before two already-applied migrations from
`main` — `0147_coa_odoo_fields` and `0148_daily_closes` — took those slots and
pushed everything built on this branch up by two. What actually shipped is
Phase 1 at 0149–0151, Phase 2 at 0152–0154, Phase 3 at 0155 and Phase 4A at
0156; `docs/plans/FINANCE_ODOO_PARITY_PLAN.md` is the authoritative list.
Rewriting the column here would imply this section was re-derived against the
code, and it was not.

| Phase | The plan says | Likely surface | Lands in |
|---|---|---|---|
| 2 (0149-0151) | Payment terms and `invoices.due_date` | Fields on `InvoiceCreate` / `Invoices` / `InvoiceDetail` | MI |
| 2 | `GET /accounting/reports/aging` (both sides), `GET /accounting/reports/partner-ledger` | Aging and partner-ledger panels; `AccountsReceivable`, `AccountsPayable`, `PartnersCurrentAccount` "light up" | RD (aging, partner ledger); MI / MO overdue filters |
| 2 | Payment allocation across invoices, unallocated balance | `RecordPaymentModal` / `Payments` | MI |
| 2 | Internal transfers (one posting type, one form) | A transfer form; the plan's §3 puts it with Bank | BK |
| 2 | Reminder ladder on overdue invoices (reuses the notification stack) | Mostly server; an action or status on the invoice | MI |
| 3 (0152-0154) | CSV statement import behind a `gov/ports/`-style port | Import dialog on `BankReconciliation` | BK |
| 3 | Match queue with suggestions; match to a payment or a journal entry | Rewrite of `BankReconciliation`; maybe `BankAccountManagement` | BK |
| 3 | Input VAT in the return; `inputVatModelled: true`; net payable | `TaxManagement`, `useTaxReturn`, probably `VATSettings` | RD (VAT return); CL (VAT due) |
| 4 (0155-0158) | Year-end close entry, retained-earnings account | `RetainedEarnings`, `LossAccount` become real; an action on the close screen | CL; RD |
| 4 | Asset register, straight-line depreciation posting | `AssetsManagement` stops being an account view | **No home in the five** (Q8) |
| 4 | **"Close the month"** screen | The one new screen the plan names; name and route unknown to me | CL; and `PeriodLock` probably moves into it |
| 5 (0159-0162 "if needed") | Cost-centre reference on journal lines | A column on `journal_lines`, an input on `JournalEntryFormModal` | LG |

Files all three phases are likely to touch, so Phase 5 would collide with each of
them if it ran beside any of them: `screens/domains/accounting.ts`,
`routes/index.tsx` (barrel name list and `APP_SCREENS`), `data/ar-supplement.ts`,
`data/generated/*` and `project-control/*` (generated), `data/repository/*`,
`packages/contract/src/index.ts`, `server/src/routes/*` registration,
`docs/gov-access/REGISTER.md`, and the screens in the middle column above.

## 5. Mechanics of consolidating safely (checklist for the executing agent)

### 5.1 How a screen is registered today

A built screen is declared in **three** places that must agree, and mapped in a
fourth.

1. **A component entry**, either `APP_SCREENS` in `app/src/routes/index.tsx`
   (`lazyNamed(() => import('@/screens/accounting/Accounting'), 'ChartOfAccounts')`,
   lines 146-175 for the finance and accounting ones) or a domain barrel
   (`app/src/screens/domains/accounting.ts`, `SCREENS` object, keyed by registry
   name such as `'General-Ledger'`).
2. **For barrel screens, the matching name in the `accounting: lazyBarrel(...)`
   list** in `routes/index.tsx` (lines 336-375). `composeScreens` throws if two
   domains claim one name.
3. **`SCREEN_MODULE`** in `app/src/data/generated/rbac.ts`
   (`"Cost-Centers": "accounting"`). A gated screen with no entry fails closed
   (`tests/unit/canscreen-fail-closed.test.ts`); `check-ux`'s
   `screensWithoutRbacModule` is `0`. Despite the "GENERATED, do not edit" banner,
   this file carries hand-applied entries (the file's own comments say so, e.g.
   `"Blocked-Work": "jobcards"`); that is the precedent for a new screen.
4. **A route**, which is *not* written by hand. The loop at `routes/index.tsx:640`
   makes one `<Route>` per entry in `SCREENS` (`generated/screens.ts`, from
   `project/handoff/SCREEN_MAP.md`) and one per `SPEC_SCREENS` entry with no design
   (`generated/spec-screens.ts`, from `project/spec/NNN-*.README.md`). A route in
   neither is only added through `FLOOR_ROUTES` (section 1, item 10).

Nav comes from `generated/nav.ts` (from `project/gms-data.js`). Feature-map
screens that have no real component render a placeholder from
`screens/feature/definitions/finance-compliance.ts`; a domain barrel entry
outranks it.

### 5.2 What `npm run registry` regenerates, so what must never be hand-edited

`node scripts/build-registry.mjs` discovers everything from the tree and writes:
`project-control/MASTER_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`,
`BLOCKERS.json`, `project-control/tracker/tracker-data.json`,
`app/src/data/generated/master-registry.ts`, `docs/SALIS_AUTO_MASTER_MATRIX.md`,
`docs/MASTER_SCOPE_REGISTRY.md`, `docs/MASTER_GAP_REPORT.md`,
`docs/MASTER_RBAC_MATRIX.md`, `docs/MASTER_DEPENDENCY_GRAPH.md`,
`docs/MASTER_AGENT_OWNERSHIP.md`. **None of these may be edited by hand.** It
writes a file only when something other than the date stamp changed.

If a merge conflicts in one of them, resolve by taking either side and re-running
`npm run registry`; never merge by hand. `project-control/BASELINE.json` is not
generated and is off limits by `AGENTS.md`: the ratchets only fall, so a
consolidation that lowers a count does not need it edited.

`npm run gates` begins `npm run registry && npm run expand-assertions`.
`expand-smoke-assertions.mjs` **appends** `route: title` lines to
`EXPECTED_TEXT` in `app/scripts/smoke.mjs` for registry routes it has not seen. It
never removes one, so a retired route's line stays behind as an inert string.
Expect a diff in `smoke.mjs` after a gates run.

The generators are *guarded*. `port-design-data.mjs` will **skip** `nav.ts`,
`spec-screens.ts`, `spec-screen-details.ts`, `screens.ts`, `rbac.ts` and
`tables.ts` if regenerating would drop a curated entry, print
`SKIPPED ... would lose N curated entries`, and exit non-zero. The way past it is
to mirror the change in `project/gms-data.js`. **Do not use
`PORT_DESIGN_RBAC=overwrite`**: it discards every hand-applied `SCREEN_MODULE`
entry (the floor screens, the time-clock screens, the performance module) and would
silently remove access mappings for unrelated screens.

### 5.3 Retiring a route without orphaning anything

Two counters in `project-control/MASTER_REGISTRY.json` (`totals.orphanScreenFiles`
and `totals.unregisteredDesigns`, both `0` today) are both made non-zero by a
half-finished retirement. They raise blockers `BLK-010` and `BLK-009`.

* **`orphanScreenFiles`** counts files under `app/src/screens` that nothing
  reachable from `routes/index.tsx` imports, walking static and dynamic imports.
  Removing a screen from the barrel and `lazyBarrel` but leaving the file on disk
  makes it an orphan. So does leaving a *helper* only that screen imported
  (`ExpenseFormModal.tsx` after `Expenses` goes, a `-api.ts` after its screen).
  Delete the file in the same change. There is a `RETAINED_REFERENCE` allow-list;
  do not add to it.
* **`unregisteredDesigns`** counts desktop `.dc.html` files in `project/` whose
  name is not a registry entry. A **design-sourced** retiree (rows 1-23 in section
  2.1 with source `design`) leaves its `Name.dc.html` and `Name.Mobile.dc.html`
  behind once its `SCREEN_MAP.md` row goes, which raises the counter by one each.
  Delete both files from `project/`. A **feature-map** retiree has no
  `.dc.html`, but has a `project/spec/NNN-Name.README.md` and a screenshot under
  `project/spec-shots/`.

Per retired screen, in one commit:

1. Decide the destination view exists and renders every figure the screen showed
   (row-by-row comparison against section 2.1).
2. Remove it from `domains/accounting.ts` and the `lazyBarrel` name list (or from
   `APP_SCREENS`), then delete the `.tsx`, its modal and helper files nothing else
   imports (`grep -rl "from './X'" app/src`), and its tests.
3. **Design bundle:** remove its row from `project/handoff/SCREEN_MAP.md`, its
   `SCREEN_MODULE` and nav entries from `project/gms-data.js`, its `.dc.html` pair
   (design-sourced) or `spec/NNN-*.README.md` and spec-shot (feature-map-sourced);
   add the name to `RETIRED_SCREENS` in `port-design-data.mjs` (it filters both the
   screen map, L399, and the spec list, L596) so a refreshed bundle cannot bring it
   back. This follows the Batch 8 precedent.
4. Remove the feature-kit definition (`id` and `route`) from
   `screens/feature/definitions/finance-compliance.ts` for feature-map screens.
5. Remove its `SCREEN_MODULE` entry in `data/generated/rbac.ts` if the generator
   did not.
6. **Add a redirect.** `<Navigate>` in `routes/index.tsx`, modelled on
   `RETIRED_AI_ROUTES` (L629, L756). That precedent drops the query string. Several
   routes here carry state (`/invoice-detail?id=`), so a retired route that has a
   query needs a redirect component that carries `location.search`. Smoke's
   `EXPECTED_REDIRECTS` only applies to registry entries, and a retired route is no
   longer one, so assert each redirect in a vitest like
   `tests/ai-platform-fixture.test.tsx:66`.
7. Rewrite hard-coded inbound links: `Reports` hub tile routes (`ReportSuite.tsx`
   L57-87), `dashboard/WelcomePage.tsx` (`/invoice-create`, `/reports`), and every
   `navigate('/invoice-detail?id=...')`. A redirect keeps them working; the rewrite
   keeps them honest.
8. Run `node scripts/port-design-data.mjs`, then `npm run registry`, and read both
   outputs. A `SKIPPED` line means step 3 is incomplete.

**Do not retire** `/invoice-detail` or `/invoice-create`. Make them thin aliases
onto Money In.

### 5.4 Arabic keys and icons

Retiring a screen orphans Arabic strings. `app/src/data/ar-coverage.test.ts` has
two checks that care.

* **Supplement keys fail the build.** "every supplement key still appears in
  source": any key in `data/ar-supplement.ts` that no source file asks for
  breaks the test. Phase 1 hit this. After deleting a screen, run
  `npx vitest run src/data/ar-coverage.test.ts` from `app/`, and delete each key it
  lists. A key still used by another screen is not listed (the search covers the
  whole `src/` corpus), so this is safe.
* **Overrides are a ratchet.** `ORPHANED_OVERRIDES_BASELINE = 1550`: the count of
  override keys no source asks for may fall, never rise. A retirement can raise it,
  because strings used only by the retired screen become orphans. Measure before and
  after. The test's own comment says orphans are not to be bulk-pruned (some
  translate server-supplied values), so prune one only after confirming no API value
  can carry it.
* `data/generated/ar.ts` is generated from the design bundle; do not edit it.

New screen titles and every new `t('...')` string need an Arabic entry in
`ar-supplement.ts`, including every `aria-label` (`check-i18n` and
`lint:a11y`). Any `<Icon name="...">` must exist in
`app/src/components/ui/icon-registry.ts`, which is **generated**
(`scripts/build-icons.mjs`, run by the port script); `icon-registry.test.ts` fails
on a name that is missing. Confirm with
`grep -c '"IconName"' app/src/components/ui/icon-registry.ts` before using one.
Phase 1 hit this with `LockOpen`.

### 5.5 Which gates object, and how

`npm run gates` is: `registry`, `expand-assertions`, then:

| Gate | Cares about screens or routes? | How it objects |
|---|---|---|
| `check-no-fake` | Yes | Registry ratchet: no PRODUCT route may render `PendingScreen`/kit placeholder (`placeholderRoutes: 0`). Deleting a component but leaving its design or spec row creates one. Also scans source for the "unfinished work" markers, "coming soon", "not implemented", empty handlers and `console.log` |
| `check-tokens` | Source, not routes | Hex literals not in the token files and banned hues (`forbiddenColours: 0`, `colourDrift: 0`, `inlineTokens` ratcheted at 3) |
| `check-ux` | **Yes, strongly** | Per-registry-entry ratchets: `screensWithoutRbacModule`, `successStateOwed` (a screen that writes needs a success state), loading / error / empty state missing on a data-backed screen, `axeUnswept`, `tabletUnverified`, `arabicUnverifiedProduct`, **`sourceFilesOver1000Loc`** |
| `check-i18n` | Source | Every literal passed to `t()` or a translated prop needs an Arabic entry; a literal on a raw HTML element fails |
| `check-a11y` | Source | Eight structural JSX rules, ratcheted: `button-type`, `control-name`, `field-label`, `motion-reduce`, and so on |
| `check-headers` | No | Security headers vs deploy configs |
| `check-permissions` | Only if a screen adds a media-capture or geolocation call (a CSV import must not use `capture`) | Pins the Permissions-Policy |
| `check-icons` | No | Web manifest icons, not the in-app icon registry |
| `check-native` | No | `native-build.ts` claims |
| `check-store` | No | Store metadata; geolocation calls only in cited files |

Not in `gates` but required: `npm run lint:css` (logical CSS only; `AGENTS.md`),
`npm run lint:a11y`, `npm run typecheck`, `npm test`. The vitest suites that move
when screens move: `ar-coverage`, `icon-registry`, `rbac-matrix`,
`unit/canscreen-fail-closed`, `unit/route-shells`, `unit/screen-registry`,
`route-smoke`, `port-design-guards`, and 29 test files under `app/tests/` that
import from `screens/accounting` or `screens/finance` (list them with the command in
section 9). Playwright specs that name these routes: `e2e/accounting.spec.ts`,
`accounting-reconciliation.spec.ts`, `invoices.spec.ts`,
`new-customer-to-paid-invoice.spec.ts`, `report-generation.spec.ts`,
`navigation.spec.ts`, `rbac.spec.ts`, plus the registry-wide sweeps
(`a11y-inventory`, `rtl-layout`, `tablet`).

### 5.6 Registering the five new screens

1. **Decide the registry route** (Q2). Following `FLOOR_ROUTES` avoids touching
   `project/` but leaves the screens outside every registry sweep. Registering via a
   `project/spec/NNN-Name.README.md` (feature-map) gives a registry entry, a route,
   and sweep coverage, and needs a design-bundle edit.
2. Add each name to `SCREEN_MODULE` in `rbac.ts` (hand-applied, with a comment
   saying why, as the file's existing entries do). Per-view gating inside the screen
   uses `can('<module>', '<action>')` (Q4).
3. Barrel entry in `domains/accounting.ts`, name in the `lazyBarrel` list, nav entry
   in `gms-data.js`.
4. Each screen file is a thin shell over per-view components in separate files. No
   file over 1,000 lines (section 1, item 9).
5. Every state the UX ratchet checks: loading, error, empty, and success for any
   screen that writes. Fixture (no API) build: no invented rows, honest disabled
   state, as `AccountsPayable` does.

## 6. The interaction budget, made checkable

The plan states three rules (§4). Each is restated as something a reviewer can
verify from a diff, with the command to run. None is enforced by a gate today; the
suggested vitest checks would be new tests and are part of Phase 5, not of this
document.

### 6.1 "A number is never typed twice"

**Rule, made precise.** For one business event, a money amount, quantity or rate is
entered by the user once. Any other field that shows it is prefilled from the
server, or derived by the server. Across a chain (invoice -> payment -> receipt ->
bank match) the user supplies each number at most once.

**Reviewer procedure.**

1. List every control in the diff that accepts a money value:
   `git diff -U0 | grep -nE 'toHalalas\(|type="number"|inputMode="decimal"|parseSar\('`.
2. For each, answer in the review: *what already-known figure does this duplicate?*
   Known duplicates to look for: a payment amount against `balanceHalalas`
   (`RecordPaymentModal`); each invoice's share of an allocated payment against the
   payment total (Phase 2: the split must default from a server suggestion, not be
   retyped); a bank-match amount against the statement line's own amount; a transfer
   amount entered on both legs; a credit-note amount against the invoice remainder
   (`RefundManagement` credits "whatever remains"); a reversal amount (a reversal
   takes none).
3. **A second input accepted for the same quantity must have a default equal to the
   server's value**, asserted in a test that renders the form with a fixture invoice
   and checks the prefilled field.
4. Navigation passes ids, never amounts: `git diff | grep -nE "navigate\\(.*(amount|Halalas|total)"`
   must be empty.
5. A journal-entry line takes the amount once, on one side. The form already
   enforces this (`checkBalanced`, the transcribed `checkJournalBalanced`); a
   change that adds a second amount control to a line fails this rule.

### 6.2 "A screen asks at most four questions"

**Definition (proposed; Q12).** A *question* is any control that asks the user for a
value or a choice that changes what the server is asked: a text, number or date
input, a select, a period or range picker, a checkbox or radio, or a view switcher.
Not questions: the single primary action button, a row click, a confirm / cancel
pair, and pagination.

**Resting state.** Each of the five screens, rendered with no drawer or modal open,
has at most four questions. This is tight: a Money In with a view switcher, a search,
a status filter and a period already has four, with no room for a customer or branch
filter. That cost is a consequence of the rule, not an oversight (Q11).

**Forms and modals.** At most four questions before the submit button, except a line
grid, where one line (an account and its amount) counts as one question and the entry
header (date and narration) counts as one. Under this rule the manual journal entry
is date/narration (1) + the lines (1 each, two to start, twenty at most). It meets
the budget at the two-line minimum and exceeds it with a third line, which is
inherent. The owner decides whether that is acceptable.

**Reviewer procedure.** Add one vitest per screen (new, in Phase 5) that renders it
at resting state and counts
`container.querySelectorAll('input:not([type=hidden]), select, textarea, [role=combobox], [role=tab], [role=radio], [role=checkbox], [aria-pressed]')`
(excluding the shell and the row selection checkbox), and asserts `<= 4`. In review,
the same count by hand from the diff: new or changed `<Input`, `<Select`,
`DateRangeFilter`, `PeriodPicker` and tab / segmented controls.

### 6.3 "Every money figure on screen came from the server"

**Rule, made precise.** Every value passed to `Money`, `formatSar` or `HalalasCell`
is a field the server returned (named `*Halalas`, or a pre-formatted field from the
same response), converted only with `fromHalalas`. No arithmetic combines two money
values, and nothing sums a column of a paginated read.

**Reviewer procedure.**

1. Arithmetic scan of the diff:
   `git diff -U0 | grep -nE '\.reduce\(|\+= .*(Halalas|amount|balance)|(Halalas|amount|balance) [-+*/] |Math\.(round|floor|ceil)\(.*(Halalas|amount)'`
   Every hit needs a one-line reason, and the only reason accepted is
   *compare-only, never displayed in place of the server's figure*, which is what
   `InvoiceDetail.tsx:101` and `InvoicePreview.tsx:112` do, with a visible
   disagreement notice.
2. Trace each `<Money sar=...>` / `formatSar(...)` argument back to a field of a
   server response. An argument that comes out of a `useMemo` over rows is a fail.
3. Behavioural test per new total: feed two pages of rows whose sum differs from the
   server's aggregate, and assert the DOM shows the server's number. The pattern
   already exists at `tests/finance-report-wiring.test.tsx:265`.
4. A screen may count rows (`page.total`) and chart one server figure per row; it may
   not total money.

**Known violations at HEAD**, to fix as part of the consolidation or carry knowingly:

| Where | What |
|---|---|
| `accounting/Accounting.tsx` L186-187, `JournalEntries` | Sums `parseSar(entry.debit/credit)` over the page returned by `useCollection('journalEntries')`; shown as the balanced check in every build |
| `finance/Payments.tsx` L56-71 | Sums `balanceHalalas` / `paidHalalas` over one page of invoices |
| `accounting/BankAccountManagement.tsx` L51, L64 | Net balance per label and total unmatched summed client-side |
| `accounting/Reports.tsx` L49, L57, L60 | Fixture-build totals from `chartOfAccounts` / `expenses` / `invoices` rows (live build uses the server headline; verify when touched) |
| `accounting/CostCenters.tsx` L49 | Headcount, not money. Not a violation |

## 7. Execution plan for Phase 5, with risks

### 7.1 Ordering

**Phase 5 runs strictly after Phases 2, 3 and 4 are merged. It never runs beside
them.** It touches every file they touch (section 4), and its second half rewrites
routing, generated files, registries and the Arabic dictionary that all three also
edit. Two of those collide structurally, not textually: the generated registry files
conflict on every merge, and `ar-supplement.ts` is a single 4,310-line file.

Work that can happen *now* without touching a file the other three touch: owner
answers to section 8, and this document. Nothing else.

### 7.2 Steps

**Step 0, gate to start.** All of: Phases 2-4 merged to the base branch; no open
branch touching `app/src/screens/accounting`, `app/src/screens/finance`,
`routes/index.tsx` or `domains/accounting.ts`; Q1, Q2, Q4, Q11 answered at minimum.

**Step 1, re-inventory.** Run the commands in section 9 on the merged tree. Diff the
screen list against section 2.1. For each new screen add a row and a destination
here first. Re-check every "Phase 4 changes this" and "Phase 2 changes this" row.

**Step 2, mechanical split, no behaviour change.** Split multi-screen files so one
file is one export: `Accounting.tsx` (5 screens, 644 lines), `Reports.tsx` (5, 774),
`ReportSuite.tsx`, `GapReports.tsx`. Update the five `lazyNamed(... 'Accounting' ...)`
lines in `routes/index.tsx`. Gates and tests green before continuing. This is the
step that makes every later one a small diff.

**Step 3, build the views.** Extract each destination as a chrome-free view component
beside the screen it came from, one commit per view, with the §A10 violations of
section 6.3 fixed as each view is extracted rather than carried.

**Step 4, build the shells, one at a time, smallest risk first:**
Close the month (exists from Phase 4) -> Ledger -> Bank -> Money Out -> Money In.
Money In is last because it is the largest, joins four record kinds (Q11), and its
modules are the most divergent (Q4). Each shell: registration per 5.6, tests, gates,
the four-question count, the redirects for its retiring screens. A shell is
independently shippable.

**Step 5, the report drawer.** One host (a drawer over any of the five), one period
picker (`PeriodControls`), one CSV export (`toCsv`), reports as data-driven
descriptors over the existing hooks. Add the parity tests the RETIRE-IF rows need.

**Step 6, retirement, per 5.3.** Unconditional seven first; the eight
conditionals only when their precondition is shown met, one at a time, never in the
same PR as the view that replaces them (so a bad view is reverted without
resurrecting a design bundle edit).

**Step 7, Arabic and icon pruning**, per 5.4, after each retirement, not at the end.

**Step 8, migrations 0159-0162 only if approved (Q10).** Cost-centre reference on
`journal_lines`. Order as `AGENTS.md` says: contract entity, migration (hand-written
SQL, policy style of 0085/0086, `npm run db:snapshot`, `npm run check-migrations`),
route, screen. It should be a separate PR; do not mix a schema change with a routing
change.

**Step 9, full verification.** From `app/`: `npm run gates && npm run lint:css &&
npm run typecheck && npm test`. From `server/` and `packages/contract/`:
`npm run typecheck && npm test` (the server suite needs Postgres; if none is
reachable, say so, do not claim it passed). Then Playwright accounting specs.
Confirm in `MASTER_REGISTRY.json` that `orphanScreenFiles` and `unregisteredDesigns`
are both `0`, and that `placeholderRoutes` is `0`.

### 7.3 Risks

| Risk | Consequence | Mitigation |
|---|---|---|
| Phase 5 overlaps Phases 2-4 | Conflicts in ~10 shared files, two of them generated; consolidation of screens that are about to change shape | Strictly sequential (7.1). No exceptions |
| Retirement done only in `app/src` | Generators skip or resurrect the screen; `unregisteredDesigns` / `orphanScreenFiles` non-zero; blockers BLK-009 / BLK-010 | Section 5.3 in one commit; never `PORT_DESIGN_RBAC=overwrite` |
| A retired screen was someone's only route to a figure | Silent regression with no analytics to notice | RETIRE-IF list; owner usage answer (Q13); redirect rather than 404; row-by-row figure comparison |
| Permission modules merged wrongly | Advisor/front-desk lose invoices, or `reports`-module roles lose reports; or a role gains `accounting` data | Per-view `can()`; run `rbac-matrix`, `canscreen-fail-closed`, `action-gating-rbac` and `e2e/rbac.spec.ts` |
| One 3,000-line Money In file | `sourceFilesOver1000Loc` ratchet fails | Thin shells over per-view files |
| New screens outside the registry | Zero sweep coverage for the product's money screens | Q2 |
| Redirect drops `?id=` | Every invoice deep link from job cards and customers lands on the wrong page | Carry `location.search`; a test per redirect |
| Arabic overrides ratchet rises | `ar-coverage` fails | Measure before and after each retirement (5.4) |
| Consolidating screens whose data is changing under it | Phase 4 retired absences; Phase 2 aging | Step 1 re-inventory |
| Demo / fixture build: five screens have no API | Empty or fabricated screens | Follow `AccountsPayable`: no rows invented, actions disabled with the reason |
| Page-sum figures carried into the new shell | The year reported as one page | Section 6.3, fix at extraction |

### 7.4 Things noticed and not verified

* `routes/index.tsx` L348 lists `'Vehicle-Cost-Report'` inside the **accounting**
  `lazyBarrel` name list, but `domains/accounting.ts` does not export it; the screen
  is declared in `domains/workshop.ts:91`. I did not determine what that does at
  render time. A later agent should check it before editing that list.
* `Accounting-Config` is in the accounting barrel and `lazyBarrel` list yet has no
  route and no `SCREEN_MODULE` entry. Retiring it needs no redirect.
* `VATSettings` and `TaxManagement` both render a VAT return panel from the same
  hook; Phase 3 touches both.

## 8. Open questions for the owner

Each is a product or ownership decision. None is resolved here.

1. **Who owns the design bundle `project/`, and may it be edited for this?**
   Retiring or adding a screen needs edits to `gms-data.js`, `handoff/SCREEN_MAP.md`,
   `spec/`, `.dc.html` files. The generators are guarded and hold back any removal
   that is not mirrored there.
2. **Do the five new screens get a registry entry (a spec or design row), or are they
   registered like `FLOOR_ROUTES`?** The second leaves them outside the axe, tablet,
   RTL, smoke and UX sweeps.
3. **Sidebar.** Do the 8 Accounting and 3 Finance items collapse to five entries?
   What are the five names in English and Arabic, and which role sees which?
4. **Permissions.** Which module gates each screen, given advisors and front desk hold
   `invoices` and `payments` but not `accounting`, managers hold `accounting: vx`, and
   the `reports` / `execreports` roles hold neither? Is per-view gating inside one
   screen acceptable, and do `reports`-module roles still reach trial balance and
   balance sheet through the drawer?
5. **Budgets.** `BudgetManagement` has a submit / approve / return / close lifecycle
   with an approval authority. Where does that live, if not a screen?
6. **Contracts and warranties.** `ContractManagement` and `WarrantyManagement` are
   registers under the `accounting` module that are not money screens. Stay, move,
   or leave to another surface?
7. **Sales targets** (`SalesManagement`): authored revenue goals with derived
   achievement. Which surface owns them?
8. **Asset register** (Phase 4): where does it live in a five-screen world?
9. **BI and report catalogue.** `ExecutiveReports`, `OperationalReports`,
   `BIDashboard`, `InsuranceReports`, `LoanReports`, `SalesReports`, the `Reports`
   hub, `ReportsAnalytics` and the `CustomReports` builder: in scope for Phase 5, or
   explicitly left alone? And does the drawer include a date range and status filter,
   which `SalesReports` offers and Money In's header would otherwise lose?
10. **Cost centres.** The plan says `CostCenters` "becomes real", but five screens
    leave no place for it. Is it a field on a journal line plus a filter, or a
    screen? Is the schema change (migrations 0159-0162) approved?
11. **Money In as one list.** Invoices, receipts, credit notes and aging are four
    collections. Do you want a server-side unified read model (new server work, not in
    the plan), a view switcher (which the plan's "no second navigation level" forbids,
    and which spends one of the four questions), or four lists reachable from one
    header?
12. **What counts as a question,** and does the manual journal entry and the invoice
    editor get an exemption? Section 6.2 proposes a rule; the budget cannot be met
    literally by those two forms.
13. **Which of the conditional retirements may go?** Does anyone work from
    `AccountingIntegration`, `ReportsAnalytics`, `CapitalManagement`,
    `BankAccountManagement`, `FinancialReports`, `FinancialStatements`, `Payments`?
    Usage cannot be derived from the repository.
14. **Old URLs.** Redirect permanently, or for a period? Are any of the 28
    un-navigated routes linked from outside the app (emails, printed documents,
    bookmarks)?
15. **Invoice documents.** `finance/InvoicePreview` (`/invoice-preview`) and
    `workshop/InvoicePrint` are two invoice print routes. Keep both, or merge?
16. **Payroll and commission runs in Money Out** (the plan's wording). Those are `hr`
    screens under `screens/hr/`. Embedded, linked, or left out?
17. **Demo build.** Do the five screens need a no-API state, and is it a disabled
    state with the reason (the `AccountsPayable` pattern) or absent?
18. **Expenses by category.** `GET /expenses/summary` does not exist. Build the
    aggregate, or drop the figure? `FinancialReports` names it today.
19. **What "partner ledger" means.** `PartnersCurrentAccount` is an equity-account
    statement; Odoo's partner ledger, which Phase 2 adds, is a customer / supplier
    statement. Two reports under one name, or one with an account filter? And should
    any screen offer the general ledger proper (`account-activity` for any account)?

20. **Who creates the four shells?** The plan's Phase 2 says it "lights up Money In /
    Money Out", but only Phase 4 names a new screen. Confirm that Phases 2-4 extend
    existing screens and that Phase 5 creates Money In, Money Out, Bank and Ledger.

## 9. Appendix: commands to re-inventory on the merged tree

From the repository root. Read-only.

```
# Every screen file, with line counts
wc -l app/src/screens/accounting/*.tsx app/src/screens/finance/*.tsx \
      app/src/screens/accounting/report-suite/*.tsx

# Every exported component in them
grep -n '^export function' app/src/screens/accounting/*.tsx \
      app/src/screens/finance/*.tsx app/src/screens/accounting/report-suite/*.tsx

# Routes and modules the registry assigns (generated; read, do not edit)
python3 - <<'PY'
import json
d = json.load(open('project-control/MASTER_REGISTRY.json'))
for e in d['entries']:
    if e['module'] in ('accounting','invoices','payments','reports','execreports'):
        print(e['name'], e['route'], e['module'], 'nav' if e['inNav'] else '-', e['source'])
print(d['totals']['orphanScreenFiles'], d['totals']['unregisteredDesigns'])
PY

# Registered in the barrel and lazyBarrel, and mapped to a module
grep -n "from '../accounting\|from '../finance" app/src/screens/domains/accounting.ts
grep -n "screens/accounting\|screens/finance" app/src/routes/index.tsx
grep -nE '"(Cost-Centers|General-Ledger|Accounts-Payable)"' app/src/data/generated/rbac.ts

# Where each gap string points, and whether the endpoint exists
grep -n "AGGREGATE_GAP" app/src/screens/accounting/reporting.ts
grep -rnE "app\.(get|post|patch)\('/(invoices/summary|accounting|budgets|credit-notes)" server/src/routes

# Tests and specs that name these screens
grep -rlE "screens/(accounting|finance)|domains/accounting" app/tests app/src --include=*.test.ts --include=*.test.tsx
grep -rlE "/(invoices|payments|journal-entries|chart-of-accounts|trial-balance|bank-reconciliation)" app/e2e

# Inbound links that a retirement would break
grep -rnE "navigate\(|to=.*['\"]/(invoice|payments|receipts|reports|financial|tax|bank|journal|chart)" app/src --include=*.tsx

# Per-file importers, before deleting a helper
grep -rl "from './ExpenseFormModal'" app/src

# Arabic and icon checks (from app/)
npx vitest run src/data/ar-coverage.test.ts src/components/ui/icon-registry.test.ts
```
