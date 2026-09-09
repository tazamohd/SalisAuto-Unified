# Billing, Invoicing, and Payments for Tenants

| | |
|---|---|
| **Audience** | Garage owners, administrators, accountants, and front-desk staff who bill customers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_pricing_plans_explained.md`, `03_roi_calculator_guide.md`, `../Help Center & Support/02_top_20_how_to_articles.md`, `../01_Introduction & Overview/03_key_concepts_and_glossary.md` |

## Summary

Billing in SALIS AUTO has two layers. The first is how your garage, the tenant, pays SALIS AUTO for its subscription. The second is how your garage bills its own customers inside the product: invoices with 15% VAT, payments, refunds, ZATCA e-invoicing, and gate passes. This article covers both layers so that an owner, an administrator, and an accountant share one picture. All amounts are in Saudi Riyal (SAR).

## Layer 1: how your garage pays SALIS AUTO

1. **Plan selection.** Your tier shows as a pill next to your role badge in the sidebar. On the entry plan the pill shows an Upgrade hint.
2. **Where to change it.** The Subscription page (`/subscriptions`) is available to Admin and Manager roles. Confirm details with the garage owner before upgrading, because a change affects billing.
3. **Billing period.** Subscriptions are monthly or annual.
4. **Cancelling.** Cancelling schedules a downgrade to the entry plan at the end of the current period; you can resume before then.
5. **Payment reference.** Where a card gateway is not yet wired for the platform, subscription references show a development-mode marker instead of a live reference.
6. **Platform-wide overrides.** A platform administrator can force a plan change for a garage from the Platform Administration billing tab; this is used only to correct a plan that was wrong at creation.
7. **Newly unlocked menus.** After an upgrade, refresh the page if new navigation groups do not appear immediately.

Service credits for SLA breaches (5%, 10%, or 15% of the monthly fee by tier) are applied against the subscription fee as described in `01_pricing_plans_explained.md`.

## Layer 2: invoicing your customers

### The Invoices screen

Finance → Invoices lists every invoice for your garage with four summary cards (Total Invoiced, Paid, Outstanding, Overdue), a toolbar (search, garage filter, status filter, Create Invoice), and a table with invoice number, customer, date, due date, total, balance, status, and actions.

| Status | Meaning |
|---|---|
| Draft | Being prepared; editable |
| Sent | Delivered to the customer; awaiting payment |
| Paid | Fully settled; final |
| Overdue | Sent and past due date |
| Cancelled | Voided; final |

### Creating an invoice

1. Click **Create Invoice**, or use the "Create invoice" action on a completed job card to pre-fill services and parts.
2. Select the **Garage** and the **Customer**.
3. Set the **Due Date** (defaults to 30 days from today) and optional notes.
4. Add line items: choose **Service**, **Part**, or **Labor**; enter description, quantity (minimum 1), and unit price in SAR (greater than 0); click the plus button.
5. Check the running totals: Subtotal, VAT (15%), Total. VAT is calculated automatically. A SAR 300 net invoice shows SAR 45 VAT and SAR 345 total.
6. Click **Create Invoice**. It is saved as Draft.

An invoice needs a garage, a customer, and at least one line item; missing values raise an on-screen error. The invoice and its line items are created atomically.

### Status workflow and editing

| From | Allowed next status |
|---|---|
| Draft | Sent, Cancelled |
| Sent | Paid, Overdue, Cancelled |
| Overdue | Paid, Cancelled |
| Paid | none |
| Cancelled | none |

Editing is allowed only while the invoice is Draft. Choosing Sent stamps the sent date; choosing Paid stamps the paid date. Marking Paid here is a manual status change; to record the money, use Payments. Deleting an invoice is restricted to Admin and Manager, removes its line items and payments, and cannot be undone.

## Recording payments, plans, and refunds

1. Open Finance → Payments (`/stripe-payment-processing`) and click **Record Payment**.
2. Choose an unpaid, non-cancelled invoice; the panel shows its total and balance due.
3. Enter the amount and choose **Cash**, **Card**, **Bank Transfer**, or **Check**; add a reference number and notes if useful.
4. Click **Record Payment**. The invoice balance updates automatically.
5. Download a PDF receipt from the **Receipt** action on any row.

Payment plans attach scheduled installments to an invoice, each with its own due date and amount. Online card payment for customers is being rolled out: until a gateway is enabled and configured by an administrator, the customer portal's Pay Now shows a message asking the customer to contact the garage, and staff record payments manually. Gateways confirm asynchronously through a signature-verified webhook; the app then polls the payment status until it settles.

A refund reverses a recorded payment. The invoice re-opens to issued or partially paid with a balance, and the accountant posts a correcting journal entry so the General Ledger reflects the reversal.

## ZATCA e-invoicing (Fatoorah)

SALIS AUTO supports Saudi VAT reporting and ZATCA Phase 2 e-invoicing in three steps:

1. **Validate** the invoice's required fields: seller name, VAT registration number, timestamp, totals, VAT amount.
2. **Generate the QR code.**
3. **Submit for clearance.** CLEARED or REPORTED means success; the outcome is recorded on the invoice.

Until the administrator configures `ZATCA_CSID` and `ZATCA_API_URL`, submission returns a development stub result and does not reach the live Fatoorah service. Confirm live credentials before relying on clearance for real filings. Validation errors are listed on the Saudi Compliance Dashboard under Recent Compliance Issues. VAT returns are due by the end of the month following the tax period, and the VAT summary for a period is available in the compliance reports. Invoices are archived for 5 years.

## Gate passes

A gate pass authorises the customer to collect the vehicle. It can be issued only when the invoice is fully paid, issuing is idempotent (an existing active pass is returned rather than duplicated), and staff verify the code at the exit. Expired or already-used codes are rejected. Verification is limited to Admin, Manager, and Advisor roles.

## Month-end checklist for the accountant

- [ ] All completed jobs have invoices with correct 15% VAT
- [ ] Payments recorded and statuses reconciled (Paid, partially paid, Overdue)
- [ ] Every issued invoice validated, QR generated, and submitted to ZATCA
- [ ] Refunds reversed with correcting journal entries
- [ ] Trial balance balances; adjusting entries posted
- [ ] Revenue report and VAT period summary exported and filed
- [ ] Gate passes issued only against paid invoices

## Open items

- Multi-currency invoicing tools exist in the product; confirm whether they are enabled for your tier before quoting non-SAR customers `[to confirm]`.
- Confirm whether the subscription card gateway for the platform itself is live in your region `[to confirm]`.
