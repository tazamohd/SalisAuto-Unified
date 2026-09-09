# Tutorial — Accounting Month-End Close

| | |
|---|---|
| **Audience** | Bookkeepers and finance staff (role ACCOUNTANT; ADMIN doing finance work); external accountants serving a garage |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_tutorial_index.md`, `02_tutorial_service_advisor_day_one.md`, `../../salisauto_Legal_Compliance_Bundle17/02_zatca_vat_and_zakat_compliance.md`, `../salisauto_Integration_Suite_Bundle18/02_zatca_e_invoicing_integration_guide.md` |

## Summary

Month-end in a Saudi garage means every completed job invoiced with 15% VAT, every invoice validated and cleared with ZATCA, every payment matched to the bank, and a trial balance that balances before the statements are exported. This tutorial walks the seven-step close checklist from Training Track 04 in order, with the menu paths and the checks that catch the usual discrepancies. Plan about 2.5 hours the first time; it becomes a half-day routine at real month-end.

## 1. Before you start

- Your role badge shows ACCOUNTANT or ADMIN, which unlocks the **Finance** group (Invoices, Payments, Reports) and the **Finance & Accounting** group (the ledger suite of about twenty items). Both are visible only to ADMIN, MANAGER, and ACCOUNTANT.
- The accounting suite is available on all plans; demand forecasting needs the higher plan.
- You know basic double-entry vocabulary: debit, credit, ledger, accrual.
- Worked example used throughout: an invoice of SAR 200 labour plus SAR 100 parts, VAT SAR 45, total SAR 345, with a SAR 145 part-payment leaving a SAR 200 balance.

## 2. The close checklist (run in this order)

| # | Step | Where | Done when |
|---|---|---|---|
| 1 | Invoice every completed job | Finance → Invoices | No completed job card without an invoice |
| 2 | Record every payment; reconcile the bank | Finance → Payments; Finance & Accounting → Bank Accounts | Every bank line matched or explained |
| 3 | Post accrual and adjustment journal entries | Finance & Accounting → Journal Entries | All entries balanced and posted |
| 4 | Validate and clear all VAT invoices with ZATCA | Compliance & Safety → Compliance Management | Every issued invoice shows cleared |
| 5 | Run the VAT summary for the period | Saudi compliance dashboard | Output VAT, input VAT, net VAT agreed |
| 6 | Review trial balance, then the three statements | Finance & Accounting | Debits equal credits; statements reviewed |
| 7 | Export reports and archive | Finance → Reports; backups per admin track | Exports filed |

## 3. Step 1 — Invoice every completed job (20 minutes)

1. Open **Finance → Invoices** (`/invoices`). Filter job cards by *completed* and compare against the invoice list; anything uninvoiced is your first task.
2. **New Invoice** → choose the customer and the linked job card → line items and VAT carry over → save. The invoice and its items are created in one step, and the status moves *draft → issued → paid*.
3. Confirm each invoice shows VAT (15%) on its own line and the total is right (SAR 345 in the example). VAT comes from the garage tax configuration; if it is wrong, fix the configuration before issuing more invoices.

Why first: revenue that is not invoiced is not in the ledger, not in the VAT return, and not clearable with ZATCA.

## 4. Step 2 — Payments, instalments, and bank reconciliation (30 minutes)

1. For each receipt, open the invoice → **Record Payment**, or use **Finance → Payments** (`/stripe-payment-processing`). Enter amount, method, date. The balance and status update automatically; SAR 145 against SAR 345 shows *partially paid* with SAR 200 outstanding.
2. Large invoices can be split into a **payment plan**; track each instalment as it is paid.
3. Card and online receipts arrive through the gateway webhook; do not duplicate them by hand.
4. Open **Finance & Accounting → Bank Accounts** (`/bank-account-management`) and compare recorded payments to the bank statement line by line. Investigate unmatched items (timing, bank fees, duplicates) and correct with journal entries. A bank fee with no invoice is posted directly as an expense entry.

## 5. Step 3 — Journal entries (15 minutes)

1. Review the account tree in **Finance & Accounting → Chart of Accounts** (`/chart-of-accounts`): assets, liabilities, equity, income, expense. The chart is aligned to Saudi GAAP with bilingual names in the 1000 to 5000 series.
2. **Finance & Accounting → Journal Entries** (`/journal-entries`) → **New Entry** → balanced debit and credit lines → memo → post. Total debits must equal total credits or the entry will not save.
3. Practice entry: move SAR 500 from Cash to Bank (debit Bank, credit Cash), then find it in **General Ledger** (`/general-ledger`) for the period.

## 6. Step 4 — ZATCA validate, QR, clearance (30 minutes)

1. Open **Compliance & Safety → Compliance Management** and go to the Saudi compliance dashboard.
2. For each issued invoice: **Validate** against ZATCA rules. Common failures are the seller VAT number (15 digits), buyer details on B2B invoices, totals, and timestamps. Fix the field in **Finance → Invoices** and re-validate.
3. **Generate the QR code**; this is the TLV-encoded code (seller name, VAT number, timestamp, total with VAT, VAT amount) printed on the invoice.
4. **Submit for clearance** to ZATCA Phase 2 (Fatoorah). The invoice returns with its clearance status.
5. Once an invoice is fully paid, a **gate pass** can be issued for the vehicle; front-desk roles verify it at the gate and it cannot be reused.

Order to remember: validate → QR → submit. If a submission is queued rather than cleared, the daily reconciliation report shows it; do not re-submit blindly.

## 7. Step 5 — VAT summary (10 minutes)

1. From the Saudi compliance dashboard run the **VAT summary** for the period.
2. Reconcile output VAT (collected on sales) against the invoice list, and input VAT (paid to suppliers, recoverable) against purchase records; the difference is net VAT payable.
3. Quarterly returns are filed with ZATCA in January, April, July, and October; the monthly summary is what feeds them. The external accountant typically prepares the return around the 25th of the month.

## 8. Step 6 — Trial balance and statements (20 minutes)

1. **Trial Balance** (`/trial-balance`): total debits must equal total credits. If not, an entry is unbalanced or missing; go back to Step 3.
2. **Balance Sheet** (`/balance-sheet`): assets equal liabilities plus equity, as of the period-end date.
3. **Income Statement** (`/income-statement`): revenue minus expenses for the period. Check that net profit matches the change in retained earnings.
4. **Cash Flow Statement** (`/cash-flow-statement`): operating, investing, financing.
5. **Accounts Receivable** (`/accounts-receivable`) aging: list everything over 30 days and hand the manager a follow-up list. **Accounts Payable** (`/accounts-payable`): check before paying suppliers.

## 9. Step 7 — Reports, exports, and archive (10 minutes)

1. **Finance → Reports** (`/reports`) or **Analytics & Business Intelligence → Advanced Reports**: run the **Revenue report** grouped by service type, the **Executive summary** KPIs, and **Inventory turnover**. The revenue report is available to ADMIN, MANAGER, and ACCOUNTANT.
2. Export the revenue report, VAT summary, trial balance, and statements. Accounting exports support CSV, Excel, XML, and QuickBooks and Xero formats.
3. Archive with the month's backup (an ADMIN task). Invoices are retained for the statutory archive period; do not delete issued invoices to "tidy up".

## 10. Refunds and corrections

1. Find the original payment in **Finance → Payments**. Reverse or delete the erroneous payment, or issue a credit per garage policy; the invoice balance re-opens (the SAR 145 example returns to *issued* with the full balance).
2. Post the matching journal entry so the General Ledger reflects the refund. Reversing the payment alone leaves the books wrong.
3. Deleting an invoice is restricted; not every finance user can do it. Prefer credit notes for issued invoices.

## 11. Multi-currency note

Base currency is SAR. Currency settings, rates, and conversions live in the currency area; convert USD 100 to SAR and record the transaction to see the rate applied. Admins should confirm access controls on currency settings before go-live, because the endpoint catalogue flags them for review.

## 12. Month-end checklist

- [ ] All completed jobs invoiced with 15% VAT.
- [ ] All payments recorded; bank reconciled; unmatched items explained.
- [ ] Accruals and adjustments posted; every entry balanced.
- [ ] Every issued invoice validated, QR generated, and cleared with ZATCA.
- [ ] VAT summary run and reconciled.
- [ ] Trial balance balances; three statements reviewed; AR over 30 days listed.
- [ ] Reports exported and archived.

This mirrors the Track 04 capstone "close the month for one customer" (three jobs, two full and one partial payment, ZATCA clearance, gate passes, an adjusting entry, revenue and VAT reports, one refund). Pass condition: trial balance balances, VAT totals reconcile, and you can explain every status change.

## Open items

- Confirm whether credit notes are the standard correction path for issued invoices in the current release `[to confirm]`.
- Confirm the statutory invoice archive period shown in product (the fact sheet says 5 years; the corporate legal manual says 10 years for ZATCA archive) `[to confirm]`.
