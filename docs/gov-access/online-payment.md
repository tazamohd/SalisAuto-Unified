# Online payment of an invoice balance

Register row: G-16. Boundary: `PaymentGateway` in `server/src/integrations/payments.ts`.
The customer's routes are `server/src/routes/customer-payments.ts`; with no gateway
configured they answer 503 `external_dependency_unavailable` in both languages and
record nothing. The earlier refusing port (`OnlinePaymentProvider`) was retired on
26 Dec 2026, when the owner put customer card payment in the MVP.

## Owner decisions, 26 Dec 2026 (for the 22 Feb 2027 launch)

Provider: **Moyasar**. **Each workshop has its own Moyasar account**, and the money goes to
that workshop's bank. SALIS never collects it. (Changed on 28 Dec 2026: a workshop may have
several accounts; see below. The eight points still stand.)

1. Card refunds: owner, manager or accountant, within their current limits, against an issued credit note.
2. No part payment by card: the full outstanding balance only.
3. Only the workshop's owner adds or changes the Moyasar keys.
4. First workshops are VAT-registered with an approved Moyasar account. Card payment is off for every other workshop.
5. mada, Visa and Mastercard, plus Apple Pay if Moyasar turns it on in time.
6. Saved cards come after launch.
7. The workshop pays Moyasar's fee. It is never added to the customer's bill.
8. A payment that could not be applied to an invoice is refunded on the Payments screen by the owner, manager or accountant.

## Owner decision, 28 Dec 2026: several accounts in one workshop

1. A workshop can have several Moyasar accounts, each with its own keys, check, switch,
   notification address and secret.
2. Each branch is linked to one account; branches may share one. A branch with no link, or
   whose account is not ready, takes no card payment. There is no fallback account.
3. The account comes from the invoice's branch, never from the payer or the staff member. An
   invoice with no branch cannot be paid by card.
4. Each payment keeps the account it was opened with: notifications, checks and refunds use
   it even after the branch moves. An old account is closed to new payments and keeps its keys.
5. Only the workshop's owner adds accounts or links branches, and every change is logged.
6. All accounts of a workshop belong to one company. A branch owned by another company is set
   up as its own workshop.

## How a workshop takes card payments

`PAYMENT_GATEWAY=moyasar` is the deployment's switch. No Moyasar key is read from the
environment: each account's three keys are sealed on its own row of `card_accounts`, and
`branch_card_accounts` holds the account each branch is paid into. An invoice is offered card
payment only when the switch is on, the invoice has a branch, that branch is linked to an
account, the account's keys are stored and passed the connection check, the organisation
record holds a valid VAT number and the owner turned that account on. Production and delivery
accept live keys only. The link and the account are read again, under a lock, as the payment
is recorded.

An invoice whose branch differs from its job card's (or, with no job card, its estimate's) is
refused rather than guessed about. A new invoice takes the branch of the work it bills, not
of the person who creates it; one typed in with neither takes its creator's branch.

Turning an account off, or closing it, stops new checkouts; its open payments, notifications,
reconciliation and refunds keep working. `gateway_payments.account_ref` names the account a
payment was opened with and is a foreign key. A page already open when its branch moves stays
payable to the account it was opened on until it expires, and no second page is opened beside
it. An account that has taken a payment can be closed and not removed, and its keys can be
replaced only by keys of the same Moyasar account; another one is added as a new account.

A payment confirmed by staff, its receipt and any card refund are filed under the invoice's branch;
`gateway_payments.confirmed_by` says who confirmed it.

An account stored before this change moves over switched off and linked to no branch. Its
notification address changes, so its owner must enter the new one in Moyasar.

From the moment that change reaches the database until the new release is running, and after
going back to an older release, card checkout, notifications and card refunds do not work: the
older release looks for the keys where they no longer are. Counter payments are unaffected.

Hosted checkout uses `POST /invoices` with `success_url` and `back_url` (there
`callback_url` is a server notification, so it is not sent). The methods offered are those
enabled on that Moyasar account: the invoices API takes no method list, and
`POST /checkouts` would need Moyasar to enable it per account. The app does not name Apple
Pay, because the server cannot know whether an account has it.

Each account has its own notification address,
`POST /api/v1/webhooks/payments/moyasar/{organisation id}/{account id}`, proved by the
`secret_token` Moyasar echoes in the body. A notification settles only a payment opened with
that account. A capture is always re-read from Moyasar with that account's secret key. A `webhook_verification` code is shown to the owner, who enters it in the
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
  The job asks in batches of fifty per account and less often as a request ages, and only
  about money taken through the gateway now configured; other rows are left to staff.
- **Refunded and not yet in the books** (a locked month, a crash): it stays on the Payments
  screen and still counts against its credit note, so neither the card nor the counter can
  pay it again. "Record in the books", or the same request again, books it once.
- **Token charge with no answer**: the row stays open, blocking a second charge. The paid
  webhook adopts the reference when the gateway's record carries our ids. From ten minutes
  on, the reconciliation job also asks Moyasar for the payment under the attempt's own
  `given_id` (`GET /payments/{given_id}`):
  - a payment that carries our ids is adopted, then read and recorded like any other;
  - a 404 means no payment was made: the attempt is closed as failed and the invoice can be
    charged again, without waiting 24 hours;
  - any other answer, no answer, or a payment that does not carry our ids changes nothing.
    After 24 hours the attempt is closed and stays listed on the Payments screen as a
    charge to check.

  The message shown when Moyasar does not answer says the outcome is not yet known. "Nothing
  was charged or sent" is said only when no connection was made.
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
17. Should staff choose the branch of an invoice typed in with no job card or estimate? Built as: the creator's branch, and no card payment when they have none.
18. Invoices made before 28 Dec 2026 may carry their creator's branch. Built as: card payment is refused where it differs from the job card's or estimate's, and no old record is changed.
19. Sandbox run needed: ten minutes after a create-payment request that got no answer, does `GET /payments/{given_id}` answer 404 only when no payment was made, and never while one is still being made? Built on Moyasar's published statement that a payment made with a `given_id` has that id.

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
