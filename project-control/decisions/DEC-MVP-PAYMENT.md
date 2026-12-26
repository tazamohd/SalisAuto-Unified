# DEC-MVP-PAYMENT — how the pilot takes money

**Status: DECIDED 2026-12-26 — the proposal below is not accepted.** The owner put card payment in the
customer app in the MVP, ready at launch on 22 February 2027. That is option B or C, depending on the
provider, **which is not chosen yet**; no new provider connection is built until it is. The owner opens the
merchant account. Counter payments (cash, Mada at the counter, on account) work as described and stay.
The rest of this record is kept as it was written, and the signature line is left for the owner.

| | |
|---|---|
| Id | DEC-MVP-PAYMENT |
| Raised by | MVP acceptance run, 2026-11-21 |
| Release under test | `4018cb962f17885ddb421b1422417586f147a059` (branch `docs/message-deliveries-rls-notes`) |
| Decides | Whether the pilot launches without online card checkout |
| Signed | — (nobody has signed this; do not read the table below as agreement) |

## The proposal

> **The MVP launches with cash, on-account and Mada-at-counter. Online card
> checkout is wired after launch, once a gateway credential exists.**

## Why this is a decision and not a bug

The journey manifest (`project-control/mvp/MVP_JOURNEY_MANIFEST.json`) has 33
steps across the three MVP journeys. Three of them take money:

| Step | Id | Name | What it needs |
|---|---|---|---|
| 7 | `REG-07` | Invoice and pay (customer-facing) | a tender, or an online gateway |
| 21 | `CYC-13` | Payment (counter) | a tender |
| 33 | `SUP-11` | Accounts payable payment (to a supplier) | a tender |

Two of the three are already complete without any external provider. The
counter tender list is in the contract today —
`packages/contract/src/entities/payment.ts` (`paymentMethod`) and
`payment-method-line.ts` (`PAYMENT_METHOD_LABELS`) — and carries **Mada, Cash,
Visa, Mastercard, Credit card, Bank transfer and Cheque**, each with its Arabic
label. A Mada payment taken on the workshop's own card terminal is recorded
through `POST /api/v1/invoices/:id/payments` exactly like cash: the money moves
through the workshop's existing merchant arrangement, and this system records
it. Nothing about that path is unfinished, and it is how a Saudi workshop
counter already works.

What is missing is narrower than "payments": it is **the customer paying by
card inside the app or portal, without a person at a counter**. That needs a
payment gateway, and a gateway needs a merchant account and a credential.

## What exists in code, and what does not

- The implemented gateway adapter is **Moyasar**
  (`server/src/integrations/config.ts`, keys `MOYASAR_SECRET_KEY`,
  `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`, `PAYMENT_CALLBACK_URL`,
  selected by `PAYMENT_GATEWAY=moyasar`).
- **HyperPay is not implemented anywhere in this tree.** The MVP brief that
  prompted this record asked for "HyperPay/Mada sandbox"; there is no HyperPay
  adapter, client, or configuration key to wire. Choosing HyperPay over Moyasar
  is itself a decision with build cost attached, and it is listed below.
- The code default is `PAYMENT_GATEWAY=unconfigured`. The manifest records the
  boundary this produces: *"an unconfigured or mock gateway never reports a
  captured payment; a checkout answers unavailable and no payment row is
  written."* The system does not pretend. It refuses.

### No payment call was made, and none is recorded as verified

No payment provider sandbox credential was available to this session.
`server/.env` is not readable here — the repository's own guard
(`.claude/hooks/guard-destructive.py`) blocks reading secret files, which is
correct — and the staging environment's `.env` lives on the VPS at
`/opt/salis/staging/.env`, never in the repository. So:

- **no HyperPay call was attempted**, because there is nothing to call;
- **no Moyasar call was attempted**, because no key was available;
- **nothing in this release is recorded as a verified payment provider.**

The readiness ledger line for the payment gateway stays `NOT ATTEMPTED — no
credential`, not `VERIFIED`. That is the honest state, and it is the reason this
record exists instead of a green tick.

## What the owner is choosing between

**Option A — sign this record. Launch on cash / on-account / Mada-at-counter.**
The pilot workshop takes money the way it takes money today, and this system
records it, prints the receipt, posts the journal and (once ZATCA is switched
on) invoices it. Customers see payment status in the app; they do not type a
card number into it. Online card checkout becomes a post-launch item, wired in
days once a credential exists, because the adapter is already written.
*Cost of this choice:* a customer who wants to pay from their phone at 11pm
cannot. They pay at collection.

**Option B — reject this record. Hold the pilot until online card works.**
This needs, in order: a merchant account with a provider; a sandbox credential;
the wiring and test run; then a production credential. The first and last of
those are the owner's, not an engineer's, and they are the long poles — a Saudi
merchant account is not a same-day process.
*Cost of this choice:* the pilot slips by however long the merchant onboarding
takes, to add a path that the counter already covers.

**Option C — reject, and also switch provider to HyperPay.** Adds an adapter
build on top of Option B's wait. Only worth it if the workshop's merchant
arrangement is already with HyperPay, which is a fact only the owner has.

## Attached sub-decisions

These ride on the main one and need their own answer if Option B or C is taken:

1. **Which gateway?** Moyasar (written, untested) or HyperPay (not written).
2. **Does the customer app hold cards?** The tokeniser is a separate,
   separately-unconfigured path (`PAYMENT_TOKENISER_TRANSPORT`,
   `PAYMENT_TOKENISER_URL`, `PAYMENT_TOKENISER_KEY`). Saving a card is a
   different risk conversation from charging one once.
3. **Refunds.** Who may request, approve and pay a refund is still unsettled.
   The row that used to carry it, `DECISIONS.md` D-145, is marked WITHDRAWN:
   refund handling moved to the credit-note refunds work (`credit_note_refunds`)
   and D-145's own `refunds` table and routes were removed. So there is no open
   ledger row to point at — the question is live but unrecorded. An online card
   path makes it urgent, because a card charge has to be reversible through the
   same gateway; a counter-only path leaves refunds where they are today, handled
   at the counter against a credit note.

## What signing does not decide

Signing this does not approve ZATCA production submission (a separate record),
does not set any price or fee, and does not authorize a merchant application.
It records one thing: that the pilot may open for business without online card
checkout.

---

**SIGN / REJECT: ____________________  (name, date)**

If rejected, state which option (B or C) and the expected merchant-onboarding
date, so the pilot date can be recomputed rather than guessed.
