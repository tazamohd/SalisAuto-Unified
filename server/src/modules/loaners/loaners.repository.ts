/** Loaners: every query behind issuing a courtesy car, returning it, and the
 *  fleet summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The locking reads take
 *  `FOR UPDATE` so the service can serialise two counters on one car; the
 *  return update carries the version it expects, so a concurrent change shows
 *  up here as `undefined` and the service decides what that means.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { customers, loanerAgreements, loanerVehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type LoanerRow = typeof loanerVehicles.$inferSelect
export type AgreementRow = typeof loanerAgreements.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────────────────── issue */

/** A live car, locked: the serialisation point for two counters issuing it. */
export async function lockLiveLoaner(tx: Tx, id: string): Promise<LoanerRow | undefined> {
  const [row] = await tx
    .select()
    .from(loanerVehicles)
    .where(and(eq(loanerVehicles.id, id), isNull(loanerVehicles.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** The car's open (`out`) agreement, if it has one. */
export async function findOpenAgreement(tx: Tx, loanerId: string): Promise<{ customerName: string } | undefined> {
  const [row] = await tx
    .select({ customerName: loanerAgreements.customerName })
    .from(loanerAgreements)
    .where(
      and(
        eq(loanerAgreements.loanerId, loanerId),
        eq(loanerAgreements.status, 'out'),
        isNull(loanerAgreements.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function findCustomer(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

export async function insertAgreement(
  tx: Tx,
  values: typeof loanerAgreements.$inferInsert,
): Promise<AgreementRow | undefined> {
  const [row] = await tx.insert(loanerAgreements).values(values).returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── return */

export async function lockLiveAgreement(tx: Tx, id: string): Promise<AgreementRow | undefined> {
  const [row] = await tx
    .select()
    .from(loanerAgreements)
    .where(and(eq(loanerAgreements.id, id), isNull(loanerAgreements.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** The agreement's car, locked — by id alone, as the return always read it. */
export async function lockLoaner(tx: Tx, id: string): Promise<LoanerRow | undefined> {
  const [row] = await tx.select().from(loanerVehicles).where(eq(loanerVehicles.id, id)).limit(1).for('update')
  return row
}

/** Updates the agreement only if it is still at `version`. */
export async function updateAgreementAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof loanerAgreements.$inferInsert>,
): Promise<AgreementRow | undefined> {
  const [row] = await tx
    .update(loanerAgreements)
    .set(values)
    .where(and(eq(loanerAgreements.id, id), eq(loanerAgreements.version, version)))
    .returning()
  return row
}

export async function updateLoaner(
  tx: Tx,
  id: string,
  values: Partial<typeof loanerVehicles.$inferInsert>,
): Promise<void> {
  await tx.update(loanerVehicles).set(values).where(eq(loanerVehicles.id, id))
}

/* ────────────────────────────────────────────────────────────── summary */

export interface FleetTotals {
  total: number
  in_service: number
  maintenance: number
  retired: number
  on_loan: number
  available: number
}

export async function fleetTotals(tx: Tx): Promise<FleetTotals | undefined> {
  const [row] = await rows<FleetTotals>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where v.status <> 'retired')::int as in_service,
             count(*) filter (where v.status = 'maintenance')::int as maintenance,
             count(*) filter (where v.status = 'retired')::int as retired,
             count(*) filter (where o.id is not null)::int as on_loan,
             count(*) filter (where v.status = 'available' and o.id is null)::int as available
        from ${loanerVehicles} v
        left join ${loanerAgreements} o
          on o.loaner_id = v.id and o.status = 'out' and o.deleted_at is null
       where v.deleted_at is null
    `,
  )
  return row
}

export interface LoanTotals {
  out: number
  overdue: number
  returned: number
}

export async function loanTotals(tx: Tx): Promise<LoanTotals | undefined> {
  const [row] = await rows<LoanTotals>(
    tx,
    sql`
      select count(*) filter (where status = 'out')::int as out,
             count(*) filter (where status = 'out' and due_at < now())::int as overdue,
             count(*) filter (where status = 'returned')::int as returned
        from ${loanerAgreements}
       where deleted_at is null
    `,
  )
  return row
}
