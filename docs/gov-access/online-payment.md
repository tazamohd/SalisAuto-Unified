# Online payment of an invoice balance

Register row: G-16. Boundary: `PaymentGateway` in `server/src/integrations/payments.ts`.
The customer's routes are `server/src/routes/customer-payments.ts`; with no gateway
configured they answer 503 `external_dependency_unavailable` in both languages and
record nothing. The earlier refusing port (`OnlinePaymentProvider`) was retired on
26 Dec 2026, when the owner put customer card payment in the MVP.

No provider has been chosen. A Moyasar adapter exists from earlier work; its wire
format has not been verified against a sandbox and was not changed.

The return address is `/customer-app/orders?card-return=1`. It believes no parameter:
it asks the server. `PAYMENT_CALLBACK_URL` must point at it (web origin, or a
universal / app link that opens the same path and query in the native app).

`PAYMENT_CALLBACK_URL` is one value for every checkout, staff-opened ones included. The
return page is the customer's: a member of staff sent there is refused as unauthorised.
No staff screen opens a checkout today; the payment is still recorded by the webhook or
the reconciliation job.

The mock gateway refuses to boot with `APP_ENV` `production` or `delivery`, and the
reconciliation job never runs against it.

## When the answer is lost, or the money cannot be applied

- **Refund with no answer** (timeout, dropped reply, 5xx): it stays `processing` and is not
  sent again. It is settled from the gateway's own record of the payment, its refunded
  total (`fetchRefundedHalalas`; Moyasar `GET /payments/:id`, field `refunded`), by the
  job or by `POST /gateway-refunds/:id/resolve`. A total that covers it means it happened.
  No refund beyond those on file, five minutes on, means it did not. A record without the
  field settles nothing: check the provider's dashboard.
  The job asks in batches of fifty and less often as a request ages, and only about money
  taken through the gateway now configured; other rows are left to staff.
- **Refunded and not yet in the books** (a locked month, a crash): it stays on the Payments
  screen and still counts against its credit note, so neither the card nor the counter can
  pay it again. "Record in the books", or the same request again, books it once.
- **Token charge with no answer**: the row stays open for 24 hours, blocking a second
  charge; the paid webhook adopts the reference when the gateway's record carries our ids.
  Without a webhook we hold no reference to ask about. After 24 hours it
  is closed and stays listed on the Payments screen as a charge to check.
- **Money taken and not applied**: listed on the Payments screen. Staff apply the captured
  amount to the invoice or refund all of it. No new checkout opens on the invoice until then.

## Questions only the provider choice can answer

1. Who contracts the provider, on what commercial terms, and does a workshop need SAMA or other registration before taking card payments: the platform or each workshop?
2. Settlement: does money land in the workshop's account or a platform account first? Is one merchant account per organisation needed (the gateway is configured once per deployment today)?
3. Which URL does the provider send the browser back to (success, failure, abandon), and is it separate from the server notification URL? Today one `PAYMENT_CALLBACK_URL` is sent.
4. How long does a hosted page stay payable, and can it be cancelled or expired through the API? We close checkouts on our side only (24 hours, or when replaced), so an old page may still take money; that money is applied or held as `unapplied` for refund.
5. How are notifications authenticated, retried and ordered? Is a refund or chargeback made at the provider's dashboard notified to us?
6. Can one checkout be charged more than once, and how would a second charge be reported?
7. Which methods (mada, Visa/Mastercard, Apple Pay, STC Pay) does the contract cover, and does Apple Pay need a native sheet in the iOS app? The app names none until the server can.
8. Are partial or instalment payments wanted? The customer pays the whole outstanding balance today.
9. Fees: are they netted from settlement, and which account do they post to?
10. Unapplied money is not posted to the books until refunded or applied by hand. Does settlement reporting require a suspense entry for it?
11. What personal data does the provider receive (today: invoice code, customer name, our ids) and what does PDPL require us to tell the customer?
12. Does an online receipt change anything on the issued invoice (see G-06)?
13. Does the provider's payment record carry a reliable refunded total, and can a charge be looked up by our own id when its reply was lost? Neither is verified against a sandbox.

## Control Room · platform subscription billing (2026-11-12)

The Control Room's billing screen (`app/src/screens/control-room/CRBilling.tsx`) is the
platform charging its own tenants, not a workshop charging a customer. Its «رابط دفع»
(payment link) and the bulk reminder are display and demo-store actions only: the live
client answers 501 (`app/src/data/repository/apis-control-room-tenants.ts`,
`billingAction` / `sendPaymentReminders`), and nothing calls a payment gateway.
The card, mada and bank-transfer methods shown on the platform invoices are labels in the
demo content, not a connection.

9. Is the platform's own subscription collection on the same provider and contract as a workshop's "Pay online", or a separate merchant account held by SALIS?
10. Does a subscription payment link reuse `PaymentGateway.createCheckout`, or does recurring collection (automatic retries on a saved mada card) need a second port for stored-credential and recurring charges?
11. Which authority's rules apply to retrying a failed subscription charge (the screen shows three automatic retries in seven days), and what must the tenant be told before each retry?

## Card tokenisation for the customer wallet — register row G-33

The saved-method wallet is a **separate port**, `PaymentTokeniser`
(`server/src/integrations/payments.ts`), beside the counter/checkout gateway of the card-acquiring rows. Our code stops at
`unconfiguredPaymentTokeniser`: `PAYMENT_TOKENISER_TRANSPORT` has **no live value**,
the declared `PAYMENT_TOKENISER_URL` / `PAYMENT_TOKENISER_KEY` are read by no
transport, and no card data passes through this server either way — only an opaque
token reference is stored in `payment_tokens`.

12. Is a saved-card wallet in MVP scope at all, and if so is Moyasar's own tokenisation
    (which the card-acquiring path already supports through the publishable key)
    sufficient — in which case **G-33 closes by reuse rather than by building a second
    tokeniser**?
13. If a second tokeniser is ever wanted, which acquirer holds it, and does it fall
    under the same SAMA question as online payment acceptance (question 2 above)?
