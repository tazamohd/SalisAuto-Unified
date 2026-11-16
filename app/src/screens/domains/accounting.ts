/** Screens owned by agent 12 — Accounting / Finance.
 *
 *  Ledger, tax, reconciliation, statements and the financial-integrity chain from invoice through payment and receipt to the reports.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the other
 *  domains and refuses to let two of them claim the same screen name, which is
 *  why ten agents can add routes at once without meeting in `routes/index.tsx`.
 *
 *  A bare component renders in the operational shell. Use the object form to say
 *  otherwise — `shell: null` for a screen with no chrome, or a shell component
 *  this domain owns and imports here. */
import type { DomainScreens } from '../registry'
import { InvoicePreview } from '../finance/InvoicePreview'
import { TaxManagement } from '../finance/TaxManagement'
import { BankReconciliation } from '../finance/BankReconciliation'
import {
  CustomReports,
  Reports,
  ReportsAnalytics,
  SalesReports,
} from '../accounting/ReportSuite'
import { InsuranceReports, LoanReports } from '../accounting/GapReports'

/** Screens this tranche adds. Every name here is NEW — the ledger, invoice and
 *  report screens the legacy app map already claims (ChartOfAccounts,
 *  FinancialReports, …) are declared there, and re-declaring one would throw at
 *  composition. These are the designed screens that were still awaiting a build. */
import { GeneralLedger } from '../accounting/GeneralLedger'
import { TrialBalance } from '../accounting/TrialBalance'
import { BalanceSheet } from '../accounting/BalanceSheet'
import { IncomeStatement } from '../accounting/IncomeStatement'
import { CashFlowStatement } from '../accounting/CashFlowStatement'
import { AccountsReceivable } from '../accounting/AccountsReceivable'
import { AccountsPayable } from '../accounting/AccountsPayable'
import { BankAccountManagement } from '../accounting/BankAccountManagement'
import { BudgetManagement } from '../accounting/BudgetManagement'
import { CapitalManagement } from '../accounting/CapitalManagement'
import { AssetsManagement } from '../accounting/AssetsManagement'
import { LiabilitiesManagement } from '../accounting/LiabilitiesManagement'
import { EquityManagement } from '../accounting/EquityManagement'
import { RetainedEarnings } from '../accounting/RetainedEarnings'
import { CloseTheMonth } from '../accounting/CloseTheMonth'
import { CostCenters } from '../accounting/CostCenters'
import { LossAccount } from '../accounting/LossAccount'
import { PartnersCurrentAccount } from '../accounting/PartnersCurrentAccount'
import { ExpenseTracking } from '../accounting/ExpenseTracking'
import { ExpensesManagement } from '../accounting/ExpensesManagement'
import { SalesManagement } from '../accounting/SalesManagement'
import { AccountingIntegration } from '../accounting/AccountingIntegration'
import { WarrantyManagement } from '../accounting/WarrantyManagement'
import { ContractManagement } from '../accounting/ContractManagement'
import { AccountingConfig } from '../accounting/AccountingConfig'
/* ── finance F1-08: import from Odoo (screen 09) ── */
import { OdooImport } from '../accounting/OdooImport'
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { RefundManagement } from '../accounting/RefundManagement'
/* ── end pack S ── */
/* The supplier bill itself — its lines, the journal items it posted and the
 * order behind it. Reached from the Accounts Payable list. */
import { SupplierBillDetail } from '../accounting/SupplierBillDetail'
/* The purchase order itself — what was ordered, what arrived, and what it
 * posted to the ledger. Reached from the bill that clears it. */
import { PurchaseOrderDetail } from '../accounting/PurchaseOrderDetail'
// ── Workshop Flow · finance ──
import { DailyClose } from '../finance/DailyClose'
import { QuoteNew } from '../finance/QuoteNew'
import { Quotes } from '../finance/Quotes'
import { ReportExport } from '../finance/ReportExport'
import { RecordPayment } from '../finance/RecordPayment'
import { AccountingDashboard } from '../accounting/AccountingDashboard'
// ── end Workshop Flow · finance ──

export const SCREENS: DomainScreens = {
  InvoicePreview,
  TaxManagement,
  BankReconciliation,
  Reports,
  ReportsAnalytics,
  SalesReports,
  CustomReports,
  InsuranceReports,
  LoanReports,
  'General-Ledger': GeneralLedger,
  'Trial-Balance': TrialBalance,
  'Balance-Sheet': BalanceSheet,
  'Income-Statement': IncomeStatement,
  'Cash-Flow-Statement': CashFlowStatement,
  'Accounts-Receivable': AccountsReceivable,
  'Accounts-Payable': AccountsPayable,
  'Bank-Account-Management': BankAccountManagement,
  'Budget-Management': BudgetManagement,
  'Capital-Management': CapitalManagement,
  'Assets-Management': AssetsManagement,
  'Liabilities-Management': LiabilitiesManagement,
  'Equity-Management': EquityManagement,
  'Retained-Earnings': RetainedEarnings,
  /* Finance F2-11 — the month-end checklist over the period, aging, match-queue
   * and tax-return endpoints the earlier finance slices shipped. */
  'Close-The-Month': CloseTheMonth,
  'Cost-Centers': CostCenters,
  'Loss-Account': LossAccount,
  'Partners-Current-Account': PartnersCurrentAccount,
  'Expense-Tracking': ExpenseTracking,
  'Expenses-Management': ExpensesManagement,
  'Sales-Management': SalesManagement,
  'Accounting-Integration': AccountingIntegration,
  'Warranty-Management': WarrantyManagement,
  'Contract-Management': ContractManagement,
  'Accounting-Config': AccountingConfig,
  /* Finance F1-08, screen 09 — routed at /accounting/configuration/import-odoo. */
  'Odoo-Import': OdooImport,
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * Refund-Management was rendered by the feature kit (definitions.ts id 053,
   * left in place — the domain component outranks it, as Accounts-Payable's
   * already does). It now reads GET /credit-notes. */
  'Refund-Management': RefundManagement,
  /* ── end pack S ── */
  /* The supplier bill's own document — reached by opening a row in the
   * Accounts Payable list, and routed explicitly (see `FLOOR_ROUTES` in
   * `routes/index.tsx`): no design source names it. */
  'Supplier-Bill-Detail': SupplierBillDetail,
  /* The purchase order's own document — the same arrangement. It reads the
   * order through `procurement`, so its module is `procurement` even though
   * the finance lane owns the screen. */
  'Purchase-Order-Detail': PurchaseOrderDetail,
  // ── Workshop Flow · finance ──
  // Quotes are estimates with no job card; the cash-up and the export are
  // routed below in FINANCE_ROUTES (routes/index.tsx).
  Quotes,
  'Quote-New': QuoteNew,
  'Daily-Close': DailyClose,
  'Report-Export': ReportExport,
  RecordPayment,
  // Finance flow (project/finance-flow/Dashboard.dc.html), routed at /accounting.
  'Accounting-Dashboard': AccountingDashboard,
  // ── end Workshop Flow · finance ──
}
