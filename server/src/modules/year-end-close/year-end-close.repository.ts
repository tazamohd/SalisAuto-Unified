/** Year-end close: every query behind closing a fiscal year and reading the
 *  close register.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The ledger figures a
 *  close posts are not read here: they come from `accountLedger` in the
 *  finance module, the same reader the statements use.
 */
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm'
import { RETAINED_EARNINGS_CODE, YEAR_END_CLOSE_SOURCE } from '@salis/contract'
import { chartOfAccounts, fiscalPeriods, journalEntries, yearEndCloses } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type CloseRow = typeof yearEndCloses.$inferSelect

/* ──────────────────────────────────────────────────────────── register */

/** The register, newest year first, with each close's entry code joined in. */
export function listCloses(tx: Tx) {
  return tx
    .select({ close: yearEndCloses, entryCode: journalEntries.code })
    .from(yearEndCloses)
    .leftJoin(
      journalEntries,
      and(
        eq(journalEntries.id, yearEndCloses.journalEntryId),
        eq(journalEntries.orgId, yearEndCloses.orgId),
      ),
    )
    .where(isNull(yearEndCloses.deletedAt))
    .orderBy(desc(yearEndCloses.fiscalYear))
}

/** The first live close whose recorded bounds overlap `from`..`to`. */
export async function findOverlappingClose(
  tx: Tx,
  from: string,
  to: string,
): Promise<{ fiscalYear: number; from: string; to: string } | undefined> {
  const [overlap] = await tx
    .select({ fiscalYear: yearEndCloses.fiscalYear, from: yearEndCloses.periodFrom, to: yearEndCloses.periodTo })
    .from(yearEndCloses)
    .where(
      and(
        isNull(yearEndCloses.deletedAt),
        lte(yearEndCloses.periodFrom, to),
        gte(yearEndCloses.periodTo, from),
      ),
    )
    .limit(1)
  return overlap
}

export async function insertClose(tx: Tx, values: typeof yearEndCloses.$inferInsert): Promise<CloseRow | undefined> {
  const [row] = await tx.insert(yearEndCloses).values(values).returning()
  return row
}

/** Every fiscal year that already has a live close. */
export function listClosedYears(tx: Tx) {
  return tx
    .select({ fiscalYear: yearEndCloses.fiscalYear })
    .from(yearEndCloses)
    .where(isNull(yearEndCloses.deletedAt))
}

/* ──────────────────────────────────────────────────────────── accounts */

/** The live retained-earnings account, if the chart has one. */
export async function findRetainedEarningsAccount(tx: Tx) {
  const [row] = await tx
    .select({ code: chartOfAccounts.code, name: chartOfAccounts.name, balanceHalalas: chartOfAccounts.balanceHalalas })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.code, RETAINED_EARNINGS_CODE), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  return row
}

/* ───────────────────────────────────────────────────────────── journal */

export async function findEntryCode(tx: Tx, entryId: string): Promise<{ code: string } | undefined> {
  const [entry] = await tx
    .select({ code: journalEntries.code })
    .from(journalEntries)
    .where(eq(journalEntries.id, entryId))
    .limit(1)
  return entry
}

/** Each `YYYY-MM` that holds a live posted entry, the close's own excluded. */
export async function listEntryMonths(tx: Tx): Promise<{ month: string }[]> {
  return (await tx.execute(sql`
    select distinct to_char(${journalEntries.entryDate}, 'YYYY-MM') as month
      from ${journalEntries}
     where ${journalEntries.deletedAt} is null
       and ${journalEntries.status} = 'posted'
       and ${journalEntries.source} is distinct from ${YEAR_END_CLOSE_SOURCE}
  `)) as unknown as { month: string }[]
}

/* ───────────────────────────────────────────────────────────── periods */

export function listPeriodStatuses(tx: Tx) {
  return tx
    .select({ period: fiscalPeriods.period, status: fiscalPeriods.status })
    .from(fiscalPeriods)
    .where(isNull(fiscalPeriods.deletedAt))
}
