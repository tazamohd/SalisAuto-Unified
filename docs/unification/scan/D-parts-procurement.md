# Agent D — Spare parts, warehouse and procurement scan

Read-only scan. Two lines of code exist for this domain and they do **not** agree:

- **Root line** (`app/`, `server/`, `packages/contract/`) — origin *SlClNe main*, per root `README.md`. Integer-halalas money, RLS multi-tenancy, `SELECT … FOR UPDATE` on every stock write, mandatory `Idempotency-Key`, audit row per mutation. Narrow: no goods-receipt note, no supplier invoice, no 3-way match, no supplier balance/payment, no barcode, no job-card→stock link.
- **Legacy GMS line** (`legacy/salis-gms/`) — origin *SALIS-GMS clean-source*. Much broader surface (deliveries, supplier portal, auto-reorder, barcode UI, pricing history) but decimal-as-string money computed in JS floats, client-sent PO totals, and a receiving step that is a schema column nobody writes.

Where both exist, they are **DUPLICATE** or **CONFLICTING**, never merged.

Scope note: `packages/contract/src/rules/*` is cited because the root server's quantity and money invariants live there; it is the enforcement source for `server/src`.

---

## 1a. Loop: procure-to-stock

| Step | UI path | API route | DB table(s) | Test evidence | STATUS | Evidence |
|---|---|---|---|---|---|---|
| Catalogue (parts master) | `app/src/screens/inventory/InventoryScreen.tsx`, `…/PartsTable.tsx`, `…/AddPartModal.tsx` | `GET/POST/PATCH /inventory` (generic collection, `registry.ts:390` `parts`) | `parts` | `server/tests/collections.test.ts`, `server/tests/writes.test.ts` | VERIFIED | `server/src/registry.ts:388-410` presents `stock/reorder/reserved/available` |
| Catalogue (GMS duplicate) | `legacy/salis-gms/client/src/pages/SpareParts.tsx`, `InventoryManagement.tsx` | `/api/spare-parts`, `/api/spare-part-inventories` | `spare_parts`, `spare_part_inventories` | `legacy/salis-gms/server/__tests__/inventory.test.ts` | DUPLICATE | Two incompatible part models: `parts` (org/branch, halalas) vs `spare_parts` + per-garage `spare_part_inventories` (decimal). `shared/schema.ts:555`, `:587` |
| Low-stock detection | `app/src/screens/parts/AutomatedReordering.tsx` (static mock, `live=0`) | none in root server | — | none | SCAFFOLDED | `reorder_level` column exists (`server/src/db/schema.ts:421`) and is presented, but no threshold query, no alert, no trigger anywhere in `server/src` |
| Low-stock detection (GMS, working) | `legacy/salis-gms/client/src/pages/PartsAutoReorder.tsx` | scheduled job (event bus) | `spare_part_inventories`, `stock_alerts` | `server/modules/inventory/__tests__/inventory-ops.service.test.ts` (alert list only) | IMPLEMENTED_UNVERIFIED | `legacy/salis-gms/server/engine/scheduled-checks.ts:33-77` emits `inventory.low_stock` / `inventory.out_of_stock`; correct schema; no test asserts emission |
| Low-stock → auto-reorder (GMS, broken) | same | `POST /api/auto-reorder/check` | `auto_reorder_rules`, `auto_reorder_history` | `server/__tests__/auto-reorder-routes.test.ts` (asserts *mounting* only) | CONFLICTING | `legacy/salis-gms/server/phase5-operations-service.ts:264-292` selects `spareParts.quantityInStock` and `spareParts.garageId`; **neither column exists** on `spare_parts` (`shared/schema.ts:555-585`). Duplicate of, and contradicts, `scheduled-checks.ts` |
| Purchase requisition | `app/src/screens/network/Procurement.tsx` (`ProcurementRequisitions`, live via `repository.requisitions`) | `POST /procurement/requisitions`, `PATCH …/:id`, `…/submit`, `…/approve`, `…/reject`, `GET …/:id/lines` | `requisitions`, `requisition_lines` | `server/tests/procurement.test.ts:97,160,352,383` | VERIFIED | `server/src/routes/procurement.ts:90-294`; total summed server-side (`requisitionEstimatedTotalHalalas`) |
| Purchase requisition (GMS) | — | none | none | none | ABSENT | GMS has purchase *tasks* (`purchase_tasks`), not requisitions — a different concept |
| Purchase order | `app/src/screens/network/ProcurementPurchaseOrder.tsx` (live, `useCollection('parts')` + `repository.suppliers`) | `POST /procurement/purchase-orders`, `PATCH …/:id`, `…/approve` | `purchase_orders`, `purchase_order_lines` | `server/tests/procurement.test.ts:187,217` (ceiling + SOD) | VERIFIED | `server/src/routes/procurement.ts:296-470`; totals from `purchaseOrderTotals`, never client-sent |
| Purchase order (GMS) | `legacy/salis-gms/client/src/pages/PurchaseOrders.tsx` | `/api/purchase-orders` (+ `with-items`) | `purchase_orders`, `purchase_order_items` | `server/modules/procurement/__tests__/procurement.service.test.ts:26-69` | CONFLICTING | Client supplies `subtotal`/`taxAmount`/`totalAmount`/`lineTotal`: `insertPurchaseOrderSchema` omits only id/poNumber/createdBy/createdAt (`shared/schema.ts:1513-1526`); service is pass-through (`modules/procurement/services/purchase.service.ts:68-99`) |
| PO email to supplier | none | none | — | none | ABSENT | No send/email path for a PO in either line; `orderedAt`/`status:'sent'` are set without any transmission (`server/src/routes/procurement.ts:340`) |
| Delivery tracking | `app/src/screens/portals/purchase/PurchaseAgentDelivery.tsx` / `…Tracking.tsx` (static, `live=0`) | root: none | root: none | — | SCAFFOLDED (root) | Static screens only |
| Delivery tracking (GMS) | `legacy/salis-gms/client/src/pages/purchase-agent/*` | `/api/deliveries`, `…/items`, `…/timeline`, `…/live` | `deliveries`, `delivery_items`, `delivery_timeline` | `server/__tests__/deliveries-routes.test.ts`, `procurement.service.test.ts:91-98` | PARTIAL | Read-only: `modules/procurement/services/delivery.service.ts` has no writes; a delivery never touches stock or a PO line |
| Receiving — full | `app/src/screens/network/ProcurementPurchaseOrder.tsx` (receive drawer, generates its own idempotency key) | `POST /procurement/purchase-orders/:id/receive` | `purchase_order_lines.received_qty`, `purchase_orders.status` | `server/tests/procurement.test.ts:258,290,310,338` | VERIFIED | `server/src/routes/procurement.ts:472-596` |
| Receiving — PARTIAL | same | same | same | `server/tests/procurement.test.ts:61` ("a partial receipt"), `:258` | VERIFIED | Status becomes `receiving` until every line meets `qty` (`procurement.ts:557-562`) |
| Receiving → stock movement | — | **not linked** | — | — | ABSENT | Deliberate and documented: `server/src/routes/procurement.ts:20-28` — "Receiving … does **not** move stock". So `purchase_order_lines.received_qty` and `parts.on_hand` are two unreconciled ledgers |
| Receiving (GMS) | — | none | `purchase_order_items.received_quantity` (`shared/schema.ts:1002`) | none | ABSENT | The column is declared and **never written anywhere** in `legacy/salis-gms` (only hit is the declaration itself) |
| Receipt / goods-received note | — | none | none | none | ABSENT | No GRN table or route in either line (`rg -i 'goods.?receipt|grn|receipt.?note'` over `server/src` and `legacy/salis-gms/server` → nothing) |
| Supplier invoice | `app/src/screens/accounting/AccountsPayable.tsx` (static) | none | none | none | ABSENT | `receipts` table in root is a *customer* payment receipt, not a supplier bill |
| PO / receipt / invoice 3-way match | — | none | — | none | ABSENT | Cannot exist: two of the three documents are missing |
| Supplier balance | `app/src/screens/portals/purchase/PurchaseAgentPayments.tsx` (static) | none | `suppliers` has no balance column (`server/src/db/schema.ts:458-478`) | none | ABSENT | — |
| Supplier balance / payment (GMS) | `legacy/salis-gms/client/src/pages/SupplierPortal.tsx` | `GET /api/supplier-payments`, `GET …/:id` | `supplier_payments` | none | PARTIAL | `legacy/salis-gms/server/routes/supplier-payments.ts` is **read-only** — 38 lines, two GETs, no POST |
| Supplier payment (root) | — | none | — | — | ABSENT | Explicitly recorded as a hole: `server/src/security/sod.ts:126-127` — "Approve supplier payment: no supplier-payment approval route exists yet", which also disables the "Create supplier" SOD control |

## 1b. Loop: stock-to-job

| Step | UI path | API route | DB table(s) | Test evidence | STATUS | Evidence |
|---|---|---|---|---|---|---|
| Parts lookup | `app/src/screens/inventory/InventoryScreen.tsx`, `PartsTable.tsx` | `GET /inventory` (search on `name`,`sku`) | `parts` | `server/tests/collections.test.ts` | VERIFIED | `server/src/registry.ts:391` |
| Barcode scan | `app/src/screens/parts/BarcodeScanner.tsx` (129 lines, `live=0`) | none | root `parts` has **no** barcode column | none | SCAFFOLDED | Root: purely visual. GMS has `spare_parts.barcode` (`shared/schema.ts:567`) and `client/src/pages/BarcodeScanner.tsx`, but no lookup-by-barcode route → DUPLICATE + ABSENT backend |
| Reserve | `app/src/screens/inventory/ReservationModal.tsx` | `POST /inventory/:id/reservation` | `parts.reserved`, `audit_log` | `server/tests/inventory-enforcement.test.ts:206,215` | VERIFIED | `server/src/routes/inventory.ts:245-252`; `checkReservation` |
| Release reservation | same | `DELETE /inventory/:id/reservation` | `parts.reserved` | `inventory-enforcement.test.ts:225` | VERIFIED | `inventory.ts:268-275` |
| Issue to job card | `app/src/screens/inventory/RecordMovementModal.tsx` / `MovementModal.tsx` (type `out`) | `POST /inventory/:id/movement` | `parts`, `inventory_movements` | `inventory-enforcement.test.ts:236,249` | PARTIAL | The movement is verified, but there is **no job-card link**: root has no `job_card_parts` table and `inventory_movements.ref` is free-text `varchar(64)` (`schema.ts:447`). Issuing is not attributable to a job |
| Issue to job card (GMS) | `legacy/salis-gms/client/src/pages/…` job card | `PATCH /api/job-cards/:id` → status `completed` | `job_card_parts`, `spare_part_inventories` | `server/__tests__/e2e-workflow.test.ts` (flow), no concurrency test | IMPLEMENTED_UNVERIFIED | `legacy/salis-gms/server/routes.ts:798-860` — transactional, `FOR UPDATE`, idempotent via `job_card_parts.is_deducted`. **Writes no `inventory_audit_trail` row** |
| Return | `RecordMovementModal.tsx` (type `return`) | `POST /inventory/:id/movement` | `parts`, `inventory_movements` | `inventory-enforcement.test.ts:297` ("books a return as Returned, not as Received") | VERIFIED | `packages/contract/src/rules/inventory.ts:12-25` |
| Return (GMS) | — | none | — | none | ABSENT | `inventory_audit_trail.action_type` enumerates `"return"` in a comment (`shared/schema.ts:1783`) but no route produces one |
| Adjustment | `RecordMovementModal.tsx` (`adjust` / `adjust_down`) | `POST /inventory/:id/movement` | `parts`, `inventory_movements` | `inventory-enforcement.test.ts:280,290,307` | VERIFIED | SOD-paired against "Issue stock" (`inventory.ts:60-64`, `:106-115`) |
| Adjustment (GMS) | `InventoryManagement.tsx` | `PATCH /api/spare-part-inventories/:id` | `spare_part_inventories`, `inventory_audit_trail` | `server/__tests__/inventory-adjust-atomic.test.ts:57-83` | CONFLICTING | Absolute overwrite of `stockQuantity`; `expectedStockQuantity` optimistic guard is **optional** (`legacy/salis-gms/server/routes.ts:1402-1411`) |
| Reversal | — | none | — | none | ABSENT | Neither line has a movement-reversal endpoint. The only correction path is a compensating `adjust`, which is a new fact, not a reversal, and carries no link to the row it corrects |
| Audit trail | `app/src/screens/inventory/MovementHistory.tsx`, `MovementDrawer.tsx` | `GET /inventory/:id/movements` | `inventory_movements`, `audit_log` | `server/tests/history-read.test.ts` | VERIFIED | `inventory.ts:277-292`; ledger is append-only, `delta` signed so on-hand reconstructs by summation |
| Cost onto invoice | `app/src/screens/finance/InvoiceCreate.tsx` | `POST /invoices` | `invoice_lines.part_sku` | `server/tests/estimate-money.test.ts` | PARTIAL | `invoice_lines.partSku` is a free-text string copied from the request (`server/src/routes/invoices.ts:135`). No FK to `parts`, no read of `parts.cost_halalas`, no COGS posting. Issuing stock and billing it are unconnected |

---

## 2. QUANTITY-INTEGRITY ANALYSIS

Every code path that mutates a stock quantity, in either line.

### Root server (`server/src`) — 3 paths, all sound

| # | Site | In transaction | Re-reads under lock | Idempotent | Verdict |
|---|---|---|---|---|---|
| Q1 | `server/src/routes/inventory.ts:159` — `UPDATE parts SET on_hand/reserved` (movement) | Yes — `withTenant(...)` at `:89` opens the tx | Yes — `lockPart()` at `:103`, which is `SELECT … .for('update')` at `server/src/routes/inventory.ts:300` | Yes — `Idempotency-Key` **mandatory** (`:78-87`), `findReplay` at `:93` inside the same tx, `recordResult` at `:212` | SAFE |
| Q2 | `server/src/routes/inventory.ts:325` (`applyReservation`) — `UPDATE parts SET reserved` for reserve/release | Yes — `withTenant` at `:245` / `:268` | Yes — `lockPart` at `:246` / `:269` | **No** — no idempotency key on either reservation endpoint | RISK-3 (below) |
| Q3 | `server/src/routes/procurement.ts:541` — `UPDATE purchase_order_lines SET received_qty` | Yes — `withTenant` at `:494` | Yes — all lines locked in one `SELECT … .for('update')` at `:516-528`; post-write re-read at `:551` under the same lock | Yes — `Idempotency-Key` mandatory (`:484-492`), replay checked at `:497` | SAFE |

The invariants are also belt-and-braces at the storage layer: `parts_on_hand_non_negative`, `parts_reserved_non_negative`, `inventory_movements_qty_positive`, `po_lines_received_qty_non_negative` — `server/drizzle/0013_money_and_quantity_invariants.sql:4,9,10,14`. Note `received_qty <= qty` is deliberately **not** a CHECK (approved over-receipt), documented at `server/src/db/schema.ts:560-570`.

### Legacy GMS (`legacy/salis-gms/server`) — 4 paths, 2 unsafe

| # | Site | In transaction | Re-reads under lock | Idempotent | Verdict |
|---|---|---|---|---|---|
| Q4 | `legacy/salis-gms/server/routes.ts:831-835` — job-card completion decrement | Yes — `db.transaction` at `:800` | Yes — `SELECT … .for('update')` at `:814-816`, sufficiency checked at `:821` before any write | Yes — `job_card_parts.is_deducted` flag re-checked inside the tx (`:812`, `:826`) | SAFE (but see AUDIT gap A1) |
| Q5 | `legacy/salis-gms/server/storage.ts:2764-2767` — `updateSparePartInventory` absolute set | Yes — `db.transaction` at `:2736` | Yes — `.for("update")` at `:2747` | Partially — only if the caller passes `expectedStockQuantity` | **UNSAFE — RISK-1** |
| Q6 | `legacy/salis-gms/server/storage.ts:6276-6282` — transfer source decrement | Yes — `db.transaction` at `:6228` | Yes — both rows locked in deterministic `garageId` order at `:6244-6264` (deadlock-avoiding); sufficiency at `:6269` | Yes — transfer row locked `:6230-6234`, `status === 'completed'` short-circuit at `:6237` | SAFE |
| Q7 | `legacy/salis-gms/server/storage.ts:6303-6309` / `:6325-6331` — transfer destination increment / row create | Yes, same tx | Yes, same locks | Yes, same guard | SAFE (but see RISK-5) |

### Concurrency risks, one line each

- **RISK-1 (lost decrement, HIGH).** `legacy/salis-gms/server/storage.ts:2764` writes `stockQuantity` as an absolute client-supplied value, and the `expectedStockQuantity` optimistic guard at `:2753-2761` is opt-in — the route passes it only when the client volunteers it (`legacy/salis-gms/server/routes.ts:1402-1404`), so two ordinary PATCHes read 100, write 90 and 80, and 10 units vanish with the row lock held and released cleanly each time.
- **RISK-2 (negative stock, HIGH).** The same absolute write has **no** non-negative check in code and **no** CHECK constraint on `spare_part_inventories.stock_quantity` (`shared/schema.ts:599`), so `{"stockQuantity": -500}` is persisted and every downstream valuation (`server/routes/financial.ts:302`) silently goes negative.
- **RISK-3 (over-reserve on retry, MEDIUM).** `POST /inventory/:id/reservation` (`server/src/routes/inventory.ts:245`) takes no idempotency key, so a network retry of a 5-unit hold reserves 10 — the row lock serialises the two calls but cannot tell them apart; the same applies to `DELETE …/reservation`, where a retried release over-frees.
- **RISK-4 (double reorder, MEDIUM).** `POST /api/auto-reorder/check` inserts one `auto_reorder_history` row per triggering rule with **no transaction, no lock and no dedupe key** (`legacy/salis-gms/server/phase5-operations-service.ts:286-299`), so two concurrent or repeated checks raise duplicate reorders — and it swallows every error into `return []` at `:308-311`, reporting "0 triggered" for a hard failure.
- **RISK-5 (double destination row, LOW).** `legacy/salis-gms/server/storage.ts:6323` inserts a new `spare_part_inventories` row when the destination has none, but the destination lock at `:6244` selects zero rows so nothing is locked — two first-ever transfers into the same garage both insert, and there is no unique index on `(spare_part_id, garage_id)` to stop them, permanently splitting that part's stock across two rows.
- **RISK-6 (unreconciled ledgers, HIGH — design, not a race).** Root receiving increments `purchase_order_lines.received_qty` (`server/src/routes/procurement.ts:541`) and never touches `parts.on_hand`; nothing in the codebase ever reconciles the two, so "received 100" and "on hand 0" coexist indefinitely with no report that notices.
- **RISK-7 (GMS receiving loses the quantity entirely, HIGH).** `purchase_order_items.received_quantity` is declared (`legacy/salis-gms/shared/schema.ts:1002`) and written by nothing at all, so a GMS PO can be marked `"received"` via a plain `PATCH` status update (`modules/procurement/services/purchase.service.ts:79-87`) with zero quantity evidence and zero stock effect.
- **RISK-8 (broken low-stock trigger, HIGH).** `legacy/salis-gms/server/phase5-operations-service.ts:270-282` filters on `spareParts.quantityInStock` and `spareParts.garageId`, columns that do not exist on `spare_parts` (`shared/schema.ts:555-585`) — the query cannot run, and the swallow-to-`[]` at `:308` means the endpoint reports success while never reordering anything.

---

## 3. MONEY

Every place a monetary or tax amount is computed in this domain.

### Root line — integer halalas throughout, no float

| Site | Representation | Note |
|---|---|---|
| `packages/contract/src/rules/money.ts:36-47` `computeInvoiceTotals` | JS `number` holding **integer halalas** | `roundHalfUp` at `:12`; rounds once at subtotal and once at tax, never per line |
| `packages/contract/src/rules/money.ts:8` `VAT_RATE_BPS = 1500` | integer basis points, divisor `10_000` at `:9` | Rate itself is exact; no `0.15` float anywhere |
| `packages/contract/src/rules/procurement.ts:17-28` `purchaseOrderTotals` | integer halalas | Delegates to `computeInvoiceTotals` |
| `packages/contract/src/rules/procurement.ts:31-35` `requisitionEstimatedTotalHalalas` | integer halalas | Plain `qty * estUnitPriceHalalas` sum, VAT-exclusive |
| `server/src/routes/procurement.ts:331-334` | integer halalas | PO `subtotal/tax/total` written from `purchaseOrderTotals`, never from the request body |
| `server/src/db/schema.ts:398,417,530-532,548-560` | `money(...)` integer columns | `parts.price_halalas`, `parts.cost_halalas`, `purchase_orders.*_halalas`, `purchase_order_lines.unit_price_halalas` |

Residual float risk: `computeInvoiceTotals` sums into an IEEE754 double. Safe below 2^53 halalas (~9e13 SAR) but is not a decimal type; there is no test asserting the bound.

### Legacy GMS line — floating point end to end

| Site | Representation | Note |
|---|---|---|
| `legacy/salis-gms/shared/vatUtils.ts:5` `SAUDI_VAT_RATE = 0.15` | **float literal** | Not representable in binary |
| `legacy/salis-gms/shared/vatUtils.ts:30-38` `calculateVAT` | **float** `subtotal * vatRate`, then `parseFloat(x.toFixed(2))` | Round-trips through a string to hide the drift; still a float on both sides |
| `legacy/salis-gms/shared/vatUtils.ts:49-58` `reverseVAT` | **float** `total / (1 + vatRate)` | Division by a float — worst case for drift |
| `legacy/salis-gms/shared/schema.ts:601-611` | `decimal(10,2)` columns read into JS as **strings** | `purchasePrice`, `sellingPrice`, `costPrice`, `purchaseTaxRate`, `saleTaxRate` |
| `legacy/salis-gms/shared/schema.ts:972-980` | `decimal(10,2)` | `purchase_orders.subtotal / tax_amount / total_amount` — **client-supplied**, see `insertPurchaseOrderSchema` at `:1513` |
| `legacy/salis-gms/shared/schema.ts:1003-1004` | `decimal(10,2)` | `purchase_order_items.unitPrice`, `lineTotal` — `lineTotal` client-supplied |
| `legacy/salis-gms/client/src/components/CreateInvoiceDialog.tsx:90` | **float** `(item.quantity * item.unitPrice).toString()` | Line total computed in the browser and trusted |
| `legacy/salis-gms/client/src/components/CreateInvoiceDialog.tsx:142-147` | **float** | `subtotal`, `taxAmount`, `total` all client-side |
| `legacy/salis-gms/client/src/components/CreateInvoiceDialog.tsx:165-167` | **float→string** `.toFixed(2)` | Sent as the authoritative persisted value |
| `legacy/salis-gms/server/routes/financial.ts:302` | Postgres `numeric` | `SUM(stock_quantity * COALESCE(cost_price, purchase_price, 0))` — correctly in-database, but multiplies a possibly-negative `stock_quantity` (RISK-2) |
| `legacy/salis-gms/server/routes/export.ts:294` | Postgres `numeric` | `sum(stock_quantity * cost_price)`; `NULL` cost silently zeroes the row rather than excluding it |
| `legacy/salis-gms/client/src/lib/excelExport.ts:253-272` | **float** `parseFloat(...)` accumulation | Report totals recomputed in the browser from strings |
| `legacy/salis-gms/client/src/lib/pdfExport.ts:78-136` | **float** `parseFloat(...).toFixed(2)` | Same, on the printed document |

---

## 4. AUDIT

Required per mutation: **actor, reason, quantity before, quantity after**.

### Root line — complete on all three paths

`writeAudit` (`server/src/audit/audit.ts:36-41, 85-90`) carries `actor`, `action`, `entity`, `entityId`, `before`, `after`, `reason`, and runs inside the same transaction as the change (`audit.ts:3`).

| Path | actor | reason | before | after |
|---|---|---|---|---|
| Movement — `inventory.ts:198-211` | yes (`principal`) | yes (`input.reason ?? null`) | yes (`{onHand, reserved}`) | yes (`{onHand, reserved, type, qty}`, plus `transferId`/`toBranchId`) |
| Reserve / release — `inventory.ts:331-341` | yes | yes | yes (`{reserved}`) | yes (`{reserved, qty, ref}`) |
| Receive — `procurement.ts:567-580` | yes | yes | `{status}` only | `{status, received[], overReceiptApproved}` |

**Gap A2:** receiving's audit row records the PO status transition, not the per-line quantity before/after — `before` is `{status}`, and the received quantities appear only in `after`. Reconstructing a line's received history means replaying every `after` array. `server/src/routes/procurement.ts:571-577`.

**Gap A3:** `reason` is optional on every root movement (`input.reason ?? null` at `inventory.ts:200`), including `adjust_down`, the single most abuse-prone type. An unexplained shrinkage adjustment is accepted.

### Legacy GMS — incomplete

| Path | Audit row? | Missing |
|---|---|---|
| Transfer, source (`storage.ts:6284-6296`) | yes | complete: actor, reason, before, change, after |
| Transfer, destination (`storage.ts:6310-6321`, `:6333-6344`) | yes | complete |
| Manual adjust (`storage.ts:2772-2786`) | conditional | **Gap A4:** written only `if (opts?.userId && after !== before)` (`:2773`) — the comment at `:2770-2772` says it is skipped for callers that don't pass a user, so a stock change with no actor produces **no audit row at all** rather than failing. Also `reason` is hardcoded `"Manual inventory adjustment"` (`:2782`) — the caller's reason is never captured |
| **Job-card completion decrement (`routes.ts:831-835`)** | **NO** | **Gap A1 — the largest audit hole in the repo.** The primary consumption path in GMS decrements `spare_part_inventories.stock_quantity` and writes **no `inventory_audit_trail` row**: no actor, no reason, no before, no after. `inventory_audit_trail.action_type` even reserves `"sale"` and `"job_card"` reference types (`shared/schema.ts:1783,1789`) that nothing ever writes |
| Auto-reorder trigger (`phase5-operations-service.ts:286`) | partial | Writes `auto_reorder_history` with `stockLevelAtTrigger`, but no actor (`performedBy` absent) and no `inventory_audit_trail` row |

---

## 5. Invariants this domain needs, as testable assertions

| # | Invariant (testable assertion) | Test exists? |
|---|---|---|
| I1 | `parts.on_hand >= 0` unless `backorderable` | YES — `server/tests/inventory-enforcement.test.ts:290` "keeps the negative-stock guard on the adjusted result"; also DB CHECK `parts_on_hand_non_negative` covered by `server/tests/db-invariants.test.ts`. **NO** GMS equivalent |
| I2 | `parts.reserved <= parts.on_hand` at all times | YES — `inventory-enforcement.test.ts:215` "refuses to reserve more than is on hand — the rule that used to be dead code" |
| I3 | A consumption not drawn from a reservation may not exceed `on_hand − reserved` | YES — `inventory-enforcement.test.ts:236` "refuses a consumption that would eat into a reservation" |
| I4 | Release ≤ current hold | YES — `inventory-enforcement.test.ts:225` "releases a hold, but never more than is held" |
| I5 | `SUM(inventory_movements.delta)` for a part == `parts.on_hand` | **NO** — no reconciliation test anywhere. `delta` is designed for it (`schema.ts:443`) but nothing asserts it |
| I6 | A transfer's debit and credit sum to zero and share one `transfer_id` | YES — `inventory-enforcement.test.ts:144` "writes the paired credit row in the same transaction, sharing a transferId" |
| I7 | Two concurrent movements against the last unit: exactly one succeeds | **NO** — every movement test is sequential; the `FOR UPDATE` at `inventory.ts:300` is asserted only by comment. No test opens two transactions |
| I8 | A replayed movement with the same `Idempotency-Key` books once | YES — `inventory-enforcement.test.ts:131` "replays the same key instead of booking the receipt twice" |
| I9 | A movement without an `Idempotency-Key` is refused and applies nothing | YES — `inventory-enforcement.test.ts:122` |
| I10 | A replayed **reservation** holds the quantity once | **NO** — endpoint takes no key (RISK-3); no test |
| I11 | `purchase_order_lines.received_qty <= qty` unless explicitly approved by a `procurement:a` holder | YES — `server/tests/procurement.test.ts:258` and `:290` "accepts an over-receipt only when explicitly approved by an authorised caller" |
| I12 | A replayed receipt books the quantity once | YES — `server/tests/procurement.test.ts:310` |
| I13 | PO total == `subtotal + VAT` summed server-side from lines; a client-sent total is ignored | PARTIAL — `server/tests/rules.test.ts` covers `computeInvoiceTotals`; **NO** test asserts a client-supplied `totalHalalas` in the request body is discarded |
| I14 | A PO above the role's SAR ceiling cannot be approved | YES — `server/tests/procurement.test.ts:187` |
| I15 | The PO raiser may not approve their own order | YES — `server/tests/procurement.test.ts:217` |
| I16 | A PO may only be raised from an **approved** requisition, and a requisition may be ordered once | PARTIAL — `procurement.test.ts:160` covers the not-approved refusal; **NO** test asserts a second PO from the same requisition is refused |
| I17 | Every stock mutation writes exactly one audit row carrying actor, reason, before, after | PARTIAL — `server/tests/history-read.test.ts` reads the log; **NO** test asserts the tuple is complete per mutation, and **NO** test covers the GMS job-card path (Gap A1) |
| I18 | An adjustment and an issue on the same part may not be performed by the same actor (SOD) | YES — `inventory-enforcement.test.ts:307` "adjust_down is the same duty as adjust", `:321` "a receipt is not an adjustment" |
| I19 | Receiving `n` units of a PO line increases the linked part's `on_hand` by `n` | **NO** — the behaviour does not exist (RISK-6) |
| I20 | Stock issued to a job card appears as cost on that job's invoice | **NO** — no link exists |
| I21 | GMS: two concurrent `PATCH /api/spare-part-inventories/:id` cannot lose a decrement | **NO** — `inventory-adjust-atomic.test.ts:72` covers the *opt-in* `expectedStockQuantity` 409 only; nothing covers two plain PATCHes |
| I22 | GMS transfer completed twice deducts once | YES — `server/__tests__/inventory-transfer-idempotency.test.ts:63` |
| I23 | GMS transfer aborts rather than going negative | YES — `inventory-transfer-idempotency.test.ts:98` |
| I24 | Auto-reorder run twice on an unchanged stock level raises one reorder | **NO** — `auto-reorder-routes.test.ts` asserts only router mounting and handler removal, never behaviour |
| I25 | Low-stock detection fires at `stock <= threshold` and not above | **NO** — `scheduled-checks.ts` emission is untested |

---

## 6. Ten highest-value gaps, ranked

1. **GMS job-card stock consumption writes no audit row (Gap A1).** The primary consumption path in the broader line is invisible: no actor, no reason, no before/after. — *Smallest change:* inside the existing transaction at `legacy/salis-gms/server/routes.ts:826-840`, insert one `inventoryAuditTrail` row per deducted part with `actionType:"sale"`, `referenceType:"job_card"`, `referenceId: id`, `performedBy: req.user.id`, and the before/after already in scope.

2. **GMS absolute stock overwrite loses decrements and admits negatives (RISK-1, RISK-2).** — *Smallest change:* make `expectedStockQuantity` **required** whenever `req.body.stockQuantity` is present (`legacy/salis-gms/server/routes.ts:1401`, reject 400 otherwise), and add `ALTER TABLE spare_part_inventories ADD CONSTRAINT spi_stock_non_negative CHECK (stock_quantity >= 0)` as a new migration under `legacy/salis-gms/migrations/`.

3. **Receiving does not move stock (RISK-6).** Two ledgers, no reconciliation, in the line that is meant to be canonical. — *Smallest change:* before building the full link, add a reconciliation report/test asserting `SUM(received_qty)` per `part_sku` against `SUM(inventory_movements.delta WHERE type='in')`, so the divergence is at least *visible*; then make `purchase_order_lines.part_sku` a real FK to `parts.sku` and call the movement path from within the receive transaction.

4. **GMS receiving does not exist at all (RISK-7).** `received_quantity` is a column nobody writes, and a PO reaches status `"received"` by an unguarded `PATCH`. — *Smallest change:* refuse `status:'received'`/`'partial'` in `purchaseOrderUpdateSchema` (`legacy/salis-gms/server/modules/procurement/validators/purchase.validators.ts:14`) so the status can only be reached by a receiving route that does not yet exist, rather than being settable by any client.

5. **GMS PO money is client-supplied and float-derived.** `subtotal`, `taxAmount`, `totalAmount`, `lineTotal` all arrive from the browser. — *Smallest change:* `.omit({ subtotal: true, taxAmount: true, totalAmount: true })` on `insertPurchaseOrderSchema` (`legacy/salis-gms/shared/schema.ts:1513`) and `.omit({ lineTotal: true })` on the item schema, then compute both in `storage.createPurchaseOrderWithItems` from `quantity * unitPrice` using Postgres `numeric`, not JS.

6. **Auto-reorder queries columns that do not exist (RISK-8) and swallows the failure.** — *Smallest change:* in `legacy/salis-gms/server/phase5-operations-service.ts:264-292`, join `sparePartInventories` (the table that actually holds `stockQuantity` and `garageId`) instead of `spareParts`, and replace `return []` at `:308` with a rethrow so the route 500s honestly.

7. **No supplier invoice, no 3-way match, no supplier balance, no supplier payment.** Half the procure-to-stock loop is missing and money leaves the system unrecorded; `server/src/security/sod.ts:126-127` already names the hole. — *Smallest change:* add `supplier_invoices` (+ lines) and `supplier_payments` tables mirroring the existing `invoices`/`payments` shape in `server/src/db/schema.ts`, with the match assertion `invoice.qty <= po_line.received_qty` as a route-level rule in `packages/contract/src/rules/procurement.ts`.

8. **No reversal path for any stock movement.** Correction is possible only by a second, unlinked adjustment. — *Smallest change:* add `inventory_movements.reverses_id` (nullable self-reference) plus `POST /inventory/movements/:id/reverse` that writes the inverse `delta` in one transaction under `lockPart`, refusing a second reversal of the same row via a partial unique index on `reverses_id`.

9. **Reservations accept no idempotency key (RISK-3, I10).** A retried hold double-reserves and quietly starves the counter. — *Smallest change:* apply the identical mandatory-key block from `server/src/routes/inventory.ts:78-87` to both reservation handlers at `:245` and `:268`, reusing `findReplay`/`recordResult`.

10. **No concurrency test anywhere (I7, I21).** The `FOR UPDATE` locks that carry this whole domain are asserted only by comment. — *Smallest change:* one test in `server/tests/inventory-enforcement.test.ts` that opens two transactions against the same part with one unit on hand and asserts exactly one commits, plus its GMS twin against `PATCH /api/spare-part-inventories/:id`.

### Also worth recording (below the top ten)

- `checkReceipt` in `packages/contract/src/rules/inventory.ts:104-119` is dead code: it duplicates `checkReceive` (`rules/procurement.ts:44-64`) with different argument names and a weaker contract (returns `null` on an approved over-receipt rather than naming it). One of the two should go — `checkReceive` is the one with callers.
- Root `parts` has no `barcode` column while `legacy/salis-gms/shared/schema.ts:567` `spare_parts.barcode` does; the root `BarcodeScanner.tsx` screen is a 129-line mock with no data path.
- `app/src/screens/parts/*` — `SparePartsList`, `PurchaseOrdersList`, `SuppliersList`, `AutomatedReordering`, `BarcodeScanner`, `InternalWarehouse` — are all registered live routes (`app/src/screens/domains/parts.ts:28-43`) that contain **zero** repository or fetch calls. They render invented data beside `Procurement.tsx` / `ProcurementPurchaseOrder.tsx`, which are genuinely wired, in the same navigation.
- `RISK-5`: no unique index on `spare_part_inventories (spare_part_id, garage_id)` — a one-line migration.
