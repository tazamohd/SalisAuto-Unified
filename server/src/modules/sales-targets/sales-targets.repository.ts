/** Sales targets: every query behind the targets report and the target
 *  lifecycle — the target rows, the twin-period lookup, and the invoiced sales
 *  each target is measured against.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization and scope)
 *  and returns rows, or `undefined` when nothing matched. Which invoice
 *  statuses count as a sale, and the time zone a period is read in, are the
 *  service's to name; they arrive here as arguments.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { invoices, salesTargets } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { rows } from '../finance/finance-statements.repository'

export type SalesTargetRow = typeof salesTargets.$inferSelect

/** One live target by id or code, optionally locked for update. */
export async function findTarget(tx: Tx, ref: string, forUpdate: boolean): Promise<SalesTargetRow | undefined> {
  const base = tx
    .select()
    .from(salesTargets)
    .where(
      and(isNull(salesTargets.deletedAt), sql`(${salesTargets.id} = ${ref} or ${salesTargets.code} = ${ref})`),
    )
    .limit(1)
  const found = forUpdate ? await base.for('update') : await base
  return found[0]
}

/** Another live target over exactly these dates, other than `exceptId`. */
export async function findTwin(
  tx: Tx,
  periodStart: string,
  periodEnd: string,
  exceptId: string | null,
): Promise<{ id: string; code: string } | undefined> {
  const [twin] = await tx
    .select({ id: salesTargets.id, code: salesTargets.code })
    .from(salesTargets)
    .where(
      and(
        isNull(salesTargets.deletedAt),
        eq(salesTargets.periodStart, periodStart),
        eq(salesTargets.periodEnd, periodEnd),
        exceptId ? sql`${salesTargets.id} <> ${exceptId}` : sql`true`,
      ),
    )
    .limit(1)
  return twin
}

/** The invoiced sales over one period, by tax point, under the caller's RLS.
 *  One row, so a scalar (as the driver returns it). */
export async function sumSales(
  tx: Tx,
  periodStart: string,
  periodEnd: string,
  nonSaleStatuses: readonly string[],
  timeZone: string,
): Promise<number | string | undefined> {
  const [row] = await rows<{ achieved: number }>(
    tx,
    sql`
      select coalesce(sum(${invoices.totalHalalas}), 0)::bigint as achieved
      from ${invoices}
      where ${invoices.deletedAt} is null
        and ${invoices.status} not in (${sql.join(
          nonSaleStatuses.map((s) => sql`${s}`),
          sql`, `,
        )})
        and ${invoices.issuedAt} >= ((${periodStart}::date)::timestamp at time zone ${timeZone})
        and ${invoices.issuedAt} < (((${periodEnd}::date) + 1)::timestamp at time zone ${timeZone})
    `,
  )
  return row?.achieved
}

/** The invoiced sales over each live target's own period, by tax point. A
 *  left join so a target with no sales yet reports zero rather than
 *  vanishing. */
export function salesByTarget(
  tx: Tx,
  nonSaleStatuses: readonly string[],
  timeZone: string,
): Promise<Array<{ id: string; achieved: number }>> {
  return rows<{ id: string; achieved: number }>(
    tx,
    sql`
      select ${salesTargets.id} as id,
             coalesce(sum(${invoices.totalHalalas}) filter (where ${invoices.id} is not null), 0)::bigint as achieved
      from ${salesTargets}
      left join ${invoices}
        on ${invoices.orgId} = ${salesTargets.orgId}
       and ${invoices.deletedAt} is null
       and ${invoices.status} not in (${sql.join(
         nonSaleStatuses.map((s) => sql`${s}`),
         sql`, `,
       )})
       and ${invoices.issuedAt} >= ((${salesTargets.periodStart})::timestamp at time zone ${timeZone})
       and ${invoices.issuedAt} < (((${salesTargets.periodEnd}) + 1)::timestamp at time zone ${timeZone})
      where ${salesTargets.deletedAt} is null
      group by ${salesTargets.id}
    `,
  )
}

/** Every live target, newest period first. */
export function listTargets(tx: Tx): Promise<SalesTargetRow[]> {
  return tx
    .select()
    .from(salesTargets)
    .where(isNull(salesTargets.deletedAt))
    .orderBy(sql`${salesTargets.periodStart} desc`, salesTargets.code)
}

export async function insertTarget(
  tx: Tx,
  values: typeof salesTargets.$inferInsert,
): Promise<SalesTargetRow | undefined> {
  const [row] = await tx.insert(salesTargets).values(values).returning()
  return row
}

/** Writes the changes, guarded by the version read under the lock;
 *  `undefined` when the row moved underneath. */
export async function updateTarget(
  tx: Tx,
  before: Pick<SalesTargetRow, 'id' | 'version'>,
  changes: Partial<typeof salesTargets.$inferInsert>,
): Promise<SalesTargetRow | undefined> {
  const [row] = await tx
    .update(salesTargets)
    .set(changes)
    .where(and(eq(salesTargets.id, before.id), eq(salesTargets.version, before.version)))
    .returning()
  return row
}

/** Soft-deletes the target, guarded by the version read under the lock;
 *  `undefined` when the row moved underneath. */
export async function softDeleteTarget(
  tx: Tx,
  before: Pick<SalesTargetRow, 'id' | 'version'>,
  userId: string,
): Promise<SalesTargetRow | undefined> {
  const [row] = await tx
    .update(salesTargets)
    .set({ deletedAt: sql`now()`, updatedBy: userId })
    .where(and(eq(salesTargets.id, before.id), eq(salesTargets.version, before.version)))
    .returning()
  return row
}
