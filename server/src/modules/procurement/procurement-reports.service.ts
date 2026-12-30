/** Procurement read models (BLK-013 wave 2, pack AB): the five screens that
 *  showed an honest gap because nothing served them, plus open payables.
 *
 *  The HTTP side (who may call, query parsing) is `routes/procurement-reports.ts`;
 *  the queries are `procurement-reports.repository.ts`.
 *
 *  **Derived, never stored.** There is no task table, no shipment table, no
 *  report table. Every figure here is read from the recorded requisitions,
 *  purchase orders and their lines, the parts-network requests, quotations and
 *  orders, and `parts` — so none of it can disagree with the documents it
 *  describes. Where a screen's design wanted something no document records (a
 *  carrier's tracking events, a savings figure against a list price nobody
 *  recorded, a supplier "score"), it is absent and the screen says so.
 *
 *  **Aggregated in the database, not in the browser (§A10).** Every total and
 *  count is a SQL aggregate over the caller's whole RLS-visible set. The list
 *  endpoints cap `pageSize` at 200, so a screen summing the page it holds would
 *  report a page as the whole. Money is integer halalas throughout; nothing
 *  here returns a float, and the one division into SAR happens at the screen.
 *
 *  **Dates are UTC**, the zone `present.ts` renders every date in: "overdue"
 *  compares an expected date against the start of today in UTC, and the spend
 *  report's months are UTC calendar months.
 *
 *  **What a caller sees beyond the endpoint's own grant.** Sections that
 *  belong to another module are included only when the caller holds that
 *  module too, and each reply says whether they were:
 *   - network sections need `network:v` (`networkIncluded`);
 *   - the last purchase-order price beside a quotation, and on-order
 *     quantities, need `procurement:v` (`lastPurchasePriceIncluded`,
 *     `onOrderTracked`). */
import {
  OPEN_PURCHASE_ORDER_STATUSES,
  openPayablesReport,
  type CaptureBlockedBy,
  type PurchaseOrderStatus,
} from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { ceilingHalalas, hasPermission } from '../../security/permissions'
import { isImpersonating } from '../../security/impersonation'
import * as repo from './procurement-reports.repository'
import type { DateRange } from './procurement-reports.repository'

export type { DateRange } from './procurement-reports.repository'

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

/** A `date` column comes back as `YYYY-MM-DD` (or a Date at UTC midnight). */
function isoDate(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10)
}

/** The start of today in UTC — "overdue" means expected before this. */
function startOfTodayUtc(): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  return date.toISOString()
}

/** Why a capture may not go against this order right now.
 *
 *  The order of the checks is the order of the facts: the caller's own
 *  standing comes first (no grant is no capture, whatever the bill says),
 *  then the document the capture needs, then what that document still owes.
 */
function blockedByOf(
  mayCapture: boolean,
  billId: string | null,
  billStatus: string | null,
  billBalanceHalalas: number | null,
): CaptureBlockedBy {
  if (!mayCapture) return 'no_permission'
  if (!billId) return 'no_bill'
  /* A settled bill is settled, not merely unpayable: it was on the books and
   * it has been paid, which is a different fact from "this bill is still a
   * draft". The check comes before the payable-status one for that reason. */
  if (billStatus === 'paid') return 'bill_paid'
  if (billStatus !== 'posted' && billStatus !== 'partially_paid') return 'bill_not_payable'
  if (billBalanceHalalas === null || billBalanceHalalas <= 0) return 'bill_paid'
  return 'none'
}

/* ------------------------------------------------------------------ tasks */

type TaskKind =
  | 'submit_requisition'
  | 'approve_requisition'
  | 'raise_purchase_order'
  | 'approve_purchase_order'
  | 'receive_purchase_order'
  | 'chase_quotations'
  | 'compare_quotations'

interface TaskItem {
  refId: string
  ref: string
  title: string
  qty: number | null
  amountHalalas: number | null
  raisedAt: string | null
  dueAt: string | null
  overdue: boolean
  /** Only for approvals: false when the caller raised it (segregation of
   *  duties) or lacks approval authority. */
  canAct: boolean
  pendingQuotations: number | null
}

/** Items returned per group. The count is always the full count. */
const TASK_ITEMS_PER_GROUP = 50

/** What needs the procurement role's action, derived from where each document
 *  sits in its recorded lifecycle. There is no task table: a task here *is* a
 *  requisition waiting to be submitted, approved or raised, an order waiting
 *  to be approved or received, or a network request waiting on quotations —
 *  so it closes the moment the document moves, with nothing to mark done. */
export async function procurementTasks(tx: Tx, principal: Principal) {
  const networkIncluded = hasPermission(principal, 'network', 'v')
  const canApprove = hasPermission(principal, 'procurement', 'a')
  const canEdit = hasPermission(principal, 'procurement', 'e')
  const canCreate = hasPermission(principal, 'procurement', 'c')
  const canAcceptQuote = hasPermission(principal, 'network', 'a')
  const today = startOfTodayUtc()

  const requisitionGroup = async (status: string, kind: TaskKind) => {
    const found = await repo.listRequisitionsInStatus(tx, status, TASK_ITEMS_PER_GROUP)
    const count = num(found[0]?.total)
    const items: TaskItem[] = found.map((row) => {
      const due = isoDate(row.needed_by)
      return {
        refId: row.id,
        ref: row.code,
        title: row.requester_name,
        qty: null,
        amountHalalas: num(row.estimated_total_halalas),
        raisedAt: iso(row.created_at),
        dueAt: due,
        overdue: due !== null && due < today.slice(0, 10),
        canAct:
          kind === 'approve_requisition'
            ? canApprove && row.submitted_by !== principal.userId
            : kind === 'raise_purchase_order'
              ? canCreate
              : canEdit,
        pendingQuotations: null,
      }
    })
    return { kind, count, truncated: count > items.length, items }
  }

  const orderGroup = async (stage: 'draft' | 'inbound', kind: TaskKind) => {
    const found = await repo.listOrdersAwaiting(tx, stage, TASK_ITEMS_PER_GROUP)
    const count = num(found[0]?.total)
    const items: TaskItem[] = found.map((row) => {
      const due = iso(row.expected_at)
      return {
        refId: row.id,
        ref: row.code,
        title: row.supplier_name,
        qty: null,
        amountHalalas: num(row.total_halalas),
        raisedAt: iso(row.created_at),
        dueAt: due ? due.slice(0, 10) : null,
        overdue: kind === 'receive_purchase_order' && due !== null && due < today,
        canAct: kind === 'approve_purchase_order' ? canApprove && row.submitted_by !== principal.userId : canEdit,
        pendingQuotations: null,
      }
    })
    return { kind, count, truncated: count > items.length, items }
  }

  const requestGroup = async (status: string, kind: TaskKind) => {
    const found = await repo.listOutgoingRequestsInStatus(tx, status, TASK_ITEMS_PER_GROUP)
    const count = num(found[0]?.total)
    const items: TaskItem[] = found.map((row) => {
      const due = isoDate(row.needed_by)
      return {
        refId: row.id,
        ref: row.code,
        title: row.part_name,
        qty: num(row.qty),
        amountHalalas: null,
        raisedAt: iso(row.created_at),
        dueAt: due,
        overdue: due !== null && due < today.slice(0, 10),
        canAct: kind === 'compare_quotations' ? canAcceptQuote : true,
        pendingQuotations: num(row.pending),
      }
    })
    return { kind, count, truncated: count > items.length, items }
  }

  const groups = [
    await requisitionGroup('draft', 'submit_requisition'),
    await requisitionGroup('submitted', 'approve_requisition'),
    await requisitionGroup('approved', 'raise_purchase_order'),
    await orderGroup('draft', 'approve_purchase_order'),
    await orderGroup('inbound', 'receive_purchase_order'),
  ]
  if (networkIncluded) {
    groups.push(await requestGroup('open', 'chase_quotations'))
    groups.push(await requestGroup('quoted', 'compare_quotations'))
  }
  return {
    asOf: new Date().toISOString(),
    networkIncluded,
    total: groups.reduce((sum, group) => sum + group.count, 0),
    groups,
  }
}

/* ------------------------------------------------------------- deliveries */

const MAX_DELIVERY_ROWS = 200

/** Inbound goods, from the orders' own recorded dates: when each was ordered,
 *  approved and expected, when it finished arriving, and how many units of how
 *  many have been received so far (summed from its lines). `open` is what is
 *  still inbound; `all` adds what has arrived, for the tracking timeline. No
 *  carrier or tracking event exists for a purchase order, so none is shown; a
 *  parts-network order does record a tracking reference and a shipped date,
 *  and those are served beside. */
export async function deliveries(tx: Tx, principal: Principal, view: 'open' | 'all') {
  const networkIncluded = hasPermission(principal, 'network', 'v')
  const all = view === 'all'
  const today = startOfTodayUtc()

  const counts = await repo.deliveryCounts(tx, today)
  const orderRows = await repo.listDeliveryOrders(tx, all, MAX_DELIVERY_ROWS)
  const orders = orderRows.map((row) => {
    const expectedAt = iso(row.expected_at)
    const inbound = OPEN_PURCHASE_ORDER_STATUSES.includes(row.status as PurchaseOrderStatus)
    return {
      _id: row.id,
      code: row.code,
      supplierName: row.supplier_name,
      status: row.status,
      orderedAt: iso(row.ordered_at),
      approvedAt: iso(row.approved_at),
      expectedAt,
      receivedAt: iso(row.received_at),
      createdAt: iso(row.created_at),
      totalHalalas: num(row.total_halalas),
      orderedQty: num(row.ordered_qty),
      receivedQty: num(row.received_qty),
      lineCount: num(row.line_count),
      overdue: inbound && expectedAt !== null && expectedAt < today,
    }
  })

  let networkOrders: unknown[] = []
  if (networkIncluded) {
    const found = await repo.listNetworkDeliveries(tx, all, MAX_DELIVERY_ROWS)
    networkOrders = found.map((row) => {
      const expectedAt = isoDate(row.expected_at)
      return {
        _id: row.id,
        code: row.code,
        memberName: row.member_name,
        partName: row.part_name,
        qty: num(row.qty),
        lineCount: num(row.line_count),
        status: row.status,
        trackingRef: row.tracking_ref,
        expectedAt,
        shippedAt: iso(row.shipped_at),
        receivedAt: iso(row.received_at),
        createdAt: iso(row.created_at),
        overdue: ['placed', 'shipped'].includes(row.status) && expectedAt !== null && expectedAt < today.slice(0, 10),
      }
    })
  }

  return {
    asOf: new Date().toISOString(),
    view,
    counts: {
      awaitingApproval: num(counts?.awaiting_approval),
      awaitingDelivery: num(counts?.awaiting_delivery),
      partiallyReceived: num(counts?.partially_received),
      received: num(counts?.received),
      closed: num(counts?.closed),
      overdue: num(counts?.overdue),
      noExpectedDate: num(counts?.no_expected_date),
    },
    orders,
    truncated: num(orderRows[0]?.total) > orders.length,
    networkIncluded,
    networkOrders,
  }
}

/* ---------------------------------------------------------------- summary */

/** Spend and lead time, aggregated over every committed order in range.
 *
 *  - **Committed spend** is the VAT-inclusive total of orders from `approved`
 *    onwards, dated by `approved_at` — the moment money was committed. Drafts
 *    are counted separately (`draftsExcluded`), never added in.
 *  - **Lead time** is `ordered_at → received_at` on orders that have fully
 *    arrived, in whole minutes; an order received with no recorded order date
 *    is counted (`receivedWithoutOrderDate`) rather than guessed at.
 *  - **Network spend** is outbound parts-network orders that were not
 *    cancelled, dated by when they were placed.
 *
 *  No savings figure and no supplier "score": savings needs a reference price
 *  nobody records, and a score would be a weighting this code would have to
 *  invent. */
export async function spendSummary(tx: Tx, principal: Principal, range: DateRange) {
  const networkIncluded = hasPermission(principal, 'network', 'v')

  const totals = await repo.committedTotals(tx, range)
  const drafts = await repo.draftTotals(tx, range)
  const bySupplier = await repo.committedBySupplier(tx, range)
  const byMonth = await repo.committedByMonth(tx, range)
  const leadTimes = await repo.leadTimesBySupplier(tx, range)
  const overall = await repo.overallLeadTime(tx, range)

  let network: { orders: number; totalHalalas: number; byMember: unknown[] } | null = null
  if (networkIncluded) {
    const netTotals = await repo.networkSpendTotals(tx, range)
    const byMember = await repo.networkSpendByMember(tx, range)
    network = {
      orders: num(netTotals?.orders),
      totalHalalas: num(netTotals?.total),
      byMember: byMember.map((row) => ({
        memberId: row.member_id,
        memberName: row.member_name,
        orders: num(row.orders),
        totalHalalas: num(row.total),
      })),
    }
  }

  return {
    range,
    timeZone: 'UTC',
    committed: {
      orders: num(totals?.orders),
      subtotalHalalas: num(totals?.subtotal),
      taxHalalas: num(totals?.tax),
      totalHalalas: num(totals?.total),
    },
    draftsExcluded: { orders: num(drafts?.orders), totalHalalas: num(drafts?.total) },
    bySupplier: bySupplier.map((row) => ({
      supplierId: row.supplier_id,
      supplierName: row.supplier_name,
      orders: num(row.orders),
      totalHalalas: num(row.total),
    })),
    byMonth: byMonth.map((row) => ({
      month: String(row.month),
      orders: num(row.orders),
      totalHalalas: num(row.total),
    })),
    leadTime: {
      samples: num(overall?.samples),
      avgMinutes: overall?.avg_minutes == null ? null : num(overall.avg_minutes),
      receivedWithoutOrderDate: num(overall?.without_order_date),
      bySupplier: leadTimes.map((row) => ({
        supplierId: row.supplier_id,
        supplierName: row.supplier_name,
        samples: num(row.samples),
        avgMinutes: num(row.avg_minutes),
        minMinutes: num(row.min_minutes),
        maxMinutes: num(row.max_minutes),
      })),
    },
    networkIncluded,
    network,
    /* Said on the wire so no screen implies otherwise. */
    savingsTracked: false,
  }
}

/* ---------------------------------------------------------- price compare */

const PRICE_COMPARE_LIMIT = 100

/** Every outgoing network request that has received at least one quotation,
 *  with its quotations side by side, cheapest first. The comparison figures —
 *  lowest and highest pending price and the spread between them — are
 *  computed from the quotations themselves; the last purchase-order price for
 *  the same SKU is shown beside them as a recorded reference, never as a
 *  "saving". Accepting a quotation stays on the Parts Network screen, which
 *  owns that transaction. */
export async function priceCompare(tx: Tx, principal: Principal) {
  const lastPurchasePriceIncluded = hasPermission(principal, 'procurement', 'v')

  const requests = await repo.listQuotedRequests(tx, lastPurchasePriceIncluded, PRICE_COMPARE_LIMIT)
  const quotes = await repo.listQuotationsForRequests(
    tx,
    requests.map((r) => r.id),
  )
  const byRequest = new Map<string, repo.QuotationRow[]>()
  for (const quote of quotes) {
    const list = byRequest.get(quote.request_id) ?? []
    list.push(quote)
    byRequest.set(quote.request_id, list)
  }
  /* The tiles count every quoted request, not the hundred listed. */
  const totals = await repo.quotationTotals(tx)

  return {
    lastPurchasePriceIncluded,
    totals: {
      requests: num(totals?.requests),
      quotations: num(totals?.quotations),
      pending: num(totals?.pending),
    },
    truncated: num(requests[0]?.total) > requests.length,
    requests: requests.map((request) => {
      const list = byRequest.get(request.id) ?? []
      const pendingPrices = list.filter((q) => q.status === 'pending').map((q) => num(q.unit_price_halalas))
      const lowest = pendingPrices.length ? Math.min(...pendingPrices) : null
      const highest = pendingPrices.length ? Math.max(...pendingPrices) : null
      return {
        _id: request.id,
        code: request.code,
        partName: request.part_name,
        partSku: request.part_sku,
        partNumber: request.part_number,
        qty: num(request.qty),
        status: request.status,
        urgency: request.urgency,
        neededBy: isoDate(request.needed_by),
        lastPurchasePriceHalalas: request.last_po_price == null ? null : num(request.last_po_price),
        lowestPendingHalalas: lowest,
        highestPendingHalalas: highest,
        spreadHalalas: lowest === null || highest === null ? null : highest - lowest,
        quotations: list.map((quote) => ({
          _id: quote.id,
          code: quote.code,
          memberName: quote.member_name,
          unitPriceHalalas: num(quote.unit_price_halalas),
          qtyAvailable: num(quote.qty_available),
          leadTimeDays: quote.lead_time_days,
          condition: quote.condition,
          warrantyMonths: quote.warranty_months,
          status: quote.status,
          /* Enough stock on offer to fill the request in one order. */
          coversQty: num(quote.qty_available) >= num(request.qty),
          lowest: quote.status === 'pending' && lowest !== null && num(quote.unit_price_halalas) === lowest,
        })),
      }
    }),
  }
}

/* ----------------------------------------------------------- availability */

/** Stock per part — on hand, reserved, and the available figure `parts`' own
 *  presenter derives — with the part's bay and branch, whether it sits at or
 *  below its recorded reorder level, what is already on order from open
 *  purchase orders, and any pending network quotation that offers it. The
 *  tiles count every part in scope, not the page. */
export async function partsAvailability(
  tx: Tx,
  principal: Principal,
  options: { q: string; page: number; pageSize: number },
) {
  const onOrderTracked = hasPermission(principal, 'procurement', 'v')
  const networkIncluded = hasPermission(principal, 'network', 'v')
  const { page, pageSize } = options

  const summary = await repo.availabilitySummary(tx, onOrderTracked)
  const parts = await repo.listPartAvailability(tx, { withOnOrder: onOrderTracked, ...options })
  const offers = networkIncluded
    ? await repo.listPendingOffersForSkus(
        tx,
        parts.map((p) => p.sku),
      )
    : []
  const offersBySku = new Map<string, repo.PendingOfferRow[]>()
  for (const offer of offers) {
    const list = offersBySku.get(offer.part_sku) ?? []
    list.push(offer)
    offersBySku.set(offer.part_sku, list)
  }

  const total = num(parts[0]?.total)
  return {
    onOrderTracked,
    networkIncluded,
    summary: {
      tracked: num(summary?.tracked),
      outOfStock: num(summary?.out_of_stock),
      low: num(summary?.low),
      inStock: num(summary?.in_stock),
      onOrder: onOrderTracked ? num(summary?.on_order) : null,
    },
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    rows: parts.map((part) => {
      const available = num(part.on_hand) - num(part.reserved)
      const partOffers = offersBySku.get(part.sku) ?? []
      return {
        _id: part.id,
        sku: part.sku,
        name: part.name,
        branchId: part.branch_id,
        branchName: part.branch_name,
        zoneCode: part.zone_code,
        onHand: num(part.on_hand),
        reserved: num(part.reserved),
        available,
        reorderLevel: num(part.reorder_level),
        stockStatus: available <= 0 ? 'out' : available <= num(part.reorder_level) ? 'low' : 'ok',
        onOrderQty: onOrderTracked ? num(part.on_order) : null,
        networkOfferCount: networkIncluded ? partOffers.length : null,
        networkOffers: networkIncluded
          ? partOffers.slice(0, 3).map((offer) => ({
              quotationCode: offer.quotation_code,
              requestCode: offer.request_code,
              memberName: offer.member_name,
              qtyAvailable: num(offer.qty_available),
              unitPriceHalalas: num(offer.unit_price_halalas),
              leadTimeDays: offer.lead_time_days,
              condition: offer.condition,
            }))
          : null,
      }
    }),
  }
}

/* ---------------------------------------------------------- open payables */

/** What is owed to suppliers on purchase orders, and what has actually been
 *  captured against them — two sums the screen must not confuse (§A10).
 *
 *  - `openOrders` is the **committed** total: the VAT-inclusive total of every
 *    purchase order that is neither a draft nor closed. It is a commitment,
 *    not a payment, and no money has left because of it.
 *  - `capturedPayments` is what has actually been **captured**: payments
 *    recorded against the supplier bills those orders were invoiced on. A
 *    capture is money that left.
 *
 *  The two are never subtracted from each other. An order's total and a bill's
 *  gross are different documents' figures — the bill is the supplier's own tax
 *  invoice, and a goods receipt clears only part of an order — so "order total
 *  minus paid" would be a number neither document states. Each figure is
 *  reported against the document that owns it.
 *
 *  A capture is possible only through the one boundary that exists for it:
 *  `POST /accounting/supplier-bills/:id/payments`, which needs a supplier bill,
 *  the grant that moves cash (`payments:c`), sight of the ledger
 *  (`accounting:v`) and approval authority — and refuses an impersonated
 *  session. This report says which of those is missing, in the server's own
 *  vocabulary; the screen words it in the reader's language. */
export async function openPayables(tx: Tx, principal: Principal, options: { page: number; pageSize: number }) {
  const { page, pageSize } = options
  /* The three grants the pay route checks, and the impersonation it refuses.
   * An impersonated principal may read this report and may not capture. */
  const mayCapture =
    hasPermission(principal, 'payments', 'c') &&
    hasPermission(principal, 'accounting', 'v') &&
    hasPermission(principal, 'approvals', 'a') &&
    !isImpersonating(principal)

  const totals = await repo.openOrderTotals(tx)
  const openTotals = await repo.openPurchaseOrderTotals(tx)
  const captured = await repo.capturedOnOpenOrders(tx)
  const orderRows = await repo.listOpenOrdersWithBill(tx, page, pageSize)

  const total = num(orderRows[0]?.total)
  const orders = orderRows.map((row) => {
    const billBalance = row.bill_id === null ? null : num(row.bill_balance)
    const blockedBy = blockedByOf(mayCapture, row.bill_id, row.bill_status, billBalance)
    return {
      _id: row.id,
      code: row.code,
      supplierId: row.supplier_id,
      supplierName: row.supplier_name,
      status: row.status,
      totalHalalas: num(row.total_halalas),
      subtotalHalalas: num(row.subtotal_halalas),
      taxHalalas: num(row.tax_halalas),
      orderedAt: iso(row.ordered_at),
      expectedAt: iso(row.expected_at),
      billId: row.bill_id,
      billCode: row.bill_code,
      billStatus: row.bill_status,
      billPaidHalalas: row.bill_id === null ? null : num(row.bill_paid),
      billBalanceHalalas: billBalance,
      canCapture: blockedBy === 'none',
      blockedBy,
    }
  })

  return openPayablesReport.parse({
    asOf: new Date().toISOString(),
    openOrders: {
      count: num(totals?.orders),
      subtotalHalalas: num(totals?.subtotal),
      taxHalalas: num(totals?.tax),
      totalHalalas: num(totals?.total),
      truncated: total > orders.length,
    },
    openPurchaseOrders: {
      count: num(openTotals?.orders),
      totalHalalas: num(openTotals?.total),
    },
    capturedPayments: {
      count: num(captured?.payments),
      totalHalalas: num(captured?.total),
    },
    capture: {
      available: mayCapture,
      blockedBy: mayCapture ? 'none' : 'no_permission',
      ceilingHalalas: ceilingHalalas(principal.role),
    },
    orders: {
      page: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        totalIsLowerBound: false,
      },
      rows: orders,
    },
  })
}
