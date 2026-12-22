/** Inventory: every query behind stock movements, reservations, the
 *  cross-branch stock view and the stock reports.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. A part reference (`ref`) is its
 *  id or its SKU.
 */
import { and, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import { STOCK_POSTING_SOURCE } from '../../accounting/stock-posting'
import { branches, inventoryMovements, journalEntries, journalLines, parts } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PartRow = typeof parts.$inferSelect
export type MovementRow = typeof inventoryMovements.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const byRef = (ref: string) => and(isNull(parts.deletedAt), sql`(${parts.id} = ${ref} or ${parts.sku} = ${ref})`)

/* ─────────────────────────────────────────────────────────────── parts */

/** SELECT … FOR UPDATE: the quantity a movement checks is the quantity it
 *  writes against. */
export async function lockPart(tx: Tx, ref: string): Promise<PartRow | undefined> {
  const [row] = await tx.select().from(parts).where(byRef(ref)).limit(1).for('update')
  return row
}

export async function findPart(tx: Tx, ref: string): Promise<PartRow | undefined> {
  const [row] = await tx.select().from(parts).where(byRef(ref)).limit(1)
  return row
}

export async function updatePart(
  tx: Tx,
  id: string,
  values: Partial<
    Pick<PartRow, 'onHand' | 'reserved' | 'costHalalas' | 'costIsEstimated' | 'branchId'>
  > & { updatedBy: string },
): Promise<PartRow | undefined> {
  const [row] = await tx.update(parts).set(values).where(eq(parts.id, id)).returning()
  return row
}

/** The price this part was last bought for: the unit price on the newest
 *  purchase-order line for the same SKU. Null when the part has never been
 *  bought.
 *
 *  This is the estimate a missing part cost falls back to (task 3.3.1,
 *  decision D2) — a last price, not a current price, so whatever it produces
 *  is marked as an estimate. The newest order wins, and the line order breaks
 *  a tie inside one order, exactly as the reorder report reads it. */
export async function lastPurchasePriceForPart(
  tx: Tx,
  sku: string,
): Promise<{ unitPriceHalalas: number; poCode: string | null; orderedAt: Date | null } | null> {
  const [row] = await rows<{
    unit_price_halalas: string | number
    po_code: string | null
    ordered_at: Date | null
  }>(
    tx,
    sql`select l.unit_price_halalas, po.code as po_code, po.ordered_at as ordered_at
          from purchase_order_lines l
          join purchase_orders po on po.id = l.purchase_order_id
         where l.part_sku = ${sku}
           and l.deleted_at is null
           and po.deleted_at is null
           and po.org_id = l.org_id
         order by po.created_at desc, l.sort asc
         limit 1`,
  )
  if (!row) return null
  return {
    unitPriceHalalas: Number(row.unit_price_halalas),
    poCode: row.po_code ?? null,
    orderedAt: row.ordered_at ?? null,
  }
}

/* ──────────────────────────────────────────────────────────── movements */

export async function insertMovement(tx: Tx, values: typeof inventoryMovements.$inferInsert): Promise<void> {
  await tx.insert(inventoryMovements).values(values)
}

export function listMovements(tx: Tx, partId: string) {
  return tx
    .select()
    .from(inventoryMovements)
    .where(eq(inventoryMovements.partId, partId))
    .orderBy(inventoryMovements.createdAt, inventoryMovements.id)
}

/** The journal lines the given stock movements posted, in posting order. One
 *  query for the whole ledger rather than one per movement. */
export function stockPostingLines(tx: Tx, movementIds: readonly string[]) {
  return tx
    .select({
      sourceId: journalEntries.sourceId,
      entryId: journalEntries.id,
      code: journalEntries.code,
      accountCode: journalLines.accountCode,
      debitHalalas: journalLines.debitHalalas,
    })
    .from(journalEntries)
    .innerJoin(journalLines, eq(journalLines.journalEntryId, journalEntries.id))
    .where(
      and(
        eq(journalEntries.source, STOCK_POSTING_SOURCE),
        inArray(journalEntries.sourceId, [...movementIds]),
        isNull(journalEntries.deletedAt),
      ),
    )
    .orderBy(journalLines.sort)
}

/* ──────────────────────────────────────────────────── cross-branch view */

export function listBranches(tx: Tx) {
  return tx
    .select({ id: branches.id, name: branches.name, nameAr: branches.nameAr, isMain: branches.isMain })
    .from(branches)
    .where(isNull(branches.deletedAt))
    .orderBy(desc(branches.isMain), branches.name, branches.id)
}

/** One row of `stock_network()` (`drizzle/0137`), as the driver returns it. */
export interface NetworkRow {
  part_id: string
  sku: string
  name: string
  reorder_level: number
  total_on_hand: number
  reserved: number
  home_branch_id: string | null
  by_branch: Record<string, number> | null
  allocated: string | number
  total_count: string | number
}

/** Reads through `stock_network()` rather than `parts`, because `r_branch`
 *  would hide other branches' parts from a branch-scoped caller. The function
 *  selects quantities only — never a price or a cost. */
export function stockNetwork(
  tx: Tx,
  filter: { q: string | null; low: boolean; limit: number; offset: number },
): Promise<NetworkRow[]> {
  return rows<NetworkRow>(
    tx,
    sql`select * from stock_network(${filter.q}, ${filter.low}, ${filter.limit}, ${filter.offset})`,
  )
}

/* ──────────────────────────────────────────────────────────────── reports */

export interface ValuationTotals {
  tracked: number
  units_on_hand: string | number
  units_reserved: string | number
  low_count: number
  out_count: number
  in_stock_count: number
  cost_value: string | number
  without_cost: number
  retail_value: string | number
}

/** Aggregates over every part the caller can see. Money is summed by the
 *  database as a bigint, so no total passes through a float. "Low" is
 *  `on_hand <= reorder_level`, the rule the low-stock list uses too. */
export async function valuationTotals(tx: Tx): Promise<ValuationTotals | undefined> {
  const [totals] = await rows<ValuationTotals>(
    tx,
    sql`select
          count(*)::int                                                    as tracked,
          coalesce(sum(p.on_hand), 0)::bigint                             as units_on_hand,
          coalesce(sum(p.reserved), 0)::bigint                            as units_reserved,
          count(*) filter (where p.on_hand <= p.reorder_level)::int       as low_count,
          count(*) filter (where p.on_hand <= 0)::int                     as out_count,
          count(*) filter (where p.on_hand > p.reorder_level)::int        as in_stock_count,
          coalesce(sum(p.cost_halalas * p.on_hand), 0)::bigint             as cost_value,
          count(*) filter (where p.cost_halalas is null)::int              as without_cost,
          coalesce(sum(p.price_halalas * p.on_hand), 0)::bigint           as retail_value
        from parts p
       where p.deleted_at is null`,
  )
  return totals
}

export interface LowStockRow {
  id: string
  sku: string
  name: string
  on_hand: number
  reserved: number
  reorder_level: number
  price_halalas: string | number
  cost_halalas: string | number | null
  shortfall: number
  total: number
}

/** Parts at or below their reorder level, biggest shortfall first. Every row
 *  carries the total match count. */
export function lowStockRows(
  tx: Tx,
  filter: { q: string; limit: number; offset: number },
): Promise<LowStockRow[]> {
  const search = filter.q
    ? sql`and (p.name ilike ${'%' + filter.q + '%'} or p.sku ilike ${'%' + filter.q + '%'})`
    : sql``
  return rows<LowStockRow>(
    tx,
    sql`select p.id, p.sku, p.name, p.on_hand, p.reserved, p.reorder_level,
               p.price_halalas, p.cost_halalas,
               greatest(p.reorder_level - p.on_hand, 0)::int as shortfall,
               count(*) over ()::int as total
          from parts p
         where p.deleted_at is null
           and p.on_hand <= p.reorder_level
           ${search}
         order by shortfall desc, p.name asc, p.sku asc
         limit ${filter.limit} offset ${filter.offset}`,
  )
}
