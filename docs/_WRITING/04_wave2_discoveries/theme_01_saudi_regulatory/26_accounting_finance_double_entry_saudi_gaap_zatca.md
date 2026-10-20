# Accounting Finance Double Entry Saudi Gaap Zatca

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/accounting_finance_double_entry_saudi_gaap_zatca_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's accounting module implements full double-entry accounting on a Saudi GAAP-aligned chart of accounts (numeric 1000–5000 series), with first-class Saudi compliance (VAT 15% auto-calculation, ZATCA e-invoicing Phase 1 + Phase 2, TRN validation, Zakat at 2.5%). Core surfaces are Chart of Accounts, Journal Entries, Accounts Receivable, Accounts Payable, Banking & Reconciliation, Financial Reports (P&L, Balance Sheet, Cash Flow, Trial Balance), and Compliance. AR uses standard aging buckets (Current / 31-60 / 61-90 / 90+); AP enforces 3-way matching (PO + Goods Receipt + Vendor Invoice). The system supports four budget types (Operating, Capital, Cash, Department) and a documented seven-step month-end close that culminates in VAT and ZATCA submission. - Double-entry accounting on Saudi GAAP-aligned COA - COA range: 1000 (Assets) → 5000 (Expenses) - 1100 Current Assets · 1200 Fixed Assets - 2100 Current Liabilities · 2200 Long-term Liabilities - 3000 Equity (Owner's Capital, Retain

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/accounting_finance_double_entry_saudi_gaap_zatca_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**Manual invoice path:** Invoices → New Invoice → select customer → optionally link to job card → add line items → apply discounts → VAT auto-calculated → finalize and send. **Recording payments:** Payments → Record Payment → select invoice → choose method (Cash / Bank Transfer / Stripe / PayPal) → enter amount → record date → invoice marked paid + journal entry posted. **Supplier invoices (AP):** Accounts Payable → New Bill → select supplier → link to PO (auto-matching) → enter line items + amounts → set due date → Save → Approve bill for payment. **Paying suppliers:** Accounts Payable → Due Payments → select bills → choose bank account → record transfer or issue cheque → bill marked paid + journal entry posted.

## Connection to the parent theme

**Accounts Receivable** pipeline: Job Complete → Create Invoice (VAT 15%, ZATCA QR) → Send to Customer → Payment Received (Stripe/PayPal/cash) → Record Receipt with journal entry. Aging segments invoices into Current (0–30 days), 31–60 days, 61–90 days, and 90+ days overdue for collections prioritization. **Accounts Payable** pipeline: Receive Vendor Invoice → Match to PO via 3-way matching (PO + Goods Receipt + Vendor Invoice) → Approve Payment (manager sign-off) → Schedule (due-date queue) → Execute Payment (bank transfer recorded). **Banking** module covers bank account setup, transaction import, and reconciliation under Banking → Reconciliation.

## Differences from existing wave-1 expansions

**Budget Management** runs Create Budget (revenue + cost centers) → Approve (Finance Manager) → Monitor Spending (real-time) → Analyze Variance (over/under) → Adjust Forecast (rolling). Four budget types are supported: **Operating** (expenses), **Capital** (investments), **Cash** (liquidity management), and **Department** (cost centers). VAT is configured at Settings → Tax. The standard rate is 15%, the VAT Payable account sits in the 2100 series, and filing periods follow the ZATCA schedule.

## Open questions raised

Standard VAT reports include VAT Collected, VAT Remitted, VAT Summary for ZATCA submission, and TRN transaction log. **ZATCA e-invoicing** supports Phase 1 (QR code) and Phase 2 (API integration). Every invoice generates a Base64-encoded TLV QR code, and the 15-digit TRN is validated in real time on issue. **Zakat** is configured at Settings → Tax with a 2.5% rate; the system calculates the annual Zakat obligation against entered business assets and liabilities.

## Recommended next steps

Bilingual (Arabic/English) statements and Hijri + Gregorian dual-calendar display are standard across all customer-facing financial documents. The documented seven-step month-end close: (1) Reconcile bank accounts (Banking → Reconciliation); (2) Review AR aging and chase overdue across Current / 31-60 / 61-90 / 90+; (3) Review AP and schedule due payments; (4) Post adjusting entries — depreciation, accruals, prepaids; (5) Generate trial balance and verify zero out-of-balance; (6) Generate financial statements — P&L, Balance Sheet, Cash Flow; (7) Submit VAT return + ZATCA reports for the period. Pre-built finance templates cover Daily Revenue Summary, Weekly Performance Dashboard, Monthly Financial Statement (P&L + cash flow + outstanding invoices + VAT summary), and Quarterly Business Review (revenue by quarter, customer growth, service trends, forecast). The Custom Report Builder layers finance-specific drill-downs over the same data sources.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/accounting_finance_double_entry_saudi_gaap_zatca_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
