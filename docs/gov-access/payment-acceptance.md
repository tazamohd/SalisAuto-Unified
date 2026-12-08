# Payment acceptance — decision pack, operator run and evidence

**Status:** internal. Written by MVP-18 on 2026-10-25. It records what the code does, what an
authorised operator must execute before any card payment may be called accepted, and the decisions
only the owner, counsel and the merchant account holder can take. **Nothing in this file is an
approval, and no live payment was made by an agent.**

Companion documents: `docs/17_API_INTEGRATION/PROVIDERS.md` §3 (how the Moyasar adapter works and
the go-live steps), `VERIFIED_CLAIMS.md` (what may be said publicly), `project-control/mvp/`
`EXTERNAL_DEPENDENCIES.json` **EXT-004** (the credentials this needs), and
`docs/gov-access/REGISTER.md` row **G-16**.

---

## 1. What the task asks, and what can be answered without access

The acceptance criterion is one of two things:

1. the required provider has **accepted evidence from an authorised operator** — real transactions,
   authenticity and replay checks, amount/currency verification, a refund and a reconciliation; or
2. a **lawful owner-approved alternative** is documented and tested, with accurate customer-facing
   promises.

Neither can be produced by an agent. An agent cannot open a merchant account, cannot be the
authorised operator, and cannot sign an owner decision. What an agent *can* do — and what this task
did — is make both routes executable and reviewable:

- the boundary is pinned by tests that run the same scenarios against a **local** provider mock
  (`server/tests/payment-acceptance-boundary.test.ts`, 4 tests);
- the operator procedure, the evidence to capture and the reconciliation queries are written down
  with the exact expected result for each step (§4, §5);
- the two candidate routes and the decisions they need are stated plainly, with the decision record
  left blank (§3, §9).

**No real payment endpoint was called in this task.** The only provider the tests reach is the
suite's own mock on `127.0.0.1` (`server/tests/provider-mocks.ts`).

## 2. What is actually in this tree

### 2.1 The boundary

`server/src/integrations/payments.ts` holds the port (`PaymentGateway`) and three implementations:

| State | Selected by | What a caller gets |
|---|---|---|
| `unconfigured` (default) | nothing, or `PAYMENT_GATEWAY=moyasar` with a key missing | `PaymentsUnavailable` — HTTP 503 `external_dependency_unavailable`, naming the missing keys by name and value-free (`PaymentsUnavailable`, payments.ts:92) |
| `mock` | `PAYMENT_GATEWAY=mock` | deterministic checkout that is paid on confirm, every response `mock: true`, `configured: false` in diagnostics; **no webhook is accepted** |
| live | `PAYMENT_GATEWAY=moyasar` with `MOYASAR_SECRET_KEY`, `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`, `PAYMENT_CALLBACK_URL` | the Moyasar adapter (`moyasarGateway`), reached only when every key is present |

The routes (`server/src/routes/payments.ts`): `POST /invoices/:id/checkout` (:326),
`POST /gateway-payments/:id/confirm` (:426), `GET /invoices/:id/gateway-payments` (:451),
`POST /credit-notes/:id/card-refund` (:490), `GET /gateway-payments/:id/refunds` (:704),
`POST /webhooks/payments/moyasar` (:759). Every one is behind `requirePermission(...)`; the three
money-moving routes (checkout :332, confirm :429, card refund :496) additionally refuse an impersonated session (`assertNotImpersonating`). The `main` line of this sentence counts four money-moving routes refusing an impersonated session; the three-route and four-route counts are both kept here and are not reconciled.

The invariants the code already keeps, and where:

| Invariant | Where it lives |
|---|---|
| A card number never reaches this API — hosted page, or a browser token | `createCheckout` in `payments.ts`; the route's `mode`/`token` body |
| The gateway is the source of truth — a webhook only says “go and look” | webhook handler re-reads with `fetchCheckout`, then `applyGatewayView` |
| Webhook authenticity over the raw bytes, before parsing | `captureRawBody` + `verifyWebhook` (HMAC-SHA256 or the provider's `secret_token` scheme) |
| Replay is recognised by event id | `webhook_events` unique `(provider, event_id)`, `drizzle/0065_integrations_h5.sql` |
| Capture happens once, however many callbacks race | `applyGatewayView` locks the `gateway_payments` row and moves `initiated` only |
| **Amount and currency are both checked** | `applyGatewayView`, the mismatch branch sets `unapplied` and posts nothing |
| Money the invoice cannot accept is not booked | `unapplied`, with the reason recorded and the provider payment id kept |
| A refund is reserved before the gateway is called | `gateway_refunds` row `processing` written first |
| A refund the gateway paid but the books could not record is never retried blind | the `processing` row keeps `provider_refund_ref` and is refused on replay with a pointer to reconcile |
| Money is integer halalas, posted through the same functions as the counter | `settleInvoice` (`server/src/modules/invoices/invoices.service.ts`) and `recordCreditNoteRefund` |
| Tenant isolation on every gateway row | RLS policies `p_tenant` / `r_branch` / `r_self`, `drizzle/0065` |

### 2.2 What is **not** there — read this before planning a live run

| # | Gap | Evidence | Consequence |
|---|---|---|---|
| E1 | **No screen drives a card payment.** Nothing under `app/src` calls `/invoices/:id/checkout`, `/gateway-payments/:id/confirm` or `/credit-notes/:id/card-refund` (searched for `gateway-payments`, `card-refund`, `payments/gateway`, `/checkout`; the only `checkout` matches are the workshop-tool register). | `app/src/**` | A live acceptance run today is an **API run by the operator**, not a click-through. Building the screen is a separate task. |
| E2 | **A customer cannot call checkout or confirm.** The `payments` module grants `v/c` to staff roles and nothing to `customer` (`packages/contract/src/rbac.ts:218`). | same | A hosted page opened by staff can be paid and is captured by the webhook, but the browser return to `PAYMENT_CALLBACK_URL` cannot call `confirm` as the customer. The webhook is what makes the flow work. Whether a customer-facing return screen exists is a product decision. |
| E3 | **No test/live distinction in our records.** `mock` is the only flag; a test-key transaction looks exactly like a live one in `gateway_payments`. | `gateway_payments.mock`; `presentGatewayPayment` | The evidence record must name the merchant account mode, and the provider dashboard is the only place that shows it. |
| E4 | **No consolidated reconciliation view.** Reconciliation is the five queries in §5 plus the existing read routes. | `server/src/routes/payments.ts` | The operator needs read access to the database (or a read replica) for the run. |
| E5 | **An `unapplied` capture cannot be refunded in the product.** `card-refund` needs an issued credit note with a refundable amount, which an invoice that was never paid by that capture does not have. | `card-refund` step A | Money in `unapplied` is refunded from the provider dashboard and recorded by hand; the row's `provider_payment_id` is what the operator needs. |
| E6 | The claim “Accept online payments via credit card and Mada” survives in a **design prototype** (`project/Integrations.dc.html:63`, status hardcoded `Connected`) and in the generated translation catalogue. The rendered reference table says `not_connected` (`app/src/data/generated/tables.ts`, `Mada / HyperPay`) and `drizzle/0108` refuses any other word. | both paths | Not a public route, so not a live claim — but it is an inconsistency in the honesty layer (MVP-16's artefact). Recorded here rather than edited, because it is outside this task's scope. |

## 3. Applicability: is the provider required for this pilot?

The signed scope does not exist on this tree. `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`
(SA-MVP-SCOPE-001) is **PROPOSED — PENDING OWNER APPROVAL**, and it says two things at once:

- payment is **in scope** (`BL-PRD-5.3-FINANCE`, line 52), and the gateway row reads “Moyasar adapter
  implemented; no live credentials” with the consequence “Live payment processing unavailable”
  (line 74);
- the provider substitution the PRD requires — **Stripe named in the PRD, Moyasar implemented** — is
  `PENDING` with the options `ACCEPT_SUBSTITUTION / RETAIN_ORIGINAL_PROVIDERS` (lines 170, 259).

So the applicable question is not “does the code work” (it does, up to the boundary) but **which of
two lawful routes the owner chooses**:

| Route | What it means | What is needed | State today |
|---|---|---|---|
| **A — provider required** | Online card acceptance on Moyasar for the pilot | merchant onboarding + live (or test) keys (EXT-004); an authorised operator to run §4; the owner's provider decision (D2); a screen to drive it (E1) or an explicit API-only decision; the legal/tax answers in §7 | **Not met.** No credentials, no operator evidence, no screen. |
| **B — owner-approved alternative** | Counter collection only: cash, bank transfer, or the workshop's **own** card terminal recorded as `Mada` with the terminal's reference. No online card promise anywhere. | the owner's recorded approval (D6); the tested operating procedure (below); customer-facing wording that matches it (§8) | **Available and tested, not approved.** The procedure is `POST /invoices/:id/payments` (`routes/invoices.ts:873`), pinned with the gateway unconfigured in `payment-acceptance-boundary.test.ts` test 1. |

Route B is the same shape as MVP-17's Phase-1-only path: a working mode, honestly described, waiting
for an owner signature. It is **not** a relabelling of Route A — the product genuinely does not
process a card in Route B, and the wording must say so.

## 4. The operator run (Route A)

**Preconditions, all of which must be true before the first request:**

1. The owner's decision D2 and D3 are recorded in §9 (provider, merchant account, environment, maximum
   amount per scenario).
2. `GET /diagnostics/integrations` reports `payments` **configured: true** with the state beginning
   `live: Moyasar`, and `GET /payments/gateway` returns `provider: 'moyasar'` with `mock: false`.
3. The operator holds `payments:c` (and `invoices:e` for refunds) — front desk, advisor, accountant,
   manager or owner — and is **not** impersonating.
4. A reviewable invoice exists in the pilot organisation. Use a dedicated customer ("Acceptance run")
   so the money is separable, and a small amount the owner authorised.
5. The reviewer named in D4 is available to co-sign the evidence table.

**Scenarios.** Every scenario names the fixture test that proves our half. A live result of “could not
produce” is recorded as not produced — never as passed.

| # | Scenario | Operator steps | Expected | Fixture proof |
|---|---|---|---|---|
| A1 | Configuration is live and value-free | `GET /diagnostics/integrations`; `GET /payments/gateway` | payments configured true, `mock: false`, currency SAR; no secret in either response | `payments-gateway.test.ts` “reports the payment gateway…” |
| A2 | Hosted checkout accepted | `POST /invoices/:id/checkout {mode:'hosted'}`; open `redirectUrl`; pay | 201 with a provider checkout URL; after paying, `GET /invoices/:id/gateway-payments` shows `paid`; invoice `paid`; a receipt and `Dr cash / Cr receivables` exist | `payments-gateway.test.ts` “captures once on a signed webhook…” |
| A3 | Token / 3-D Secure | `POST …/checkout {mode:'token', token}` with a token the provider's browser SDK returned | 201; a 3-D Secure URL when a challenge is required; capture on confirm or webhook | `payments-gateway.test.ts` “charges the browser token…” |
| A4 | Authenticity | send the webhook body unsigned, then signed with a wrong secret | 401 both times; no `webhook_events` row for either event id; nothing posted | “rejects a webhook with a missing or wrong signature…” |
| A5 | Replay | redeliver the **same** event id of an accepted payment | `duplicate: true`; one `payments` row; one journal entry; balance unchanged | “captures once on a signed webhook…” (redelivery) |
| A6 | Amount mismatch | a checkout for X where the provider reports Y (only if the merchant account lets the operator produce it) | outcome `unapplied`; no `payments` row; no posting; the reason recorded; provider payment id kept | “records a declined card as failed and an amount mismatch as unapplied…” |
| A7 | Currency mismatch | as A6, same amount, different currency | `unapplied`; reason names both currencies; nothing posted | `payment-acceptance-boundary.test.ts` “same-amount wrong-currency capture…” |
| A8 | Decline | a declined card (only if the merchant account supplies test cards; **the operator does not invent card numbers**) | outcome `failed`; invoice untouched; nothing posted | “records a declined card as failed…” |
| A9 | Refund | issue a credit note on the paid invoice; `POST /credit-notes/:id/card-refund` with an `Idempotency-Key` | 201; `gatewayRefund.status = refunded`; credit-note refund recorded; `Dr 2300 / Cr cash`; provider dashboard shows the refund | “refunds the card, then records the credit-note refund…” |
| A10 | Refund replay | repeat A9 with the same key and body | identical response; the provider is **not** called again; one `credit_note_refund` row | “leaves a refused refund retryable… never pays it twice” |
| A11 | Over-refund | request more than remains on the card payment or the note | 422; no provider call; balances unchanged | same test (the `tooMuch` / `fresh` assertions) |
| A12 | Reconciliation | §5, over the run's organisation and window | every query returns zero; ledger and provider dashboard agree | `payment-acceptance-boundary.test.ts` “shows no drift after a capture and a partial card refund” |
| A13 | Unconfigured stays explicit | on a deployment without the keys: `GET /payments/gateway`, then checkout | 503 `external_dependency_unavailable` naming the keys; no `gateway_payments` row | `payments-gateway.test.ts` “refuses checkout with 503…” |

A3 is **not executable from the product today** (E1/E2): the browser token needs a screen that does not
exist. Record it as not produced unless the owner authorises an API-only run with a token obtained from
the provider's own SDK.

## 5. Reconciliation procedure

Run against the pilot organisation (`:org`) and the run's own window (`:since`, UTC, the moment the
first scenario started). Each query must return **0**; each returns rows when there is money to chase.
These are the five queries executed in `server/tests/payment-acceptance-boundary.test.ts`.

```sql
-- 1. Captured at the gateway but not linked to a recorded payment.
select count(*)::int as n
from gateway_payments gp
where gp.org_id = :org and gp.created_at >= :since and gp.deleted_at is null
  and gp.status = 'paid'
  and (gp.payment_id is null
       or not exists (select 1 from payments p where p.id = gp.payment_id));

-- 2. A recorded payment whose amount differs from what the gateway took.
select count(*)::int as n
from gateway_payments gp
join payments p on p.id = gp.payment_id
where gp.org_id = :org and gp.created_at >= :since and gp.deleted_at is null
  and gp.status = 'paid' and p.amount_halalas <> gp.amount_halalas;

-- 3. The refunded total on the checkout differs from its refund ledger.
select count(*)::int as n
from gateway_payments gp
where gp.org_id = :org and gp.created_at >= :since and gp.deleted_at is null
  and gp.refunded_halalas <> coalesce((
    select sum(r.amount_halalas) from gateway_refunds r
    where r.gateway_payment_id = gp.id and r.status = 'refunded' and r.deleted_at is null
  ), 0);

-- 4. Refunds still waiting on a person (processing or failed).
select count(*)::int as n
from gateway_refunds
where org_id = :org and created_at >= :since and deleted_at is null and status <> 'refunded';

-- 5. Money the gateway took that the books could not accept.
select count(*)::int as n, coalesce(sum(amount_halalas), 0)::bigint as halalas
from gateway_payments
where org_id = :org and created_at >= :since and deleted_at is null and status = 'unapplied';
```

Then the two readings that are not SQL: the invoice's `payments` total must equal the sum of the
captured gateway payments for it, and the provider dashboard's settled and refunded totals must equal
`gateway_payments.amount_halalas` and `refunded_halalas` for the same window. A query that returns a
non-zero count is not a failure of the run — it is a finding to record with the row ids and resolve
before the evidence is signed.

## 6. Evidence record

One row per scenario, filled by the operator and co-signed by the reviewer. Blank until a real run
happens; an agent must not fill it in.

| Scenario | UTC time | Environment + merchant mode (test/live) | Invoice code | `gateway_payments.id` | Provider ref | Amount (halalas) | Currency | HTTP status / outcome | Dashboard screenshot ref | Operator | Reviewer |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A2 |  |  |  |  |  |  |  |  |  |  |  |
| A4 |  |  |  |  |  |  |  |  |  |  |  |
| A5 |  |  |  |  |  |  |  |  |  |  |  |
| A6 |  |  |  |  |  |  |  |  |  |  |  |
| A7 |  |  |  |  |  |  |  |  |  |  |  |
| A9 |  |  |  |  |  |  |  |  |  |  |  |
| A10 |  |  |  |  |  |  |  |  |  |  |  |
| A11 |  |  |  |  |  |  |  |  |  |  |  |
| A12 |  |  |  |  |  |  |  |  |  |  |  |

**Redaction rules.** Never capture: `MOYASAR_SECRET_KEY`, `MOYASAR_WEBHOOK_SECRET`, the Authorization
header, or a customer's card data (which never reaches us anyway). The publishable key and provider
references are not secrets but are truncated in screenshots anyway. Customer names in the run are the
dedicated “Acceptance run” customer, not a real one.

## 7. Legal, tax and consumer questions (counsel / tax adviser)

1. **Provider and licence.** Moyasar is a payment service provider licensed by SAMA. Does the pilot's
   merchant contract permit the transaction types in §4 (hosted and tokenised, partial refunds), and
   is the contracting entity the operator's or the owner's?
2. **Provider substitution.** The PRD named Stripe; the implementation is Moyasar. The owner must
   decide D2 before any public wording names a provider (`VERIFIED_CLAIMS.md` C-10 forbids any
   certification badge, including PCI DSS).
3. **Refund and cancellation timing.** What must the customer be told, and within what period must a
   card refund be initiated after an issued credit note? The code records the refund and posts it;
   the obligation is not a number the code may invent.
4. **Chargebacks and liability.** Who bears a chargeback — the workshop, the platform, or the
   provider? The `gateway_payments` row is the evidence of what we captured; nothing in the product
   models a chargeback today.
5. **VAT on gateway fees.** The provider's fee is a cost of the workshop, not a line on the customer's
   invoice. Confirm the treatment before a fee report is built; no invoice field was added for it.
6. **Record retention.** The gateway rows and the webhook log are financial records; their retention
   follows the invoice record (G-06/ZATCA and G-07/PDPL), not a new clock.

## 8. What may be said, in each state

| State | English | Arabic | May not say |
|---|---|---|---|
| Unconfigured (today) | “Card payment is not enabled in this environment. Pay at the counter by cash or bank transfer.” | «الدفع بالبطاقة غير مُفعّل في هذه البيئة. ادفع في الاستقبال نقدًا أو بالتحويل البنكي.» | “Pay online”, card-network logos, “secure payment” |
| Route B approved | “Pay at the counter by cash, bank transfer, or by card on the workshop's own terminal.” | «ادفع في الاستقبال نقدًا أو بالتحويل البنكي أو بالبطاقة عبر جهاز الورشة.» | anything implying SALIS AUTO processes the card |
| Route A live, evidence accepted | “Pay online by card through Moyasar.” | «ادفع عبر الإنترنت بالبطاقة من خلال Moyasar.» | “PCI DSS certified”, “guaranteed”, “we never see your card” as a security claim |
| Mock (internal only) | never shown to a customer | — | any public statement |

The rendered integration table already says `not_connected` for card acquiring
(`app/src/data/generated/tables.ts`, `Mada / HyperPay`), and `drizzle/0108_integration_center.sql`
refuses any other word for that column. E6 is the one stale prototype.

## 9. Owner decision record (blank — an agent must not fill it)

| # | Decision | Owner | Date | Reference |
|---|---|---|---|---|
| D1 | Is online card acceptance required for this pilot? (yes → D2–D5; no → D6) |  |  |  |
| D2 | Approve Moyasar as the provider, or retain the PRD's provider |  |  |  |
| D3 | Authorise the merchant account, environment (test/live) and the maximum amount per scenario |  |  |  |
| D4 | Name the authorised operator(s) and the evidence reviewer |  |  |  |
| D5 | Approve the public wording for card acceptance |  |  |  |
| D6 | If not required: approve the counter-only alternative and its wording (§3 Route B, §8) |  |  |  |
| D7 | Counsel/tax answers recorded (§7) with a document reference |  |  |  |

## 10. Open questions by owner

**Owner.** D1–D6 above. Until D1 is answered, “payment acceptance is complete” is not a statement this
project can make — the code is ready up to the boundary and the money path is not activated.

**Counsel / tax adviser.** The six questions in §7, in particular refund timing and chargeback
liability.

**Operator.** Which merchant account and mode; whether the account can produce an amount-mismatch, a
currency-mismatch and a decline on demand (A6–A8); who reviews, and where the redacted screenshots are
stored.

**Engineering (next tasks, not this one).** E1 a screen that opens a checkout and handles the return;
E2 the customer-facing return/permission decision; E3 a visible test/live marker on gateway rows;
E4 a consolidated reconciliation read; E5 an in-product path to refund an `unapplied` capture.

## 11. Cross-references

- `docs/17_API_INTEGRATION/PROVIDERS.md` §3 — the adapter's mechanics and the seven go-live steps.
- `docs/gov-access/REGISTER.md` **G-16** — the register row for card acquiring, and the dated MVP-18
  note recording where our code stops.
- `server/tests/payments-gateway.test.ts` — the live-adapter contract against the local Moyasar mock.
- `server/tests/payment-acceptance-boundary.test.ts` — the four acceptance facts this task added.
- `project-control/completion/evidence/MVP-18.md` — the outcome, commands and what remains.
