# Supplier payment capture — what the boundary is and what is still open

**Status:** internal. Written on 2026-11-18 by the session that gave the
Purchase Agent Payments screen (F-082) its open-payables report.

**Nothing here was called.** No payment provider, bank or authority was
contacted while this was built, and no credential is held.

---

## 1. What the code does

A payment to a supplier is captured against a **supplier bill** — the
supplier’s own tax invoice, recorded in supplier_bills — through the
boundary that already existed:

    POST /accounting/supplier-bills/:id/payments   (server/src/routes/payables.ts)

The route, in one transaction and under the bill’s row lock:

- checks the grant that moves cash (payments:c), sight of the ledger
  (accounting:v) and the approval ceiling against the bill’s **running**
  paid total, so several sub-ceiling payments cannot settle a bill the role
  could not have paid in one;
- checks that the amount is greater than zero and no more than what the bill
  still owes, and that the paid-on date lies between the bill’s own date and
  today (Riyadh);
- writes a supplier_bill_payments row;
- posts **Dr accounts payable / Cr cash** through recordAccountPayment,
  matching the payment against the payable the bill credited (and, for a bill
  on a purchase order, against that order’s goods-receipt accrual);
- refuses an impersonated session, and requires an Idempotency-Key so a
  retry cannot pay twice.

This is an **internal ledger boundary**. It records money that left the
workshop; it does not move money anywhere.

The screen that calls it is
app/src/screens/portals/purchase/PurchaseAgentPayments.tsx.
It reads GET /procurement/reports/open-payables, which reports the
**committed** open-order total and the **captured** total as two separate
figures and never subtracts one from the other: an order’s total and a bill’s
gross are different documents’ amounts.

Where that boundary cannot be used, the screen says so rather than offering a
button that would do nothing. The four reasons the server states:

| Reason | Meaning |
|---|---|
| no_permission | the role holds no payments:c / accounting:v / approval authority |
| no_bill | the order has no supplier bill yet — this system pays against the supplier’s invoice, never against the order |
| bill_not_payable | the bill is a draft or a void bill, not yet on the books |
| bill_paid | the bill is settled; there is nothing left to capture |

---

## 2. Neighbours checked, and deliberately not used

- **G-16 (Moyasar card acquiring / OnlinePaymentProvider)** — this is the
  customer paying **us**. Paying a supplier is the other direction, and a
  card-acquiring gateway cannot pay one: it acquires a charge from a payer.
  The Purchase Agent Payments screen therefore uses no provider at all, and
  must not be given one. A future task that wants a supplier to be paid
  *through* a gateway would need a different integration entirely, with its
  own port, its own merchant account and its own questions — not a reuse of
  G-16.
- **G-21 (bank feed)** — the nearest neighbour. A recorded payment says the
  workshop booked it; a bank feed says the bank saw it. The port exists and
  raises GovAccessNotConfigured; no adapter is registered.
- **G-06 (ZATCA)** — a supplier’s tax invoice is the **supplier’s** statutory
  document. We record their invoice number and their VAT (which is why a
  bill carrying VAT needs their VAT number), and we file nothing with ZATCA
  on their behalf. Unchanged.
- **G-07 (PDPL)** — a supplier bill names a business, not a customer. No new
  category of personal data, no new retention question.

---

## 3. Open questions for a human

1. **When is a cheque payment captured?** The method Cheque is recorded at
   the moment a person presses "Record payment". Is that the moment the
   cheque is handed over, deposited, or cleared by the bank? The books
   currently treat it as the first of those, and the answer changes the
   period the payment falls in — which is a tax question as much as a
   treasury one.
2. **Should a recorded payment be confirmed against the bank?** Nothing
   reconciles a supplier payment against a bank statement today, because the
   bank feed (G-21) has no adapter. A payment recorded by mistake stays
   recorded until a person voids the bill, and the credit note route is the
   only correction available.
3. **Which authority governs a foreign supplier’s tax invoice?** A bill
   carries the supplier’s VAT number and is treated as a valid tax document
   for input-VAT purposes. A supplier outside the Kingdom’s VAT perimeter
   raises a question this code does not answer and does not guess: whose
   document is it, and may its VAT be claimed?
4. **What reference identifies the payment at the bank?** The reference
   field is free text today. If the bank feed (G-21) is ever contracted, a
   payment and a bank line have to be matched on something agreed, and that
   something has to be decided before the adapter is written, not after.
