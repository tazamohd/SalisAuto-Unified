# Issuing a ZATCA-Compliant Invoice

| | |
|---|---|
| **Audience** | Service advisors who bill, accountants, managers, administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_creating_and_managing_a_job_card.md](02_creating_and_managing_a_job_card.md) · [../../User Documentation/02_user_guide_back_office.md](../../User%20Documentation/02_user_guide_back_office.md) · [../../../salisauto_Legal_Compliance_Bundle17/02_zatca_vat_and_zakat_compliance.md](../../../salisauto_Legal_Compliance_Bundle17/02_zatca_vat_and_zakat_compliance.md) |

## Summary

Every invoice in Saudi Arabia must carry 15% VAT and, for ZATCA Phase 2 (Fatoorah), be validated, carry a QR code, and be submitted for clearance. This article walks through creating the invoice, moving it through its statuses, recording payment, and the three ZATCA steps: validate, generate QR, submit. All amounts are in Saudi Riyal (SAR).

## Before you start

- A completed job card, or the customer and line items you intend to bill.
- Your role includes Finance (ADMIN, MANAGER, or ACCOUNTANT; advisors are granted it where the garage routes billing through the counter).
- Your administrator has set the garage's VAT registration number (TRN, 15 digits) and, for live clearance, the ZATCA credentials (`ZATCA_CSID` and `ZATCA_API_URL`).

## Step 1 — Create the invoice

1. Open **Finance → Invoices** (`/invoices`) and select **Create Invoice**. If you are coming from a job card, use its **Create invoice** action so services and parts pre-fill.
2. Select the **Garage** and the **Customer**.
3. Set the **Due Date** (defaults to 30 days from today) and add **Notes** if needed.
4. Under **Line Items**, for each line choose the **Type** (Service, Part, or Labor), enter a **Description**, **Qty** (minimum 1), and **Unit Price (SAR)** (greater than 0), then select **+**. Remove a line with **✕**.
5. Check the running totals: **Subtotal**, **VAT (15%)**, **Total**. VAT is calculated automatically.
6. Select **Create Invoice**. The invoice is saved as **Draft**.

`[Screenshot: Create Invoice dialog with three line items and the VAT (15%) total]`

An invoice needs a garage, a customer, and at least one line item.

## Step 2 — Send it and follow the status workflow

| From | Allowed next |
|---|---|
| Draft | Sent, Cancelled |
| Sent | Paid, Overdue, Cancelled |
| Overdue | Paid, Cancelled |
| Paid | final |
| Cancelled | final |

1. In the Actions column, open the status control and choose **Sent**. The sent date is stamped.
2. Editing is only possible while the invoice is **Draft**. After sending, use the allowed transitions instead.
3. Deleting an invoice is restricted to ADMIN and MANAGER and also removes its line items and payments. Prefer **Cancelled**.

## Step 3 — Validate for ZATCA

1. Open the invoice from the Saudi compliance area and choose **Validate**.
2. The result reports **valid** or lists the exact errors: missing seller name, VAT registration number, timestamp, totals, or VAT amount.
3. If valid, a **ZATCA QR code** is produced as part of the result.

The **Saudi Compliance Dashboard** runs this check across recent invoices and shows an overall ZATCA compliance rate plus **Recent Compliance Issues** per invoice. Fix anything listed there before submitting.

`[Screenshot: Saudi Compliance Dashboard — compliance rate and Recent Compliance Issues list]`

## Step 4 — Generate the QR code

Choose **Generate QR** for the invoice. The QR is printed on the tax invoice and encodes the five ZATCA fields: seller name, VAT registration number, timestamp, total with VAT, and VAT amount.

## Step 5 — Submit for clearance

1. Choose **Submit to ZATCA**.
2. The system builds the UBL e-invoice (a standard tax invoice when a buyer is set, otherwise a simplified invoice) and submits it to ZATCA Phase 2.
3. The clearance result is saved on the invoice: clearance status, clearance ID, invoice hash, cleared QR, and timestamp. **CLEARED** or **REPORTED** means success.

Until an administrator has configured live ZATCA credentials, submission returns a development stub result rather than contacting the live Fatoorah service. The outcome is still recorded, but confirm live credentials before relying on clearance for real filings.

## Step 6 — Record the payment

1. Open **Finance → Payments** and select **Record Payment**.
2. Choose the **Invoice** (only unpaid, non-cancelled invoices are listed, each with its balance).
3. Enter the **Amount** and choose the **Payment Method**: Cash, Card, Bank Transfer, or Check. Add a reference number if you have one.
4. Select **Record Payment**. The invoice balance updates and, when fully settled, the invoice becomes **Paid**.
5. Select **Receipt** on the payment row to download a PDF receipt.

For staged payments, attach a payment plan with dated instalments to the invoice.

## Step 7 — Issue the gate pass

1. Confirm the invoice status is **Paid**.
2. Choose **Issue gate pass**. Issuing is idempotent: an existing active pass is returned rather than duplicated.
3. Show or print the pass QR for the customer. Staff at the exit scan or enter the code and choose **Verify**; a valid pass is marked used and the vehicle is released.

## Month-end reminder

The **VAT summary** aggregates, for a chosen month, total invoices, revenue including VAT, VAT collected (15%), VAT payable to ZATCA, amounts paid, and outstanding balance. VAT returns are due by the end of the month following the tax period. File only once the period's invoices are ZATCA-validated.

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Validation reports errors | Missing required fields | Add seller name, TRN, timestamp, totals, or VAT amount, then re-validate |
| Submission returns a stub result | Live ZATCA credentials not configured | Administrator sets the credentials by name; never paste values into tickets |
| Cannot edit the invoice | Status is no longer Draft | Use allowed transitions, or cancel and re-issue |
| Invalid status change | Workflow rule | Follow the table in Step 2 |
| Customer's **Pay Now** in the portal shows a message | Online card payment still rolling out | Record the payment manually once received |

## Related articles

- [Creating and managing a job card](02_creating_and_managing_a_job_card.md)
- [Booking through the Customer Portal](05_booking_through_the_customer_portal.md)
- ZATCA, VAT, and Zakat compliance reference in the Legal & Compliance bundle

## Open items

- Source documents name different environment variables for ZATCA (`ZATCA_CSID` / `ZATCA_API_URL` in the manual; `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP` and `ZATCA_API_KEY` / `ZATCA_API_SECRET` in other briefs). This article follows the user manual; confirm the current set with engineering.
- Confirm whether credit notes follow the same validate, QR, submit flow in the current build.
