/** Procurement read models (BLK-013 wave 2, pack AB) — the five screens that
 *  showed an honest gap because nothing served them:
 *
 *  `GET /procurement/tasks`                 Purchase-Agent-Tasks
 *  `GET /procurement/deliveries`            Purchase-Agent-Delivery / -Tracking
 *  `GET /procurement/reports/summary`       Purchase-Agent-Reports
 *  `GET /procurement/reports/price-compare` Purchase-Agent-Price-Compare
 *  `GET /inventory/reports/availability`    Parts-Availability
 *
 *  **Derived, never stored.** There is no task table, no shipment table, no
 *  report table. Every figure here is read from the recorded requisitions,
 *  purchase orders and their lines, the parts-network requests, quotations and
 *  orders, and `parts` — so none of it can disagree with the documents it
 *  describes. Where a screen's design wanted something no document records (a
 *  carrier's tracking events, a savings figure against a list price nobody
 *  recorded, a supplier "score"), it is absent and the screen says so.
 *
 *  **Aggregated here, not in the browser (§A10).** Every total and count is a
 *  SQL aggregate over the caller's whole RLS-visible set. The list endpoints
 *  cap `pageSize` at 200, so a screen summing the page it holds would report a
 *  page as the whole. Money is integer halalas throughout; nothing here returns
 *  a float, and the one division into SAR happens at the screen.
 *
 *  **Dates are UTC**, the zone `present.ts` renders every date in: "overdue"
 *  compares an expected date against the start of today in UTC, and the spend
 *  report's months are UTC calendar months.
 *
 *  RBAC — no cell moved:
 *   - tasks, deliveries, summary: `procurement:v`. The network sections
 *     (requests awaiting quotations, network orders in flight, network spend)
 *     are included only when the caller also holds `network:v`, and the
 *     response says whether they were (`networkIncluded`).
 *   - price-compare: `network:v` — quotations belong to the network module.
 *     The last purchase-order price beside each request needs `procurement:v`
 *     too, and is null (with `lastPurchasePriceIncluded: false`) without it.
 *   - availability: `inventory:v`. On-order quantities need `procurement:v`
 *     and network offers need `network:v`; both are flagged when withheld. */
import { openPayablesReport, type CaptureBlockedBy } from '@salis/contract'
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import { ceilingHalalas, hasPermission, requirePermission } from '../security/permissions'
import { isImpersonating } from '../security/impersonation'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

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

function inList(values: readonly string[]): SQL {
  return sql`(${sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )})`
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function parseRange(request: FastifyRequest): { from: string | null; to: string | null } {
  const query = (request.query ?? {}) as Record<string, unknown>
  const read = (key: 'from' | 'to'): string | null => {
    const value = query[key]
    if (value === undefined || value === '') return null
    if (typeof value !== 'string' || !ISO_DATE.test(value)) {
      throw badRequest(`"${key}" must be a YYYY-MM-DD date.`, key)
    }
    return value
  }
  const range = { from: read('from'), to: read('to') }
  if (range.from && range.to && range.from > range.to) {
    throw badRequest('"from" must not be after "to".', 'from')
  }
  return range
}

/** `(column at time zone 'UTC')::date` between the bounds, as SQL to `and`. */
function dateRange(column: SQL, range: { from: string | null; to: string | null }): SQL {
  const parts: SQL[] = []
  if (range.from) parts.push(sql`(${column} at time zone 'UTC')::date >= ${range.from}::date`)
  if (range.to) parts.push(sql`(${column} at time zone 'UTC')::date <= ${range.to}::date`)
  return parts.length === 0 ? sql`true` : sql.join(parts, sql` and `)
}

/** Purchase-order statuses that commit money: approved onwards. A draft is a
 *  proposal, and is reported separately rather than counted as spend. */
const COMMITTED_PO = sql`('approved','sent','receiving','received','closed')`
/** Purchase-order statuses still waiting on goods. */
const INBOUND_PO = sql`('approved','sent','receiving')`
/** Purchase-order statuses that are committed but not settled: the money is
 *  owed and the order or its bill is still open. A draft is a proposal and a
 *  closed order is done, so neither is in it. */
const OPEN_PO = sql`('approved','sent','receiving','received')`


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

/* ------------------------------------------------------------- deliveries */

const MAX_DELIVERY_ROWS = 200

/** These are the workshop's own purchasing views. A portal principal — a
 *  supplier (`external`) or a customer (`self`) — may hold `procurement:v` or
 *  `inventory:v` for its portal's own reads, but a cross-supplier task list,
 *  spend report or reorder position is not its business, whatever its row
 *  scope. Refused outright rather than left to row narrowing. */
function requireStaff(principal: { scope: string }): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

export function registerProcurementReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═══════════════════════════════════════════════════════════════ tasks
   * What needs the procurement role's action, derived from where each
   * document sits in its recorded lifecycle. There is no task table: a task
   * here *is* a requisition waiting to be submitted, approved or raised, an
   * order waiting to be approved or received, or a network request waiting on
   * quotations — so it closes the moment the document moves, with nothing to
   * mark done. */
  app.get('/procurement/tasks', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const networkIncluded = hasPermission(principal, 'network', 'v')
    const canApprove = hasPermission(principal, 'procurement', 'a')
    const canEdit = hasPermission(principal, 'procurement', 'e')
    const canCreate = hasPermission(principal, 'procurement', 'c')
    const canAcceptQuote = hasPermission(principal, 'network', 'a')
    const today = startOfTodayUtc()

    return withTenant(deps.db, principal, async (tx) => {
      interface ReqRow {
        id: string
        code: string
        requester_name: string
        estimated_total_halalas: string | number
        needed_by: string | Date | null
        created_at: Date | string
        submitted_by: string | null
        total: number | string
      }
      const requisitionGroup = async (status: string, kind: TaskKind) => {
        const found = await rows<ReqRow>(
          tx,
          sql`select id, code, requester_name, estimated_total_halalas, needed_by, created_at,
                     submitted_by, count(*) over () as total
                from requisitions
               where deleted_at is null and status = ${status}
               order by needed_by asc nulls last, created_at asc
               limit ${TASK_ITEMS_PER_GROUP}`,
        )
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

      interface PoRow {
        id: string
        code: string
        supplier_name: string
        total_halalas: string | number
        expected_at: Date | string | null
        created_at: Date | string
        submitted_by: string | null
        total: number | string
      }
      const orderGroup = async (statuses: SQL, kind: TaskKind) => {
        const found = await rows<PoRow>(
          tx,
          sql`select id, code, supplier_name, total_halalas, expected_at, created_at, submitted_by,
                     count(*) over () as total
                from purchase_orders
               where deleted_at is null and status in ${statuses}
               order by expected_at asc nulls last, created_at asc
               limit ${TASK_ITEMS_PER_GROUP}`,
        )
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
            canAct:
              kind === 'approve_purchase_order'
                ? canApprove && row.submitted_by !== principal.userId
                : canEdit,
            pendingQuotations: null,
          }
        })
        return { kind, count, truncated: count > items.length, items }
      }

      interface NetRow {
        id: string
        code: string
        part_name: string
        qty: number
        needed_by: string | Date | null
        created_at: Date | string
        pending: number | string
        total: number | string
      }
      const requestGroup = async (status: string, kind: TaskKind) => {
        const found = await rows<NetRow>(
          tx,
          sql`select r.id, r.code, r.part_name, r.qty, r.needed_by, r.created_at,
                     (select count(*) from parts_network_quotations q
                       where q.request_id = r.id and q.deleted_at is null and q.status = 'pending') as pending,
                     count(*) over () as total
                from parts_network_requests r
               where r.deleted_at is null and r.direction = 'outgoing' and r.status = ${status}
               order by r.needed_by asc nulls last, r.created_at asc
               limit ${TASK_ITEMS_PER_GROUP}`,
        )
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
        await orderGroup(sql`('draft')`, 'approve_purchase_order'),
        await orderGroup(INBOUND_PO, 'receive_purchase_order'),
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
    })
  })

  /* ═══════════════════════════════════════════════════════════ deliveries
   * Inbound goods, from the orders' own recorded dates: when each was ordered,
   * approved and expected, when it finished arriving, and how many units of
   * how many have been received so far (summed from its lines). `view=open`
   * (the default) is what is still inbound; `view=all` adds what has arrived,
   * for the tracking timeline. No carrier or tracking event exists for a
   * purchase order, so none is shown; a parts-network order does record a
   * tracking reference and a shipped date, and those are served beside. */
  app.get('/procurement/deliveries', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const networkIncluded = hasPermission(principal, 'network', 'v')
    const view = ((request.query ?? {}) as Record<string, unknown>).view
    if (view !== undefined && view !== 'open' && view !== 'all') {
      throw badRequest('"view" must be "open" or "all".', 'view')
    }
    const all = view === 'all'
    const today = startOfTodayUtc()

    return withTenant(deps.db, principal, async (tx) => {
      const [counts] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*) filter (where status = 'draft') as awaiting_approval,
                   count(*) filter (where status in ('approved','sent')) as awaiting_delivery,
                   count(*) filter (where status = 'receiving') as partially_received,
                   count(*) filter (where status = 'received') as received,
                   count(*) filter (where status = 'closed') as closed,
                   count(*) filter (where status in ${INBOUND_PO} and expected_at < ${today}::timestamptz) as overdue,
                   count(*) filter (where status in ${INBOUND_PO} and expected_at is null) as no_expected_date
              from purchase_orders
             where deleted_at is null`,
      )

      interface OrderRow {
        id: string
        code: string
        supplier_name: string
        status: string
        ordered_at: Date | string | null
        approved_at: Date | string | null
        expected_at: Date | string | null
        received_at: Date | string | null
        created_at: Date | string
        total_halalas: string | number
        ordered_qty: string | number
        received_qty: string | number
        line_count: string | number
        total: string | number
      }
      const orderRows = await rows<OrderRow>(
        tx,
        sql`select po.id, po.code, po.supplier_name, po.status, po.ordered_at, po.approved_at,
                   po.expected_at, po.received_at, po.created_at, po.total_halalas,
                   coalesce(sum(l.qty), 0) as ordered_qty,
                   coalesce(sum(l.received_qty), 0) as received_qty,
                   count(l.id) as line_count,
                   count(*) over () as total
              from purchase_orders po
              left join purchase_order_lines l on l.purchase_order_id = po.id and l.deleted_at is null
             where po.deleted_at is null
               and ${all ? sql`true` : sql`po.status in ${INBOUND_PO}`}
             group by po.id
             order by ${all ? sql`po.created_at desc` : sql`po.expected_at asc nulls last, po.created_at asc`}
             limit ${MAX_DELIVERY_ROWS}`,
      )
      const orders = orderRows.map((row) => {
        const expectedAt = iso(row.expected_at)
        const inbound = ['approved', 'sent', 'receiving'].includes(row.status)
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
        interface NetOrderRow {
          id: string
          code: string
          member_name: string
          part_name: string
          qty: number
          line_count: string | number
          status: string
          tracking_ref: string | null
          expected_at: Date | string | null
          shipped_at: Date | string | null
          received_at: Date | string | null
          created_at: Date | string
        }
        /* `part_name` and `qty` are the header's summary of the order's lines
         * (migration 0155): line 1's part, the quantity summed. `line_count`
         * lets the screen say a row carries more parts than the one named. */
        const found = await rows<NetOrderRow>(
          tx,
          sql`select o.id, o.code, o.member_name, o.part_name, o.qty, o.status, o.tracking_ref,
                     o.expected_at, o.shipped_at, o.received_at, o.created_at,
                     (select count(*) from parts_network_order_lines l
                       where l.org_id = o.org_id and l.order_id = o.id and l.deleted_at is null) as line_count
                from parts_network_orders o
               where o.deleted_at is null and o.direction = 'outbound'
                 and ${all ? sql`true` : sql`o.status in ('placed','shipped')`}
               order by ${all ? sql`o.created_at desc` : sql`o.expected_at asc nulls last, o.created_at asc`}
               limit ${MAX_DELIVERY_ROWS}`,
        )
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
            overdue:
              ['placed', 'shipped'].includes(row.status) &&
              expectedAt !== null &&
              expectedAt < today.slice(0, 10),
          }
        })
      }

      return {
        asOf: new Date().toISOString(),
        view: all ? 'all' : 'open',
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
    })
  })

  /* ══════════════════════════════════════════════════════════════ summary
   * Spend and lead time, aggregated over every committed order in range.
   *
   *  - **Committed spend** is the VAT-inclusive total of orders from `approved`
   *    onwards, dated by `approved_at` — the moment money was committed. Drafts
   *    are counted separately (`draftsExcluded`), never added in.
   *  - **Lead time** is `ordered_at → received_at` on orders that have fully
   *    arrived, in whole minutes; an order received with no recorded order
   *    date is counted (`receivedWithoutOrderDate`) rather than guessed at.
   *  - **Network spend** is outbound parts-network orders that were not
   *    cancelled, dated by when they were placed.
   *
   *  No savings figure and no supplier "score": savings needs a reference
   *  price nobody records, and a score would be a weighting this code would
   *  have to invent. */
  app.get('/procurement/reports/summary', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const range = parseRange(request)
    const networkIncluded = hasPermission(principal, 'network', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const committed = sql`po.deleted_at is null and po.status in ${COMMITTED_PO}
        and po.approved_at is not null and ${dateRange(sql`po.approved_at`, range)}`

      const [totals] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*) as orders,
                   coalesce(sum(po.subtotal_halalas), 0) as subtotal,
                   coalesce(sum(po.tax_halalas), 0) as tax,
                   coalesce(sum(po.total_halalas), 0) as total
              from purchase_orders po where ${committed}`,
      )
      const [drafts] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*) as orders, coalesce(sum(po.total_halalas), 0) as total
              from purchase_orders po
             where po.deleted_at is null and po.status = 'draft'
               and ${dateRange(sql`po.created_at`, range)}`,
      )
      const bySupplier = await rows<Record<string, number | string | null>>(
        tx,
        sql`select po.supplier_id, po.supplier_name, count(*) as orders,
                   coalesce(sum(po.total_halalas), 0) as total
              from purchase_orders po where ${committed}
             group by po.supplier_id, po.supplier_name
             order by total desc, po.supplier_name asc`,
      )
      const byMonth = await rows<Record<string, number | string>>(
        tx,
        sql`select to_char(po.approved_at at time zone 'UTC', 'YYYY-MM') as month,
                   count(*) as orders, coalesce(sum(po.total_halalas), 0) as total
              from purchase_orders po where ${committed}
             group by 1 order by 1 asc`,
      )

      const received = sql`po.deleted_at is null and po.received_at is not null
        and ${dateRange(sql`po.received_at`, range)}`
      const leadTimes = await rows<Record<string, number | string | null>>(
        tx,
        sql`select po.supplier_id, po.supplier_name, count(*) as samples,
                   round(avg(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as avg_minutes,
                   round(min(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as min_minutes,
                   round(max(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as max_minutes
              from purchase_orders po
             where ${received} and po.ordered_at is not null
             group by po.supplier_id, po.supplier_name
             order by po.supplier_name asc`,
      )
      const [overall] = await rows<Record<string, number | string | null>>(
        tx,
        sql`select count(*) filter (where po.ordered_at is not null) as samples,
                   round(avg(extract(epoch from (po.received_at - po.ordered_at)) / 60)
                     filter (where po.ordered_at is not null))::bigint as avg_minutes,
                   count(*) filter (where po.ordered_at is null) as without_order_date
              from purchase_orders po where ${received}`,
      )

      let network: { orders: number; totalHalalas: number; byMember: unknown[] } | null = null
      if (networkIncluded) {
        const netWhere = sql`o.deleted_at is null and o.direction = 'outbound' and o.status <> 'cancelled'
          and ${dateRange(sql`o.created_at`, range)}`
        const [netTotals] = await rows<Record<string, number | string>>(
          tx,
          sql`select count(*) as orders, coalesce(sum(o.total_halalas), 0) as total
                from parts_network_orders o where ${netWhere}`,
        )
        const byMember = await rows<Record<string, number | string | null>>(
          tx,
          sql`select o.member_id, o.member_name, count(*) as orders,
                     coalesce(sum(o.total_halalas), 0) as total
                from parts_network_orders o where ${netWhere}
               group by o.member_id, o.member_name
               order by total desc, o.member_name asc`,
        )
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
    })
  })

  /* ════════════════════════════════════════════════════════ price compare
   * Every outgoing network request that has received at least one quotation,
   * with its quotations side by side, cheapest first. The comparison figures
   * — lowest and highest pending price and the spread between them — are
   * computed from the quotations themselves; the last purchase-order price for
   * the same SKU is shown beside them as a recorded reference, never as a
   * "saving". Accepting a quotation stays on the Parts Network screen, which
   * owns that transaction. */
  app.get('/procurement/reports/price-compare', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'network', 'v')
    const lastPurchasePriceIncluded = hasPermission(principal, 'procurement', 'v')
    const LIMIT = 100

    return withTenant(deps.db, principal, async (tx) => {
      interface RequestRow {
        id: string
        code: string
        part_name: string
        part_sku: string | null
        part_number: string | null
        qty: number
        status: string
        urgency: string
        needed_by: string | Date | null
        created_at: Date | string
        last_po_price: string | number | null
        total: string | number
      }
      const lastPrice = lastPurchasePriceIncluded
        ? sql`(select l.unit_price_halalas
                 from purchase_order_lines l
                 join purchase_orders po on po.id = l.purchase_order_id
                where r.part_sku is not null and l.part_sku = r.part_sku
                  and l.deleted_at is null and po.deleted_at is null
                order by po.created_at desc, l.sort asc
                limit 1)`
        : sql`null`
      const requests = await rows<RequestRow>(
        tx,
        sql`select r.id, r.code, r.part_name, r.part_sku, r.part_number, r.qty, r.status, r.urgency,
                   r.needed_by, r.created_at, ${lastPrice} as last_po_price,
                   count(*) over () as total
              from parts_network_requests r
             where r.deleted_at is null and r.direction = 'outgoing'
               and exists (select 1 from parts_network_quotations q
                            where q.request_id = r.id and q.deleted_at is null)
             order by r.created_at desc
             limit ${LIMIT}`,
      )

      interface QuoteRow {
        id: string
        code: string
        request_id: string
        member_name: string
        unit_price_halalas: string | number
        qty_available: number
        lead_time_days: number | null
        condition: string
        warranty_months: number | null
        status: string
      }
      const quotes =
        requests.length === 0
          ? []
          : await rows<QuoteRow>(
              tx,
              sql`select q.id, q.code, q.request_id, q.member_name, q.unit_price_halalas, q.qty_available,
                         q.lead_time_days, q.condition, q.warranty_months, q.status
                    from parts_network_quotations q
                   where q.deleted_at is null and q.request_id in ${inList(requests.map((r) => r.id))}
                   order by q.unit_price_halalas asc, q.lead_time_days asc nulls last, q.code asc`,
            )
      const byRequest = new Map<string, QuoteRow[]>()
      for (const quote of quotes) {
        const list = byRequest.get(quote.request_id) ?? []
        list.push(quote)
        byRequest.set(quote.request_id, list)
      }

      /* The tiles count every quoted request, not the hundred listed. */
      const [totals] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(distinct r.id) as requests,
                   count(q.id) as quotations,
                   count(q.id) filter (where q.status = 'pending') as pending
              from parts_network_requests r
              join parts_network_quotations q on q.request_id = r.id and q.deleted_at is null
             where r.deleted_at is null and r.direction = 'outgoing'`,
      )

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
    })
  })

  /* ═════════════════════════════════════════════════════════ availability
   * Stock per part — on hand, reserved, and the available figure `parts`'
   * own presenter derives — with the part's bay and branch, whether it sits
   * at or below its recorded reorder level, what is already on order from
   * open purchase orders, and any pending network quotation that offers it.
   * The tiles count every part in scope, not the page. */
  app.get('/inventory/reports/availability', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const onOrderTracked = hasPermission(principal, 'procurement', 'v')
    const networkIncluded = hasPermission(principal, 'network', 'v')

    const query = (request.query ?? {}) as Record<string, unknown>
    const page = query.page === undefined ? 1 : Number(query.page)
    const pageSize = query.pageSize === undefined ? 50 : Number(query.pageSize)
    if (!Number.isInteger(page) || page < 1) throw badRequest('"page" must be a positive whole number.', 'page')
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
      throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
    }
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const search = q ? sql`and (p.name ilike ${`%${q}%`} or p.sku ilike ${`%${q}%`})` : sql``

    const outstanding = sql`(select coalesce(sum(l.qty - l.received_qty), 0)
                               from purchase_order_lines l
                               join purchase_orders po on po.id = l.purchase_order_id
                              where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
                                and po.status in ${INBOUND_PO} and l.received_qty < l.qty)`

    return withTenant(deps.db, principal, async (tx) => {
      const [summary] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*) as tracked,
                   count(*) filter (where p.on_hand - p.reserved <= 0) as out_of_stock,
                   count(*) filter (where p.on_hand - p.reserved > 0
                                      and p.on_hand - p.reserved <= p.reorder_level) as low,
                   count(*) filter (where p.on_hand - p.reserved > 0
                                      and p.on_hand - p.reserved > p.reorder_level) as in_stock,
                   ${onOrderTracked ? sql`count(*) filter (where ${outstanding} > 0)` : sql`null`} as on_order
              from parts p where p.deleted_at is null`,
      )

      interface PartRow {
        id: string
        sku: string
        name: string
        on_hand: number
        reserved: number
        reorder_level: number
        zone_code: string | null
        branch_id: string | null
        branch_name: string | null
        on_order: string | number | null
        total: string | number
      }
      const parts = await rows<PartRow>(
        tx,
        sql`select p.id, p.sku, p.name, p.on_hand, p.reserved, p.reorder_level, p.zone_code,
                   p.branch_id, b.name as branch_name,
                   ${onOrderTracked ? outstanding : sql`null`} as on_order,
                   count(*) over () as total
              from parts p
              left join branches b on b.id = p.branch_id
             where p.deleted_at is null ${search}
             order by p.name asc, p.sku asc
             limit ${pageSize} offset ${(page - 1) * pageSize}`,
      )

      interface OfferRow {
        part_sku: string
        quotation_code: string
        request_code: string
        member_name: string
        qty_available: number
        unit_price_halalas: string | number
        lead_time_days: number | null
        condition: string
      }
      const offers =
        networkIncluded && parts.length > 0
          ? await rows<OfferRow>(
              tx,
              sql`select r.part_sku, q.code as quotation_code, r.code as request_code, q.member_name,
                         q.qty_available, q.unit_price_halalas, q.lead_time_days, q.condition
                    from parts_network_quotations q
                    join parts_network_requests r on r.id = q.request_id and r.deleted_at is null
                   where q.deleted_at is null and q.status = 'pending'
                     and r.part_sku in ${inList(parts.map((p) => p.sku))}
                   order by q.unit_price_halalas asc, q.code asc`,
            )
          : []
      const offersBySku = new Map<string, OfferRow[]>()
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
    })
  })
  /* ═════════════════════════════════════════════════════════ open payables
   * What is owed to suppliers on purchase orders, and what has actually been
   * captured against them — two sums the screen must not confuse (§A10).
   *
   *  - `openOrders` is the **committed** total: the VAT-inclusive total of
   *    every purchase order that is neither a draft nor closed. It is a
   *    commitment, not a payment, and no money has left because of it.
   *  - `capturedPayments` is what has actually been **captured**: payments
   *    recorded against the supplier bills those orders were invoiced on. A
   *    capture is money that left.
   *
   *  The two are never subtracted from each other. An order's total and a
   *  bill's gross are different documents' figures — the bill is the
   *  supplier's own tax invoice, and a goods receipt clears only part of an
   *  order — so "order total minus paid" would be a number neither document
   *  states. Each figure is reported against the document that owns it.
   *
   *  A capture is possible only through the one boundary that exists for it:
   *  `POST /accounting/supplier-bills/:id/payments`, which needs a supplier
   *  bill, the grant that moves cash (`payments:c`), sight of the ledger
   *  (`accounting:v`) and approval authority — and refuses an impersonated
   *  session. This report says which of those is missing, in the server's
   *  own vocabulary; the screen words it in the reader's language. */
  app.get('/procurement/reports/open-payables', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')

    const query = (request.query ?? {}) as Record<string, unknown>
    const page = query.page === undefined ? 1 : Number(query.page)
    const pageSize = query.pageSize === undefined ? 25 : Number(query.pageSize)
    if (!Number.isInteger(page) || page < 1) {
      throw badRequest('"page" must be a positive whole number.', 'page')
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
      throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
    }

    /* The three grants the pay route checks, and the impersonation it
     * refuses. An impersonated principal may read this report and may not
     * capture. */
    const mayCapture =
      hasPermission(principal, 'payments', 'c') &&
      hasPermission(principal, 'accounting', 'v') &&
      hasPermission(principal, 'approvals', 'a') &&
      !isImpersonating(principal)

    return withTenant(deps.db, principal, async (tx) => {
      /* The committed totals — over every open order, never over the page. */
      const [totals] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*)::int                                    as orders,
                   coalesce(sum(po.subtotal_halalas), 0)::bigint      as subtotal,
                   coalesce(sum(po.tax_halalas), 0)::bigint           as tax,
                   coalesce(sum(po.total_halalas), 0)::bigint         as total
              from purchase_orders po
             where po.deleted_at is null and po.status in ${OPEN_PO}`,
      )
      /* What has actually been captured: payments recorded against the
       * supplier bills those open orders were invoiced on. */
      const [captured] = await rows<Record<string, number | string>>(
        tx,
        sql`select count(*)::int                                     as payments,
                   coalesce(sum(sp.amount_halalas), 0)::bigint        as total
              from supplier_bill_payments sp
              join supplier_bills sb
                on sb.id = sp.supplier_bill_id and sb.deleted_at is null
             where sp.deleted_at is null
               and sb.purchase_order_id is not null
               and sb.purchase_order_id in (
                     select po.id from purchase_orders po
                      where po.deleted_at is null and po.status in ${OPEN_PO})`,
      )

      interface OrderRow {
        id: string
        code: string
        supplier_id: string | null
        supplier_name: string
        status: string
        total_halalas: string | number
        subtotal_halalas: string | number
        tax_halalas: string | number
        ordered_at: Date | string | null
        expected_at: Date | string | null
        bill_id: string | null
        bill_code: string | null
        bill_status: string | null
        bill_paid: string | number | null
        bill_balance: string | number | null
        total: number
      }
      /* One row per order, with the bill a capture would go against: the
       * payable one first (the oldest that still owes something), so the
       * screen points at the bill that can actually be paid. */
      const orderRows = await rows<OrderRow>(
        tx,
        sql`select po.id, po.code, po.supplier_id, po.supplier_name, po.status,
                   po.total_halalas, po.subtotal_halalas, po.tax_halalas,
                   po.ordered_at, po.expected_at,
                   b.id as bill_id, b.code as bill_code, b.status as bill_status,
                   b.paid_halalas as bill_paid,
                   (b.gross_halalas - b.paid_halalas) as bill_balance,
                   count(*) over ()::int as total
              from purchase_orders po
              left join lateral (
                select sb.id, sb.code, sb.status, sb.paid_halalas, sb.gross_halalas
                  from supplier_bills sb
                 where sb.purchase_order_id = po.id and sb.deleted_at is null
                 order by (case when sb.status in ('posted', 'partially_paid')
                                   and sb.paid_halalas < sb.gross_halalas
                              then 0 else 1 end),
                          sb.bill_date asc, sb.id asc
                 limit 1
              ) b on true
             where po.deleted_at is null and po.status in ${OPEN_PO}
             order by po.created_at desc, po.id desc
             limit ${pageSize} offset ${(page - 1) * pageSize}`,
      )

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
    })
  })
}
