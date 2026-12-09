# Sprint 7 — GP-MVP-03 supplier network, and finance and inventory integrity

**Last reviewed:** 2026-12-09
**Branch:** `claude/affectionate-clarke-2xajhj`
**Scope:** Sprint 7 of `SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`. The sprint covers the garage-to-supplier journey (GP-MVP-03, steps SUP-01..SUP-11 in `MVP_JOURNEY_MANIFEST.md`) through the real API and database, and checks that the ledger and stock balance afterwards. It also proves that a second tenant sees none of it. Gaps the walk exposed are fixed; the gaps that remain are recorded below.

## What "certified" means here

The journey runs in the Playwright **live lane** (`app/e2e/live/`, project `live`). The Fastify API runs against Postgres 16 as the non-owner `salis_app` role, so FORCE RLS applies. Each step is taken on the screen of the role that owns it wherever a live screen exists. After every write, the server is read back. A step that has no live screen goes through the API and says so in the table.

Before this sprint, the API-only script `server/scripts/mvp13-supplier-journey.ts` was the GP-MVP-03 evidence. It now passes again, ledger reconciliation included (see the commands table).

The runs recorded below used a **local live stack**: a fresh database migrated to 0179 and seeded, with the API on `127.0.0.1:3101`. In CI the spec runs in the "Live API end-to-end" job. **No staging or production environment was used, and none is claimed.**

## GP-MVP-03 — garage to supplier, request to paid bill

Spec: `app/e2e/live/gp-mvp-03-supplier.spec.ts` (one test, ~16 s).

| Step | Screen and role | Server read-back |
| --- | --- | --- |
| SUP-01 supplier on the network | (API, seed) the Al Jazira supplier and its `supplier`-role login; network member created | supplier and member rows |
| SUP-02 request for quotation | `/parts-network/send-request`, parts manager: one line, "Confirm request" → "Parts request recorded" | request found by code, direction `outgoing`, quantity 4 |
| SUP-03 quotation | **API**, supplier login: quotation against the request; the supplier's own accept is refused 403 | quotation row linked to the request |
| SUP-04 accept and order | `/parts-quotes/:code`, procurement: choose the quotation → "Accept & Order" → "Order placed" | quotation `accepted`; a network order carries `quotationId` and `requestId` |
| SUP-05 purchase order raised | **API**, procurement (the PO form is walked in `e2e-live/supplier-journey.spec.ts`) | PO `draft` |
| SUP-06 approval | `/purchase-order`, manager: "Approve" → "Purchase order approved" | PO `approved`, `approvedBy` ≠ `submittedBy` |
| SUP-08 goods receipt | `/goods-receipt/:po`, parts: "Confirm receipt and update stock" → "Receipt recorded" | `receivedQty` = ordered, PO `received` |
| SUP-09 inventory movement | — | stock on hand rises by exactly the quantity; exactly one movement, `ref` = the PO code, type `in`, delta = quantity |
| SUP-10 supplier bill | `/accounts-payable`, accountant: "New bill" linked to the PO → "Bill recorded"; the accountant's own post is refused 403 (separation of duties); the owner posts on the same screen → "Bill posted" | bill `draft` with `purchaseOrderId`, then `posted` |
| SUP-11 payment | `/accounts-payable`, accountant: "Record payment" → "Payment recorded" | bill `paid`, balance 0, paid = net + VAT |

### Two-tenant proof (buyer and seller)

The spec registers a separate supplier-kind organization through `/auth/register` (`organizationKind: 'supplier'`) and signs in as it.

- Reads of the garage's PO, bill, part, request and quotation by ID return **404**, not 403, so the IDs do not leak their existence.
- A stock movement posted against the garage's part returns **404**, and nothing is booked.
- The seller's own lists return 200 and contain none of the garage's IDs.
- In the seller's browser, `/purchase-order` shows "No purchase orders yet" and no garage PO code; `/accounts-payable` shows no garage bill code.
- The reverse holds too: a request the seller creates returns 404 to the garage.

### Ledger and stock integrity

`mvp13-supplier-journey.ts` walks the same path through the API and then reconciles the database directly:

- AP control (2000) nets to zero once the bill is paid.
- Inventory, input VAT and cash postings equal the bill's net, VAT and gross.
- Every journal balances.
- Stock on hand equals the sum of the movements. No movement exists without its source document.

97 of 97 checks pass. The sprint's blockers are an unbalanced ledger, an orphan stock movement and a missing provider mode; none was found.

### Customer invoice, payment, refund, VAT/ZATCA mock

These sit on the customer side of the ledger. The customer invoice and payment were walked live in Sprint 6 (GP-MVP-01 REG-07). This sprint reran their server suites:

- invoice payment flow and moves;
- credit notes, which are the refund path, and their rules;
- the ZATCA tax-mode boundary: with `ZATCA_MODE=off`, every onboarding route answers 503, no submission row is written and no clearance is claimed;
- the QR builder;
- the payment acceptance boundary, idempotency and gateway: an unconfigured online-payment provider refuses with 503 and fakes no settlement.

All pass (commands table). **No ZATCA, Fatoora or payment endpoint was called.** The ZATCA "mock" here is the mode-off boundary, not a simulated clearance.

## Gaps the walk found, and fixed

| Gap | Fix |
| --- | --- |
| Accounts Payable gated every bill action on `accounting:e`. The owner (`vax`, who approves) never saw "Post". The manager (`vx`) and anyone paying through `payments:c` never saw "Record payment". | `app/src/screens/accounting/AccountsPayable.tsx` now gates each action on the same grant the server checks: create `accounting:c`, post `accounting:a`, pay `payments:c`, void `accounting:e` or `accounting:a`. Tests in `app/tests/component/accounts-payable.test.tsx`, both failing before the fix: the owner is offered Post, and the manager sees payment but not Post. |
| The procurement panel read purchase orders oldest first (the collection's default). Past 200 orders, a new draft never reached the approval and receiving panel. | `listPurchaseOrders` in `app/src/screens/network/procurement/transport.ts` asks for `createdAt:desc`; pinned by `app/tests/procurement-transport-order.test.ts`. |
| `mvp13-supplier-journey.ts` still expected the parts role to be refused at receiving, but the `receiving` module (2026-11-29) grants it. | The boundary now uses the accountant, who holds neither `procurement:e` nor `receiving:e`. The check keeps its meaning: a role without the grant cannot book stock. |

## Gaps that remain (not fixed this sprint)

1. **The parts network is single-tenant.** The supplier trading with the garage is a login *inside* the garage's organization (`supplier` role, `r_external` scope). A separately registered supplier organization is fully isolated, as the proof above shows, and so cannot trade with the garage at all. Cross-organization trading is an architecture decision for the owner: shared network tables, or an explicit buyer-seller link with its own RLS. It was not built here.
2. **SUP-03 has no live screen for the supplier's quotation.** `supplierPartnerApi` refuses in live mode, and the incoming list shows only `direction: 'incoming'` requests.
3. **SUP-07 delivery advice**: `/supplier-partner/delivery` refuses in live mode. The garage side's "Mark Shipped" on `/parts-network/orders` does exist.
4. **No `sent` purchase-order status.** Nothing moves a PO to `sent`, on the server or in the UI; receiving accepts `approved`.
5. **Accepting a quotation creates a parts-network order, not a procurement PO.** The two flows are not connected. The spec raises the PO separately.
6. **CI does not run `mvp13-supplier-journey.ts`.** Ledger reconciliation is evidenced locally only. The live spec checks stock and bill totals, not journals.
7. **RB-11 in `release-gates.mjs` fails** on six `ON DELETE CASCADE` foreign keys that predate this sprint.
8. **Release gates need the full server suite run with the database env** (about 1.5 h) to decide 7 of the gates. That full run was not repeated this sprint; the relevant suites were.

## Commands and results

Recorded on 2026-12-09.

| Command | Result |
| --- | --- |
| `npx vitest run parts-network supplier-bills inventory finance` (server, local Postgres `salis_test`) | 355 passed |
| `npx vitest run credit-note invoice-payment-flow invoice-moves zatca-tax-mode-boundary zatca-qr refund` (server) | 7 files, 89 passed |
| `npx vitest run payment-acceptance-boundary payment-idempotency payments-gateway` (server) | 38 passed |
| `npm run typecheck` (server) | clean |
| `npm run typecheck && npm test` (packages/contract) | clean; 277 passed |
| `mvp13-supplier-journey.ts` against the local live stack | 97 of 97, reconciliation included |
| live lane: `gp-mvp-03-supplier.spec.ts` | 1 passed |
| `npm run gates && npm run typecheck && npm test` (app) | gates exit 0; typecheck clean; 592 files, 8322 passed |
| `node project-control/release-gates.mjs` | ran without the database env: the DB-backed gates are undecided and RB-11 fails as above. The regenerated `RELEASE_GATES.json` was not kept |
| `node tools/docs/generate.mjs` / `check.mjs` | PASSED |
