# G-16 — Online payment of an invoice balance: owner and provider decision pack

Register row **G-16** (`docs/gov-access/REGISTER.md`). Port `OnlinePaymentProvider`
in `server/src/gov/ports/online-payment.ts`.

This pack is prepared work, not an approval. Every row is OPEN and UNSIGNED.

## 1. Why this pack exists

The customer-app screen "Pay online" on an invoice balance is the one money-movement
surface in the customer portal that cannot work. It is not broken and it is not
half-built: it refuses, deliberately and legibly, because no payment provider has
been contracted. That refusal is the correct state, but it leaves the owner with a
question the repository cannot answer for them — *who collects the money, and under
what terms*. This pack turns that question into a decision with named options and
the consequence of deferring each.

## 2. What the code does today (code facts)

| | |
| --- | --- |
| The port | `OnlinePaymentProvider.createCharge(request)` → `OnlineChargeSession`. The request carries `invoiceId`, `invoiceCode`, `customerId` and `amountHalalas`; the session carries `redirectUrl` and `providerReference`. |
| The only implementation | `onlinePaymentProvider()` **throws** `GovAccessNotConfigured`. There is no adapter, no endpoint, no field name and no signing scheme assumed anywhere. |
| The route | `POST /customer-app/invoices/:id/pay-online` (`server/src/routes/customer-work.ts`). The balance is computed on the server from the invoice's own columns (`total − paid − credit applied`, floored at zero); the browser contributes nothing. A `GovAccessNotConfigured` becomes a **503 `external_dependency_unavailable`** with the message in both languages. |
| Who may call | `portalcustomer:v` and the `self` scope — the same gate as the rest of `/customer-app`. Another customer's invoice is a 404, not a 403. RLS (`r_self` on `job_cards`, `estimates`, `approval_links`, `gate_passes`, `invoices`) is the boundary. |
| Tests | `server/tests/customer-work.test.ts` covers the refusal, the bilingual message, the permission gate and the cross-customer 404. **No test exercises a successful charge**, because no adapter exists to make one. |

**The code is honest about this.** There is no path that returns "paid" without a
source behind it, and no `mock` mode on this port (unlike the card gateway, which
does have one for development). That asymmetry is deliberate and should be preserved.

## 3. The neighbour that already ships: the card gateway

This is the single most useful fact in this pack, and the register row understates it.

`server/src/integrations/payments.ts` already contains a **gateway-neutral
`PaymentGateway` port with one real adapter — Moyasar** (`PAYMENT_GATEWAY=moyasar`):

| capability | in code today |
| --- | --- |
| Hosted checkout | yes — the customer is sent to the gateway's own page |
| Tokenised card | yes — `mode: 'token'`, the token comes from the browser, the card never reaches the API |
| Webhook verification | yes — HMAC-SHA256 over the raw body by default, `secret_token` echo selectable |
| Capture re-read | yes — the gateway's own view is re-read before any money is recorded |
| Refunds | yes — against credit notes, with idempotency keys |
| Amounts | integer halalas end to end |

Its configuration keys are `PAYMENT_GATEWAY`, `MOYASAR_SECRET_KEY`,
`MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`, `MOYASAR_WEBHOOK_VERIFY` and
`PAYMENT_CALLBACK_URL`.

**The gap is therefore narrow, and worth stating precisely:** G-16's
`OnlinePaymentProvider` is a *second, separate* port for the *customer-facing*
"pay an invoice balance" flow. The Moyasar adapter exists for the *desk-side*
"charge this invoice" flow (`POST /invoices/:id/checkout`). Nothing wires the two
together, and no adapter implements `createCharge`.

So the real decision is **not** "is there a card gateway in the codebase" — there
is — it is:

1. **Is the customer-facing online payment the same Moyasar merchant relationship,
   or a separate acquirer?** One merchant and one set of keys can serve both flows;
   the customer-facing flow needs a customer-identity binding the desk flow does not.
2. **Who contracts it, and on what commercial terms?** Nothing in the repository
   names a Moyasar merchant account, application or contracting entity.
3. **Who may hold the merchant registration?** If SAMA or another authority
   registration is required, it is held by the platform or by each workshop — a
   commercial fact, not a code fact.

## 4. What is UNKNOWN — owner to supply

| fact | status | needed for |
| --- | --- | --- |
| Contracting entity for the merchant account | **UNKNOWN — owner to supply** | who signs, who is liable for chargebacks |
| Merchant account / application id | **UNKNOWN — owner to supply** | the only adapter's credential set |
| Whether each garage contracts its own or the platform contracts one | **UNKNOWN — owner to supply** | whether keys are per-tenant or per-platform |
| Whether SAMA/other registration is required, and who holds it | **UNKNOWN — owner to supply** | go-live legality; the code cannot answer it |
| Settlement account: the workshop's own, or a platform account first | **UNKNOWN — owner to supply** | who posts the payment to the ledger, and when |
| Partial payments allowed? | **UNKNOWN — owner to supply** | whether `amountHalalas` is the whole balance or a slice |
| Callback scheme and duplicate/late handling | provider fact — confirm with Moyasar before launch | idempotency of the invoice settlement |
| Refund path for a customer-initiated online charge | **UNKNOWN — owner to supply** | a charge the customer cancels needs an owner-side answer |

## 5. The interaction with D-221 that must be settled first

D-221 (`workshop.gatePassRequiresPayment`) is **on**, and the owner decided it on
2026-10-30. A car leaves only once every issued invoice on its card is paid in
full. The gate-pass release rule reads the **invoice's status**, not the payment
provider's callback — so a provider callback that settles the invoice releases the
gate pass with no change to the gate code.

Two consequences the owner should see before choosing a provider:

- **The provider callback must settle the invoice.** If the online charge succeeds
  but the invoice is not marked paid, the customer has paid and the car still
  cannot leave. That is the failure mode this integration most needs to get right,
  and it is a settlement-and-idempotency problem, not a checkout problem.
- **Partial payment interacts with the gate.** If the customer may pay part of a
  balance online, D-221's "paid in full" test must still be the one that releases
  the car, and the remainder must be collected at the desk. The on-account release
  work (proposed **D-222**, `workshop.onAccountRelease`) is the separate answer for
  fleet and insurer cards, where the *payer* is not the customer.

## 6. The ZATCA and PDPL questions, answered from the code

| question | answer |
| --- | --- |
| Does an online receipt change the issued invoice? | **No.** G-06 is untouched by this integration — the invoice is issued by the desk (`POST /invoices/:id/issue`), and an online payment against an already-issued invoice is a settlement event, not a re-issue. The gate-pass read (§5) already works this way. |
| Is a payment reference required on the tax document? | **No change required.** A payment reference is recorded against the invoice as a payment, exactly as a counter payment is today (`POST /invoices/:id/payments`). |
| What personal data reaches the provider? | **The amount, the invoice code and the customer's identity.** The customer's phone number is already sent to the messaging provider for OTP, so a provider that needs a phone adds no new category — but PDPL (G-07) requires the customer to be told, so the privacy notice must name the provider as a sub-processor. |
| Is the saved-method wallet (`payment_tokens`) affected? | It stores a reference and takes no charge (`PAYMENT_TOKENISER_TRANSPORT` is `unconfigured` by default). A tokenised charge would reuse it; a hosted redirect would not touch it. The owner chooses which. |

## 7. Decision register — what the owner is asked to decide

Every row is OPEN and UNSIGNED. Nothing here is decided by this pack.

| # | Decision | Register id | Options | If deferred |
| --- | --- | --- | --- | --- |
| 1 | Same merchant as the desk-side Moyasar gateway, or a separate acquirer for customer-facing payment? | G-16, D-PAY (OA-22, P-18) | one merchant / a second acquirer (new adapter + new keys + new sub-processor row) | customer-app "Pay online" stays 503; the desk takes the payment |
| 2 | Who contracts, and who holds the merchant registration? | OA-22, P-18, G-16 | the platform contracts one / each workshop contracts its own | no adapter can be written; the port keeps refusing |
| 3 | Settlement account: the garage's own, or the platform's first? | G-16 | direct to the garage / platform-held then remitted | the ledger posting point and the callback target stay undefined |
| 4 | Are partial online payments allowed? | G-16, D-221 | whole balance only / partial permitted | `amountHalalas` is ambiguous; the gate-pass rule needs a stated answer |
| 5 | Does the customer pay on the provider's hosted page, or by a saved token? | G-16, D-DEFER | hosted redirect / tokenised card via the `payment_tokens` wallet | the saved-method wallet stays unused; the card tokeniser stays deferred |
| 6 | Confirm the deferral itself: is "customer pays online" in the MVP scope at all? | G-16, D-DEFER | confirm deferral / commission the adapter | the 503 is correct and needs no work — the recommended answer for MVP |

**Totals: 6 decisions, all OPEN and UNSIGNED. 1 recommended answer (row 6 — confirm
the deferral for MVP, as the same pack already does for the OBD bridge, vision QC
and the card tokeniser in D-DEFER).**

**Signed: nobody.**

## 8. The recommended path, and what it is not

**Recommended for MVP: confirm the deferral (row 6).** The customer pays at the
desk; the counter path (`POST /invoices/:id/payments`) records money already
received and is unaffected by anything in this pack. Nothing about the gate pass,
the invoice, the ledger or the customer portal changes.

**This is not "the feature is broken" and not "the feature is done".** The port, the
route, the permission gate, the bilingual refusal and the tests all exist and are
correct. What does not exist is the one thing only the owner can supply: a
contracted provider. The moment row 1 and row 2 are answered, the work is one
adapter implementing `createCharge` over the existing Moyasar client, plus the
settlement callback that marks the invoice paid — and that callback is the part
that must be right, because it is what releases the car under D-221.

## 9. What this pack did NOT decide

- It did not choose a provider, a contracting entity, a settlement model or a
  partial-payment policy.
- It did not write, sign, or send any legal text, and it does not change the
  Privacy Policy or the sub-processor register.
- It did not touch `server/src/gov/ports/online-payment.ts`, the route, the
  gateway adapter or any test — no code changed.
- It did not open a government or regulatory question it cannot answer: SAMA
  registration is a human fact, and the register row already records it as
  third-party rather than a government API.
