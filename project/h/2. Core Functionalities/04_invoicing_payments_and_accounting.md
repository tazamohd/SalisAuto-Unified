# Invoicing, Payments, and Accounting

| | |
|---|---|
| **Audience** | Accountants, finance managers, service advisors, compliance officers, business owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_service_operations_job_cards_and_appointments.md`, `03_inventory_parts_and_purchasing.md`, `../7. Security and Data Privacy/02_pdpl_and_data_privacy_practices.md`, `../8. Business Intelligence-/01_bi_dashboards_and_kpis.md` |

## Summary

Money closes every job. This document covers the invoice workflow, how payments and refunds are recorded, how Saudi VAT and ZATCA Phase 2 (Fatoorah) e-invoicing are handled, what a gate pass is, and how the ten core accounting modules give a garage a full double-entry ledger on a Saudi GAAP-aligned chart of accounts.

## Invoices

Invoices at `/invoices` are created from a completed job card, from an approved estimate, or manually. Line items separate labour and parts; discounts apply per line or per invoice; VAT at 15% is calculated automatically. Status changes follow a fixed workflow and invalid transitions are blocked.

| From | Allowed next |
|---|---|
| Draft | Sent, Cancelled |
| Sent | Paid, Overdue, Cancelled |
| Overdue | Paid, Cancelled |
| Paid | none, final |
| Cancelled | none, final |

Moving to Sent stamps the sent date and Paid stamps the paid date. Marking Paid on the invoice is a status change only; the money itself is recorded under Payments. Draft invoices can be edited; deleting an invoice is limited to Admin and Manager roles. Every customer-facing invoice is bilingual Arabic and English, shows Hijri and Gregorian dates, and carries the ZATCA QR code.

## Payments, plans, and refunds

Payments at `/stripe-payment-processing` record money received against an invoice with a method, amount, date, and reference, then print or download a receipt. Payment plans split an invoice into instalments. Online payment runs through Stripe (Visa, Mastercard, Mada, Apple Pay, Google Pay) and PayPal; card data never touches SALIS AUTO servers, which keeps PCI scope with the gateway. Cash and bank transfer are recorded manually. Refunds at `/refund` reverse a payment in part or full and post the matching journal entry. Currency settings at `/currency-settings` hold exchange rates, a converter, and a transaction log for the rare non-SAR invoice.

## Saudi VAT and ZATCA e-invoicing

The compliance area acts on existing invoices in three steps.

1. **Validate.** Check that the invoice has every field ZATCA requires: seller name, VAT registration number (15-digit TRN starting with 3), timestamp, totals, and VAT amount. The result is valid or a list of errors. The Saudi Compliance Dashboard runs this across recent invoices and shows a compliance rate with the issues to fix.
2. **Generate QR.** Produce the Base64-encoded TLV QR code printed on the tax invoice.
3. **Submit to ZATCA.** Build the UBL 2.1 XML e-invoice, a standard tax invoice when a buyer is set or a simplified one otherwise, and send it for clearance. The result, including clearance status, clearance ID, invoice hash, cleared QR, and timestamp, is stored on the invoice. CLEARED or REPORTED means success.

Until an administrator configures the ZATCA credentials (environment variables such as `ZATCA_CSID` and `ZATCA_API_URL`), submission returns a development stub rather than contacting the live Fatoorah service. Confirm live credentials before relying on clearance for real filings. The VAT summary aggregates invoices, revenue, VAT collected, VAT payable, paid, and outstanding for a chosen month. VAT returns are due by the end of the month following the tax period. Signed XML is retained for the Saudi minimum of 10 years under the security plan; the product fact sheet cites 5-year invoice archival as the baseline commitment.

## Gate pass

A gate pass ties vehicle release to payment. It is issued against a Paid invoice, produces a QR code the customer shows at the exit, and is verified by staff. Issuing is idempotent, so an existing active pass is returned rather than duplicated. A used or expired code is rejected.

## The chart of accounts

The accounting suite uses a numeric Saudi GAAP-aligned chart of accounts. Custom accounts are added under Chart of Accounts.

| Range | Class | Examples |
|---|---|---|
| 1000 | Assets | 1110 Cash, 1120 Accounts Receivable, 1130 Inventory (Spare Parts), 1210 Equipment, 1240 Accumulated Depreciation |
| 2000 | Liabilities | 2100 Current (AP, VAT Payable, Accruals), 2200 Long-term (Loans) |
| 3000 | Equity | Owner's Capital, Retained Earnings |
| 4000 | Income | Service Revenue, Parts Revenue, Other Income |
| 5000 | Expenses | COGS, Operating, Payroll, Utilities |

## The ten core accounting modules

The accounting suite shipped as ten production-ready bilingual modules in December 2025. All use the same tabbed layout, form validation, search and filter, and PDF and Excel export.

| Module | Route | What it does |
|---|---|---|
| General Ledger | `/general-ledger` | Central account repository with real-time debit and credit tracking and sub-accounts |
| Journal Entries | `/journal-entries` | Double-entry, multi-line entries; Draft, Posted, Approved; Standard, Adjusting, Closing, Reversing types |
| Trial Balance | `/trial-balance` | Adjusted and unadjusted, with difference highlighting |
| Income Statement | `/income-statement` | Revenue to net income with prior-period comparison |
| Balance Sheet | `/balance-sheet` | Assets, liabilities, equity under IFRS and GAAP presentation |
| Cash Flow Statement | `/cash-flow-statement` | Operating (indirect), investing, financing with cash reconciliation |
| Accounts Receivable | `/accounts-receivable` | Aging buckets Current, 31 to 60, 61 to 90, 90+; DSO; payment recording |
| Accounts Payable | `/accounts-payable` | Vendor bills, terms, DPO, three-way matching |
| Cost Centers | `/cost-centers` | Service bays, parts warehouse, administration, diagnostic lab, marketing with variance |
| Budget Management | `/budget-management` | Operating, Capital, Cash, Department budgets; budget versus actual and forecast |

Bank Accounts at `/bank-account-management` handles account setup, transaction import, and reconciliation. Access tiers: Owner, Accountant, and Finance Manager have full access; General Manager has view and reports; Branch Manager sees own branch; Service Advisor sees a limited view.

## How money flows

| Event | Automatic accounting effect |
|---|---|
| Job card completed | Invoice generated with labour, parts, VAT |
| Payment recorded | Invoice marked paid; journal entry posts cash and clears receivable |
| Vendor bill approved and paid | AP bill matched to PO and goods receipt; journal entry posts |
| Payroll run | Journal entry to 5000-series payroll expense |
| Refund issued | Reversing entry against revenue and cash |

## Month-end close

1. Reconcile bank accounts.
2. Review AR aging and chase overdue buckets.
3. Review AP and schedule due payments.
4. Post adjusting entries for depreciation, accruals, and prepaids.
5. Generate the trial balance and confirm it balances.
6. Generate P&L, balance sheet, and cash flow.
7. Submit the VAT return and ZATCA reports for the period.

Zakat is configured at 2.5% under Settings and calculated annually against business assets and liabilities. Pre-built finance reports cover Daily Revenue, Weekly Performance, Monthly Financial Statement, and Quarterly Business Review (Chapter 8).

## Open items

- Which external accounting exports (QuickBooks, Xero, Sage, FreshBooks formats) are enabled in the current release `[to confirm]`.
- Whether the 10-year signed XML retention is enforced in product or by operational procedure `[to confirm]`.
