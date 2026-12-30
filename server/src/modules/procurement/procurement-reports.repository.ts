/** Procurement report queries: the only file behind the procurement read
 *  models that builds SQL.
 *
 *  Every function takes the caller's transaction (`tx`), so each figure is
 *  aggregated over exactly the rows the caller's row-level security leaves
 *  visible. Nothing here decides who may see what or shapes a reply; that is
 *  `procurement-reports.service.ts`. Money comes back as the driver returns
 *  it (bigint sums as strings); the service turns it into numbers. */
import { sql, type SQL } from 'drizzle-orm'
import { OPEN_PURCHASE_ORDER_STATUSES } from '@salis/contract'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

type Num = number | string
type Totals = Record<string, Num>

export interface DateRange {
  from: string | null
  to: string | null
}

function inList(values: readonly string[]): SQL {
  return sql`(${sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )})`
}

/** `(column at time zone 'UTC')::date` between the bounds, as SQL to `and`. */
function dateRange(column: SQL, range: DateRange): SQL {
  const parts: SQL[] = []
  if (range.from) parts.push(sql`(${column} at time zone 'UTC')::date >= ${range.from}::date`)
  if (range.to) parts.push(sql`(${column} at time zone 'UTC')::date <= ${range.to}::date`)
  return parts.length === 0 ? sql`true` : sql.join(parts, sql` and `)
}

/** Purchase-order statuses that commit money: approved onwards. A draft is a
 *  proposal, and is reported separately rather than counted as spend. */
const COMMITTED_PO = sql`('approved','sent','receiving','received','closed')`
/** The open purchase orders — the ones whose goods have not all arrived —
 *  from the one list in the contract, so this report cannot disagree with
 *  the procurement portal or the role dashboards about which orders are
 *  open. A received order is not open: its goods have arrived. */
const INBOUND_PO = inList(OPEN_PURCHASE_ORDER_STATUSES)
/** Purchase-order statuses that are committed but not settled: the money is
 *  owed and the order or its bill is still open. A draft is a proposal and a
 *  closed order is done, so neither is in it.
 *
 *  This is deliberately **not** the open-order list above. The two answer
 *  different questions: "are the goods still to come?" (open orders) and
 *  "is the money still owed?" (unsettled orders). A received order has had
 *  its goods and may still owe its money, so it stays on the list a capture
 *  is made from — it is simply no longer an open order. */
const UNSETTLED_PO = sql`('approved','sent','receiving','received')`

/* ------------------------------------------------------------------ tasks */

export interface TaskRequisitionRow {
  id: string
  code: string
  requester_name: string
  estimated_total_halalas: Num
  needed_by: string | Date | null
  created_at: Date | string
  submitted_by: string | null
  total: Num
}

/** Requisitions in one status, soonest needed first, with the full count. */
export async function listRequisitionsInStatus(tx: Tx, status: string, limit: number): Promise<TaskRequisitionRow[]> {
  return rows<TaskRequisitionRow>(
    tx,
    sql`select id, code, requester_name, estimated_total_halalas, needed_by, created_at,
               submitted_by, count(*) over () as total
          from requisitions
         where deleted_at is null and status = ${status}
         order by needed_by asc nulls last, created_at asc
         limit ${limit}`,
  )
}

export interface TaskOrderRow {
  id: string
  code: string
  supplier_name: string
  total_halalas: Num
  expected_at: Date | string | null
  created_at: Date | string
  submitted_by: string | null
  total: Num
}

/** Purchase orders waiting on approval (`draft`) or on goods (`inbound`),
 *  soonest expected first, with the full count. */
export async function listOrdersAwaiting(tx: Tx, stage: 'draft' | 'inbound', limit: number): Promise<TaskOrderRow[]> {
  const statuses = stage === 'draft' ? sql`('draft')` : INBOUND_PO
  return rows<TaskOrderRow>(
    tx,
    sql`select id, code, supplier_name, total_halalas, expected_at, created_at, submitted_by,
               count(*) over () as total
          from purchase_orders
         where deleted_at is null and status in ${statuses}
         order by expected_at asc nulls last, created_at asc
         limit ${limit}`,
  )
}

export interface TaskNetworkRequestRow {
  id: string
  code: string
  part_name: string
  qty: number
  needed_by: string | Date | null
  created_at: Date | string
  pending: Num
  total: Num
}

/** Outgoing parts-network requests in one status, with their pending
 *  quotation count and the full count. */
export async function listOutgoingRequestsInStatus(
  tx: Tx,
  status: string,
  limit: number,
): Promise<TaskNetworkRequestRow[]> {
  return rows<TaskNetworkRequestRow>(
    tx,
    sql`select r.id, r.code, r.part_name, r.qty, r.needed_by, r.created_at,
               (select count(*) from parts_network_quotations q
                 where q.request_id = r.id and q.deleted_at is null and q.status = 'pending') as pending,
               count(*) over () as total
          from parts_network_requests r
         where r.deleted_at is null and r.direction = 'outgoing' and r.status = ${status}
         order by r.needed_by asc nulls last, r.created_at asc
         limit ${limit}`,
  )
}

/* ------------------------------------------------------------- deliveries */

/** Purchase orders counted by where they are, over every visible order.
 *  `today` is the start of today in UTC: an inbound order expected before it
 *  is overdue. */
export async function deliveryCounts(tx: Tx, today: string): Promise<Totals | undefined> {
  const [counts] = await rows<Totals>(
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
  return counts
}

export interface DeliveryOrderRow {
  id: string
  code: string
  supplier_name: string
  status: string
  ordered_at: Date | string | null
  approved_at: Date | string | null
  expected_at: Date | string | null
  received_at: Date | string | null
  created_at: Date | string
  total_halalas: Num
  ordered_qty: Num
  received_qty: Num
  line_count: Num
  total: Num
}

/** Purchase orders with their ordered and received quantities summed from
 *  the lines: the inbound ones soonest expected first, or (`all`) every order
 *  newest first. */
export async function listDeliveryOrders(tx: Tx, all: boolean, limit: number): Promise<DeliveryOrderRow[]> {
  return rows<DeliveryOrderRow>(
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
         limit ${limit}`,
  )
}

export interface NetworkDeliveryRow {
  id: string
  code: string
  member_name: string
  part_name: string
  qty: number
  line_count: Num
  status: string
  tracking_ref: string | null
  expected_at: Date | string | null
  shipped_at: Date | string | null
  received_at: Date | string | null
  created_at: Date | string
}

/** Outbound parts-network orders: still in flight, or (`all`) every one.
 *  `part_name` and `qty` are the header's summary of the order's lines
 *  (migration 0155): line 1's part, the quantity summed. `line_count` lets the
 *  screen say a row carries more parts than the one named. */
export async function listNetworkDeliveries(tx: Tx, all: boolean, limit: number): Promise<NetworkDeliveryRow[]> {
  return rows<NetworkDeliveryRow>(
    tx,
    sql`select o.id, o.code, o.member_name, o.part_name, o.qty, o.status, o.tracking_ref,
               o.expected_at, o.shipped_at, o.received_at, o.created_at,
               (select count(*) from parts_network_order_lines l
                 where l.org_id = o.org_id and l.order_id = o.id and l.deleted_at is null) as line_count
          from parts_network_orders o
         where o.deleted_at is null and o.direction = 'outbound'
           and ${all ? sql`true` : sql`o.status in ('placed','shipped')`}
         order by ${all ? sql`o.created_at desc` : sql`o.expected_at asc nulls last, o.created_at asc`}
         limit ${limit}`,
  )
}

/* ---------------------------------------------------------------- summary */

/** Committed orders in range, dated by when they were approved. */
function committedIn(range: DateRange): SQL {
  return sql`po.deleted_at is null and po.status in ${COMMITTED_PO}
    and po.approved_at is not null and ${dateRange(sql`po.approved_at`, range)}`
}

/** Orders that have fully arrived in range, dated by when they arrived. */
function receivedIn(range: DateRange): SQL {
  return sql`po.deleted_at is null and po.received_at is not null
    and ${dateRange(sql`po.received_at`, range)}`
}

/** Outbound network orders that were not cancelled, dated by when placed. */
function networkSpendIn(range: DateRange): SQL {
  return sql`o.deleted_at is null and o.direction = 'outbound' and o.status <> 'cancelled'
    and ${dateRange(sql`o.created_at`, range)}`
}

export async function committedTotals(tx: Tx, range: DateRange): Promise<Totals | undefined> {
  const [totals] = await rows<Totals>(
    tx,
    sql`select count(*) as orders,
               coalesce(sum(po.subtotal_halalas), 0) as subtotal,
               coalesce(sum(po.tax_halalas), 0) as tax,
               coalesce(sum(po.total_halalas), 0) as total
          from purchase_orders po where ${committedIn(range)}`,
  )
  return totals
}

export async function draftTotals(tx: Tx, range: DateRange): Promise<Totals | undefined> {
  const [drafts] = await rows<Totals>(
    tx,
    sql`select count(*) as orders, coalesce(sum(po.total_halalas), 0) as total
          from purchase_orders po
         where po.deleted_at is null and po.status = 'draft'
           and ${dateRange(sql`po.created_at`, range)}`,
  )
  return drafts
}

export async function committedBySupplier(tx: Tx, range: DateRange): Promise<Array<Record<string, Num | null>>> {
  return rows<Record<string, Num | null>>(
    tx,
    sql`select po.supplier_id, po.supplier_name, count(*) as orders,
               coalesce(sum(po.total_halalas), 0) as total
          from purchase_orders po where ${committedIn(range)}
         group by po.supplier_id, po.supplier_name
         order by total desc, po.supplier_name asc`,
  )
}

export async function committedByMonth(tx: Tx, range: DateRange): Promise<Totals[]> {
  return rows<Totals>(
    tx,
    sql`select to_char(po.approved_at at time zone 'UTC', 'YYYY-MM') as month,
               count(*) as orders, coalesce(sum(po.total_halalas), 0) as total
          from purchase_orders po where ${committedIn(range)}
         group by 1 order by 1 asc`,
  )
}

/** Ordered-to-received time per supplier, in whole minutes, over the orders
 *  that recorded an order date. */
export async function leadTimesBySupplier(tx: Tx, range: DateRange): Promise<Array<Record<string, Num | null>>> {
  return rows<Record<string, Num | null>>(
    tx,
    sql`select po.supplier_id, po.supplier_name, count(*) as samples,
               round(avg(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as avg_minutes,
               round(min(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as min_minutes,
               round(max(extract(epoch from (po.received_at - po.ordered_at)) / 60))::bigint as max_minutes
          from purchase_orders po
         where ${receivedIn(range)} and po.ordered_at is not null
         group by po.supplier_id, po.supplier_name
         order by po.supplier_name asc`,
  )
}

/** The overall lead time, and how many received orders had no order date. */
export async function overallLeadTime(tx: Tx, range: DateRange): Promise<Record<string, Num | null> | undefined> {
  const [overall] = await rows<Record<string, Num | null>>(
    tx,
    sql`select count(*) filter (where po.ordered_at is not null) as samples,
               round(avg(extract(epoch from (po.received_at - po.ordered_at)) / 60)
                 filter (where po.ordered_at is not null))::bigint as avg_minutes,
               count(*) filter (where po.ordered_at is null) as without_order_date
          from purchase_orders po where ${receivedIn(range)}`,
  )
  return overall
}

export async function networkSpendTotals(tx: Tx, range: DateRange): Promise<Totals | undefined> {
  const [totals] = await rows<Totals>(
    tx,
    sql`select count(*) as orders, coalesce(sum(o.total_halalas), 0) as total
          from parts_network_orders o where ${networkSpendIn(range)}`,
  )
  return totals
}

export async function networkSpendByMember(tx: Tx, range: DateRange): Promise<Array<Record<string, Num | null>>> {
  return rows<Record<string, Num | null>>(
    tx,
    sql`select o.member_id, o.member_name, count(*) as orders,
               coalesce(sum(o.total_halalas), 0) as total
          from parts_network_orders o where ${networkSpendIn(range)}
         group by o.member_id, o.member_name
         order by total desc, o.member_name asc`,
  )
}

/* ---------------------------------------------------------- price compare */

export interface QuotedRequestRow {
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
  last_po_price: Num | null
  total: Num
}

/** Outgoing network requests that have at least one quotation, newest first.
 *  With `withLastPurchasePrice`, each carries the unit price on the latest
 *  purchase-order line for the same SKU; otherwise that column is null. */
export async function listQuotedRequests(
  tx: Tx,
  withLastPurchasePrice: boolean,
  limit: number,
): Promise<QuotedRequestRow[]> {
  const lastPrice = withLastPurchasePrice
    ? sql`(select l.unit_price_halalas
             from purchase_order_lines l
             join purchase_orders po on po.id = l.purchase_order_id
            where r.part_sku is not null and l.part_sku = r.part_sku
              and l.deleted_at is null and po.deleted_at is null
            order by po.created_at desc, l.sort asc
            limit 1)`
    : sql`null`
  return rows<QuotedRequestRow>(
    tx,
    sql`select r.id, r.code, r.part_name, r.part_sku, r.part_number, r.qty, r.status, r.urgency,
               r.needed_by, r.created_at, ${lastPrice} as last_po_price,
               count(*) over () as total
          from parts_network_requests r
         where r.deleted_at is null and r.direction = 'outgoing'
           and exists (select 1 from parts_network_quotations q
                        where q.request_id = r.id and q.deleted_at is null)
         order by r.created_at desc
         limit ${limit}`,
  )
}

export interface QuotationRow {
  id: string
  code: string
  request_id: string
  member_name: string
  unit_price_halalas: Num
  qty_available: number
  lead_time_days: number | null
  condition: string
  warranty_months: number | null
  status: string
}

/** The quotations on these requests, cheapest first. */
export async function listQuotationsForRequests(tx: Tx, requestIds: readonly string[]): Promise<QuotationRow[]> {
  if (requestIds.length === 0) return []
  return rows<QuotationRow>(
    tx,
    sql`select q.id, q.code, q.request_id, q.member_name, q.unit_price_halalas, q.qty_available,
               q.lead_time_days, q.condition, q.warranty_months, q.status
          from parts_network_quotations q
         where q.deleted_at is null and q.request_id in ${inList(requestIds)}
         order by q.unit_price_halalas asc, q.lead_time_days asc nulls last, q.code asc`,
  )
}

/** Every quoted request and its quotations counted, not only the page. */
export async function quotationTotals(tx: Tx): Promise<Totals | undefined> {
  const [totals] = await rows<Totals>(
    tx,
    sql`select count(distinct r.id) as requests,
               count(q.id) as quotations,
               count(q.id) filter (where q.status = 'pending') as pending
          from parts_network_requests r
          join parts_network_quotations q on q.request_id = r.id and q.deleted_at is null
         where r.deleted_at is null and r.direction = 'outgoing'`,
  )
  return totals
}

/* ----------------------------------------------------------- availability */

/** What is still to arrive for a part from inbound purchase orders. */
const OUTSTANDING_ON_ORDER = sql`(select coalesce(sum(l.qty - l.received_qty), 0)
                                    from purchase_order_lines l
                                    join purchase_orders po on po.id = l.purchase_order_id
                                   where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
                                     and po.status in ${INBOUND_PO} and l.received_qty < l.qty)`

/** Parts counted by stock position over every visible part. The on-order
 *  count is null unless `withOnOrder`. */
export async function availabilitySummary(tx: Tx, withOnOrder: boolean): Promise<Totals | undefined> {
  const [summary] = await rows<Totals>(
    tx,
    sql`select count(*) as tracked,
               count(*) filter (where p.on_hand - p.reserved <= 0) as out_of_stock,
               count(*) filter (where p.on_hand - p.reserved > 0
                                  and p.on_hand - p.reserved <= p.reorder_level) as low,
               count(*) filter (where p.on_hand - p.reserved > 0
                                  and p.on_hand - p.reserved > p.reorder_level) as in_stock,
               ${withOnOrder ? sql`count(*) filter (where ${OUTSTANDING_ON_ORDER} > 0)` : sql`null`} as on_order
          from parts p where p.deleted_at is null`,
  )
  return summary
}

export interface PartAvailabilityRow {
  id: string
  sku: string
  name: string
  on_hand: number
  reserved: number
  reorder_level: number
  zone_code: string | null
  branch_id: string | null
  branch_name: string | null
  on_order: Num | null
  total: Num
}

/** One page of parts by name, optionally matching `q` on name or SKU. */
export async function listPartAvailability(
  tx: Tx,
  options: { withOnOrder: boolean; q: string; page: number; pageSize: number },
): Promise<PartAvailabilityRow[]> {
  const { withOnOrder, q, page, pageSize } = options
  const search = q ? sql`and (p.name ilike ${`%${q}%`} or p.sku ilike ${`%${q}%`})` : sql``
  return rows<PartAvailabilityRow>(
    tx,
    sql`select p.id, p.sku, p.name, p.on_hand, p.reserved, p.reorder_level, p.zone_code,
               p.branch_id, b.name as branch_name,
               ${withOnOrder ? OUTSTANDING_ON_ORDER : sql`null`} as on_order,
               count(*) over () as total
          from parts p
          left join branches b on b.id = p.branch_id
         where p.deleted_at is null ${search}
         order by p.name asc, p.sku asc
         limit ${pageSize} offset ${(page - 1) * pageSize}`,
  )
}

export interface PendingOfferRow {
  part_sku: string
  quotation_code: string
  request_code: string
  member_name: string
  qty_available: number
  unit_price_halalas: Num
  lead_time_days: number | null
  condition: string
}

/** Pending network quotations offering any of these SKUs, cheapest first. */
export async function listPendingOffersForSkus(tx: Tx, skus: readonly string[]): Promise<PendingOfferRow[]> {
  if (skus.length === 0) return []
  return rows<PendingOfferRow>(
    tx,
    sql`select r.part_sku, q.code as quotation_code, r.code as request_code, q.member_name,
               q.qty_available, q.unit_price_halalas, q.lead_time_days, q.condition
          from parts_network_quotations q
          join parts_network_requests r on r.id = q.request_id and r.deleted_at is null
         where q.deleted_at is null and q.status = 'pending'
           and r.part_sku in ${inList(skus)}
         order by q.unit_price_halalas asc, q.code asc`,
  )
}

/* ---------------------------------------------------------- open payables */

/** The committed totals over every order the organization still owes money
 *  on, never over a page.
 *
 *  The set is the unsettled one, not the open-order list: a received order
 *  has had its goods and may still owe its money, so it stays here. The
 *  open-order figures — the goods still to come — are
 *  `openPurchaseOrderTotals` below. */
export async function openOrderTotals(tx: Tx): Promise<Totals | undefined> {
  const [totals] = await rows<Totals>(
    tx,
    sql`select count(*)::int                                    as orders,
               coalesce(sum(po.subtotal_halalas), 0)::bigint      as subtotal,
               coalesce(sum(po.tax_halalas), 0)::bigint           as tax,
               coalesce(sum(po.total_halalas), 0)::bigint         as total
          from purchase_orders po
         where po.deleted_at is null and po.status in ${UNSETTLED_PO}`,
  )
  return totals
}

/** The **open** purchase orders — the ones whose goods have not all arrived —
 *  counted and summed over every one of them, never over a page.
 *
 *  The set is the one list in the contract, so a received order is not
 *  counted: its goods are in. This is the figure the procurement portal and
 *  the role dashboards show. */
export async function openPurchaseOrderTotals(tx: Tx): Promise<Totals | undefined> {
  const [totals] = await rows<Totals>(
    tx,
    sql`select count(*)::int                             as orders,
               coalesce(sum(po.total_halalas), 0)::bigint as total
          from purchase_orders po
         where po.deleted_at is null and po.status in ${INBOUND_PO}`,
  )
  return totals
}

/** What has actually been captured: payments recorded against the supplier
 *  bills the open orders were invoiced on. */
export async function capturedOnOpenOrders(tx: Tx): Promise<Totals | undefined> {
  const [captured] = await rows<Totals>(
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
                  where po.deleted_at is null and po.status in ${UNSETTLED_PO})`,
  )
  return captured
}

export interface OpenOrderRow {
  id: string
  code: string
  supplier_id: string | null
  supplier_name: string
  status: string
  total_halalas: Num
  subtotal_halalas: Num
  tax_halalas: Num
  ordered_at: Date | string | null
  expected_at: Date | string | null
  bill_id: string | null
  bill_code: string | null
  bill_status: string | null
  bill_paid: Num | null
  bill_balance: Num | null
  total: number
}

/** One page of open orders, newest first, each with the bill a capture would
 *  go against: the payable one first (the oldest that still owes something),
 *  so the screen points at the bill that can actually be paid. */
export async function listOpenOrdersWithBill(tx: Tx, page: number, pageSize: number): Promise<OpenOrderRow[]> {
  return rows<OpenOrderRow>(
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
         where po.deleted_at is null and po.status in ${UNSETTLED_PO}
         order by po.created_at desc, po.id desc
         limit ${pageSize} offset ${(page - 1) * pageSize}`,
  )
}
