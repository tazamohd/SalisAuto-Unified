/** Auto-reorder: every query behind the reorder status and the evaluation —
 *  the per-organization evaluation lock, the rule states with their stock and
 *  covering documents, and recording a drafted requisition on its rule.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched. The requisition code sequence and lines
 *  are written by `services/procurement`, not here.
 */
import { and, eq, sql, type SQL } from 'drizzle-orm'
import { reorderRules, requisitions } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RequisitionRow = typeof requisitions.$inferSelect

/** Requisition statuses that still mean "we are going to buy this". */
const OPEN_REQUISITION = sql`('draft','submitted','approved')`
/** Purchase-order statuses whose short lines are still inbound. */
const OPEN_PURCHASE_ORDER = sql`('draft','approved','sent','receiving')`

export interface RuleState {
  id: string
  part_id: string
  reorder_point: number
  reorder_qty: number
  preferred_supplier_id: string | null
  status: 'active' | 'paused'
  paused_at: Date | string | null
  last_triggered_at: Date | string | null
  last_requisition_id: string | null
  notes: string | null
  version: number
  sku: string
  part_name: string
  on_hand: number
  reserved: number
  reorder_level: number
  supplier_name: string | null
  supplier_code: string | null
  last_requisition_code: string | null
  last_requisition_status: string | null
  open_requisition_code: string | null
  open_po_code: string | null
  last_po_price: number | string | null
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Every live rule on a live part, with the facts "is it due?" and "is it
 *  covered?" need. Read under the caller's RLS context, so another tenant's
 *  rules, parts and documents simply do not exist here. */
export async function loadRuleStates(tx: Tx): Promise<RuleState[]> {
  return rows<RuleState>(
    tx,
    sql`
      select rr.id, rr.part_id, rr.reorder_point, rr.reorder_qty, rr.preferred_supplier_id,
             rr.status, rr.paused_at, rr.last_triggered_at, rr.last_requisition_id, rr.notes,
             rr.version,
             p.sku, p.name as part_name, p.on_hand, p.reserved, p.reorder_level,
             s.name as supplier_name, s.code as supplier_code,
             lr.code as last_requisition_code, lr.status as last_requisition_status,
             (select r.code
                from requisition_lines l
                join requisitions r on r.id = l.requisition_id
               where l.part_sku = p.sku and l.deleted_at is null and r.deleted_at is null
                 and r.status in ${OPEN_REQUISITION}
               order by r.created_at desc
               limit 1) as open_requisition_code,
             (select po.code
                from purchase_order_lines l
                join purchase_orders po on po.id = l.purchase_order_id
               where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
                 and po.status in ${OPEN_PURCHASE_ORDER} and l.received_qty < l.qty
               order by po.created_at desc
               limit 1) as open_po_code,
             (select l.unit_price_halalas
                from purchase_order_lines l
                join purchase_orders po on po.id = l.purchase_order_id
               where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
               order by po.created_at desc, l.sort asc
               limit 1) as last_po_price
        from reorder_rules rr
        join parts p on p.id = rr.part_id and p.deleted_at is null
        left join suppliers s on s.id = rr.preferred_supplier_id and s.deleted_at is null
        left join requisitions lr on lr.id = rr.last_requisition_id and lr.deleted_at is null
       where rr.deleted_at is null
       order by p.name asc, p.sku asc`,
  )
}

/** A transaction-scoped advisory lock keyed on the organization. */
export async function lockEvaluation(tx: Tx, orgId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`reorder-evaluate:${orgId}`}, 0))`,
  )
}

export async function insertRequisition(
  tx: Tx,
  values: typeof requisitions.$inferInsert,
): Promise<RequisitionRow | undefined> {
  const [created] = await tx.insert(requisitions).values(values).returning()
  return created
}

/** Stamps the rule with the run that drafted a requisition for it. */
export async function markRuleTriggered(tx: Tx, ruleId: string, requisitionId: string, userId: string): Promise<void> {
  await tx
    .update(reorderRules)
    .set({ lastTriggeredAt: sql`now()`, lastRequisitionId: requisitionId, updatedBy: userId })
    .where(and(eq(reorderRules.id, ruleId)))
}
