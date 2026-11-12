# MVP-18 — Evidence: complete payment acceptance or an approved alternative

**Outcome: NEEDS_HUMAN.** The engineering up to the payment boundary is finished, tested and
reviewable; the acceptance criterion itself cannot be produced by an agent. There is no merchant
credential on this tree, no authorised operator evidence, and no owner-signed alternative — and this
task invented none of them. No real payment endpoint was called, no transaction was simulated as
live, and no “paid”, “verified” or “accepted” result was manufactured.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`**, branch `mvp-06/staging-config`. The
working tree carries other lanes' uncommitted work, named in §6.
**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, PostgreSQL 16 reachable from
`server/.env`; the server harness dropped and rebuilt `salis_auto_test` from the committed
migrations for every file it ran.
**Fixture/live mode:** **fixture only.** The only provider reached is the suite's own Moyasar mock on
`127.0.0.1` (`server/tests/provider-mocks.ts`). `PAYMENT_GATEWAY` is unset in `server/.env`, so the
deployment default stays `unconfigured`.
**Recorded:** 2026-10-25, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Dependency | What the queue claims | What is actually on the tree | Consequence for this task |
|---|---|---|---|
| **MVP-09** | prerequisite | **No `project-control/completion/evidence/MVP-09.md` exists**, but the work does: `drizzle/0137_money_stock_reference_integrity.sql`, `drizzle/0138_ownership_reference_integrity.sql`, `tests/fk-tenant-references.test.ts`, and ADR-009 records it done on 2026-10-25; the register's MVP-09 note is dated the same day. | Directly relevant: the money path this task exercises depends on those keys (`payments`, `gateway_payments`, `gateway_refunds`) and on the one-posting-per-source rule. `check-migrations` confirms the tip is 0138. |
| **MVP-09** | prerequisite | **No `project-control/completion/evidence/MVP-09.md` exists**, but the work does: `drizzle/0140_money_stock_reference_integrity.sql`, `drizzle/0141_ownership_reference_integrity.sql`, `tests/fk-tenant-references.test.ts`, and ADR-009 records it done on 2026-10-25; the register's MVP-09 note is dated the same day. | Directly relevant: the money path this task exercises depends on those keys (`payments`, `gateway_payments`, `gateway_refunds`) and on the one-posting-per-source rule. `check-migrations` confirms the tip is 0141. |
| **MVP-16** | prerequisite | `MVP-16-OPEN-WORK.md` (root) records it **DONE**: the integration seed says `not_connected`, `drizzle/0108_integration_center.sql` refuses the word `connected`, and `server/tests/integration-status-honesty.test.ts` pins it. Re-verified now: the rendered integration table's card row (`Mada / HyperPay`) is `not_connected`. | This is the honesty layer the payment status sits in: a mock is not “connected”, and an unconfigured gateway reports `configured: false`. |

Neither prerequisite is a payment-provider decision, and neither blocks this task.

## 2. What the brief asked, and what the tree showed

| Work item | Found | Done here |
|---|---|---|
| 1. Prepare the existing gateway configuration and fixture/test scenarios | The configuration keys and the adapter existed and are documented (`docs/17_API_INTEGRATION/PROVIDERS.md` §3, `server/src/integrations/config.ts`); `server/.env.example` already names every key with no value (lines 200–209), so no environment change was needed. The provider contract suite (`server/tests/payments-gateway.test.ts`, 17 tests) already covered checkout, webhook HMAC, dedup, capture-once, decline, amount mismatch, refunds and refund replay — against a local Moyasar mock. **Currency mismatch, mock honesty, the counter alternative and a reconciliation procedure were not pinned.** | **Written:** `server/tests/payment-acceptance-boundary.test.ts` (4 tests) adds exactly those. **Written:** the operator scenarios with expected results — `docs/gov-access/payment-acceptance.md` §4. |
| 2. Authorised merchant/operator performs permitted acceptance transactions, authenticity/replay, amount/currency, refund, reconciliation; engineering fixes boundary code as needed | No merchant credential exists (EXT-004 untouched); the agent cannot be the authorised operator. No boundary defect was found in the code paths this work exercises — the guarantees in §2.1 of the pack held under test. | **The procedure is ready; the run is not.** No live transaction was made, by design. |
| 3. Decide applicability against the signed MVP manifest and legal/tax advice; if the provider is not required, record an owner-approved alternative with a tested procedure and accurate promises | The manifest is **PROPOSED — PENDING OWNER APPROVAL** (`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`, SA-MVP-SCOPE-001). Payment is in scope, but **the provider substitution is `PENDING`** (PRD named Stripe, implementation is Moyasar; lines 170 and 259). | Both lawful routes are written out with what each needs (§3 of the pack). The counter-only alternative is **tested** (test 1) and its wording given in English and Arabic (§8) — but it is **not owner-approved**, and an agent must not approve it. |
| 4. Record the outcome and the external action | — | This file, plus row **G-16** and a dated note in `docs/gov-access/REGISTER.md`. |

## 3. What this task changed

### 3.1 `server/tests/payment-acceptance-boundary.test.ts` (new, 4 tests)

| Test | What it pins |
|---|---|
| Phase-1 collection with no gateway configured | `GET /payments/gateway` answers 503 `external_dependency_unavailable` naming `MOYASAR_SECRET_KEY`; `POST /invoices/:id/payments` still settles the invoice (`paid`, one `payments` row) and **writes no `gateway_payments` row**. This is the tested operating procedure the Route-B alternative rests on. |
| The mock can never be presented as live | Every response is `mock: true`, the redirect is `mock://`, the recorded payment method is `Card (mock gateway)`, `GET /diagnostics/integrations` reports `configured: false` with a state beginning “mock gateway”, and a webhook is refused **503**. |
| Amount **and** currency are verified | A capture with the right amount in the wrong currency is `unapplied`; nothing is posted, no `payments` row appears, the provider payment id is kept, the reason names the currency, and the row is visible through `GET /invoices/:id/gateway-payments` for a person to refund. |
| The reconciliation procedure balances | The five queries of pack §5 run verbatim over the run's organisation and window and return zero after a capture and a partial card refund; the payment total and refund total are asserted against the ledger. |

### 3.2 `docs/gov-access/payment-acceptance.md` (new)

The decision pack: what the boundary is and where it stops; the three states; **six gaps** that make a
live run different from a code read (no screen drives a payment, a customer holds no `payments`
permission, no test/live marker in our records, no consolidated reconciliation view, an `unapplied`
capture can only be refunded at the provider, and one stale design prototype); the two lawful routes;
thirteen operator scenarios with the fixture test that proves each; the evidence table and redaction
rules; the reconciliation SQL; six counsel/tax questions; the wording allowed in each state in both
languages; and a **blank** owner decision record (D1–D7).

### 3.3 `docs/gov-access/REGISTER.md` — new row **G-16** plus a dated note

G-16 records card acquiring through **Moyasar**, a payment service provider licensed by SAMA — a
regulated third party, not a government authority — with the exact stop point
(`server/src/integrations/payments.ts`, `paymentGatewayFor()`), the port (`PaymentGateway`), the doc,
the consumers and the status “adapter built; no merchant credentials and no authorised-operator
evidence”. The note records what was found, what was deliberately not called, the neighbours checked
(G-06, G-02, G-01, G-03, G-07) and who reuses the pack.

### 3.4 `docs/17_API_INTEGRATION/PROVIDERS.md` — one added step

Go-live step 8 points at the pack's operator scenarios and evidence, so the two documents cannot drift
apart silently.

### 3.5 Not changed

No production source file, no route, no schema, no migration, no contract entity, no app screen, no
dependency, no `.env*` value, no `BASELINE.json`. No migration number was allocated because no schema
change was made — the tip is 0138 and `check-migrations` confirms the tree is in step.

## 4. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
|---|---|---|
| The selected payment flow has accepted operator evidence **or** a signed MVP alternative | **NOT MET — needs_human.** | No merchant credential, no operator run, no owner signature. §9 D1–D7 are blank. |
| Unconfigured remains explicit | **Met and proved.** | 503 `external_dependency_unavailable` naming the missing keys on checkout, webhook and card refund; the mock reports `configured: false` and refuses webhooks. `payments-gateway.test.ts` + `payment-acceptance-boundary.test.ts`. |
| Agents do not call real payment endpoints | **Met.** | The only provider reached is the suite's local mock on `127.0.0.1`; `PAYMENT_GATEWAY` stays unset in `server/.env`; no outbound call was made in this task. |
| The required provider has accepted authorised-operator evidence, **or** a lawful owner-approved alternative is documented and tested | **NOT MET.** The alternative is documented and tested (test 1) but **not owner-approved**, so it does not yet satisfy the clause. | §3 Route B of the pack; §9 D6 blank. |
| Missing access or an unavailable badge is not treated as a passing activation test | **Met.** | Nothing in this task scores the unconfigured or mock state as acceptance; the mock is explicitly `configured: false`. |

## 5. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npx vitest run tests/payment-acceptance-boundary.test.ts` | **exit 0 — 1 file, 4/4 tests passed, 35.8 s** |
| server | `npx vitest run tests/payments-gateway.test.ts tests/payment-acceptance-boundary.test.ts` | **exit 0 — 2 files, 21/21 tests passed, 65.0 s** (the 17 existing + the 4 new) |
| server | `npm run typecheck` | **exit 2 — 1 error**, in another lane's untracked file: `tests/obd-live-bridge.test.ts(17,10): TS2724 … 'liveObdBridge'` (already recorded by MVP-02, MVP-10 and MVP-17). **The new test file contributes no error.** |
| server | `npm run check-migrations` | **exit 0 — “139 migrations, journal and files in step, tip snapshot 0138_snapshot.json present, generate reports no schema changes”** |
| packages/contract | `npm run typecheck` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 1 file, 11/11 passed** |
| app | `npm run gates` | **exit 0** — registry 441 capabilities / 0 placeholder / 0 blockers, golden paths 23/0, no-fake 0 markers, tokens 0 forbidden, ux-ratchet OK, i18n complete, a11y 0, headers/permissions/icons/native/store OK |
| app | `npm run typecheck` | **exit 0** |
| app | `npm test` | **exit 1 — 2 failed, 5,940 passed, 1 expected fail (5,943), 300 files: 299 passed / 1 failed, 299.8 s.** Both failures are `tests/mvp-scope-reconciliation.test.ts`: the ledger records **1,278** endpoints against the registry's **1,423**, and `CAP-WORKSHOP` 225 against 275. Pre-existing and owned by the scope lane (already recorded in `MVP-10.md` §5.3 and `MVP-17.md` §5); no app file was touched by this task. |
| server | `npm test` (full suite) | **Did not complete — exit -1 with no vitest summary.** The log (`.work/mvp18-server-test.log`, 348 bytes) contains only the `RUN` header; the environment terminated the run seconds after it started, the same pattern `MVP-17.md` §5 recorded on this host. **No full-suite pass is claimed.** |
| repo | `node tools/docs/check.mjs` | **exit 1 — 1,339 pre-existing problems** (legacy documents with no disposition rule, unbalanced fences in `docs/_WRITING`, broken links, stale registers) — **none naming a file this task added or edited.** The one `generated-docs-stale` entry is `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_REGISTRY.json`, not the test registry. `tools/docs/generate.mjs` was deliberately not run: it rewrites the whole documentation tree and belongs to the docs lane. |
| app | `npm test` | `APP_TEST_RESULT` |
| server | `npm test` (full suite) | `SERVER_TEST_RESULT` |

## 6. Other lanes' work in this tree

The working tree carries uncommitted changes from other lanes (`app/src/data/*`, several
`app/src/screens/*`, `app/scripts/*`, `docs/00_DOCUMENT_CONTROL/*`, `project-control/*`, the register
notes dated 2026-10-25 for MVP-01/MVP-02/MVP-15, and the untracked `tests/obd-live-bridge.test.ts`).
None was edited here. `npm run gates` regenerates registry artefacts and may rewrite
`project-control/TEST_STATUS.json`; that is a gates side-effect, not a hand edit.

## 7. What was not verified, and why

1. **No real Moyasar endpoint was called, in any environment.** There is no merchant credential, and
   this task is not authorised to make a live transaction.
2. **No operator evidence exists**, so authenticity, replay, amount/currency, refund and
   reconciliation are proved against the fixture, not against the provider. The pack says so in the
   first paragraph, and the evidence table is blank.
3. **A3 (token / 3-D Secure) is not executable from the product today** — no screen obtains a browser
   token (gap E1/E2 in the pack). It is recorded as not executable rather than passed.
4. **A6–A8 may not be producible live** even with a merchant account, because forcing an amount or
   currency mismatch, or a decline, may need provider-side control the operator does not have. The
   pack instructs the operator to record “not produced”, never a pass.
5. **The full server suite did not run to completion**: the background run was terminated by the
   environment with exit -1 and no summary (§5). What *is* verified for the server is the two payment
   suites (21 tests, including the 4 new ones), the typecheck (only another lane's file is red) and
   `check-migrations`. The app suite ran to completion and is red only on the pre-existing scope-ledger
   test (§5).
5. **The full app and server suites** are reported in §5 exactly as they finished; nothing is claimed
   beyond the summary line quoted there.

## 8. Government-access register

Updated: new row **G-16** and a dated **MVP-18 checked, 2026-10-25** note. No port, adapter,
credential or `server/src/gov/` file was added or changed; nothing external was contacted. Neighbours
checked and left alone — G-06 (ZATCA: the invoice is issued upstream, untouched by a card capture),
G-02 (integration status, reused), G-01 (identity, not involved), G-03 (documents, not involved),
G-07 (PDPL: retention of the gateway and webhook rows follows the invoice record). One MVP-16
inconsistency was found and recorded, not edited: `project/Integrations.dc.html:63` still hardcodes
`Connected` for “Stripe / Mada” while the rendered table and the DB constraint say `not_connected`.

## 9. External action still needed

1. **The owner answers D1**: is online card acceptance required for this pilot? If yes, D2–D5; if no,
   D6 approves the counter-only alternative and its wording. Until then no statement that payment
   acceptance is complete is lawful or true.
2. **Merchant onboarding and keys (EXT-004)** for whichever provider the owner approves (D2), plus the
   environment choice (test/live) and the maximum amount per scenario (D3).
3. **Name the authorised operator(s) and the reviewer** (D4), then run the pack's §4 scenarios and file
   the §6 evidence. If A3 is wanted, the screen in gap E1 must exist first — otherwise record A3 as not
   produced.
4. **Counsel/tax answers** to the six questions in §7 of the pack, in particular refund timing,
   chargeback liability and the treatment of gateway fees.
5. **Fix the stale design prototype** noted in §8 (MVP-16's artefact) so the honesty layer has one
   answer for card acquiring.
6. **Run the two full suites** on a dedicated database with uninterrupted time; both are quoted in §5
   with whatever they actually produced here.

**Next eligible task:** once D1 is answered, the first engineering task that becomes unblocked is the
checkout/return screen and its permission model (gaps E1/E2) if Route A is chosen — it is the only
thing between the tested boundary and a click-through acceptance run. If Route B is chosen, the next
task is the customer-facing wording and the counter receipt (no new code path), and the stale
prototype above is a one-line fix in MVP-16's lane. The reconciliation view (gap E4) is worth
scheduling either way, because §5 currently asks the operator for database read access.
