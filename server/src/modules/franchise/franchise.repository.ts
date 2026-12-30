/** Franchise: every query behind the royalty summary — the franchise units
 *  with their branch, and the issued-invoice revenue of one branch over a
 *  window of calendar days.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows. Tenant and branch scope come from RLS on both tables.
 */
import { asc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { branches, franchiseUnits, invoices } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export function listFranchiseUnits(tx: Tx) {
  return tx
    .select({
      code: franchiseUnits.code,
      branchId: franchiseUnits.branchId,
      branchName: branches.name,
      franchiseeName: franchiseUnits.franchiseeName,
      status: franchiseUnits.status,
      royaltyRateBps: franchiseUnits.royaltyRateBps,
      feeHalalas: franchiseUnits.feeHalalas,
      agreementStart: franchiseUnits.agreementStart,
      agreementEnd: franchiseUnits.agreementEnd,
    })
    .from(franchiseUnits)
    .leftJoin(branches, eq(branches.id, franchiseUnits.branchId))
    .where(isNull(franchiseUnits.deletedAt))
    .orderBy(asc(franchiseUnits.code))
}

/** Count and ex-VAT revenue (subtotal − discount) of a branch's issued
 *  invoices (status not `draft` / `cancelled`) dated from `from` to `to`
 *  inclusive (`to` null: open-ended). An invoice is dated by `issued_at`,
 *  falling back to `created_at`, as a calendar day in `timezone`. */
export async function sumIssuedInvoices(
  tx: Tx,
  window: { branchId: string; from: string; to: string | null; timezone: string },
): Promise<{ count: number; revenue: string | number } | undefined> {
  const invoiceDay = sql`(coalesce(${invoices.issuedAt}, ${invoices.createdAt}) at time zone ${window.timezone})::date`
  const parts: SQL[] = [
    sql`${invoices.deletedAt} is null`,
    sql`${invoices.status} not in ('draft', 'cancelled')`,
    sql`${invoices.branchId} = ${window.branchId}`,
    sql`${invoiceDay} >= ${window.from}::date`,
  ]
  if (window.to) parts.push(sql`${invoiceDay} <= ${window.to}::date`)

  const [sum] = await rows<{ count: number; revenue: string | number }>(
    tx,
    sql`
      select count(*)::int as count,
             coalesce(sum(${invoices.subtotalHalalas} - ${invoices.discountHalalas}), 0)::bigint as revenue
      from ${invoices}
      where ${sql.join(parts, sql` and `)}
    `,
  )
  return sum
}
