/** Daily close: every query behind the branch's end-of-day cash-up — the
 *  branch check, the day's payments and credit-note refunds by tender, and
 *  the `daily_closes` record itself.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { branches, creditNoteRefunds, dailyCloses, payments, walletMovements } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type DailyCloseRecord = typeof dailyCloses.$inferSelect

/* ───────────────────────────────────────────────────────────── branches */

export async function findBranch(tx: Tx, branchId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

/* ────────────────────────────────────────────────── payments and refunds */

const livePayments = (branchId: string, businessDate: string) =>
  and(eq(payments.branchId, branchId), eq(payments.paidOn, businessDate), isNull(payments.deletedAt))

/** The day's live payments at the branch, summed and counted per method. */
export function paymentsByMethod(tx: Tx, branchId: string, businessDate: string) {
  return tx
    .select({
      method: payments.method,
      total: sql<string>`coalesce(sum(${payments.amountHalalas}), 0)`,
      n: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(livePayments(branchId, businessDate))
    .groupBy(payments.method)
}

/** How many distinct invoices the day's live payments at the branch settle. */
export async function paidInvoiceCount(tx: Tx, branchId: string, businessDate: string): Promise<{ n: number } | undefined> {
  const [row] = await tx
    .select({ n: sql<number>`count(distinct ${payments.invoiceId})::int` })
    .from(payments)
    .where(livePayments(branchId, businessDate))
  return row
}

/** The day's live credit-note refunds at the branch, summed per method. */
export function refundsByMethod(tx: Tx, branchId: string, businessDate: string) {
  return tx
    .select({
      method: creditNoteRefunds.method,
      total: sql<string>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)`,
    })
    .from(creditNoteRefunds)
    .where(
      and(
        eq(creditNoteRefunds.branchId, branchId),
        eq(creditNoteRefunds.paidOn, businessDate),
        isNull(creditNoteRefunds.deletedAt),
      ),
    )
    .groupBy(creditNoteRefunds.method)
}

/** Store credit paid out at the branch on the day, per method, less what was
 *  reversed: signed as the till sees it (negative is money out). */
export function creditPaidOutByMethod(tx: Tx, branchId: string, businessDate: string) {
  return tx
    .select({
      method: walletMovements.method,
      total: sql<string>`coalesce(sum(${walletMovements.amountHalalas}), 0)`,
    })
    .from(walletMovements)
    .where(
      and(
        eq(walletMovements.atBranchId, branchId),
        eq(walletMovements.businessDate, businessDate),
        inArray(walletMovements.kind, ['cash_out', 'reversal']),
      ),
    )
    .groupBy(walletMovements.method)
}

/* ────────────────────────────────────────────────────────── daily closes */

/** The live record for a branch and day; `lock` takes it FOR UPDATE. */
export async function findClose(
  tx: Tx,
  branchId: string,
  businessDate: string,
  lock = false,
): Promise<DailyCloseRecord | undefined> {
  const query = tx
    .select()
    .from(dailyCloses)
    .where(
      and(
        eq(dailyCloses.branchId, branchId),
        eq(dailyCloses.businessDate, businessDate),
        isNull(dailyCloses.deletedAt),
      ),
    )
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

/** Inserts the record unless one already exists; returns the new id, if any. */
export function insertCloseIfAbsent(tx: Tx, values: typeof dailyCloses.$inferInsert): Promise<Array<{ id: string }>> {
  return tx.insert(dailyCloses).values(values).onConflictDoNothing().returning({ id: dailyCloses.id })
}

export async function updateClose(
  tx: Tx,
  id: string,
  values: Partial<typeof dailyCloses.$inferInsert>,
): Promise<DailyCloseRecord | undefined> {
  const [row] = await tx.update(dailyCloses).set(values).where(eq(dailyCloses.id, id)).returning()
  return row
}
