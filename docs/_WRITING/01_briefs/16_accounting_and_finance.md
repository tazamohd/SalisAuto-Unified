# Accounting & Finance — Double-Entry, Saudi GAAP, ZATCA

## Executive Summary

SalisAuto's accounting module implements full double-entry accounting on a Saudi GAAP-aligned chart of accounts (numeric 1000–5000 series), with first-class Saudi compliance (VAT 15% auto-calculation, ZATCA e-invoicing Phase 1 + Phase 2, TRN validation, Zakat at 2.5%). Core surfaces are Chart of Accounts, Journal Entries, Accounts Receivable, Accounts Payable, Banking & Reconciliation, Financial Reports (P&L, Balance Sheet, Cash Flow, Trial Balance), and Compliance. AR uses standard aging buckets (Current / 31-60 / 61-90 / 90+); AP enforces 3-way matching (PO + Goods Receipt + Vendor Invoice). The system supports four budget types (Operating, Capital, Cash, Department) and a documented seven-step month-end close that culminates in VAT and ZATCA submission.

## Key Facts

- Double-entry accounting on Saudi GAAP-aligned COA
- COA range: 1000 (Assets) → 5000 (Expenses)
- 1100 Current Assets · 1200 Fixed Assets
- 2100 Current Liabilities · 2200 Long-term Liabilities
- 3000 Equity (Owner's Capital, Retained Earnings)
- 4000 Income (Service Revenue, Parts Revenue, Other)
- 5000 Expenses (COGS, Operating, Payroll, Utilities)
- VAT rate: 15% standard, auto-calculated on every invoice
- VAT Payable account: 2100-series
- ZATCA: Phase 1 (QR code) + Phase 2 (API integration) both supported
- ZATCA QR: Base64-encoded TLV
- TRN: 15-digit, validated in real time
- Zakat rate: 2.5% on business assets/liabilities
- AR aging buckets: Current (0-30), 31-60, 61-90, 90+ days overdue
- AP 3-way matching: PO + Goods Receipt + Vendor Invoice
- Payment methods: Cash, Bank Transfer, Stripe, PayPal
- Budget types: Operating, Capital, Cash, Department
- Financial reports: P&L, Balance Sheet, Cash Flow, Trial Balance
- Month-end close: 7-step procedure
- Pre-built templates: Daily Revenue, Weekly Performance, Monthly Financial Statement, Quarterly Business Review
- Invoice auto-generation from Job Card on Completed status
- Journal entries posted automatically on payment receipt
- Custom accounts addable via Accounting → Chart of Accounts → Add Account
- Hijri + Gregorian dual-calendar display on statements
- Arabic / English bilingual financial statements

## Chart of Accounts (Saudi GAAP-aligned)

```
1000 — Assets
  1100 — Current Assets
    1110 — Cash and Cash Equivalents
    1120 — Accounts Receivable
    1130 — Inventory (Spare Parts)
    1140 — Prepaid Expenses
  1200 — Fixed Assets
    1210 — Equipment and Machinery
    1220 — Vehicles
    1230 — Furniture and Fixtures
    1240 — Accumulated Depreciation
2000 — Liabilities
  2100 — Current Liabilities (AP, VAT Payable, Accruals)
  2200 — Long-term Liabilities (Loans)
3000 — Equity (Owner's Capital, Retained Earnings)
4000 — Income (Service Revenue, Parts Revenue, Other Income)
5000 — Expenses (COGS, Operating Expenses, Payroll, Utilities)
```

Custom accounts can be added via Accounting → Chart of Accounts → Add Account.

## Daily Operations — Invoicing, Payments, AP

**Customer invoices from job cards (most common path).** A job card flips to Completed → Invoices auto-generates the invoice → accountant reviews labor + parts line items → verifies VAT calculation (15%) → Send to Customer (email + portal) → for Saudi, Submit to ZATCA for e-invoicing. **Manual invoice path:** Invoices → New Invoice → select customer → optionally link to job card → add line items → apply discounts → VAT auto-calculated → finalize and send. **Recording payments:** Payments → Record Payment → select invoice → choose method (Cash / Bank Transfer / Stripe / PayPal) → enter amount → record date → invoice marked paid + journal entry posted. **Supplier invoices (AP):** Accounts Payable → New Bill → select supplier → link to PO (auto-matching) → enter line items + amounts → set due date → Save → Approve bill for payment. **Paying suppliers:** Accounts Payable → Due Payments → select bills → choose bank account → record transfer or issue cheque → bill marked paid + journal entry posted.

## AR Aging, AP 3-Way Matching, Banking, Budget Management

**Accounts Receivable** pipeline: Job Complete → Create Invoice (VAT 15%, ZATCA QR) → Send to Customer → Payment Received (Stripe/PayPal/cash) → Record Receipt with journal entry. Aging segments invoices into Current (0–30 days), 31–60 days, 61–90 days, and 90+ days overdue for collections prioritization. **Accounts Payable** pipeline: Receive Vendor Invoice → Match to PO via 3-way matching (PO + Goods Receipt + Vendor Invoice) → Approve Payment (manager sign-off) → Schedule (due-date queue) → Execute Payment (bank transfer recorded). **Banking** module covers bank account setup, transaction import, and reconciliation under Banking → Reconciliation. **Budget Management** runs Create Budget (revenue + cost centers) → Approve (Finance Manager) → Monitor Spending (real-time) → Analyze Variance (over/under) → Adjust Forecast (rolling). Four budget types are supported: **Operating** (expenses), **Capital** (investments), **Cash** (liquidity management), and **Department** (cost centers).

## Saudi Compliance — VAT, ZATCA, Zakat

VAT is configured at Settings → Tax. The standard rate is 15%, the VAT Payable account sits in the 2100 series, and filing periods follow the ZATCA schedule. Standard VAT reports include VAT Collected, VAT Remitted, VAT Summary for ZATCA submission, and TRN transaction log. **ZATCA e-invoicing** supports Phase 1 (QR code) and Phase 2 (API integration). Every invoice generates a Base64-encoded TLV QR code, and the 15-digit TRN is validated in real time on issue. **Zakat** is configured at Settings → Tax with a 2.5% rate; the system calculates the annual Zakat obligation against entered business assets and liabilities. Bilingual (Arabic/English) statements and Hijri + Gregorian dual-calendar display are standard across all customer-facing financial documents.

## Month-End Close & Reports

The documented seven-step month-end close: (1) Reconcile bank accounts (Banking → Reconciliation); (2) Review AR aging and chase overdue across Current / 31-60 / 61-90 / 90+; (3) Review AP and schedule due payments; (4) Post adjusting entries — depreciation, accruals, prepaids; (5) Generate trial balance and verify zero out-of-balance; (6) Generate financial statements — P&L, Balance Sheet, Cash Flow; (7) Submit VAT return + ZATCA reports for the period. Pre-built finance templates cover Daily Revenue Summary, Weekly Performance Dashboard, Monthly Financial Statement (P&L + cash flow + outstanding invoices + VAT summary), and Quarterly Business Review (revenue by quarter, customer growth, service trends, forecast). The Custom Report Builder layers finance-specific drill-downs over the same data sources.

## Additional content - 2026-06-15

The watcher routed 2435 source file(s) into this topic on 2026-06-15 - composition: 2255 .xlsx, 126 .md, 32 .csv, 13 .txt, 7 .json, 1 .yaml, 1 .xlsb. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/api/salis_auto_api_reference.md` - **SALIS AUTO — API Reference**. **Document Type:** API Reference   **Version:** 14.0.0   **Base URL:** `http://localhost:5000/api`   **Auth:** Session-based (cookie)
- `_ORGANIZED/overview/accounting_module_screenshots.md` - **Accounting Module Screenshots**. This folder contains screenshots for the 10 accounting modules in SALIS AUTO.
- `_ORGANIZED/overview/salisauto_customer_portal_ux_flows_v1.md` - **SalisAuto Customer Portal – UX Flows (V1)**. 
- `_ORGANIZED/technical/salisauto_dashboard_spec_step10.json` - **salisauto_dashboard_spec_step10** (.json file).
- `_ORGANIZED/overview/salisauto_kpi_dictionary_v1.md` - **SalisAuto KPI Dictionary (V1)**. This is the minimum KPI set for the V1 dashboard. Use consistent timestamps and statuses.

Additional 2430 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 1 source file(s) into this topic on 2026-06-15 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/data_model_v2.md` - **Data Model**. SALIS AUTO runs on PostgreSQL 14+ (Neon Serverless) accessed exclusively through Drizzle ORM, with the canonical schema defined in `shared/schema.ts` (~10,681 lines, since split into a `shared/schema/` barrel). The data model has grown from 230+ tables at v10 to 290+ at the production cut and 320+ a...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .ods. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/spreadsheets/salis_20app_20study_ods_1.ods` - **salis_20app_20study_ods_1**. (.ods source - text preview unavailable)

## Additional content - 2026-06-23

The watcher routed 7 source file(s) into this topic on 2026-06-23 - composition: 7 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/title_import_type_express_from_express_v2.txt` - **import type { Express } from "express";**. --- title: "import type { Express } from "express";" source: 0_Raw_Inbox/New folder/routes.ts project: generic created: 2025-10-25 01:10:20 size: 215936 keywords: ['error', 'res', 'const', 'json', 'req', 'status', 'message', 'await', 'id', 'storage', 'failed', 'async'] --- import type { Express } fr...
- `_ORGANIZED/overview/title_import_type_express_from_express_v4.txt` - **import type { Express } from "express";**. --- title: "import type { Express } from "express";" source: 0_Raw_Inbox/New folder/routes.ts project: generic created: 2025-10-25 01:13:06 size: 215936 keywords: ['error', 'res', 'const', 'json', 'req', 'status', 'message', 'await', 'id', 'storage', 'failed', 'async'] --- import type { Express } fr...
- `_ORGANIZED/overview/title_import_type_express_from_express_v6.txt` - **import type { Express } from "express";**. --- title: "import type { Express } from "express";" source: 0_Raw_Inbox/New folder/routes.ts project: generic created: 2025-10-25 01:27:30 size: 215936 keywords: ['error', 'res', 'const', 'json', 'req', 'status', 'message', 'await', 'id', 'storage', 'failed', 'async'] --- import type { Express } fr...
- `_ORGANIZED/overview/title_step_5_sop_automated_notifications_triggers.txt` - **Step 5: SOP – Automated Notifications & Triggers**. --- title: "Step 5: SOP – Automated Notifications & Triggers" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_5_Notifications_SOP.docx project: generic created: 2025-10-25 01:14:21 size: 38096 keywords: ['triggers', 'step', 'sop', 'automated', 'notifications', 'channels', 'push', 'email', 'whatsapp', '...
- `_ORGANIZED/overview/title_step_5_sop_automated_notifications_triggers_v2.txt` - **Step 5: SOP – Automated Notifications & Triggers**. --- title: "Step 5: SOP – Automated Notifications & Triggers" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_5_Notifications_SOP.docx project: generic created: 2025-10-25 01:16:33 size: 38096 keywords: ['triggers', 'step', 'sop', 'automated', 'notifications', 'channels', 'push', 'email', 'whatsapp', '...

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/accountant_guide.md`

## Audiences

- Accountants and Finance Managers running daily ops and month-end close
- Business Owners / Garage Owners reviewing financial reports
- Compliance Officers preparing VAT and ZATCA submissions
- Implementation consultants configuring tenant chart of accounts
