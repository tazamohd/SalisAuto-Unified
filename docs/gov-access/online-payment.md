# Online payment of an invoice balance

Register row: G-16. Port: `OnlinePaymentProvider` in `server/src/gov/ports/online-payment.ts`.
Stop point: `onlinePaymentProvider()` raises `GovAccessNotConfigured`; the route
`POST /customer-app/invoices/:id/pay-online` in `server/src/routes/customer-work.ts`
turns it into a 503 `external_dependency_unavailable` with the message in both languages.

Nothing has been applied for, no provider has been chosen, and no endpoint, field
name or signing scheme is assumed anywhere in the code.

## Open questions

1. Which provider (a Saudi acquirer, a mada-capable gateway, or a bank's hosted page)? Who contracts it, and on what commercial terms?
2. Does the provider require registration with SAMA or another authority before a workshop may take card payments through it, and who holds that registration: the platform or each workshop?
3. Settlement: does money land in the workshop's own account or in a platform account first? This decides whether a payment is posted to the ledger on the provider's callback, and by whom.
4. Callback and reconciliation: how is a provider notification authenticated, how are duplicates and late notifications handled, and what is the refund path?
5. Partial payments: may a customer pay part of a balance online, and how does that interact with the gate-pass rule that releases the vehicle only once paid?
6. ZATCA: does an online receipt change anything on the issued invoice (it should not; see G-06), and is a payment reference required on the document?
7. Customer data: what personal data is sent to the provider, and what does PDPL (G-07) require us to tell the customer?
8. Relationship to the saved-method wallet (`payment_tokens`, `server/src/integrations/payments.ts`): is a tokenised method reused for a charge, or is a hosted redirect the only flow?

## Control Room · platform subscription billing (2026-11-12)

The Control Room's billing screen (`app/src/screens/control-room/CRBilling.tsx`) is the
platform charging its own tenants, not a workshop charging a customer. Its «رابط دفع»
(payment link) and the bulk reminder are display and demo-store actions only: the live
client answers 501 (`app/src/data/repository/apis-control-room-tenants.ts`,
`billingAction` / `sendPaymentReminders`), and nothing calls `onlinePaymentProvider()`.
The card, mada and bank-transfer methods shown on the platform invoices are labels in the
demo content, not a connection.

9. Is the platform's own subscription collection on the same provider and contract as a workshop's "Pay online", or a separate merchant account held by SALIS?
10. Does a subscription payment link reuse `OnlinePaymentProvider.createCharge`, or does recurring collection (automatic retries on a saved mada card) need a second port for stored-credential and recurring charges?
11. Which authority's rules apply to retrying a failed subscription charge (the screen shows three automatic retries in seven days), and what must the tenant be told before each retry?

## Card tokenisation for the customer wallet — register row G-33

The saved-method wallet is a **separate port**, `PaymentTokeniser`
(`server/src/integrations/payments.ts`), beside this row's `OnlinePaymentProvider` and
the counter/checkout gateway of the card-acquiring rows. Our code stops at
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
