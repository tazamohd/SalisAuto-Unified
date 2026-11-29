# Payer payment rails — SADAD, mada, Apple Pay for fleet statements and insurance deductibles

Register row: **G-35**. Opened by Wave 3 Step 2 (fleet C5 and insurance C6),
2026-11-29. **Nothing here has been confirmed with a bank, SADAD, a mada
acquirer or Apple.** No biller id, endpoint, field name, callback shape, fee or
signing scheme below is authoritative. Each line is a question for someone who
holds a contract.

## What our code does today

| What | File |
|---|---|
| The port: `PaymentRail.start(request)`, with `PaymentRailId` = `sadad` / `mada` / `apple_pay` and `PaymentRailPurpose` = `fleet_statement` / `insurance_deductible` | `server/src/gov/ports/payment-rails.ts` |
| `paymentRail()` always raises `GovAccessNotConfigured`, using the screen's own wording in English and Arabic | `server/src/gov/ports/payment-rails.ts` |
| Fleet F3: a payment notice by `sadad` or `mada` answers 503 `external_dependency_unavailable`, and nothing is recorded | `server/src/services/fleet/portal.ts` (`submitPaymentNotice`), `POST /portal/fleet/payment-notices` in `server/src/routes/fleet-flow.ts` |
| Fleet F3: a `bank_transfer` notice is **not** a rail. The fleet submits it, and finance confirms it against the bank (`allocateNotice` → billing's `recordPartnerPayment` + `allocatePayment`) or rejects it | `server/src/services/fleet/desk.ts` |
| Insurance I4: the policyholder's `pay-deductible` by `mada` or `apple_pay` answers 503. If the deductible is already paid it answers 409 | `server/src/services/insurance/claims.ts` (`payDeductible`), `POST /portal/customer/claims/:id/pay-deductible` in `server/src/routes/insurance-flow.ts` |
| The desk takes the deductible face to face (`POST /jobs/:id/insurance-claim/deductible-payment`, through billing's payment ledger). This is the only way the deductible is paid today | `server/src/routes/insurance-flow.ts` |

The amount always comes from the server: the statement balance or the claim's
deductible. It is never a figure from the client.

## Open questions

1. **SADAD.** Who is the biller of record: the workshop's organisation or the
   deployment? Which bank sponsors the biller id? Is a bill presented per
   statement or per account? How is the payment confirmation delivered
   (a push or a reconciliation file), and on what schedule?
2. **mada and Apple Pay.** Is this the same acquirer as register row G-16
   (card acquiring, `server/src/integrations/payments.ts`)? If it is, should
   `PaymentRail` become an adapter over `PaymentGateway` instead of having its
   own provider? We think it should, but this is unconfirmed.
3. **Who receives the money?** The deductible is owed to the workshop and is
   invoiced B2C to the policyholder. Does any insurer require it to be
   collected on its behalf instead?
4. **Partial payment.** May a fleet pay part of a statement through a rail? The
   notice path accepts amounts up to the balance. A rail might not.
5. **Refunds and chargebacks** on a statement that has already been allocated.
   Billing only corrects a cleared invoice with a credit note. How would a
   reversal from the rail land?
6. **Evidence.** What does a confirmation have to carry for audit and for ZATCA
   payment-means codes on the invoice?

## Who would reuse this

- The fleet portal statement screen (F3): its SADAD and mada choices are drawn,
  and both refuse.
- The policyholder claim tracker (I4): its "pay deductible" button refuses.
- G-16 (customer "Pay online", `server/src/gov/ports/online-payment.ts`) and
  the G-16 card-acquiring row (`PaymentGateway`): these are the nearest
  neighbours. A single acquirer contract would probably serve all three.
- G-21 (bank feed) would confirm `bank_transfer` notices automatically. It is
  not built either.
