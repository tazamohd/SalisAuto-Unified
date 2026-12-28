# Online payment of an invoice balance

Register row: G-16. Boundary: `PaymentGateway` in `server/src/integrations/payments.ts`.
The customer's routes are `server/src/routes/customer-payments.ts`; with no gateway
configured they answer 503 `external_dependency_unavailable` in both languages and
record nothing. The earlier refusing port (`OnlinePaymentProvider`) was retired on
26 Dec 2026, when the owner put customer card payment in the MVP.

## Owner decisions, 26 Dec 2026 (for the 22 Feb 2027 launch)

Provider: **Moyasar**. **Each workshop has its own Moyasar account**, and the money goes to
that workshop's bank. SALIS never collects it.

1. Card refunds: owner, manager or accountant, within their current limits, against an issued credit note.
2. No part payment by card: the full outstanding balance only.
3. Only the workshop's owner adds or changes the Moyasar keys.
4. First workshops are VAT-registered with an approved Moyasar account. Card payment is off for every other workshop.
5. mada, Visa and Mastercard, plus Apple Pay if Moyasar turns it on in time.
6. Saved cards come after launch.
7. The workshop pays Moyasar's fee. It is never added to the customer's bill.
8. A payment that could not be applied to an invoice is refunded on the Payments screen by the owner, manager or accountant.

## How a workshop takes card payments

`PAYMENT_GATEWAY=moyasar` is the deployment's switch. No Moyasar key is read from the
environment: each workshop's three keys are sealed on its own `card_gateway` integration
record. A workshop offers card payment only when the switch is on, its keys are stored, the
connection check passed for those keys, its organisation record holds a valid VAT number
and its owner turned card payment on. Production and delivery accept live keys only.
Turning it off stops new checkouts; open payments, notifications, reconciliation and
refunds keep working.

While a payment is open, a refund unresolved, or a card charge of the last week unconfirmed, the keys can be replaced for the same
account only. After a move to another account, earlier payments are refunded from the old
account's Moyasar dashboard.

Hosted checkout uses `POST /invoices` with `success_url` and `back_url` (there
`callback_url` is a server notification, so it is not sent). The methods offered are those
enabled on the workshop's Moyasar account: the invoices API takes no method list, and
`POST /checkouts` would need Moyasar to enable it per account. The app does not name Apple
Pay, because the server cannot know whether an account has it.

Each workshop has its own notification address,
`POST /api/v1/webhooks/payments/moyasar/{organisation id}`, proved by the `secret_token`
Moyasar echoes in the body. A capture is always re-read from Moyasar with the workshop's
secret key. A `webhook_verification` code is shown to the owner, who enters it in the
Moyasar dashboard.

The return address is `/customer-app/orders?card-return=1`. It believes no parameter:
it asks the server. `PAYMENT_CALLBACK_URL` must point at it (web origin, or a
universal / app link that opens the same path and query in the native app). It is one
value for every checkout, staff-opened ones included; the return page is the customer's,
and no staff screen opens a checkout today.

The mock gateway refuses to boot with `APP_ENV` `production` or `delivery`, and the
reconciliation job never runs against it.

**Nothing has been run against a Moyasar sandbox or live account.** The adapter follows
Moyasar's published documentation and is exercised against local fakes only.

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
- **Token charge sent twice**: every `POST /payments` carries `given_id`, one UUID per
  attempt. Moyasar uses it as the id of the payment and, sent again, returns the payment
  already made ([Idempotency](https://docs.moyasar.com/api/idempotency), read 28 Dec 2026).
  It is derived from the attempt's own `gateway_payments.id` (`givenIdFor`), which is
  committed before Moyasar is called; a new attempt has a new row, so a new id. After a
  timeout, a dropped reply or a 5xx the same request is sent once more, 0.3 seconds later.
  A `used_given_id` refusal is answered by reading that payment and continuing with it when
  it carries our ids, amount and currency; otherwise the outcome is unknown.
  Opening a hosted page (`POST /invoices`) charges nobody and has no `given_id`.
- **Token charge with no answer**, the second send included: the row stays open for 24 hours, blocking a second
  charge; the paid webhook adopts the reference when the gateway's record carries our ids.
  Without a webhook the job does not ask Moyasar about it (question 11). After 24 hours it
  is closed and stays listed on the Payments screen as a charge to check.
- **Money taken and not applied**: listed on the Payments screen. Staff apply the captured
  amount to the invoice or refund all of it. No new checkout opens on the invoice until then.

## Open questions

1. Does a workshop, or SALIS as the software provider, need SAMA or other registration before card payments are taken this way?
2. How does a workshop book Moyasar's fee? Payments carry a `fee` field; SALIS posts nothing for it.
3. Sandbox run needed: a hosted payment, the return, the notification and its verification, a refund, and what Moyasar answers for a payment of another account (assumed 404).
4. Does a payment made on a hosted page carry the invoice's metadata? Notifications without it are matched on the invoice id.
5. A refund or chargeback made in the Moyasar dashboard is not reflected in SALIS books. Is that needed for launch?
6. Unapplied money is not posted to the books until refunded or applied by hand. Does settlement reporting require a suspense entry?
7. What personal data does Moyasar receive (today: invoice code, customer name, our ids) and what does PDPL require us to tell the customer?
8. Does an online receipt change anything on the issued invoice (see G-06)?
9. Should the owner alone also be able to turn card payment off, or should a manager be able to? Built as owner only.
10. `given_id`, not settled by Moyasar's pages and to be checked in the sandbox: what is
    compared to call a payment "different" (`used_given_id`), what is answered while the
    first request is still being processed, whether an id is private to one account, and
    how long it is remembered. Until known, any refusal of a second send leaves the
    outcome unknown rather than failed.
11. A lost charge's payment id is now known in advance. Should the job read
    `GET /payments/{given_id}` for it instead of waiting for the webhook, and may a "not
    found" free the invoice before the 24 hours are up? Not built.

## Control Room · platform subscription billing (2026-11-12)

The Control Room's billing screen (`app/src/screens/control-room/CRBilling.tsx`) is the
platform charging its own tenants, not a workshop charging a customer. Its «رابط دفع»
(payment link) and the bulk reminder are display and demo-store actions only: the live
client answers 501 (`app/src/data/repository/apis-control-room-tenants.ts`,
`billingAction` / `sendPaymentReminders`), and nothing calls a payment gateway.
The card, mada and bank-transfer methods shown on the platform invoices are labels in the
demo content, not a connection.

14. Is the platform's own subscription collection on the same provider and contract as a workshop's "Pay online", or a separate merchant account held by SALIS?
15. Does a subscription payment link reuse `PaymentGateway.createCheckout`, or does recurring collection (automatic retries on a saved mada card) need a second port for stored-credential and recurring charges?
16. Which authority's rules apply to retrying a failed subscription charge (the screen shows three automatic retries in seven days), and what must the tenant be told before each retry?

## Card tokenisation for the customer wallet — register row G-33

The saved-method wallet is a **separate port**, `PaymentTokeniser`
(`server/src/integrations/payments.ts`), beside the counter/checkout gateway of the card-acquiring rows. Our code stops at
`unconfiguredPaymentTokeniser`: `PAYMENT_TOKENISER_TRANSPORT` has **no live value**,
the declared `PAYMENT_TOKENISER_URL` / `PAYMENT_TOKENISER_KEY` are read by no
transport, and no card data passes through this server either way — only an opaque
token reference is stored in `payment_tokens`.

The owner decided on 26 Dec 2026 that saved cards come after launch.

12. When saved cards are built, is Moyasar's own tokenisation on the workshop's account
    sufficient, in which case **G-33 closes by reuse rather than by building a second
    tokeniser**?
13. If a second tokeniser is ever wanted, which acquirer holds it, and does it fall
    under the same registration question as online payment acceptance (question 1 above)?
