# Accounting & Finance — Double-Entry, Saudi GAAP, ZATCA

## Executive Summary

SalisAuto's Accounting & Finance module is a full double-entry accounting system aligned with Saudi GAAP, designed natively for the Saudi Arabian market with ZATCA e-invoicing (Phase 1 and Phase 2), 15% VAT auto-calculation, 15-digit TRN validation, and 2.5% Zakat calculation built into the core. The module is organised around eight primary surfaces: Chart of Accounts, Journal Entries, Accounts Receivable, Accounts Payable, Banking & Reconciliation, Budget Management, Financial Reports (P&L, Balance Sheet, Cash Flow, Trial Balance), and Compliance. The chart of accounts uses the numeric 1000–5000 series (1000 Assets, 2000 Liabilities, 3000 Equity, 4000 Income, 5000 Expenses) with sub-codes for current vs fixed assets, current vs long-term liabilities, service vs parts revenue, and COGS vs operating expenses. AR uses standard aging buckets (Current, 31-60, 61-90, 90+); AP enforces 3-way matching (PO + Goods Receipt + Vendor Invoice). The system supports four budget types (Operating, Capital, Cash, Department) and a documented seven-step month-end close that culminates in VAT and ZATCA submission. Invoices auto-generate from completed job cards, embed a Base64-encoded TLV ZATCA QR code, and validate a 15-digit TRN in real time. Bilingual Arabic / English statements and Hijri + Gregorian dual-calendar display are standard.

## Table of Contents

1. The Accounting Module Map
2. Chart of Accounts — Saudi GAAP Walkthrough
3. Journal Entries & The Accounting Cycle
4. Daily Operations — Customer Invoicing
5. Daily Operations — Recording Payments
6. Accounts Receivable & Aging
7. Accounts Payable & 3-Way Matching
8. Banking & Reconciliation
9. Budget Management — Four Budget Types
10. Financial Reports — P&L, Balance Sheet, Cash Flow, Trial Balance
11. Saudi Compliance — VAT, ZATCA, Zakat
12. Month-End Close — Seven-Step Procedure
13. Pre-Built Templates & Custom Reports
14. Practical Use Cases
15. Sources & Audiences

---

## 1. The Accounting Module Map

The Accounting & Finance module sits behind the `/accounting-dashboard` route and is organised into the following surfaces.

```
                ┌──────────────────────────────────────┐
                │       /accounting-dashboard          │
                └──────────────────────────────────────┘
                              │
   ┌──────────────────────────┼──────────────────────────┐
   │                          │                          │
   ▼                          ▼                          ▼
Chart of Accounts        Journal Entries          Financial Reports
                              │                  (P&L, BS, CF, TB)
                              │
   ┌──────────────────────────┼──────────────────────────┐
   │                          │                          │
   ▼                          ▼                          ▼
Accounts Receivable     Accounts Payable           Banking
(Customer invoices,     (Supplier bills,         (Bank accounts,
collections, aging)     3-way matching)          reconciliation)
                              │
                              ▼
                       Budget Management
                  (Operating, Capital, Cash, Dept)
                              │
                              ▼
                         Compliance
                    (VAT, Zakat, ZATCA)
```

The module owners are the **Finance Manager** (full module, configuration, approvals, financial sign-off) and the **Accountant** (day-to-day transactions, month-end close support). The **Compliance Officer** consumes the VAT / ZATCA outputs for submission. The **Business Owner** consumes the financial reports for review. The **Purchase Agent** and the **Service Advisor** are upstream — POs and invoices originate in their workflows and flow into AP and AR respectively.

---

## 2. Chart of Accounts — Saudi GAAP Walkthrough

The Chart of Accounts (COA) is pre-seeded with a Saudi-GAAP-aligned structure using the standard numeric 1000–5000 series. Custom accounts can be added at Accounting → Chart of Accounts → Add Account.

### 2.1 The Full Hierarchy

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
    1240 — Accumulated Depreciation (contra-asset)

2000 — Liabilities
  2100 — Current Liabilities
    2110 — Accounts Payable
    2120 — VAT Payable (output VAT collected pending remittance)
    2130 — Accruals
    2140 — Short-term Loans
  2200 — Long-term Liabilities
    2210 — Long-term Loans
    2220 — End-of-Service Gratuity Provision

3000 — Equity
  3100 — Owner's Capital
  3200 — Retained Earnings
  3300 — Current Year Earnings

4000 — Income
  4100 — Service Revenue (labour)
  4200 — Parts Revenue
  4300 — Other Income (warranty recoveries, gain on disposal)

5000 — Expenses
  5100 — Cost of Goods Sold (COGS)
    5110 — Parts Used
    5120 — Direct Labour
  5200 — Operating Expenses
    5210 — Rent
    5220 — Utilities
    5230 — Marketing
    5240 — Insurance
  5300 — Payroll
    5310 — Salaries
    5320 — GOSI Contributions (employer share)
    5330 — End-of-Service Gratuity (current year accrual)
  5400 — Depreciation
```

### 2.2 Design Notes

- The COA aligns with **Saudi GAAP** for accepted statement presentation while remaining IFRS-compatible. Saudi GAAP is converging with IFRS; the numbering is a common-practice presentation choice.
- **VAT Payable** is a single account at 2120 — its balance at period close equals the net VAT remittance due to ZATCA.
- **Accumulated Depreciation** at 1240 is a contra-asset, presented as a deduction against Fixed Assets on the Balance Sheet.
- **End-of-Service Gratuity Provision** at 2220 grows with each payroll period as required under Saudi labour law; on offboarding it is debited and the cash outflow is recorded.

### 2.3 Custom Account Creation

For tenants who need additional segmentation — say, a chain that wants per-branch parts revenue — custom accounts are added at Accounting → Chart of Accounts → Add Account with selectable parent (e.g., 4200), suggested next sub-code, name in English and Arabic, and statement classification.

---

## 3. Journal Entries & The Accounting Cycle

Every financial event in SalisAuto is recorded as a balanced journal entry following standard double-entry rules: every debit equals every credit on each transaction.

### 3.1 The Accounting Cycle

```
Source Document
    │
    ▼
Journal Entry (Debit / Credit balanced)
    │
    ▼
General Ledger (account balances updated)
    │
    ▼
Trial Balance (verify totals)
    │
    ▼
Adjusting Entries (depreciation, accruals, prepaids)
    │
    ▼
Adjusted Trial Balance
    │
    ▼
Financial Statements
    (Income Statement, Balance Sheet, Cash Flow)
    │
    ▼
Closing Entries (year-end)
```

### 3.2 Source Documents → Subledgers

- **Customer invoices** → Accounts Receivable subledger → ledger.
- **Supplier bills** → Accounts Payable subledger → ledger.
- **Receipts / payments** → Cash Management → ledger.
- **Payroll runs** → Expense Tracking → ledger.
- **Inventory movements** → Inventory subledger → ledger.

### 3.3 Auto-Posted Entries

Most entries auto-post from upstream workflows:

| Event | Debit | Credit |
|---|---|---|
| Customer invoice issued | 1120 AR | 4100 Service Revenue / 4200 Parts Revenue + 2120 VAT Payable |
| Customer payment received (cash / card) | 1110 Cash | 1120 AR |
| Parts used on job | 5110 Parts Used (COGS) | 1130 Inventory |
| Supplier bill received | 1130 Inventory or 5xxx Expense | 2110 AP + 1xxx Input VAT Receivable |
| Supplier payment | 2110 AP | 1110 Cash |
| Payroll run | 5310 Salaries + 5320 GOSI | 1110 Cash + 2xxx GOSI Payable |
| Depreciation (month-end) | 5400 Depreciation | 1240 Accum. Depreciation |

Manual journals are supported for adjusting entries, corrections, and unusual transactions.

---

## 4. Daily Operations — Customer Invoicing

Customer invoicing is the most common daily activity for the Accountant.

### 4.1 From a Completed Job Card (most common path)

1. A Job Card flips to **Completed** status (see Topic 15 — Job Card Lifecycle).
2. The Accountant navigates to **Invoices** — the invoice has been **auto-generated** from the job card.
3. Reviews line items: labour items × rate; parts items × unit price.
4. Verifies VAT calculation: 15% Saudi rate auto-applied to taxable items.
5. Reviews ZATCA QR code embedded in the PDF preview.
6. Verifies the 15-digit TRN on the invoice header.
7. Clicks **Send to Customer** — invoice dispatched via email + customer portal + optionally SMS / WhatsApp.
8. For Saudi tenants in ZATCA Phase 2 scope: clicks **Submit to ZATCA** for real-time e-invoicing compliance; ZATCA returns a cryptographic stamp that is then stamped onto the issued invoice.

### 4.2 Manual Invoice Path

For sales unrelated to a job card (parts retail sale, consultancy fee, fleet flat-rate billing):

1. Invoices → **New Invoice**.
2. Select Customer (existing) or create new.
3. Optionally link to a job card.
4. Add line items with description, quantity, unit price.
5. Apply discounts (manager approval if above threshold).
6. VAT auto-calculated.
7. Finalize and Send.

### 4.3 Invoice Schema (key fields)

| Field | Notes |
|---|---|
| Invoice number | Sequential, unbroken series (ZATCA requirement) |
| Issue date | Gregorian + Hijri dual display |
| Customer | Linked to customers table |
| Vehicle | Linked to vehicles table where applicable |
| Job card | Linked to job_cards table where applicable |
| Line items | JSON array of {description, qty, unit_price, vatable, vat_amount} |
| Subtotal | Sum of line item amounts |
| VAT amount | 15% × taxable subtotal |
| Total | Subtotal + VAT |
| Currency | SAR default; multi-currency supported |
| Status | Draft / Sent / Paid / Partial / Overdue / Cancelled |
| ZATCA QR | Base64-encoded TLV |
| ZATCA stamp | Phase 2 cryptographic stamp |
| TRN seller | 15-digit |
| TRN buyer | 15-digit for B2B |

---

## 5. Daily Operations — Recording Payments

Recording payments closes invoices and posts the cash-side of the AR transaction.

### 5.1 Flow

1. **Payments → Record Payment**.
2. Select invoice (search by number, customer, amount).
3. Choose method: **Cash**, **Bank Transfer**, **Stripe**, **PayPal**.
4. Enter amount (full or partial).
5. Record date.
6. Add reference (bank reference number, Stripe / PayPal transaction ID, cash receipt number).
7. Save.

### 5.2 System Effects

- Invoice marked **Paid** (or **Partial** if amount < total).
- Journal entry auto-posted: Dr 1110 Cash (or 1110-Bank for transfers); Cr 1120 AR.
- Customer's loyalty points accrued (1 SAR = 1 point).
- WebSocket event pushes update to Accountant dashboard and Service Manager dashboard.
- If partial payment, balance remains on invoice; collection reminders queued.

### 5.3 Stripe / PayPal Auto-Reconciliation

For Stripe and PayPal payments initiated from the customer portal, the gateway webhook delivers the success event; the system auto-records the payment with the gateway transaction ID. The Accountant does not need to record manually — they only need to confirm the reconciliation at month-end against the Stripe / PayPal payout report.

---

## 6. Accounts Receivable & Aging

The AR module manages outstanding customer invoices through the collections lifecycle.

### 6.1 Pipeline

```
Job Complete
    │
    ▼
Create Invoice (VAT 15%, ZATCA QR)
    │
    ▼
Send to Customer
    │
    ▼
Payment Received (Stripe / PayPal / Cash / Bank Transfer)
    │
    ▼
Record Receipt (journal entry posted)
```

### 6.2 Aging Buckets

The AR Aging Report segments unpaid invoices into four buckets:

| Bucket | Description | Typical Action |
|---|---|---|
| **Current** | 0–30 days from issue | Monitor; standard payment terms apply |
| **31–60 days overdue** | First reminder | Call Center Agent reminder calls, dunning letters |
| **61–90 days overdue** | Second escalation | Service Manager / Account Manager direct outreach; payment plan offers |
| **90+ days overdue** | Collections | Service Manager review; potential write-off recommendation, legal escalation |

The Accountant runs the aging report weekly (typically as the Weekly Performance template), prioritises chase activity, and presents bad-debt provisioning recommendations to the Finance Manager during month-end close.

### 6.3 Bad Debt Provisioning

When an invoice is concluded uncollectable, a manual journal posts: Dr 5xxx Bad Debt Expense; Cr 1120 AR. This removes the AR balance and recognises the loss.

---

## 7. Accounts Payable & 3-Way Matching

The AP module manages supplier bills with rigorous 3-way matching as the standard control.

### 7.1 Pipeline

```
Receive Vendor Invoice
    │
    ▼
3-Way Match
    │  PO + Goods Receipt + Vendor Invoice
    │
    ▼
Approve Payment (manager sign-off if above threshold)
    │
    ▼
Schedule (due-date queue)
    │
    ▼
Execute Payment (bank transfer or cheque)
```

### 7.2 3-Way Matching Logic

The 3-way match cross-checks three documents:

| Document | Source | Captures |
|---|---|---|
| **Purchase Order** | Purchase Agent | What was ordered: quantities, unit prices, supplier, terms |
| **Goods Receipt** | Warehouse / Inventory Controller | What actually arrived: quantities received, condition, QC pass |
| **Vendor Invoice** | Supplier | What is being billed: quantities, unit prices, taxes, due date |

A match passes when, line by line, quantity invoiced ≤ quantity received ≤ quantity ordered AND unit price invoiced ≤ unit price ordered (or within an allowed tolerance percentage). Mismatches raise an AP exception that the Purchase Agent or Accountant resolves before the bill can be approved.

### 7.3 Daily Flow

1. **Accounts Payable → New Bill**.
2. Select supplier.
3. Link to PO (system auto-runs 3-way match against receipts and PO).
4. Enter line items and amounts; system pre-fills from PO and adjusts based on receipt.
5. Set due date per supplier payment terms.
6. Save.
7. Approve for payment.

### 7.4 Paying Suppliers

1. **Accounts Payable → Due Payments** — lists bills due within selected window.
2. Select bills to pay.
3. Choose source bank account.
4. Record bank transfer with reference, or issue cheque with cheque number.
5. Bill marked **Paid**; journal entry posted: Dr 2110 AP; Cr 1110-Bank.

### 7.5 Supplier Statements & Reconciliation

Monthly the Accountant reconciles supplier statements against the AP ledger. Discrepancies are resolved with the supplier before month-end close.

---

## 8. Banking & Reconciliation

The Banking module is where bank accounts are set up, transactions imported, and reconciliation performed.

### 8.1 Bank Account Setup

For each bank account: name, bank name, account number, IBAN (Saudi), currency, opening balance, GL account mapping (typically a 1110-series sub-account per bank). Saudi local banks supported include Al Rajhi, NCB / SNB, Riyad Bank, SAB, plus international banks for tenants with multi-currency operations.

### 8.2 Transaction Import

Statements can be imported via CSV / OFX / MT940 or via supported bank-feed integrations. Imported transactions appear in the reconciliation queue awaiting matching.

### 8.3 Reconciliation Flow

1. **Banking → Reconciliation → Select Account → Period**.
2. System shows imported bank transactions on one side and unreconciled GL transactions on the other.
3. For each pair: confirm match (auto-suggested by amount + date), unmatch, or split.
4. Bank-only transactions (bank fees, interest) → post matching journals.
5. GL-only transactions (cheques in transit, deposits in transit) → leave as reconciling items.
6. Confirm reconciled when both sides balance.
7. Reconciliation locked; PDF report archived.

---

## 9. Budget Management — Four Budget Types

Budget Management at `/budget-management` supports four budget types, each with a different operational purpose.

### 9.1 The Four Types

| Type | Purpose | Common Lines |
|---|---|---|
| **Operating** | Day-to-day revenue and expense | Revenue targets, COGS, payroll, rent, utilities, marketing |
| **Capital** | Investment in fixed assets | Equipment purchases, vehicle additions, branch fit-outs |
| **Cash** | Liquidity management | Cash inflows / outflows over rolling weeks |
| **Department** | Cost-centre allocation | Per-branch or per-team budget rollups |

### 9.2 Flow

```
Create Budget (revenue + cost centres)
    │
    ▼
Approve (Finance Manager)
    │
    ▼
Monitor Spending (real-time vs budget)
    │
    ▼
Analyse Variance (over / under)
    │
    ▼
Adjust Forecast (rolling)
```

### 9.3 Variance Analysis

Variance reports show Actual vs Budget per line per period with absolute and percentage variance. Significant unfavourable variances trigger alerts to the Finance Manager and the relevant cost-centre owner. Rolling-forecast updates are applied after each month-end close.

---

## 10. Financial Reports — P&L, Balance Sheet, Cash Flow, Trial Balance

The financial reports surface produces the four standard statements at `/financial-reports`.

### 10.1 Profit & Loss (Income Statement)

Format:

```
                                Current Period    YTD       Prior YTD
Revenue
  Service Revenue                X                X         X
  Parts Revenue                  X                X         X
  Other Income                   X                X         X
  Total Revenue                  X                X         X

Cost of Goods Sold
  Parts Used                     (X)              (X)       (X)
  Direct Labour                  (X)              (X)       (X)
  Gross Profit                   X                X         X
  Gross Margin %                 %                %         %

Operating Expenses
  Rent                           (X)              (X)       (X)
  Utilities                      (X)              (X)       (X)
  Marketing                      (X)              (X)       (X)
  Insurance                      (X)              (X)       (X)
  Payroll (incl. GOSI)           (X)              (X)       (X)
  Depreciation                   (X)              (X)       (X)
  Total Operating Expenses       (X)              (X)       (X)

Operating Profit                 X                X         X

Net Income                       X                X         X
```

### 10.2 Balance Sheet

Format at a point in time:

```
ASSETS                                As of [Date]
Current Assets
  Cash and Cash Equivalents           X
  Accounts Receivable                 X
  Inventory                           X
  Prepaid Expenses                    X
  Total Current Assets                X
Fixed Assets
  Equipment and Machinery             X
  Vehicles                            X
  Furniture and Fixtures              X
  Less: Accumulated Depreciation      (X)
  Total Fixed Assets                  X
TOTAL ASSETS                          X

LIABILITIES & EQUITY
Current Liabilities
  Accounts Payable                    X
  VAT Payable                         X
  Accruals                            X
  Short-term Loans                    X
  Total Current Liabilities           X
Long-term Liabilities
  Long-term Loans                     X
  End-of-Service Gratuity Provision   X
  Total Long-term Liabilities         X
Equity
  Owner's Capital                     X
  Retained Earnings                   X
  Current Year Earnings               X
  Total Equity                        X
TOTAL LIABILITIES & EQUITY            X
```

### 10.3 Cash Flow Statement

Format following the indirect method:

```
Cash Flow from Operating Activities
  Net Income                                X
  Adjustments:
    Depreciation                            X
    Change in AR                            (X)
    Change in Inventory                     (X)
    Change in AP                            X
    Change in VAT Payable                   X
  Net Cash from Operating                   X

Cash Flow from Investing Activities
  Purchase of Equipment                     (X)
  Net Cash used in Investing                (X)

Cash Flow from Financing Activities
  Loan Proceeds                             X
  Loan Repayments                           (X)
  Owner Contributions                       X
  Net Cash from Financing                   X

Net Change in Cash                          X
Cash at Beginning of Period                 X
Cash at End of Period                       X
```

### 10.4 Trial Balance

Lists every account in the COA with its debit or credit balance at a point in time. Total debits must equal total credits — the fundamental check that the books are in balance. The Trial Balance is the first report the Accountant generates at month-end (step 5 of the seven-step close).

---

## 11. Saudi Compliance — VAT, ZATCA, Zakat

The Saudi compliance layer is native to the platform.

### 11.1 VAT

Configured at Settings → Tax. The standard rate is **15%** (Saudi VAT was introduced at 5% in January 2018 and raised to 15% in July 2020). VAT Payable account sits in the 2120 series.

**VAT Registration Thresholds:**

- Annual revenue exceeding SAR 375,000 → **Mandatory** registration.
- Annual revenue SAR 187,500–375,000 → **Optional** registration.
- Below SAR 187,500 → **Exempt**.

**Features in the platform:**

- Automatic VAT calculation on all invoices and estimates.
- VAT breakdown display showing subtotal, VAT amount, and total.
- Invoice UI labelled "VAT (15%)" rather than generic "Tax".
- VAT-inclusive and VAT-exclusive pricing support.
- Reverse VAT calculation (extracts VAT from a VAT-inclusive total).
- Applied to labour, parts, inspection fees, and any taxable service.

**VAT Return Preparation (Quarterly):**

1. Compliance → VAT Settings → VAT Report.
2. System calculates:
   - **Output VAT** (collected from customers).
   - **Input VAT** (paid to suppliers, recoverable).
   - **Net VAT payable** to ZATCA.
3. Export in ZATCA-accepted format.
4. Review and submit via ZATCA portal.

**Standard VAT reports:** VAT Collected, VAT Remitted, VAT Summary for ZATCA submission, TRN transaction log.

### 11.2 ZATCA E-Invoicing (Fatoora)

**Phase 1** (December 2021): generate and store e-invoices with QR code, sequential numbering, archived for minimum 5 years.

**Phase 2** (January 2023 onwards): real-time integration with ZATCA API. Invoice data is transmitted at issuance; ZATCA returns a cryptographic stamp (UUID + QR code hash); the stamped invoice is issued to the customer.

**ZATCA Invoice requirements met:**

- Seller name in Arabic and English.
- Seller VAT registration number (15-digit TRN).
- Invoice date in Gregorian and Hijri.
- Sequential invoice number (unbroken series).
- Invoice total in SAR.
- VAT amount in SAR.
- Buyer TRN for B2B transactions.
- QR code (Phase 1 minimum).
- ZATCA cryptographic stamp (Phase 2).

**QR code TLV format:**

```
Tag 1: Seller Name (company name)
Tag 2: VAT Registration Number (15-digit TRN)
Tag 3: Timestamp (ISO 8601)
Tag 4: Total with VAT (2 decimals)
Tag 5: VAT Amount (2 decimals)
```

The TLV is Base64-encoded and rendered as the invoice QR. The platform's QR generation uses a universal Base64 implementation (browser `btoa` / `atob` with `String.fromCharCode` conversion, Node.js `Buffer`).

### 11.3 TRN Validation

The 15-digit Tax Registration Number is validated in real time on issue. Format `XXXXXXXXXXXXXXX`; display formatting `XXX XXX XXX XXX XXX`. Implementation in `@shared/vatUtils`:

```typescript
validateTRN('310122393500003'); // → true
formatTRN('310122393500003');   // → "310 122 393 500 003"
```

### 11.4 Zakat

Zakat is the Islamic mandatory charitable contribution calculated at **2.5%** of zakatable assets for Saudi-national-owned businesses. ZATCA collects both VAT and Zakat.

**Zakatable Assets table:**

| Item | Included in Zakat Base |
|---|---|
| Cash and bank balances | Yes |
| Trade receivables | Yes |
| Inventory (cost value) | Yes |
| Short-term investments | Yes |
| Fixed assets | No (used in production) |
| Accounts payable | Deductible |
| Short-term loans | Deductible |

**Calculation:**

```
Net Zakatable Amount = Zakatable Assets − Deductible Liabilities
Annual Zakat = Net Zakatable Amount × 2.5%
```

Configuration at Compliance → Zakat Settings. System calculates the annual Zakat obligation. Calculations are based on the Hijri year (Saudi Zakat is reported on a Hijri-year basis even when accounting is on a Gregorian year).

---

## 12. Month-End Close — Seven-Step Procedure

The documented month-end close runs to seven steps and culminates in VAT and ZATCA submission for the period.

### 12.1 Step-by-Step

| Step | Action | Tools |
|---|---|---|
| 1 | **Reconcile bank accounts** | Banking → Reconciliation; confirm all bank statements matched |
| 2 | **Review AR aging** | AR → Aging Report; chase Current / 31-60 / 61-90 / 90+; recommend bad-debt write-offs |
| 3 | **Review AP** | AP → Due Payments; schedule and execute payments; confirm 3-way matches resolved |
| 4 | **Post adjusting entries** | Depreciation (monthly), accruals (utilities not yet billed), prepaids (release portion consumed), end-of-service gratuity accrual |
| 5 | **Generate Trial Balance** | Reports → Trial Balance; verify zero out-of-balance |
| 6 | **Generate Financial Statements** | P&L, Balance Sheet, Cash Flow; review for reasonableness |
| 7 | **Submit VAT return + ZATCA reports** | Compliance → VAT Settings → VAT Report → export → submit; archive confirmation |

### 12.2 Close Checklist

A standard close checklist for the Accountant:

- [ ] All bank accounts reconciled
- [ ] All AR invoices invoiced
- [ ] All AP bills booked
- [ ] 3-way mismatches resolved
- [ ] AR aging report run and shared
- [ ] Bad debt provisioning recommendations submitted
- [ ] All due AP payments executed
- [ ] Depreciation posted
- [ ] Accruals posted
- [ ] Prepaids released
- [ ] GOSI accrual posted
- [ ] End-of-service gratuity accrual posted
- [ ] Inventory adjustments posted (if any)
- [ ] Trial Balance zero out-of-balance
- [ ] P&L reviewed by Finance Manager
- [ ] Balance Sheet reviewed by Finance Manager
- [ ] Cash Flow reviewed
- [ ] VAT Return prepared
- [ ] ZATCA submission completed (Phase 2 real-time check)
- [ ] Period locked

### 12.3 Period Lock

Once close is complete the period is locked — no further posting allowed without Finance Manager override (which is audit-logged). This prevents accidental back-posting that would invalidate the submitted VAT return.

---

## 13. Pre-Built Templates & Custom Reports

Four pre-built finance templates cover the most-requested executive reports.

### 13.1 The Four Templates

| Template | Cadence | Contents |
|---|---|---|
| **Daily Revenue Summary** | Daily | Revenue, jobs completed, collection rate, top services |
| **Weekly Performance Dashboard** | Weekly | Revenue trend, technician productivity, CSAT, inventory alerts |
| **Monthly Financial Statement** | Monthly | P&L, cash flow, outstanding invoices, VAT summary |
| **Quarterly Business Review** | Quarterly | Revenue by quarter, customer growth, service trends, forecast |

Each template can be exported as PDF, Excel, or CSV and scheduled to email distribution via the report scheduler (see Topic 18).

### 13.2 Custom Report Builder for Finance

For drill-downs the Custom Report Builder exposes finance data sources (invoices, payments, journal entries, GL by account, AR aging snapshots) with FilterBuilder, MultiSelect Column Selector, Aggregation Builder (SUM, AVG, COUNT), and Chart Type Selector. Finance users typically build reports like "Revenue by service type by branch, last 30 days, bar chart" or "AR aging by customer, current snapshot, table" or "VAT collected vs remitted, last 12 months, line chart".

---

## 14. Practical Use Cases

### Use case 1 — Invoice-to-cash for a single job

A Service Advisor at AutoFix Garage closes a job card for SAR 1,000 of labour + SAR 1,500 of parts on a fleet customer. The system:

1. Auto-generates invoice with subtotal SAR 2,500, VAT 15% SAR 375, total SAR 2,875.
2. Embeds ZATCA QR (TLV: AutoFix Garage, TRN, timestamp, 2,875.00, 375.00).
3. Validates customer's buyer TRN.
4. Posts: Dr AR 2,875; Cr Service Revenue 1,000; Cr Parts Revenue 1,500; Cr VAT Payable 375.
5. Dispatches invoice via email + portal.

Three weeks later the customer pays by bank transfer. Accountant records payment: Dr Bank 2,875; Cr AR 2,875. Invoice marked paid. The bank transaction reconciles in the monthly reconciliation.

### Use case 2 — Supplier 3-way mismatch

Purchase Agent creates a PO for 50 brake pads at SAR 80 each. Warehouse receives 48 (2 damaged in transit). Supplier invoices 50 at SAR 80 = SAR 4,000. 3-way match shows quantity mismatch (50 invoiced vs 48 received). The Accountant raises an AP exception; Purchase Agent contacts supplier; supplier issues a credit note for 2 pads (SAR 160 + VAT 24). Adjusted invoice approved at SAR 3,840 + VAT.

### Use case 3 — Quarterly VAT submission

Quarter ends 31 March. Accountant:

1. Closes March.
2. Runs Compliance → VAT Settings → VAT Report for Jan-Mar.
3. System calculates Output VAT (from customer invoices in period) = SAR 187,500; Input VAT (from supplier invoices in period) = SAR 67,500; Net VAT Payable = SAR 120,000.
4. Reviews report for completeness.
5. Exports in ZATCA-accepted format.
6. Submits via ZATCA portal; receives confirmation reference.
7. Archives confirmation against the period.
8. Posts payment when VAT remitted: Dr VAT Payable 120,000; Cr Bank 120,000.

### Use case 4 — Annual Zakat

Saudi-national-owned tenant. Year-end calculations:

- Cash + bank: SAR 800,000
- Trade receivables: SAR 350,000
- Inventory at cost: SAR 1,200,000
- Short-term investments: SAR 200,000
- Less Accounts payable: SAR 400,000
- Less Short-term loans: SAR 250,000
- Net Zakatable: SAR 1,900,000
- Annual Zakat: SAR 1,900,000 × 2.5% = SAR 47,500

Compliance Officer records the Zakat obligation, schedules payment, submits to ZATCA via the annual return.

---

## 15. Sources & Audiences

### Additional content - 2026-06-15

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

- `_ORGANIZED/user_guides/accountant_guide.md` — Sections 1 Module Map, 2 Daily Operations, 3 Chart of Accounts, 4 Month-End Close, 5 Saudi Compliance, 6 Reports.
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` — Sections 1 VAT System, 2 ZATCA, 3 TRN Validation, 4 Zakat, plus the saudi_tax_compliance database schema, API reference, and screen documentation.
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` — Sections 3.11 Accounting Cycle, 3.12 AR, 3.13 AP, 3.14 Budget Management.

### Related topics

- **Topic 15 — Core Service Operations Workflows** — for the job-card → invoice handoff.
- **Topic 17 — HR Management** — for payroll and GOSI / end-of-service gratuity feeding into 5300 Payroll.
- **Topic 18 — Reporting & BI** — for the Custom Report Builder used by finance for drill-downs.
- **Topic 9 — Saudi Localization & Compliance** — for the broader ZATCA Phase 1 / Phase 2 detail.

### Audiences

- Accountants and Finance Managers running daily operations and month-end close.
- Business Owners reviewing financial reports and signing off statements.
- Compliance Officers preparing VAT and ZATCA submissions and Zakat calculations.
- Implementation consultants configuring tenant chart of accounts and tax compliance.
- External auditors granted scoped access to verify financial controls.
